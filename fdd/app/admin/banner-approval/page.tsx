import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import BannerReviewList from './banner-review-list';
import SponsoredProductReviewList from './sponsored-product-review-list';
import DiamondProductReviewList from './diamond-product-review-list';
import ProductAddonReviewList from './product-addon-review-list';

export const metadata: Metadata = { title: 'Banner Approval' };
export const dynamic = 'force-dynamic';

export default async function BannerApprovalPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in?callbackUrl=/admin/banner-approval');
  if (session.user.role !== 'admin') redirect('/unauthorized');

  const [campaigns, products, diamondProducts, addonProducts] = await Promise.all([
    prisma.advertiserCampaign.findMany({ where: { status: 'pending' }, orderBy: { updatedAt: 'asc' }, include: { user: { select: { username: true, name: true, company: true, email: true } } } }),
    prisma.sponsoredProduct.findMany({ where: { status: 'pending' }, orderBy: { updatedAt: 'asc' }, include: { user: { select: { username: true, name: true, company: true, email: true } } } }),
    prisma.diamondProductSubmission.findMany({ where: { status: 'pending' }, orderBy: { updatedAt: 'asc' }, include: { user: { select: { username: true, name: true, company: true, email: true } } } }),
    prisma.advertiserProductAddonSubmission.findMany({ where: { status: 'pending' }, orderBy: { updatedAt: 'asc' }, include: { user: { select: { username: true, name: true, company: true, email: true } } } }),
  ]);

  const submissions = campaigns.map((campaign) => ({
    id: campaign.id,
    tier: campaign.tier,
    placement: campaign.placement,
    imageUrl: campaign.imageUrl,
    width: campaign.width,
    height: campaign.height,
    targetUrl: campaign.targetUrl,
    advertiserName: campaign.user.username || campaign.user.company || campaign.user.name || campaign.user.email,
  }));
  const productSubmissions = products.map((product) => ({
    id: product.id,
    productName: product.productName,
    imageUrl: product.imageUrl,
    targetUrl: product.targetUrl,
    frame: product.frame,
    advertiserName: product.user.username || product.user.company || product.user.name || product.user.email,
  }));

  return <div className="space-y-6">
    <div><h1 className="text-3xl font-bold">Advertising Approval</h1><p className="mt-1 text-muted-foreground">Review advertiser banners and sponsored products before they appear on the site.</p></div>
    <section className="space-y-4"><h2 className="text-2xl font-semibold">Banner submissions</h2><BannerReviewList submissions={submissions} /></section>
    <section className="space-y-4"><h2 className="text-2xl font-semibold">Sponsored product submissions</h2><SponsoredProductReviewList submissions={productSubmissions} /></section>
    <section className="space-y-4"><h2 className="text-2xl font-semibold">Diamond product slug submissions</h2><DiamondProductReviewList items={diamondProducts.map((product)=>({ id:product.id, productName:product.productName, requestedSlug:product.requestedSlug, imageUrl:product.imageUrl, price:Number(product.price), inventory:product.inventory, shippingFee:Number(product.shippingFee), description:product.description, frame:product.frame, specifications:product.specifications, advertiserName:product.user.username||product.user.company||product.user.name||product.user.email }))} /></section>
    <section className="space-y-4"><h2 className="text-2xl font-semibold">Paid product add-on submissions</h2><ProductAddonReviewList items={addonProducts.map((product) => ({ id: product.id, tier: product.tier, type: product.type, productName: product.productName, imageUrl: product.imageUrl, targetUrl: product.targetUrl, requestedSlug: product.requestedSlug, price: product.price === null ? null : Number(product.price), inventory: product.inventory, shippingFee: product.shippingFee === null ? null : Number(product.shippingFee), description: product.description, specifications: product.specifications, frame: product.frame, advertiserName: product.user.username || product.user.company || product.user.name || product.user.email }))} /></section>
  </div>;
}
