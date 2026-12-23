'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { resetCooldownMs } from '@/lib/reset-timing';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardDescription, CardTitle } from '@/components/ui/card';
import { forgotPasswordAction, resetPasswordAction } from '@/lib/actions/password-reset.actions';

function ResendLink({ retryAt, pending }: { retryAt: number; pending: boolean }) {
  const [seconds, setSeconds] = useState(resetCooldownMs / 1000);
  useEffect(() => {
    function tick() {
      const remaining = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) clearInterval(timer);
    }
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [retryAt]);

  return (
    <div className="space-y-2 text-center text-sm">
      <p>If the email hasn’t arrived after 5 minutes, you can request another link.</p>
      <button type="submit" disabled={pending || seconds > 0}
        className="cursor-pointer font-medium underline underline-offset-2 disabled:cursor-default disabled:text-muted-foreground disabled:no-underline">
        {pending ? 'Requesting another link…' : seconds > 0
          ? `Resend available in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
          : 'Click here to resend the reset email'}
      </button>
    </div>
  );
}

function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, { email: '', retryAt: 0, message: '' });
  const [email, setEmail] = useState('');
  const requested = state.retryAt > 0 && state.email === email.trim().toLowerCase();
  return (
    <form className="space-y-4" action={action}>
      <Label htmlFor="email">Email</Label>
      <Input type="email" id="email" name="email" autoComplete="email" required
        value={email} onChange={event => setEmail(event.target.value)} readOnly={pending} />
      {!requested && (
        <Button className="w-full" type="submit" disabled={pending}>
          {pending ? 'Requesting link…' : 'Send reset link'}
        </Button>
      )}
      <p role="status" className="text-sm empty:hidden">{requested || !state.retryAt ? state.message : ''}</p>
      {requested && <ResendLink key={state.retryAt} retryAt={state.retryAt} pending={pending} />}
    </form>
  );
}

export default function PasswordForm({ reset }: { reset?: { id: string; code: string } }) {
  const [message, action, pending] = useActionState(resetPasswordAction, '');
  return (
    <Card className="mx-auto my-10 w-full max-w-md">
      <CardHeader className="text-center">
        <CardTitle>{reset ? 'Choose a new password' : 'Forgot your password?'}</CardTitle>
        <CardDescription>{reset ? 'Use at least 6 characters.' :
          'Enter your account email to receive a reset link. The link expires in 30 minutes.'}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {reset ? (
          <form className="space-y-4" action={action}>
              <input type="hidden" name="id" value={reset.id} />
              <input type="hidden" name="code" value={reset.code} />
              <Label htmlFor="password">New password</Label>
              <Input type="password" id="password" name="password" autoComplete="new-password" minLength={6} required />
              <Label htmlFor="confirmPassword">Confirm new password</Label>
              <Input type="password" id="confirmPassword" name="confirmPassword" autoComplete="new-password" minLength={6} required />
            <Button className="w-full" type="submit" disabled={pending}>
              {pending ? 'Please wait…' : 'Reset password'}
            </Button>
            <p role="status" className="text-sm empty:hidden">{message}</p>
          </form>
        ) : <ForgotForm />}
        <div className="flex flex-wrap justify-between gap-3 text-sm underline">
          <Link href="/sign-in">Back to sign in</Link>
          {reset && <Link href="/forgot-password">Request a new link</Link>}
        </div>
      </CardContent>
    </Card>
  );
}
