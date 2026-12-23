'use server';
import { requireAdmin } from '@/lib/auth-guard';
import { prisma } from '@/db/prisma';
import { seoSchema, type Settings } from '@/lib/seo-settings';
import { revalidatePath } from 'next/cache';

export async function saveSeoSettings(input: Settings) {
  await requireAdmin();
  const result = seoSchema.safeParse(input);
  if (!result.success) return result.error.issues[0].message;
  try {
    await prisma.seoSettings.upsert({
      where: { id: 1 },
      create: { id: 1, ...result.data },
      update: result.data,
    });
  } catch {
    return 'Could not save SEO settings. Please try again.';
  }
  revalidatePath('/');
  revalidatePath('/admin/seo');
  return null;
}
