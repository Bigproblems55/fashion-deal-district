'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  browserChoice,
  canTrackBrowser,
  browserSignals,
  validChoice,
  preferenceValue,
  type Choice,
  preferenceCookie,
} from '@/lib/analytics-consent';
import { X } from 'lucide-react';
import AnalyticsTracker from './analytics-tracker';
import { Button } from './ui/button';

const dismissalKey = 'cookieBannerDismissed';
const Consent = createContext(false);
const OpenSettings = createContext<() => void>(() => {});
export const useAnalyticsConsent = () => useContext(Consent);

function subscribe(refresh: () => void) {
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('consent-change', refresh);
  const timer = window.setInterval(refresh, 30000);
  return () => {
    window.removeEventListener('focus', refresh);
    window.removeEventListener('pageshow', refresh);
    window.removeEventListener('consent-change', refresh);
    window.clearInterval(timer);
  };
}

function snapshot() {
  const choice = browserChoice();
  return validChoice(choice)
    ? choice
    : choice === undefined
      ? 'unset'
      : 'invalid';
}

function signalSnapshot() {
  const { gpc, dnt } = browserSignals();
  return preferenceValue(gpc, dnt, false);
}

async function persist(choice: Choice | 'clear') {
  const response = await fetch('/api/cookie-preferences', {
    method: 'POST',
    headers: { 'x-analytics-choice': choice },
  });
  if (!response.ok) throw new Error('Save failed');
  const result = await response.json();
  if (result.choice !== 'clear' && browserChoice() !== result.choice)
    throw new Error('Cookies unavailable');
  window.dispatchEvent(new Event('consent-change'));
}

