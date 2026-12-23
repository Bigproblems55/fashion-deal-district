'use client';

import Link from 'next/link';
import { useTransition } from 'react';
import { Bell, CheckCheck, PackageCheck, PackageOpen, Percent, ShoppingBag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { deleteReadNotifications, markAllNotificationsRead, markNotificationRead } from '@/lib/actions/notification.actions';

type HeaderNotification = {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

const icons = {
  order: ShoppingBag,
  delivery: PackageCheck,
  restock: PackageOpen,
  price_drop: Percent,
  coupon: Percent,
};

function relativeTime(value: string) {
  const elapsed = Date.now() - new Date(value).getTime();
  const minutes = Math.max(1, Math.floor(elapsed / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : new Date(value).toLocaleDateString();
}

export default function NotificationMenu({ notifications, unreadCount, readCount }: { notifications: HeaderNotification[]; unreadCount: number; readCount: number }) {
  const [pending, startTransition] = useTransition();

  const markOne = (notification: HeaderNotification) => {
    if (notification.readAt) return;
    startTransition(async () => { await markNotificationRead(notification.id); });
  };

  const markAll = () => {
    if (!unreadCount) return;
    startTransition(async () => { await markAllNotificationsRead(); });
  };

  const deleteRead = () => {
    startTransition(async () => {
      const result = await deleteReadNotifications();
      if (!result.success) toast.error(result.message);
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}>
          <Bell className="size-5" />
          {unreadCount > 0 && (
            <span className="absolute right-0.5 top-0.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      } />
      <DropdownMenuContent align="end" className="w-[min(24rem,calc(100vw-1rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <p className="font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">Your newest updates</p>
          </div>
          <div className="flex flex-wrap justify-end">
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={markAll} disabled={pending} className="text-xs">
                <CheckCheck /> Mark all read
              </Button>
            )}
            {readCount > 0 && (
              <Button variant="ghost" size="sm" onClick={deleteRead} disabled={pending} className="text-xs">
                <Trash2 /> Delete read
              </Button>
            )}
          </div>
        </div>
        <div className="max-h-[28rem] overflow-y-auto">
          {!notifications.length ? (
            <div className="px-6 py-10 text-center">
              <Bell className="mx-auto mb-3 size-7 text-muted-foreground" />
              <p className="text-sm font-medium">You’re all caught up</p>
              <p className="mt-1 text-xs text-muted-foreground">Order, product, price, and coupon updates will appear here.</p>
            </div>
          ) : notifications.map((notification) => {
            const Icon = icons[notification.type as keyof typeof icons] ?? Bell;
            const content = (
              <div className={`flex gap-3 border-b px-4 py-3 text-left transition-colors hover:bg-muted/60 ${notification.readAt ? '' : 'bg-primary/5'}`}>
                <span className="mt-0.5 rounded-full bg-muted p-2"><Icon className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start gap-2">
                    <span className="flex-1 text-sm font-semibold normal-case tracking-normal">{notification.title}</span>
                    {!notification.readAt && <span className="mt-1 size-2 rounded-full bg-primary" />}
                  </span>
                  <span className="mt-0.5 block text-xs normal-case leading-relaxed tracking-normal text-muted-foreground">{notification.message}</span>
                  <span className="mt-1 block text-[11px] normal-case tracking-normal text-muted-foreground">{relativeTime(notification.createdAt)}</span>
                </span>
              </div>
            );
            return notification.link ? <Link key={notification.id} href={notification.link} onClick={() => markOne(notification)}>{content}</Link> : <button key={notification.id} className="block w-full" onClick={() => markOne(notification)}>{content}</button>;
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
