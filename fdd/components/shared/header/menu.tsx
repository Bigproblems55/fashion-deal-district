import { EllipsisVertical, ShoppingCart } from 'lucide-react';
import ModeToggle from './mode-toggle';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import Link from 'next/link';
import UserButton from './user-button';
import NotificationCenter from './notification-center';


const Menu = () => {
  return (
    <div className="flex justify-end gap-3 ">
        <nav className="hidden md:flex w-full max-w-xs gap-1"> 
            <ModeToggle />
                <NotificationCenter />
                <Button aria-label="Cart"
                nativeButton={false}
                    variant="ghost"
                    size="lg"
                    render={<Link href="/cart" aria-label="Shopping cart" />}
                    >
                    <ShoppingCart /> Cart
                </Button>
                <UserButton />
        </nav>
        <nav className='md:hidden'>
            <Sheet>
                <SheetTrigger className="align-middle">
                    <EllipsisVertical />
                </SheetTrigger>
                <SheetContent className="flex flex-col items-start">
                    <SheetTitle>Menu</SheetTitle>
                    <ModeToggle />
                    <NotificationCenter />
                    <Button aria-label="Cart" nativeButton={false} variant="ghost" size="lg" 
                    render={<Link href="/cart" aria-label="Shopping cart" />} >
                        <ShoppingCart /> Cart
                    </Button>
                    <UserButton />
                    <SheetDescription></SheetDescription>    
                </SheetContent>
            </Sheet>
        </nav>
    </div>
  );
}

export default Menu;
