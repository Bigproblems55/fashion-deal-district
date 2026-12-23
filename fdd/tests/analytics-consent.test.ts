/** @jest-environment node */
import { NextRequest } from 'next/server';
import { POST as preferences } from '../app/api/cookie-preferences/route';
import { POST as record } from '../app/api/analytics/route';
import {
  analyticsAllowed,
  preferenceValue,
  validChoice,
  browserSignal,
  analyticsCookie,
  preferenceCookie,
} from '../lib/analytics-consent';
import { auth } from '@/auth';

jest.mock('@/auth', () => ({ auth: jest.fn() }));
jest.mock('@/db/prisma', () => ({ prisma: {} }));

test('new visitors start with analytics unless a privacy signal is active', () => {
  expect(analyticsAllowed(undefined, new Headers())).toBe(true);
  for (const signal of ['DNT', 'Sec-GPC']) {
    expect(analyticsAllowed(undefined, new Headers({ [signal]: '1' }))).toBe(
      false,
    );
  }
});

test.each(['deny', 'invalid'])('fails closed for %s', (choice) => {
  expect(analyticsAllowed(choice, new Headers())).toBe(false);
});

test.each(['DNT', 'Sec-GPC'])(
  '%s overrides consent before authentication or storage',
  async (signal) => {
    const request = new NextRequest('https://example.com/api/analytics', {
      method: 'POST',
      headers: {
        cookie: 'analyticsConsent=allow; analyticsSessionId=old',
        [signal]: '1',
        'x-analytics-choice': 'allow',
      },
    });
    const result = await record(request);
    expect(result.status).toBe(204);
    expect(auth).not.toHaveBeenCalled();
    expect(result.cookies.get(analyticsCookie)?.value).toBe('');
    expect(preferences(request).cookies.get(preferenceCookie)?.value).toBe(
      'deny',
    );
  },
);

test('explicit opt-in lasts 180 days and withdrawal deletes the session', () => {
  const submit = (choice: string) =>
    preferences(
      new NextRequest('https://example.com/api/cookie-preferences', {
        method: 'POST',
        headers: { 'x-analytics-choice': choice },
      }),
    );
  const cookie = submit('allow').cookies.get(preferenceCookie);
  expect(cookie?.maxAge).toBe(180 * 86400);
  expect(analyticsAllowed(cookie?.value, new Headers({ dnt: '0' }))).toBe(true);
  expect(submit('deny').cookies.get(analyticsCookie)?.value).toBe('');
  expect(submit('invalid').status).toBe(400);
});

test.each([
  { globalPrivacyControl: true },
  { doNotTrack: '1' },
  { msDoNotTrack: '1' },
])('browser signal %j prevents client collection', (signal) => {
  expect(browserSignal(signal, {})).toBe(true);
});

test.each([
  [true, false, 'deny-gpc'],
  [false, true, 'deny-dnt'],
  [true, true, 'deny-both'],
] as const)(
  'store choices gpc=%s and dnt=%s take precedence and persist',
  (gpc, dnt, expected) => {
    const choice = preferenceValue(gpc, dnt, true);
    const response = preferences(
      new NextRequest('https://example.com/api/cookie-preferences', {
        method: 'POST',
        headers: { 'x-analytics-choice': choice },
      }),
    );
    const saved = response.cookies.get(preferenceCookie)?.value;
    expect(saved).toBe(expected);
    expect(validChoice(saved)).toBe(true);
    expect(analyticsAllowed(saved, new Headers())).toBe(false);
    expect(response.cookies.get(analyticsCookie)?.value).toBe('');
  },
);

test('cleaning up a prior session leaves a first-time visitor free to choose', () => {
  const response = preferences(
    new NextRequest('https://example.com/api/cookie-preferences', {
      method: 'POST',
      headers: { 'x-analytics-choice': 'clear', 'sec-gpc': '1' },
    }),
  );
  expect(response.cookies.has(preferenceCookie)).toBe(false);
  expect(response.cookies.get(analyticsCookie)?.value).toBe('');
});
