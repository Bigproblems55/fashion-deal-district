import { wooProducts } from '@/lib/supplier-checkout';
import { prisma } from '@/db/prisma';
import { revalidatePath } from 'next/cache';
import ProductForm from '@/components/admin/product-form';
import { getProductById } from '@/lib/actions/product.actions';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth-guard';
import { eproloRates, eproloVariants } from '@/lib/eprolo-shipping';
import { shippingCountries } from '@/lib/shipping-countries';
import { rateLabel, type ShippingRate } from '@/lib/shipping-rates';

export const metadata: Metadata = {
  title: 'Update Product',
};

const AdminProductUpdatePage = async (props: {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{ variation?: string; country?: string; quantity?: string }>;
}) => {
  await requireAdmin();

  const { id } = await props.params;

  const product = await getProductById(id);

  if (!product) return notFound();

  const query = await props.searchParams;
  const country = query.country ?? 'US';
  const quantity = Number(query.quantity ?? 1);
  const ep = product.eprolo ? await prisma.product.findUnique({ where:{id}, select:{variants:true} }) : null;
  const options = eproloVariants(ep?.variants);
  let rates: ShippingRate[] = [];
  let quoteError = false;
  if (ep && query.variation) {
    try {
      if (!Number.isSafeInteger(quantity) || quantity < 1 || !shippingCountries.some(c => c.code === country))
        throw Error('Invalid quote request');
      rates = await eproloRates(ep.variants, query.variation, country, quantity);
    } catch {
      quoteError = true;
    }
  }
  const [source] = await wooProducts([id]);
  async function saveSource(form: FormData) {
    "use server";
    await requireAdmin();
    if (product?.eprolo) throw Error("This product is supplied by EPROLO.");
    if (form.get("channel") === "cj") {
      await prisma.$executeRaw`DELETE FROM "WooProduct" WHERE "productId" = ${id}::uuid`;
    } else {
      const shop = String(form.get("shop") ?? "").trim();
      const charge = String(form.get("shipping") ?? "");
      if (!shop || shop.length > 100 || !/^\d{1,5}(\.\d{1,2})?$/.test(charge)) throw Error("Enter a supplier name and valid shipping fee.");
      const cents = Math.round(Number(charge) * 100);
      await prisma.$executeRaw`INSERT INTO "WooProduct" ("productId", shop, "shippingCents") VALUES (${id}::uuid, ${shop}, ${cents}) ON CONFLICT ("productId") DO UPDATE SET shop = excluded.shop, "shippingCents" = excluded."shippingCents"`;
    }
    revalidatePath("/admin/products/" + id);
  }
  return (
    <div className='space-y-8 max-w-5xl mx-auto'>
      <h1 className='h2-bold'>Update Product</h1>
      <div className='rounded-md border p-4'>
        <span className='text-sm text-muted-foreground'>Supplier SKU</span>
        <p className='font-mono'>{product.supplierSku || 'Not available'}</p>
        {!product.eprolo && <><span className='mt-3 block text-sm text-muted-foreground'>CJ ID</span>
        <p className='font-mono'>{product.cjId || 'Not available'}</p></>}
      </div>

      {product.eprolo ? <p>Supplier: EPROLO</p> : <form action={saveSource} className="grid gap-3 rounded-md border p-4">
        <label>Supplier checkout <select name="channel" defaultValue={source ? 'woo' : 'cj'}><option value="cj">CJdropshipping API</option><option value="woo">WooCommerce (simulated)</option></select></label>
        <label>WooCommerce supplier <input name="shop" maxLength={100} placeholder="DropCommerce" defaultValue={source?.shop} /></label>
        <label>Test shipping per cart line (USD) <input name="shipping" type="number" min="0" max="99999.99" step="0.01" defaultValue={(source?.shippingCents ?? 0) / 100} /></label>
        <button type="submit">Save supplier settings</button>
      </form>}
      {ep && <section className="space-y-3 rounded-md border p-4">
        <h2 className="font-semibold">EPROLO shipping estimate</h2>
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label>Variation <select required name="variation" defaultValue={query.variation}>
            {options.map(v => <option key={v.id} value={v.title}>{v.title}</option>)}
          </select></label>
          <label>Deliver to <select name="country" defaultValue={country}>
            {shippingCountries.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select></label>
          <label>Quantity <input className="w-16" type="number" name="quantity" min="1" required defaultValue={quantity || 1} /></label>
          <button className="underline">Get shipping rates</button>
        </form>
        {quoteError && <p role="alert">No quote available. Check the variation, quantity and destination or try again.</p>}
        {!!rates.length && <ul>{rates.map(rate => <li key={rate.method}>{rateLabel(rate)}</li>)}</ul>}
      </section>}
      <ProductForm type='Update' product={product} productId={product.id} />
    </div>
  );
};

export default AdminProductUpdatePage;
