import { createHash, randomBytes } from 'node:crypto';
import { hashSync } from 'bcrypt-ts-edge';
import { Resend } from 'resend';
import { prisma } from '@/db/prisma';
import { APP_NAME, SENDER_EMAIL } from '@/lib/constants';
import { resetCooldownMs } from './reset-timing';
import { accountUrl } from './account-url';

const lifetime = 30 * 60_000;
export const sessionLifetime = 30 * 86400_000;

// Changing either the address or password invalidates all previous links.
function digest(code: string, email: string, password: string) {
  return createHash('sha256').update(JSON.stringify([code, email, password])).digest('hex');
}

export async function requestReset(email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, password: true, bannedAt: true },
  });
  if (!user?.password || user.bannedAt) return;

  const identifier = 'reset:' + user.id;
  const now = Date.now();
  const code = randomBytes(32).toString('hex');
  const token = digest(code, user.email, user.password);
  const claimed = await prisma.$transaction(async tx => {
    await tx.verificationToken.deleteMany({ where: { identifier, expires: { lte: new Date(now) } } });
    // The composite primary key limits concurrent requests to one email every five minutes.
    const claim = await tx.verificationToken.createMany({
      data: [{ identifier, token: 'cooldown', expires: new Date(now + resetCooldownMs) }],
      skipDuplicates: true,
    });
    if (!claim.count) return false;
    await tx.verificationToken.create({ data: { identifier, token, expires: new Date(now + lifetime) } });
    return true;
  });
  if (!claimed) return;

  const url = accountUrl('/reset-password');
  url.searchParams.set('id', user.id);
  url.searchParams.set('code', code);
  const result = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: `${APP_NAME} <${SENDER_EMAIL}>`,
    to: user.email,
    subject: `Reset your ${APP_NAME} password`,
    text: `Use this link within 30 minutes to choose a new password:\n\n${url}\n\nIf you did not request a password reset, you can ignore this email. Your password will stay the same.`,
  });
  if (!result.data?.id) {
    console.error('Resend rejected password reset', result.error?.name ?? 'missing_message_id');
    return;
  }
  console.info('Resend accepted password reset', result.data.id);
}

export async function resetPassword(id: string, code: string, password: string) {
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) || !/^[a-f0-9]{64}$/.test(code)) return false;
  const user = await prisma.user.findUnique({
    where: { id }, select: { password: true, email: true, bannedAt: true },
  });
  if (!user?.password || user.bannedAt) return false;
  const identifier = 'reset:' + id;
  const token = digest(code, user.email, user.password);
  const record = await prisma.verificationToken.findUnique({ where: { identifier_token: { identifier, token } } });
  if (!record || record.expires.getTime() <= Date.now()) return false;

  const hash = hashSync(password, 10);
  return prisma.$transaction(async tx => {
    // Lock the user first so simultaneous submissions of different links serialize.
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${id}::uuid FOR UPDATE`;
    if (!rows.length) return false;
    const consumed = await tx.verificationToken.deleteMany({
      where: { identifier, token, expires: { gt: new Date() } },
    });
    if (!consumed.count) return false;
    const changed = await tx.user.updateMany({
      where: { id, password: user.password, email: user.email, bannedAt: null },
      data: { password: hash },
    });
    if (!changed.count) return false;
    await tx.verificationToken.deleteMany({ where: { identifier } });
    const marker = { identifier: 'sessions:' + id, token: 'reset' };
    const expires = new Date(Date.now() + sessionLifetime);
    await tx.verificationToken.upsert({
      where: { identifier_token: marker }, create: { ...marker, expires }, update: { expires },
    });
    return true;
  });
}
