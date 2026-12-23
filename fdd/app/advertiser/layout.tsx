import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { APP_NAME } from '@/lib/constants';
import Menu from '@/components/shared/header/menu';

export default async function AdvertiserLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in?callbackUrl=/advertiser');
  if (session.user.role !== 'useradvertiser' && session.user.role !== 'admin') redirect('/unauthorized');

  return (
    <div className="min-h-screen bg-muted/20">
      <header className="border-b bg-background">
        <div className="container mx-auto flex h-16 items-center px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <Image src="/images/soleshoefootwearlogo.webp" height={44} width={44} alt={APP_NAME} />
            <span className="hidden sm:inline">Advertiser Dashboard</span>
          </Link>
          <div className="ml-auto"><Menu /></div>
        </div>
      </header>
      <main className="container mx-auto p-6 sm:p-8">{children}</main>
    </div>
  );
}
