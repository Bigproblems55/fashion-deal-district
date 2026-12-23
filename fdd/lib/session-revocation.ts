import { prisma } from '@/db/prisma';
import { withPrismaRetry } from '@/db/prisma-retry';
import { sessionLifetime } from './password-reset';

export async function isSessionRevoked(userId: string, authenticatedAt: unknown) {
  // A failed read must never be interpreted as an absent reset marker.
  const reset = await withPrismaRetry(() => prisma.verificationToken.findUnique({
    where: { identifier_token: { identifier: 'sessions:' + userId, token: 'reset' } },
    select: { expires: true },
  }));
  return reset !== null && (typeof authenticatedAt !== 'number' ||
    authenticatedAt <= reset.expires.getTime() - sessionLifetime);
}
