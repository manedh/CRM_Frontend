import { formatDateTime } from '../../utils/formatDate';
import { EmptyState } from './EmptyState';

export function ActivityTimeline({ events = [] }) {
  if (!events.length) return <EmptyState title="No activity yet" />;

  return (
    <ul className="timeline">
      {events.map((event) => {
        const actorName = event.actor?.name || (typeof event.actor === 'string' ? event.actor : null);
        return (
          <li key={event.id}>
            <div className="row between wrap">
              <span className="cell-strong">{event.action?.replaceAll('_', ' ')}</span>
              <span className="timeline-meta">{formatDateTime(event.timestamp)}</span>
            </div>
            <div style={{ margin: '3px 0' }}>{event.description}</div>
            <div className="timeline-meta">
              {actorName && <span>by {actorName}</span>}
              {event.entityType && <span>{actorName ? ' · ' : ''}{event.entityType} {event.entityId ? `#${event.entityId}` : ''}</span>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
