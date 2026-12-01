import {useI18n} from '../../i18n/I18nContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { notificationApi } from '../../api/notificationApi';
import { queryKeys } from '../../constants/queryKeys';
import { formatDateTime } from '../../utils/formatDate';
import { useAuth } from '../../hooks/useAuth';
import { entityRoute, ROUTES } from '../../constants/routes';

export default function NotificationsPage() {
  const {t}=useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const queryKey = [...queryKeys.notifications.list({}), user?.id];
  const q = useQuery({
    queryKey,
    queryFn: notificationApi.list,
    enabled: Boolean(user?.id),
    refetchInterval: 30000,
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.notifications.all });
  const read = useMutation({ mutationFn: notificationApi.markRead, onSuccess: invalidate });
  const readAll = useMutation({ mutationFn: notificationApi.markAllRead, onSuccess: invalidate });
  const dismiss = useMutation({
    mutationFn: notificationApi.dismiss,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey });
      const previous = qc.getQueryData(queryKey);
      qc.setQueryData(queryKey, (items = []) => items.filter((item) => item.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => qc.setQueryData(queryKey, context?.previous),
    onSettled: invalidate,
  });
  const dismissAll = useMutation({
    mutationFn: notificationApi.dismissAll,
    onMutate: async () => {
      await qc.cancelQueries({ queryKey });
      const previous = qc.getQueryData(queryKey);
      qc.setQueryData(queryKey, []);
      return { previous };
    },
    onError: (_error, _variables, context) => qc.setQueryData(queryKey, context?.previous),
    onSettled: invalidate,
  });

  const openNotification = (item) => {
    navigate(entityRoute(item.referenceType, item.referenceId) || ROUTES.NOTIFICATIONS);
  };

  return <>
    <PageHeader title="Notifications" subtitle="Assignments, follow-ups and application alerts">
      {q.data?.some((item) => !item.read) && <Button variant="secondary" disabled={readAll.isPending} onClick={() => readAll.mutate()}>Mark all read</Button>}
      {q.data?.length > 0 && <Button variant="secondary" disabled={dismissAll.isPending} onClick={() => dismissAll.mutate()}>Clear All</Button>}
    </PageHeader>
    <div className="card">
      {q.isLoading ? <div className="state">Loading notifications…</div>
        : q.isError ? <div className="state error">{q.error.message || 'Could not load notifications.'}</div>
          : !q.data?.length ? <div className="state">{t('No notifications yet.')}</div>
            : q.data.map((item) => <div key={item.id} className={`notif ${!item.read ? 'unread' : ''}`}>
              <button type="button" className="notif-content" style={{ display: 'flex', flex: 1, flexDirection: 'column', alignItems: 'flex-start', gap: 4, textAlign: 'left', background: 'transparent', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }} onClick={() => openNotification(item)}>
                <span className="notif-title">{item.title || item.type.replaceAll('_', ' ')}</span>
                <span>{item.message}</span>
                <span className="cell-sub">{formatDateTime(item.createdAt)}</span>
              </button>
              {!item.read && <Button variant="secondary" disabled={read.isPending} onClick={() => read.mutate(item.id)}>Mark as Read</Button>}
              <Button variant="secondary" disabled={dismiss.isPending} onClick={() => dismiss.mutate(item.id)}>Dismiss</Button>
            </div>)}
    </div>
  </>;
}
