'use client'
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import React from "react";

const links = [
    {
        title: 'Profile',
        href: '/user/profile'
    },
    {
        title: 'Orders',
        href: '/user/orders'
    },
    {
        title: 'Codes',
        href: '/user/codes'
    },
    {
        title: 'Support Tickets',
        href: '/user/tickets'
    },
];

const MainNav = ({ className, ...props }: React.HTMLAttributes<HTMLElement>) => {
    const pathname = usePathname();
    const accountLink = ({ title, href }: { title: string; href: string }) => (
        <Link
            key={href}
            href={href}
            aria-current={pathname === href ? 'page' : undefined}
            className="rounded-md px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground sm:px-3"
        >
            {title}
        </Link>
    );

    return (
        <nav aria-label="Account" className={cn('flex flex-wrap items-center gap-2', className)} {...props}>
            <Card className="flex-row flex-wrap justify-center gap-1 rounded-lg border p-1">
                {links.map(accountLink)}
            </Card>
        </nav>
    );
};

export default MainNav;
