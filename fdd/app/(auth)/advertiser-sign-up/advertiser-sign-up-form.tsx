'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { signUpAdvertiser } from '@/lib/actions/user.actions';
import TermsAgreement from "@/components/terms-agreement";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function SubmitButton() {
  const { pending } = useFormStatus();
  return <Button className="w-full" type="submit" disabled={pending}>{pending ? 'Creating account…' : 'Create advertiser account'}</Button>;
}

export default function AdvertiserSignUpForm() {
  const [state, action] = useActionState(signUpAdvertiser, { success: false, message: '' });

  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="company">Company</Label>
          <Input id="company" name="company" autoComplete="organization" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <Input id="username" name="username" autoComplete="username" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" required />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="website">Website <span className="font-normal text-muted-foreground">(optional)</span></Label>
        <Input id="website" name="website" type="url" inputMode="url" autoComplete="url" placeholder="https://yourcompany.com" />
        <p className="text-xs text-muted-foreground">Share your company website with our advertising team.</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="advertisingBudget">Advertising budget per month</Label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">$</span>
          <Input id="advertisingBudget" name="advertisingBudget" type="number" min="1" step="0.01" inputMode="decimal" className="pl-7" required />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" minLength={6} autoComplete="new-password" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <Input id="confirmPassword" name="confirmPassword" type="password" minLength={6} autoComplete="new-password" required />
        </div>
      </div>

      <p className="text-sm text-muted-foreground">Verify your email before signing in. Unverified accounts are deleted after 30 days.</p>
      <TermsAgreement />
      <SubmitButton />
      {!state.success && state.message && <p role="alert" className="text-center text-sm text-destructive">{state.message}</p>}
      <p className="text-center text-sm text-muted-foreground">
        Already have an account? <Link className="link" href="/sign-in?callbackUrl=/advertiser">Sign in</Link>
      </p>
    </form>
  );
}
