import StoreBrand from './store-brand';
import Link from 'next/link';
import { SearchIcon } from 'lucide-react';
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
    <div className="sole-brand-wrap">
      <Link href="/" aria-label="Sole Shoe Footwear home">
        <StoreBrand />
      </Link>
      <span className="sole-order-count" aria-label={`${completedOrderCount} completed orders with tracking`} title="Completed orders with tracking">
        <strong>{completedOrderCount}</strong>
        <small>Complete Orders</small>
      </span>
    </div>
    <nav aria-label="Shop footwear" className="sole-links">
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
      <Menu />
    </div>
  </header>;
}
