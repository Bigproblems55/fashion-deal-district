'use server';

import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatError } from '@/lib/utils';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const createTicketSchema = z.object({
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(100),
  message: z.string().trim().min(10, 'Please provide at least 10 characters').max(2000),
});

const updateTicketSchema = z.object({
  ticketId: z.string().uuid(),
  adminResponse: z.string().trim().max(500, 'Response cannot exceed 500 characters'),
  status: z.enum(['PENDING', 'RESOLVED', 'NO_SOLUTION']),
}).refine((value) => value.adminResponse.length > 0 || value.status === 'PENDING', {
  message: 'Add a response before closing the ticket',
  path: ['adminResponse'],
});

export async function createSupportTicket(input: z.infer<typeof createTicketSchema>) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role === 'admin') throw new Error('Customer access required');
    const data = createTicketSchema.parse(input);
    const ticket = await prisma.supportTicket.create({ data: { ...data, userId: session.user.id } });
    revalidatePath('/user/tickets');
    revalidatePath('/admin/users');
    return { success: true, message: 'Support ticket created', ticketId: ticket.id };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function updateSupportTicket(input: z.infer<typeof updateTicketSchema>) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
    const data = updateTicketSchema.parse(input);
    const now = new Date();
    const ticket = await prisma.supportTicket.update({
      where: { id: data.ticketId },
      data: {
        adminResponse: data.adminResponse || null,
        status: data.status,
        respondedAt: data.adminResponse ? now : null,
        resolvedAt: data.status === 'PENDING' ? null : now,
      },
      select: { userId: true },
    });
    revalidatePath('/admin/users');
    revalidatePath(`/admin/users/${ticket.userId}/tickets`);
    revalidatePath('/user/tickets');
    revalidatePath(`/user/tickets/${data.ticketId}`);
    return { success: true, message: 'Ticket updated' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function markUserTicketsViewed(userId: string) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
  await prisma.supportTicket.updateMany({
    where: { userId, viewedAt: null },
    data: { viewedAt: new Date() },
  });
}
