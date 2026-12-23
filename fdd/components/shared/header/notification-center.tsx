import { getMyNotifications } from '@/lib/actions/notification.actions';
import NotificationMenu from './notification-menu';

export default async function NotificationCenter() {
  let result: Awaited<ReturnType<typeof getMyNotifications>>;
  try {
    result = await getMyNotifications();
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'unavailable';
    console.warn(`Header notifications temporarily unavailable (${code}).`);
    return null;
  }
  const { signedIn, notifications, unreadCount, readCount } = result;
  if (!signedIn) return null;
  return (
    <NotificationMenu
      unreadCount={unreadCount}
      readCount={readCount}
      notifications={notifications.map((notification) => ({
        ...notification,
        createdAt: notification.createdAt.toISOString(),
        readAt: notification.readAt?.toISOString() ?? null,
      }))}
    />
  );
}
