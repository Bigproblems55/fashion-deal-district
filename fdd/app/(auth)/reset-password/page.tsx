import PasswordForm from '../forgot-password/password-form';

export const metadata = { title: 'Reset password', referrer: 'no-referrer' as const, robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: {
  searchParams: Promise<{ id?: string; code?: string }>;
}) {
  const { id, code } = await searchParams;
  return <PasswordForm reset={{ id: String(id || ''), code: String(code || '') }} />;
}
