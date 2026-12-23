import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, MapPin, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PayPalProvider from './paypal-provider';
import SubscriptionSelector from './subscription-selector';
import { productAddonUnitPrices } from '@/lib/advertiser-subscriptions';

export const metadata: Metadata = {
  title: 'Advertise With Us',
  description: 'Advertising placements and introductory monthly packages for Sole Shoe Footwear.',
};

const packages = [
  {
    name: 'Bronze',
    regularPrice: 15,
    price: 5,
    placement: `Footer banner across all pages · 1 banner per active tier · $${productAddonUnitPrices.Bronze} per additional product`,
    dimensions: '728 × 90 px',
    features: ['Footer banner advertisement', `$${productAddonUnitPrices.Bronze} per product slug or URL click-through`, 'Customer Analytics', 'Views and visitors'],
    accent: 'border-amber-600 text-amber-600',
  },
  {
    name: 'Silver',
    regularPrice: 30,
    price: 15,
    placement: `Search page advertisement · 1 banner per active tier · $${productAddonUnitPrices.Silver} per additional product`,
    dimensions: '300 × 250 px',
    features: ['Search page banner advertisement', `$${productAddonUnitPrices.Silver} per product slug or URL click-through`,'Customer Analytics', 'Views and Visitors', 'Top Pages', 'Visited Pages by Users', 'Search Terms'],
    accent: 'border-slate-400 text-slate-500 dark:text-slate-300',
  },
  {
    name: 'Gold',
    regularPrice: 60,
    price: 30,
    placement: `Homepage banner advertisement & Search page left side banner advertisement · 2 banners per active tier · $${productAddonUnitPrices.Gold} per additional product`,
    dimensions: 'Homepage: 970 × 250 px · Search sidebar: 300 × 600 px',
    features: ['1 Homepage Banner',`$${productAddonUnitPrices.Gold} per product slug or URL click-through`,'1 Search Page left side banner','Customer Analytics', 'Views and Visitors', 'Top Pages', 'Visited Pages by Users', 'Search Terms', 'Recent Page visits by session', 'Recent clicks', 'Wishlist activity', 'Orders, coupons and discount points', 'Top Users Reviewing', 'Products with Most Reviews'],
    accent: 'border-yellow-500 text-yellow-600 dark:text-yellow-400',
  },
  {
    name: 'Platinum',
    regularPrice: 100,
    price: 50,
    placement: `Premium homepage, Search page banner and featured product/brand placement · 2 banners per active tier · $${productAddonUnitPrices.Platinum} per additional product`,
    dimensions: '1200 × 300 px',
    features: ['1 Premium Homepage Banner',`$${productAddonUnitPrices.Platinum} per product slug or URL click-through`,'1 Search Page banner','Featured Product/Brand Placement','Customer Analytics', 'Views and Visitors', 'Top Pages', 'Visited Pages by Users', 'Search Terms', 'Recent Page visits by session', 'Recent clicks', 'Wishlist activity', 'Orders, coupons and discount points', 'Top Users Reviewing', 'Products with Most Reviews'],
    accent: 'border-slate-500 text-slate-600 dark:text-slate-200',
  },
  {
    name: 'Diamond',
    regularPrice: 200,
    price: 100,
    placement: `Exclusive homepage and search-page banner sponsorship · 2 banners per active tier · $${productAddonUnitPrices.Diamond} per additional product`,
    dimensions: '1200 × 400 px',
    features: ['1 Homepage Banner',`$${productAddonUnitPrices.Diamond} per product slug or URL click-through`,'1 Search Page banner','Product/Brand Placement','Product/Brand Placement Blog/Slug Page','Customer Analytics', 'Views and Visitors', 'Top Pages', 'Visited Pages by Users', 'Search Terms', 'Recent Page visits by session', 'Recent clicks', 'Wishlist activity', 'Orders, coupons and discount points', 'Top Users Reviewing', 'Products with Most Reviews'],
    accent: 'border-cyan-500 text-cyan-700 dark:text-cyan-300',
  },
] as const;

export default function AdvertisePage() {
  const paypalClientId = process.env.PAYPAL_CLIENT_ID || 'test';
  return (
    <PayPalProvider clientId={paypalClientId}>
      <div className="mx-auto max-w-6xl py-10 sm:py-16">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Sole Shoe Footwear</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-5xl">Founding Advertiser Program</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Six-month grand-opening rates for brands that want to reach shoppers where buying decisions happen.
        </p>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        {packages.map((adPackage, index) => (
          <article
            key={adPackage.name}
            className={`rounded-xl border-2 bg-card p-6 shadow-sm ${adPackage.accent} ${index === packages.length - 1 ? 'lg:col-span-2' : ''}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">{adPackage.name}</h2>
                <p className="mt-1 text-sm text-foreground/70">{adPackage.placement}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground line-through">${adPackage.regularPrice}/month</p>
                <p className="text-2xl font-bold">${adPackage.price}<span className="text-sm font-normal">/month</span></p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 rounded-lg bg-muted/50 p-4 sm:grid-cols-2">
              <p className="flex items-center gap-2 text-sm text-foreground"><MapPin className="size-4" /> {adPackage.placement}</p>
              <p className="flex items-center gap-2 text-sm text-foreground"><Maximize2 className="size-4" /> Recommended: {adPackage.dimensions}</p>
            </div>

            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {adPackage.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
                  <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            <SubscriptionSelector tier={adPackage.name} />
          </article>
        ))}
      </div>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        Upload a banner for each placement included with your active tier from the advertiser dashboard. Uploaded banners are placed in their listed locations; smaller banner dimensions are allowed.
      </p>

      <section className="mt-12 rounded-2xl bg-primary px-6 py-10 text-center text-primary-foreground sm:px-12">
        <h2 className="text-2xl font-bold sm:text-3xl">Ready to advertise with us?</h2>
        <p className="mx-auto mt-3 max-w-2xl text-primary-foreground/80">
          Create an advertiser account to upload and manage the banners included with your active tiers.
        </p>
        <Button className="mt-6" variant="secondary" nativeButton={false} render={<Link href="/advertiser-sign-up" />}>
          Create an advertising account
        </Button>
      </section>
      </div>
    </PayPalProvider>
  );
}
