'use server';

import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { revalidatePath } from 'next/cache';

async function requireAdmin() {
  const session = await auth();
  if (session?.user?.role !== 'admin') throw new Error('Administrator access required');
  return session;
}

export async function setUserBan(userId: string, banned: boolean, formData?: FormData) {
  const session = await requireAdmin();
  if (session.user.id === userId) throw new Error('You cannot ban your own administrator account');
  const reason = String(formData?.get('reason') || '').trim().slice(0, 500) || null;
  await prisma.user.update({ where: { id: userId }, data: { bannedAt: banned ? new Date() : null, banReason: banned ? reason : null } });
  if (banned) await prisma.session.deleteMany({ where: { userId } });
  revalidatePath('/admin/users');
}

export async function addIpBan(formData: FormData) {
  await requireAdmin();
  const ipAddress = String(formData.get('ipAddress') || '').trim().slice(0, 64);
  const reason = String(formData.get('reason') || '').trim().slice(0, 500) || null;
  if (!ipAddress || !/^[0-9a-f:.]+$/i.test(ipAddress)) throw new Error('Enter a valid IPv4 or IPv6 address');
  await prisma.ipBan.upsert({ where: { ipAddress }, create: { ipAddress, reason }, update: { reason } });
  revalidatePath('/admin/ip-bans');
}

export async function removeIpBan(id: string) {
  await requireAdmin();
  await prisma.ipBan.delete({ where: { id } });
  revalidatePath('/admin/ip-bans');
}
