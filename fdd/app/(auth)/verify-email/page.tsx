import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { confirmSignup } from '@/lib/signup-verification';

export const metadata = { title: 'Verify email', referrer: 'no-referrer' as const, robots: { index: false } };

export default async function VerifyEmail({ searchParams }: {
  searchParams: Promise<{ id?: string; code?: string; status?: string }>;
}) {
  const { id, code, status } = await searchParams;
  async function verify(form: FormData) {
    'use server';
    const verified = await confirmSignup(String(id), String(code), String(form.get('password') || ''));
    if (verified) redirect('/verify-email?status=verified');
    redirect(`/verify-email?id=${encodeURIComponent(String(id))}&code=${encodeURIComponent(String(code))}&status=invalid`);
  }

  return (
    <main className="mx-auto my-16 max-w-md space-y-5 rounded-xl border p-7">
      <h1 className="text-2xl font-semibold">{id && code ? 'Verify your email' :
        status === 'verified' ? 'Email verified' : status === 'expired' ? 'Verification expired' : 'Check your email'}</h1>
      {id && code ? (
        <form action={verify} className="space-y-4">
          <label htmlFor="password">Confirm your account password to finish registration.</label>
          <Input type="password" id="password" name="password" autoComplete="current-password" required />
          {status === 'invalid' && <p role="alert">The password was incorrect or the link is invalid, expired or already used.</p>}
          <Button type="submit">Verify email</Button>
        </form>
      ) : status === 'verified' ? <p>You can now sign in.</p> :
        status === 'expired' ? <p>The 30-day deadline has passed. Register again after the next daily cleanup.</p> :
        <>
          <p>{status === 'failed' ? 'We couldn’t send your verification email.' : 'Follow the link in your verification email to activate your account.'}</p>
          <p>Unverified accounts are deleted 30 days after registration.</p>
          <p>{status === 'failed' ? 'Sign in again to retry now.' : 'Check your spam folder. To request another email, wait a minute and sign in again.'}</p>
        </>}
      <Link className="block underline" href="/sign-in">Sign in</Link>
    </main>
  );
}
