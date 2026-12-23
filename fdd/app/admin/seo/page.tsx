import { requireAdmin } from '@/lib/auth-guard';
import { getSeoSettings } from '@/lib/seo-settings';
import { siteOrigin } from '@/lib/seo';
import SeoForm from './seo-form';

export const metadata = { title: 'SEO Settings', robots: { index: false } };

export default async function SeoPage() {
  await requireAdmin();
  return (
    <main className="mx-auto max-w-3xl space-y-6">
      <h1 className="h2-bold">SEO Settings</h1>
      {/localhost|127\.0\.0\.1/.test(siteOrigin) && (
        <p role="alert" className="rounded-md border border-amber-500 p-3">
          This site uses a local address. Set NEXT_PUBLIC_SERVER_URL to your
          public HTTPS domain before building for production.
        </p>
      )}
      <SeoForm initial={await getSeoSettings()} origin={siteOrigin} />
      <div className="flex gap-4 underline">
        <a href="/sitemap.xml">View sitemap</a>
        <a href="/robots.txt">View robots.txt</a>
      </div>
    </main>
  );
}
