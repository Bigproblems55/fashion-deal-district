import Header from '@/components/shared/header';
import Footer from '@/components/footer';
import { CookieProvider } from '@/components/cookie-preferences';
import { headers, cookies } from 'next/headers';
import { analyticsCookie } from '@/lib/analytics-consent';
export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const requestHeaders = await headers();
  return (
    <CookieProvider
      gpc={requestHeaders.get('sec-gpc') === '1'}
      dnt={requestHeaders.get('dnt') === '1'}
      hasSession={(await cookies()).has(analyticsCookie)}
    >
      <div className="flex h-screen flex-col">
        <Header />
        <main className="flex-1 wrapper">{children}</main>
        <Footer />
      </div>
    </CookieProvider>
  );
}
