'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatError } from '@/lib/utils';

const feedbackSchema = z.object({
  orderId: z.string().uuid(),
  referralSource: z.enum(['search', 'social', 'friend', 'advertisement', 'returning', 'other']),
  experience: z.string().trim().max(2_000).optional(),
  questions: z.string().trim().max(2_000).optional(),
});

export async function saveOrderFeedback(input: z.infer<typeof feedbackSchema>) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role === 'admin') throw new Error('Customer access required');
    const data = feedbackSchema.parse(input);
    const order = await prisma.order.findFirst({ where: { id: data.orderId, userId: session.user.id, isPaid: true } });
    if (!order) throw new Error('Paid order not found');

    await prisma.orderFeedback.upsert({
      where: { orderId: order.id },
      create: { ...data, userId: session.user.id },
      update: {
        referralSource: data.referralSource,
        experience: data.experience || null,
        questions: data.questions || null,
      },
    });
    revalidatePath(`/order/${order.id}/stripe-payment-success`);
    revalidatePath(`/order/${order.id}`);
    revalidatePath('/admin/orders');
    revalidatePath('/admin/users');
    return { success: true, message: 'Thank you. Your feedback has been received.' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
