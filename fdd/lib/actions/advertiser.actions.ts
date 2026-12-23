'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatError } from '@/lib/utils';

const monthlyBudgetSchema = z.coerce
  .number<number>()
  .positive('Monthly budget must be greater than zero')
  .max(1000000, 'Monthly budget cannot exceed $1,000,000');

export async function updateMonthlyBudget(_previousState: unknown, formData: FormData) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'useradvertiser') {
      throw new Error('Advertiser access required');
    }

    const advertisingBudget = monthlyBudgetSchema.parse(formData.get('advertisingBudget'));
    await prisma.user.update({
      where: { id: session.user.id },
      data: { advertisingBudget: advertisingBudget.toFixed(2) },
    });
    revalidatePath('/advertiser');
    return { success: true, message: 'Monthly budget updated' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
