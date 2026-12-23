import Link from 'next/link';

export const metadata = { title: 'Affiliates' };

export default function AffiliatesPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <h1 className="h1-bold">Affiliates</h1>
      <a
        href="https://www.watchmesparkleandshine.com"
        className="block rounded-xl border bg-card p-5 text-lg font-semibold text-card-foreground underline underline-offset-4 shadow-sm hover:bg-accent"
      >
        Watch Me Sparkle and Shine
      </a>
      <p>
        Everyone is welcome on our Affiliates page. If you’d like to be listed,{' '}
        <Link href="/contact-us" className="font-medium underline underline-offset-4">
          contact us
        </Link>{' '}
        and send us your website link.
      </p>
    </div>
  );
}
