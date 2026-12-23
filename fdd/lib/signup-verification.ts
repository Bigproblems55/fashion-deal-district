import { accountUrl } from './account-url';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { compareSync } from 'bcrypt-ts-edge';
import { Resend } from 'resend';
import { prisma } from '@/db/prisma';
import { APP_NAME, SENDER_EMAIL } from '@/lib/constants';

const prefix = 'signup:';
const lifetime = 30 * 24 * 60 * 60 * 1000;
type Account = { id: string; email: string; createdAt: Date };
type Pending = { identifier: string; token: string; expires: Date };

export function signupRecord(user: Account): Pending {
  return {
    identifier: prefix + user.id,
    // The token column tracks the last send attempt for atomic throttling.
    token: '0',
    expires: new Date(user.createdAt.getTime() + lifetime),
  };
}

export function pendingSignup(id: string) {
  return prisma.verificationToken.findFirst({ where: { identifier: prefix + id } });
}

// Keep resends valid through the original deadline, even if delivery fails.
function signature(user: Account, expires: Date) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('Missing authentication secret');
  return createHmac('sha256', secret)
    .update(JSON.stringify([prefix, user.id, user.email, expires.getTime()]))
    .digest('hex');
}

export async function sendVerification(user: Account, record: Pending) {
  const now = Date.now();
  if (record.expires.getTime() <= now) return 'expired';
  if (Number(record.token) > now - 60000) return 'sent';
  const claim = await prisma.verificationToken.updateMany({
    where: record,
    data: { token: String(now) },
  });
  if (!claim.count) return 'sent';
  try {
    const url = accountUrl('/verify-email');
    url.searchParams.set('id', user.id);
    url.searchParams.set('code', signature(user, record.expires));
    const resend = new Resend(process.env.RESEND_API_KEY);
    const message = {
      from: `${APP_NAME} <${SENDER_EMAIL}>`,
      to: user.email,
      subject: `Verify your email for ${APP_NAME}`,
      text: `Welcome to ${APP_NAME}! Open this link and enter your account password to confirm your email:\n\n${url}\n\nWe delete unverified accounts 30 days after registration. Verify by ${record.expires.toUTCString()}. If you didn't create this account, ignore this email.`,
    };
    // A lost response must not result in two copies of the same email.
    const options = { idempotencyKey: randomUUID() };
    let result = await resend.emails.send(message, options);
    const status = result.error?.statusCode;
    if (result.error && (status == null || status >= 500 || status === 429)) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      result = await resend.emails.send(message, options);
    }
    if (result.data?.id) return 'sent';
    console.error('Verification delivery rejected', result.error?.name, result.error?.statusCode ?? 'no response');
  } catch {
    console.error('Unable to send verification email');
  }
  // Only release this attempt's claim, never a newer request's.
  await prisma.verificationToken.updateMany({
    where: { ...record, token: String(now) },
    data: { token: record.token },
  });
  return 'failed';
}

export async function confirmSignup(id: string, code: string, password: string) {
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) ||
      !/^[a-f0-9]{64}$/.test(code)) return false;
  const record = await pendingSignup(id);
  if (!record || record.expires.getTime() <= Date.now()) return false;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user?.password || !timingSafeEqual(Buffer.from(signature(user, record.expires)), Buffer.from(code))) return false;
  if (!compareSync(password, user.password)) return false;

  return prisma.$transaction(async tx => {
    const now = new Date();
    const consumed = await tx.verificationToken.deleteMany({
      where: { identifier: record.identifier, expires: { equals: record.expires, gt: now } },
    });
    if (!consumed.count) return false;
    await tx.user.update({
      where: { id, email: user.email, password: user.password },
      data: { emailVerified: now },
    });
    return true;
  });
}

export async function cleanupSignups(now = new Date()) {
  const expired = await prisma.verificationToken.findMany({
    where: { identifier: { startsWith: prefix }, expires: { lte: now } },
  });
  let deleted = 0;
  for (const record of expired) {
    const id = record.identifier.slice(prefix.length);
    deleted += await prisma.$transaction(async tx => {
      const result = await tx.user.deleteMany({
        where: {
          id, emailVerified: null, createdAt: { lte: new Date(now.getTime() - lifetime) },
          role: { in: ['user', 'useradvertiser'] }, orders: { none: {} },
        },
      });
      // Never unlock an expired account that was retained for review.
      if (result.count || !(await tx.user.findUnique({ where: { id }, select: { id: true } }))) {
        await tx.verificationToken.deleteMany({ where: record });
      }
      return result.count;
    });
  }
  return deleted;
}
