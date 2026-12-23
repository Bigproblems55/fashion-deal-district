import { hashSync } from 'bcrypt-ts-edge';
import { Resend } from 'resend';
import { prisma } from '@/db/prisma';
import { signupRecord, confirmSignup, sendVerification, cleanupSignups } from '@/lib/signup-verification';

jest.mock('bcrypt-ts-edge', () => jest.requireActual('bcrypt-ts-edge/node'));
jest.mock('@/lib/constants', () => ({
  SERVER_URL: 'https://www.watchmesparkleandshine.com',
  APP_NAME: 'Watch Me Sparkle and Shine',
  SENDER_EMAIL: 'test@example.com',
}));
jest.mock('resend', () => ({ Resend: jest.fn() }));
jest.mock('@/db/prisma', () => ({
  prisma: {
    verificationToken: { findFirst: jest.fn(), findMany: jest.fn(), updateMany: jest.fn(), deleteMany: jest.fn() },
    user: { findUnique: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'test@example.com', password: hashSync('test password', 4), createdAt: new Date(),
};
const record = signupRecord(user);
const send = jest.fn();
const db = prisma as unknown as {
  verificationToken: Record<string, jest.Mock>;
  user: Record<string, jest.Mock>;
  $transaction: jest.Mock;
};

beforeEach(() => {
  process.env.AUTH_SECRET = 'test-secret';
  (Resend as unknown as jest.Mock).mockReturnValue({ emails: { send } });
  send.mockResolvedValue({ data: { id: 'receipt' } });
  db.verificationToken.findFirst.mockResolvedValue(record);
  db.verificationToken.updateMany.mockResolvedValue({ count: 1 });
  db.user.findUnique.mockResolvedValue(user);
  db.$transaction.mockImplementation(callback => callback(db));
});

test('binds the link to the email, requires the password and consumes it once', async () => {
  await sendVerification(user, record);
  const url = new URL(send.mock.calls[0][0].text.split('\n')[2]);
  expect(url.origin + url.pathname).toBe('https://watchmesparkleandshine.com/verify-email');
  expect(url.searchParams.get('id')).toBe(user.id);
  const code = url.searchParams.get('code')!;
  expect(await confirmSignup(user.id, code, 'wrong password')).toBe(false);
  db.user.findUnique.mockResolvedValueOnce({ ...user, email: 'other@example.com' });
  expect(await confirmSignup(user.id, code, 'test password')).toBe(false);
  expect(db.verificationToken.deleteMany).not.toHaveBeenCalled();
  db.verificationToken.deleteMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
  expect(await confirmSignup(user.id, code, 'test password')).toBe(true);
  expect(await confirmSignup(user.id, code, 'test password')).toBe(false);
  expect(db.user.update).toHaveBeenCalledTimes(1);
});

test('throttles resends and enforces the original 30-day deadline', async () => {
  expect(record.expires.getTime() - user.createdAt.getTime()).toBe(2592000000);
  await sendVerification(user, { ...record, token: String(Date.now()) });
  const expired = { ...record, expires: new Date(Date.now() - 1) };
  expect(await sendVerification(user, expired)).toBe('expired');
  expect(send).not.toHaveBeenCalled();
  db.verificationToken.findFirst.mockResolvedValueOnce(expired);
  expect(await confirmSignup(user.id, '0'.repeat(64), 'test password')).toBe(false);
  expect(db.user.update).not.toHaveBeenCalled();
});

test('cleanup requires an expired signup and guards verified accounts and orders', async () => {
  db.verificationToken.findMany.mockResolvedValue([record]);
  db.user.deleteMany.mockResolvedValue({ count: 1 });
  expect(await cleanupSignups(record.expires)).toBe(1);
  expect(db.verificationToken.findMany).toHaveBeenCalledWith({
    where: { identifier: { startsWith: 'signup:' }, expires: { lte: record.expires } },
  });
  expect(db.user.deleteMany).toHaveBeenCalledWith({
    where: { id: user.id, emailVerified: null, orders: { none: {} },
      createdAt: { lte: user.createdAt }, role: { in: ['user', 'useradvertiser'] } },
  });
});

test('retries a lost response with the same delivery key', async () => {
  send.mockResolvedValueOnce({ error: { name: 'application_error', statusCode: null } });
  expect(await sendVerification(user, record)).toBe('sent');
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[0][1].idempotencyKey).toBeTruthy();
  expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
});

test('a rejected email releases only its own claim for immediate retry', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    send.mockResolvedValueOnce({ error: { name: 'validation_error', statusCode: 403 } });
    expect(await sendVerification(user, record)).toBe('failed');
    expect(send).toHaveBeenCalledTimes(1);
    const claim = db.verificationToken.updateMany.mock.calls[0][0].data.token;
    expect(db.verificationToken.updateMany).toHaveBeenLastCalledWith({
      where: { ...record, token: claim }, data: { token: record.token },
    });
  } finally {
    log.mockRestore();
  }
});
