import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { APP_NAME } from '@/lib/constants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AdvertiserSignUpForm from './advertiser-sign-up-form';

export const metadata: Metadata = { title: 'Create Advertiser Account' };

export default async function AdvertiserSignUpPage() {
  const session = await auth();
  if (session?.user?.role === 'useradvertiser') redirect('/advertiser');

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Card>
        <CardHeader className="space-y-4 text-center">
          <Link href="/" className="flex-center">
            <Image src="/images/soleshoefootwearlogo.webp" width={90} height={90} alt={`${APP_NAME} logo`} priority />
          </Link>
          <CardTitle className="text-2xl">Create an advertiser account</CardTitle>
          <CardDescription>Tell us about your company and monthly advertising goals.</CardDescription>
        </CardHeader>
        <CardContent><AdvertiserSignUpForm /></CardContent>
      </Card>
    </div>
  );
}
