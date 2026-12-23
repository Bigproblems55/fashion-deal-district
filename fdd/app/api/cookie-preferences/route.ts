import { NextRequest, NextResponse } from 'next/server';
import {
  analyticsCookie,
  preferenceCookie,
  privacySignal,
  validChoice,
} from '@/lib/analytics-consent';

export function POST(request: NextRequest) {
  // A custom header requires a CORS preflight for cross-origin submissions.
  const choice = request.headers.get('x-analytics-choice');
  if (!validChoice(choice) && choice !== 'clear') {
    return new NextResponse(null, { status: 400 });
  }
  const effective =
    choice === 'allow' && privacySignal(request.headers) ? 'deny' : choice;
  const response = NextResponse.json({ choice: effective });
  if (effective !== 'clear') {
    response.cookies.set(preferenceCookie, effective, {
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 180 * 24 * 60 * 60,
    });
  }
  if (effective !== 'allow') response.cookies.delete(analyticsCookie);
  return response;
}
