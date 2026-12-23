import { prisma } from '@/db/prisma';
import { cleanupSignups } from '@/lib/signup-verification';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  await prisma.verificationToken.deleteMany({
    where: { expires: { lte: new Date() }, OR: [
      { identifier: { startsWith: 'reset:' } }, { identifier: { startsWith: 'sessions:' } },
    ] },
  });
  return Response.json({ deleted: await cleanupSignups() });
}
