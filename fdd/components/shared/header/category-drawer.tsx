import Link from 'next/link';
import { MenuIcon } from 'lucide-react';

import { Button, buttonVariants } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { getAllCategories } from '@/lib/actions/product.actions';

const CategoryDrawer = async () => {
  const categories = await getAllCategories();

  return (
    <Sheet>
      <SheetTrigger
        aria-label="Browse product categories"
        render={<Button variant="outline" size="icon" />}
      >
        <MenuIcon />
      </SheetTrigger>
      <SheetContent side="left" className="max-w-sm overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Select a category</SheetTitle>
          <SheetDescription>Browse products by category.</SheetDescription>
          <div className="mt-4 space-y-1">
            {categories.map((category) => (
              <SheetClose
                key={category.category}
                nativeButton={false}
                render={
                  <Link
                    className={buttonVariants({
                      variant: 'ghost',
                      className: 'w-full justify-start',
                    })}
                    href={`/search?category=${encodeURIComponent(category.category)}`}
                  >
                    {category.category} ({category._count})
                  </Link>
                }
              />
            ))}
          </div>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  );
};

export default CategoryDrawer;
