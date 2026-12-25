import Link from "next/link";
import {auth } from "@/auth";
import { signOutUser } from "@/lib/actions/user.actions";
import { getUserById } from "@/lib/actions/user.actions";
import { Button } from "@/components/ui/button";
import { DropdownMenu, 
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { UserIcon } from "lucide-react";

const UserButton = async() => {
    const session = await auth();

    if(!session?.user?.id){
        return(
            <Button aria-label="Sign In"nativeButton={false} render={
                <Link href='/sign-in'>
                <UserIcon /> Sign In
            </Link>
            }>
                
            </Button>
            
        );
    }
    let user: Awaited<ReturnType<typeof getUserById>> | null = null;
    if (session.user.role !== 'admin') {
      try {
          user = await getUserById(session.user.id);
      } catch (error) {
          const message = error instanceof Error ? error.message : 'User lookup failed';
          console.warn(`Unable to load optional header user details: ${message}`);
      }
    }
    const displayName = user?.name || session.user.name || 'User';
    const displayEmail = user?.email || session.user.email || '';
    const firstInitial = displayName.charAt(0).toUpperCase() || 'U';
    return <div className="flex gap-2 items-center">
        <Link
            href="/user/profile"
            className="whitespace-nowrap text-xs font-semibold text-muted-foreground hover:text-foreground"
            aria-label={`${user?.rewardPoints ?? 0} discount points. View profile.`}
        >
            {user?.rewardPoints ?? 0} pts
        </Link>
        <DropdownMenu>
            <DropdownMenuTrigger render={
                <Button aria-label={`${firstInitial}`} variant='ghost' className='relative w-8 h-8 
                    rounded-full ml-2 flex items-center justify-center bg-gray-200'>
                        {firstInitial}
                </Button>
            }>

            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-64 max-w-[calc(100vw-2rem)]">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>
                        <div className="w-56 max-w-[calc(100vw-4rem)] overflow-x-auto">
                          <div className="flex w-max min-w-full flex-col space-y-1">
                            <div className="whitespace-nowrap text-sm font-medium leading-none">
                                {displayName}
                            </div>
                            <div className="whitespace-nowrap text-sm text-muted-foreground leading-none">
                                {displayEmail}
                            </div>
                          </div>
                        </div>
                    </DropdownMenuLabel>
                    <DropdownMenuItem>
                        <Link href='/user/profile' className='w-full'>User Profile</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                        <Link href='/user/orders' className='w-full'>Order History</Link>
                    </DropdownMenuItem>
                    {(user?.showWishlist ?? true) && (
                    <DropdownMenuItem>
                        <Link href='/user/wishlist' className='block w-full aspect-[4/1] bg-contain bg-center bg-no-repeat bg-[url(/images/favorites.webp)]'><span className='sr-only'>Wishlist</span></Link>
                    </DropdownMenuItem>
                    )}
                    {session.user.role !== 'admin' && (
                    <DropdownMenuItem>
                        <Link href='/user/tickets' className='w-full'>Support Tickets</Link>
                    </DropdownMenuItem>
                    )}
                    {session?.user?.role === 'admin' && (
                    <DropdownMenuItem>
                        <Link href='/admin/overview' className="w-full">
                        Admin
                        </Link>
                    </DropdownMenuItem>
                    )}
                    {session.user.role === 'useradvertiser' && (
                    <DropdownMenuItem>
                        <Link href='/advertiser' className="w-full">
                        Ads Board
                        </Link>
                    </DropdownMenuItem>
                    )}
                    <DropdownMenuItem className='p-0 mb-1'>
                        <form action={signOutUser} className="w-full" >
                            <Button
                                aria-label="Sign Out"
                                nativeButton={true}
                                type="submit"
                                className="w-full py-4 px-2 h-4 justify-start"
                                variant="ghost"
                            >
                                Sign Out
                            </Button>
                        </form>
                    </DropdownMenuItem>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    </div>;
}
 
export default UserButton;
