import StoreBrand from './store-brand';
import Link from 'next/link';
import { Heart, SearchIcon } from 'lucide-react';
import Menu from './menu';
import CategoryDrawer from './category-drawer';
import Search from './search';
import { prisma } from '@/db/prisma';

export default async function Header() {
  const completedOrderCount = await prisma.order.count({
    where: {
      isPaid: true,
      shipmentTracking: { not: null },
      delayRefundedAt: null,
    },
  });

  return <header className="sole-header">
    <span className="sole-order-count" aria-label={`${completedOrderCount} completed orders with tracking`} title="Completed orders with tracking">
      <strong>{completedOrderCount}</strong>
      <small>Completed orders</small>
    </span>
    <div className="sole-brand-wrap">
      <Link href="/" aria-label="Fashion Deal District home">
        <StoreBrand />
      </Link>
    </div>
    <nav aria-label="Shop categories" className="sole-links">
      {['Men', 'Women', 'Kids'].map(label =>
        <Link key={label} href={`/search?gender=${label}`}>{label}</Link>
      )}
      <Link href="/#new-arrivals">New</Link>
    </nav>
    <div className="sole-tools">
      <CategoryDrawer />
      <details>
        <summary aria-label="Search products"><SearchIcon size={20} /></summary>
        <div className="sole-search"><Search /></div>
      </details>
      <Link href="/user/wishlist" aria-label="Favorites"><Heart size={21} /></Link>
      <Menu />
    </div>
  </header>;
}
