import { SERVER_URL } from '@/lib/constants';

export function accountUrl(path: '/verify-email' | '/reset-password') {
  const url = new URL(path, process.env.ACCOUNT_EMAIL_ORIGIN || SERVER_URL);
  // Older deployments used a www alias that has no DNS record.
  if (url.hostname === 'www.watchmesparkleandshine.com') {
    url.hostname = 'watchmesparkleandshine.com';
  }
  return url;
}
