import { cookies, headers } from 'next/headers';
import { analyticsAllowed, preferenceCookie } from './analytics-consent';

export async function canTrackRequest() {
  return analyticsAllowed(
    (await cookies()).get(preferenceCookie)?.value,
    await headers(),
  );
}
