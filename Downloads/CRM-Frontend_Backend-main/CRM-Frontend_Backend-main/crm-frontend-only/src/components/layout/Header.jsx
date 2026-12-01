import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, LogOut, Menu, User, ChevronDown, X } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GlobalSearch } from './GlobalSearch';
import { useAuth } from '../../hooks/useAuth';
import { notificationApi } from '../../api/notificationApi';
import { queryKeys } from '../../constants/queryKeys';
import { ROLE_LABELS } from '../../constants/roles';
import { ROUTES } from '../../constants/routes';
import { entityRoute } from '../../constants/routes';
import { useToast } from '../../hooks/useToast';
import { AppearanceControls } from '../common/AppearanceControls';
import { useI18n } from '../../i18n/I18nContext';

const initials = (n = '') => n.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

export function Header({ onMenu }) {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const affiliation = user?.team || user?.department;
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [menu, setMenu] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const menuRef = useRef(null);
  const { data: notifications = [] } = useQuery({
    queryKey: [...queryKeys.notifications.list({}), user?.id],
    queryFn: notificationApi.list,
    enabled: Boolean(user?.id),
    refetchInterval: 30000,
    refetchIntervalInBackground: true,
  });
  const unread = notifications.filter((item) => !item.read).length;
  const notificationKey = [...queryKeys.notifications.list({}), user?.id];
  const refreshNotifications = async () => {
    await queryClient.invalidateQueries({ queryKey: notificationKey });
    await queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
  };
  const dismissAll = useMutation({
    mutationFn: notificationApi.dismissAll,
    onSuccess: refreshNotifications,
    onError: (error) => toast.error(error.message || 'Could not dismiss notifications.'),
  });
  const dismissOne = useMutation({
    mutationFn: notificationApi.dismiss,
    onSuccess: refreshNotifications,
    onError: (error) => toast.error(error.message || 'Could not dismiss this notification.'),
  });
  const markRead = useMutation({
    mutationFn: notificationApi.markRead,
    onSuccess: refreshNotifications,
    onError: (error) => toast.error(error.message || 'Could not mark this notification as read.'),
  });
  const openNotification = (item) => {
    setNotificationsOpen(false);
    navigate(entityRoute(item.referenceType, item.referenceId) || ROUTES.NOTIFICATIONS);
  };

  // Close the menu when clicking outside or pressing Esc. (The old onBlur timer could close the
  // menu before the "My profile" click landed, so the profile page sometimes did not open.)
  useEffect(() => {
    if (!menu) return undefined;
    const onDown = (e) => { if (!menuRef.current?.contains(e.target)) setMenu(false); };
    const onKey = (e) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menu]);

  return (
    <header className="header">
      <button className="icon-btn mobile-only" onClick={onMenu}><Menu size={18} /></button>
      <GlobalSearch />
      <div className="header-spacer" />
      <AppearanceControls />
      <div className="notification-anchor">
        <button type="button" className="icon-btn" aria-label={t('Notifications')} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}>
          <Bell size={18} />
          {unread > 0 && <span className="count-dot">{unread > 99 ? '99+' : unread}</span>}
        </button>
        {notificationsOpen && <>
          <button type="button" className="notification-backdrop" aria-label={t('Close notifications')} onClick={() => setNotificationsOpen(false)} />
          <section className="notification-panel" aria-label={t('Notifications')} role="dialog">
            <header className="notification-panel-head">
              <div><strong>{t('Notifications')}</strong><span>{t('{active} active \u00b7 {unread} unread',{active:notifications.length,unread})}</span></div>
              <div className="notification-panel-head-actions">
                {notifications.length > 0 && <button type="button" className="notification-clear-all" disabled={dismissAll.isPending} onClick={() => dismissAll.mutate()}>{t('Clear All')}</button>}
                <button type="button" className="icon-btn notification-close" aria-label={t('Close notification panel')} title="Close" onClick={() => setNotificationsOpen(false)}><X size={19} /></button>
              </div>
            </header>
            <div className="notification-panel-list">
              {notifications.length === 0 ? <div className="notification-empty">{t("You're all caught up.")}</div> : notifications.map((item) => (
                <article className={`notification-row${item.read ? '' : ' unread'}`} key={item.id}>
                  <button type="button" className="notification-open" onClick={() => openNotification(item)}>
                    <strong>{item.title || item.type}</strong><span>{item.message}</span><small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</small>
                  </button>
                  <div className="notification-row-actions">
                    {!item.read && <button type="button" className="notification-action" disabled={markRead.isPending} onClick={() => markRead.mutate(item.id)}>{t('Mark as Read')}</button>}
                    <button type="button" className="notification-action dismiss" disabled={dismissOne.isPending} onClick={() => dismissOne.mutate(item.id)}>{t('Dismiss')}</button>
                  </div>
                </article>
              ))}
            </div>
            <Link className="notification-panel-footer" to={ROUTES.NOTIFICATIONS} onClick={() => setNotificationsOpen(false)}>{t('Open notification center')}</Link>
          </section>
        </>}
      </div>
      <div style={{ position: 'relative' }} ref={menuRef}>
        <button className="user-chip" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}>
          <span className="avatar">{initials(user?.name)}</span>
          <span className="user-meta">
            <div className="cell-strong" style={{ fontSize: 13 }}>{user?.name}</div>
            <div className="cell-sub">{t(ROLE_LABELS[user?.role])}{affiliation ? <>{' \u00b7 '}{affiliation}</> : null}</div>
          </span>
          <ChevronDown size={14} className="user-meta" />
        </button>
        {menu && (
          <div className="dropdown" role="menu">
            <div style={{ padding: '8px 10px' }}>
              <div className="cell-strong">{user?.name}</div>
              <div className="cell-sub">{user?.email}</div>
            </div>
            <Link className="dropdown-item" to={ROUTES.PROFILE} onClick={() => setMenu(false)}><User size={15} />{t('Profile')}</Link>
            <button className="dropdown-item" onClick={() => { setMenu(false); logout(); }}><LogOut size={15} />{t('Logout')}</button>
          </div>
        )}
      </div>
    </header>
  );
}
