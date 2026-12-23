import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import ContactForm from './contact-form';

export const metadata: Metadata = { title: 'Contact Us' };

export default async function ContactUsPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/sign-in?callbackUrl=%2Fcontact-us');
  }

  if (session.user.role === 'admin') redirect('/admin/overview');

  return (
    <div className="mx-auto w-full max-w-2xl py-8">
      <ContactForm userName={session.user.name || 'there'} />
    </div>
  );
}
