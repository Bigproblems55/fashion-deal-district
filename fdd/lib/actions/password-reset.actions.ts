'use server';

import { resetCooldownMs } from '@/lib/reset-timing';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requestReset, resetPassword } from '@/lib/password-reset';

export async function forgotPasswordAction(_: { email: string; retryAt: number; message: string }, form: FormData) {
  const email = z.string().trim().toLowerCase().email().safeParse(form.get('email'));
  if (!email.success) return { email: '', retryAt: 0, message: 'Enter a valid email address.' };
  try {
    await requestReset(email.data);
  } catch (error) {
    console.error('Could not process password reset', error instanceof Error ? error.name : 'unknown');
  }
  return {
    email: email.data,
    retryAt: Date.now() + resetCooldownMs,
    message: 'If an account matches this email, we’ll send a reset link. Check your inbox and spam folder.',
  };
}

export async function resetPasswordAction(_: string, form: FormData) {
  const password = form.get('password');
  if (typeof password !== 'string' || password.length < 6) return 'Use at least 6 characters.';
  if (Buffer.byteLength(password) > 72) return 'Password is too long. Use at most 72 bytes.';
  if (password !== form.get('confirmPassword')) return 'Passwords do not match.';
  try {
    const changed = await resetPassword(String(form.get('id')), String(form.get('code')), password);
    if (!changed) return 'This link is invalid or expired. Request a new link below.';
  } catch {
    return 'Unable to reset your password right now. Please try again.';
  }
  redirect('/sign-in?reset=success');
}
