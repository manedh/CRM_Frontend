import c,{unwrap} from './axiosClient';

const normalize = (notification) => ({
  ...notification,
  type: notification.type ?? notification.notificationType ?? 'Notification',
  referenceType: notification.referenceType?.startsWith('FOLLOW_UP@') ? 'FOLLOW_UP' : notification.referenceType,
  read: notification.read ?? Boolean(notification.readAt),
});

export const notificationApi={
  list:()=>unwrap(c.get('/notifications')).then(items=>items.map(normalize)),
  unreadCount:()=>unwrap(c.get('/notifications/unread-count')),
  markRead:id=>unwrap(c.put(`/notifications/${id}/read`)).then(normalize),
  markAllRead:()=>unwrap(c.patch('/notifications/read-all')),
  dismiss:id=>unwrap(c.patch(`/notifications/${id}/dismiss`)).then(normalize),
  dismissAll:()=>unwrap(c.patch('/notifications/dismiss-all')),
};