export function CookieProvider({
  children,
  gpc,
  dnt,
  hasSession,
}: {
  children: ReactNode;
  gpc: boolean;
  dnt: boolean;
  hasSession: boolean;
}) {
  const choice = useSyncExternalStore(
    subscribe,
    snapshot,
    () => 'loading' as const,
  );
  const signals = useSyncExternalStore(subscribe, signalSnapshot, () => 'deny');
  const browserGpc = gpc || signals === 'deny-gpc' || signals === 'deny-both';
  const browserDnt = dnt || signals === 'deny-dnt' || signals === 'deny-both';
  const blocked = browserGpc || browserDnt;
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return (
        typeof window !== 'undefined' &&
        window.sessionStorage.getItem(dismissalKey) === '1'
      );
    } catch {
      return false;
    }
  });
  function dismiss() {
    setOpen(false);
    setDismissed(true);
    try {
      window.sessionStorage.setItem(dismissalKey, '1');
    } catch {
      // Keep the banner closed in memory when browser storage is blocked.
    }
  }
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const allowed =
    !blocked && (choice === 'allow' || choice === 'unset') && !error;

  useEffect(() => {
    if (choice === 'loading') return;
    if (blocked && choice === 'allow') {
      void persist('deny').catch(() => {});
    } else if (
      hasSession &&
      (blocked || (choice !== 'allow' && choice !== 'unset'))
    ) {
      void persist('clear').catch(() => {});
    }
  }, [choice, blocked, hasSession]);

  const reason = blocked
    ? [
        browserGpc && 'Browser Global Privacy Control',
        browserDnt && 'Browser Do Not Track',
      ]
        .filter(Boolean)
        .join(' and ')
    : error
      ? 'Could not confirm saved preferences'
      : choice === 'deny'
        ? 'Essential only saved in this browser'
        : choice === 'deny-gpc'
          ? 'Global Privacy Control selected for this store'
          : choice === 'deny-dnt'
            ? 'Do Not Track selected for this store'
            : choice === 'deny-both'
              ? 'Both store privacy switches are on'
              : choice === 'invalid'
                ? 'Unrecognized cookie preference'
                : '';

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development' || choice === 'loading') return;
    if (reason || status)
      console.info('[Storefront analytics]', reason || status);
  }, [choice, reason, status]);

  async function save(value: Choice) {
    setPending(true);
    setError(false);
    // Stop collection immediately, even if the network is unavailable.
    if (value !== 'allow') {
      document.cookie =
        preferenceCookie +
        '=' +
        value +
        '; Path=/; SameSite=Lax; Max-Age=15552000' +
        (location.protocol === 'https:' ? '; Secure' : '');
      window.dispatchEvent(new Event('consent-change'));
    }
    try {
      await persist(blocked && value === 'allow' ? 'deny' : value);
      setOpen(false);
    } catch {
      setError(true);
      setOpen(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <OpenSettings.Provider value={() => setOpen(true)}>
      <Consent.Provider value={allowed}>
        {allowed && <AnalyticsTracker report={setStatus} />}
        {children}
        {process.env.NODE_ENV === 'development' &&
          reason &&
          !open &&
          choice !== 'loading' &&
          choice !== 'unset' &&
          choice !== 'invalid' && (
            <button
              type="button"
              data-cookie-controls
              className="fixed bottom-4 right-4 z-40 max-w-[85vw] cursor-pointer rounded-lg border bg-card px-4 py-2 text-left text-xs text-card-foreground shadow-lg"
              onClick={() => setOpen(true)}
            >
              <strong className="block">Analytics off · Manage cookies</strong>
              {reason}
            </button>
          )}
        {choice !== 'loading' &&
          (open ||
            (!dismissed && (choice === 'unset' || choice === 'invalid'))) && (
            <PreferencePanel
              choice={choice === 'invalid' ? 'unset' : choice}
              status={reason ? 'Analytics off. ' + reason + '.' : status}
              detailed={open}
              manage={() => setOpen(true)}
              dismiss={dismiss}
              back={
                !dismissed && (choice === 'unset' || choice === 'invalid')
                  ? () => setOpen(false)
                  : undefined
              }
              pending={pending}
              error={error}
              browserGpc={browserGpc}
              browserDnt={browserDnt}
              save={save}
            />
          )}
      </Consent.Provider>
    </OpenSettings.Provider>
  );
}

export function CookieSettings() {
  const show = useContext(OpenSettings);
  return (
    <button
      type="button"
      data-cookie-controls
      className="cursor-pointer text-sm underline underline-offset-4"
      onClick={show}
    >
      Cookie preferences
    </button>
  );
}

function PreferencePanel({
  choice,
  status,
  detailed,
  manage,
  dismiss,
  back,
  pending,
  error,
  browserGpc,
  browserDnt,
  save,
}: {
  choice: Choice | 'unset';
  status: string;
  detailed: boolean;
  manage: () => void;
  dismiss: () => void;
  back?: () => void;
  pending: boolean;
  error: boolean;
  browserGpc: boolean;
  browserDnt: boolean;
  save: (choice: Choice) => void;
}) {
  const [gpc, setGpc] = useState(
    choice === 'deny-gpc' || choice === 'deny-both',
  );
  const [dnt, setDnt] = useState(
    choice === 'deny-dnt' || choice === 'deny-both',
  );
  const [analytics, setAnalytics] = useState(
    choice === 'unset' || choice === 'allow',
  );
  const blocked = browserGpc || browserDnt;
  const restricted = blocked || gpc || dnt;
  const signals = [
    browserGpc && 'Global Privacy Control',
    browserDnt && 'Do Not Track',
  ]
    .filter(Boolean)
    .join(' and ');

  function toggle(
    label: string,
    help: string,
    checked: boolean,
    locked: boolean,
    change: (value: boolean) => void,
  ) {
    return (
      <label className="flex items-center justify-between gap-4 py-3">
        <span>
          <span className="block font-semibold">{label}</span>
          <span className="text-muted-foreground">{help}</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          className="size-5 shrink-0 accent-primary"
          disabled={pending || locked}
          checked={checked}
          onChange={(event) => change(event.target.checked)}
        />
      </label>
    );
  }

  return (
    <section
      data-cookie-controls
      aria-labelledby="cookie-heading"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[85dvh] max-w-2xl space-y-3 overflow-auto rounded-xl border bg-card p-5 text-sm text-card-foreground shadow-xl"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="cookie-heading" className="text-lg font-semibold">
          {detailed ? 'Manage cookies and privacy' : 'Choose your cookies'}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-mr-2 size-11 shrink-0"
          aria-label="Close cookie banner"
          disabled={pending}
          onClick={dismiss}
        >
          <X className="size-5" aria-hidden="true" />
        </Button>
      </div>
      <p>
        Essential cookies keep your cart, sign-in and checkout working. Optional
        analytics help us understand visits, searches, product views, favorites
        and ad clicks.
      </p>
      {blocked && (
        <p role="status" className="rounded-md bg-muted p-3">
          Your browser sends {signals}. We keep analytics off while that signal
          is active.
        </p>
      )}
      {detailed ? (
        <>
          <p>
            These switches apply only to this store. Either privacy choice turns
            off analytics. Browser signals always take priority.
          </p>
          <div className="divide-y border-y">
            {toggle(
              'Essential cookies',
              'Always on for shopping and security.',
              true,
              true,
              () => {},
            )}
            {toggle(
              'Global Privacy Control',
              browserGpc
                ? 'Enabled by your browser.'
                : 'Apply the same analytics opt-out here as a GPC signal.',
              browserGpc || gpc,
              browserGpc,
              (value) => {
                setGpc(value);
                if (value) setAnalytics(false);
              },
            )}
            {toggle(
              'Do Not Track',
              browserDnt
                ? 'Enabled by your browser.'
                : 'Ask this store to skip activity tracking.',
              browserDnt || dnt,
              browserDnt,
              (value) => {
                setDnt(value);
                if (value) setAnalytics(false);
              },
            )}
            {toggle(
              'Allow analytics',
              restricted
                ? 'Off while a privacy choice is active.'
                : 'Allow a 24-hour analytics cookie and activity measurement.',
              !restricted && analytics,
              restricted,
              setAnalytics,
            )}
          </div>
        </>
      ) : (
        <p>
          {!blocked &&
            (canTrackBrowser()
              ? 'Analytics are on by default.'
              : 'Analytics are off.')}{' '}
          Choose Essential only to turn off analytics or Manage cookies to
          adjust privacy settings.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        We remember your choices for 180 days. Change them anytime under Cookie
        preferences in the footer.
      </p>
      {detailed && process.env.NODE_ENV === 'development' && (
        <p className="rounded-md bg-muted p-3" role="status">
          Local analytics check — {status}
        </p>
      )}
      {error && (
        <p role="alert">
          We couldn’t save your choices. Check your connection and browser
          cookie settings, then retry.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {detailed ? (
          <>
            <Button
              disabled={pending}
              onClick={() =>
                save(preferenceValue(gpc, dnt, !blocked && analytics))
              }
            >
              {pending ? 'Saving…' : 'Save choices'}
            </Button>
            <Button
              variant="outline"
              disabled={pending}
              onClick={back ?? dismiss}
            >
              {back ? 'Back' : 'Cancel'}
            </Button>
          </>
        ) : (
          <>
            <Button disabled={pending} onClick={() => save('deny')}>
              Essential only
            </Button>
            {!blocked && (
              <Button disabled={pending} onClick={() => save('allow')}>
                Allow analytics
              </Button>
            )}
            <Button variant="outline" disabled={pending} onClick={manage}>
              Manage cookies
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
