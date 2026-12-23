import { compareSync } from 'bcrypt-ts-edge';
import { Resend } from 'resend';
import { prisma } from '@/db/prisma';
import { requestReset, resetPassword } from '@/lib/password-reset';
import { signInWithCredentials, signUpUser, signUpAdvertiser } from '@/lib/actions/user.actions';

jest.mock('bcrypt-ts-edge', () => jest.requireActual('bcrypt-ts-edge/node'));
jest.mock('resend', () => ({ Resend: jest.fn() }));
jest.mock('@/auth', () => ({}));
jest.mock('@/lib/utils', () => ({}));
jest.mock('@/lib/generated/prisma/browser', () => ({}));
jest.mock('@/db/prisma', () => ({
  prisma: {
    user: { findUnique: jest.fn(), updateMany: jest.fn() },
    verificationToken: {
      createMany: jest.fn(), create: jest.fn(), deleteMany: jest.fn(),
      findUnique: jest.fn(), upsert: jest.fn(),
    },
    $transaction: jest.fn(), $queryRaw: jest.fn(),
  },
}));

const db = prisma as unknown as {
  user: Record<string, jest.Mock>;
  verificationToken: Record<string, jest.Mock>;
  $transaction: jest.Mock;
  $queryRaw: jest.Mock;
};
const account = {
  id: '11111111-1111-4111-8111-111111111111', email: 'test@example.com', password: 'previous-hash',
};
const send = jest.fn();

beforeEach(() => {
  (Resend as unknown as jest.Mock).mockReturnValue({ emails: { send } });
  send.mockResolvedValue({ data: { id: 'sent' } });
  db.user.findUnique.mockResolvedValue(account);
  db.user.updateMany.mockResolvedValue({ count: 1 });
  db.$transaction.mockImplementation(callback => callback(db));
  db.$queryRaw.mockResolvedValue([{ id: account.id }]);
  db.verificationToken.createMany.mockResolvedValue({ count: 1 });
  db.verificationToken.deleteMany.mockResolvedValue({ count: 1 });
});

test.each([signInWithCredentials, signUpUser, signUpAdvertiser])('%p rejects missing agreement', async action => {
  const result = await action(undefined, new FormData());
  expect(result).toMatchObject({ success: false, message: expect.stringContaining('Terms and Conditions') });
  expect(db.user.findUnique).not.toHaveBeenCalled();
  expect(db.$transaction).not.toHaveBeenCalled();
});

test('unknown, banned and throttled accounts receive no email', async () => {
  db.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...account, bannedAt: new Date() });
  db.verificationToken.createMany.mockResolvedValueOnce({ count: 0 });
  for (let i = 0; i < 3; i++) await requestReset(account.email);
  expect(send).not.toHaveBeenCalled();
});

test('only an unexpired, matching, unconsumed link can change the password', async () => {
  await requestReset(account.email);
  const url = new URL(send.mock.calls[0][0].text.split('\n')[2]);
  expect(url.pathname).toBe('/reset-password');
  const code = url.searchParams.get('code')!;
  const record = db.verificationToken.create.mock.calls[0][0].data;
  expect(record.token).not.toBe(code);
  expect(record.expires.getTime() - Date.now()).toBeCloseTo(1800000, -3);
  db.verificationToken.findUnique.mockImplementation(({ where }) =>
    where.identifier_token.token === record.token ? record : null);
  const submit = () => resetPassword(account.id, code, 'new password');
  db.user.findUnique.mockResolvedValueOnce({ ...account, email: 'changed@example.com' });
  expect(await submit()).toBe(false);
  db.verificationToken.findUnique.mockResolvedValueOnce({ ...record, expires: new Date(0) });
  expect(await submit()).toBe(false);
  expect(db.user.updateMany).not.toHaveBeenCalled();
  expect(await submit()).toBe(true);
  const change = db.user.updateMany.mock.calls[0][0].data;
  expect(Object.keys(change)).toEqual(['password']);
  expect(compareSync('new password', change.password)).toBe(true);
  expect(db.verificationToken.upsert).toHaveBeenCalledTimes(1);
  db.verificationToken.deleteMany.mockResolvedValueOnce({ count: 0 });
  expect(await submit()).toBe(false);
  expect(db.user.updateMany).toHaveBeenCalledTimes(1);
});

test('a resend after five minutes sends a fresh link to the same address', async () => {
  jest.useFakeTimers();
  try {
    const now = Date.now();
    let retryAt = 0;
    db.verificationToken.createMany.mockImplementation(({ data }) => {
      if (retryAt > Date.now()) return { count: 0 };
      retryAt = data[0].expires.getTime();
      return { count: 1 };
    });
    await requestReset(account.email);
    expect(retryAt).toBe(now + 300000);
    jest.advanceTimersByTime(299999);
    await requestReset(account.email);
    expect(send).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    await requestReset(account.email);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].to).toBe(account.email);
    expect(send.mock.calls[1][0].text).not.toBe(send.mock.calls[0][0].text);
    expect(retryAt).toBe(now + 600000);
  } finally {
    jest.useRealTimers();
  }
});

test('development reset links use the configured local origin instead of a preview deployment', async () => {
  const previous = process.env.ACCOUNT_EMAIL_ORIGIN;
  try {
    process.env.ACCOUNT_EMAIL_ORIGIN = 'http://localhost:3000';
    await requestReset(account.email);
    expect(send.mock.calls[0][0].text).toContain('http://localhost:3000/reset-password?');
  } finally {
    if (previous === undefined) delete process.env.ACCOUNT_EMAIL_ORIGIN;
    else process.env.ACCOUNT_EMAIL_ORIGIN = previous;
  }
});
