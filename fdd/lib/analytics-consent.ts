export const preferenceCookie = 'analyticsConsent';
export const analyticsCookie = 'analyticsSessionId';

export function privacySignal(headers: Pick<Headers, 'get'>) {
  return headers.get('sec-gpc') === '1' || headers.get('dnt') === '1';
}

export function analyticsAllowed(
  choice: string | undefined,
  headers: Pick<Headers, 'get'>,
) {
  return defaultOrAllowed(choice) && !privacySignal(headers);
}

export function defaultOrAllowed(choice: string | undefined) {
  return choice === undefined || choice === 'allow';
}

type BrowserPrivacy = {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
  msDoNotTrack?: string;
};

export function browserSignals(
  browser: BrowserPrivacy = navigator,
  legacy: BrowserPrivacy = window as BrowserPrivacy,
) {
  return {
    gpc: browser.globalPrivacyControl === true,
    dnt: [browser.doNotTrack, browser.msDoNotTrack, legacy.doNotTrack].some(
      (value) => value === '1' || value === 'yes',
    ),
  };
}

export function browserSignal(
  browser?: BrowserPrivacy,
  legacy?: BrowserPrivacy,
) {
  const { gpc, dnt } = browserSignals(browser, legacy);
  return gpc || dnt;
}

const choices = ['allow', 'deny', 'deny-gpc', 'deny-dnt', 'deny-both'] as const;
export type Choice = (typeof choices)[number];
export function validChoice(choice: unknown): choice is Choice {
  return choices.some((value) => choice === value);
}

export function preferenceValue(
  gpc: boolean,
  dnt: boolean,
  analytics: boolean,
): Choice {
  if (gpc && dnt) return 'deny-both';
  if (gpc) return 'deny-gpc';
  if (dnt) return 'deny-dnt';
  return analytics ? 'allow' : 'deny';
}

export function browserChoice() {
  return document.cookie
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(preferenceCookie + '='))
    ?.slice(preferenceCookie.length + 1);
}

export function canTrackBrowser() {
  return !browserSignal() && defaultOrAllowed(browserChoice());
}
