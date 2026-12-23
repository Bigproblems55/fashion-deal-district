import { prisma } from '@/db/prisma';
import { isSessionRevoked } from '@/lib/session-revocation';

jest.mock('@/db/prisma', () => ({ prisma: { verificationToken: { findUnique: jest.fn() } } }));
jest.mock('@/lib/password-reset', () => ({ sessionLifetime: 10000 }));

const lookup = prisma.verificationToken.findUnique as jest.Mock;
beforeEach(() => lookup.mockReset());

test('recovers after a connection timeout when the session is valid', async () => {
  lookup.mockRejectedValueOnce({ code: 'ETIMEDOUT' }).mockResolvedValueOnce(null);
  expect(await isSessionRevoked('user', 1000)).toBe(false);
  expect(lookup).toHaveBeenCalledTimes(2);
});

test('enforces the reset cutoff even after a retry', async () => {
  lookup.mockRejectedValueOnce({ code: 'P1001' }).mockResolvedValue({ expires: new Date(11000) });
  expect(await isSessionRevoked('user', 1000)).toBe(true);
  expect(await isSessionRevoked('user', undefined)).toBe(true);
  expect(await isSessionRevoked('user', 1001)).toBe(false);
});

test('does not grant access when the database remains unavailable', async () => {
  lookup.mockRejectedValue({ code: 'ETIMEDOUT' });
  await expect(isSessionRevoked('user', 1000)).rejects.toMatchObject({ code: 'ETIMEDOUT' });
  expect(lookup).toHaveBeenCalledTimes(3);
});
