'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatError } from '@/lib/utils';

const contactFeedbackSchema = z.object({
  reason: z.enum(['question', 'complaint', 'concern', 'comment', 'advertiser', 'technical']).optional(),
  rating: z.number().int().min(1).max(5),
  message: z.string().trim().min(1, 'Please enter a message').max(350),
});

export async function createContactFeedback(input: z.infer<typeof contactFeedbackSchema>) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role === 'admin') {
      throw new Error('Customer access required');
    }

    const data = contactFeedbackSchema.parse(input);
    await prisma.contactFeedback.create({
      data: { ...data, userId: session.user.id },
    });

    revalidatePath('/admin/users');
    revalidatePath(`/admin/users/${session.user.id}/contact-feedback`);

    return { success: true, message: 'Thank you. Your message has been sent.' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
