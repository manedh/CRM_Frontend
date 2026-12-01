import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
} from 'lucide-react';

import { Skeleton } from './Loader';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { toggleSelectedId, toggleVisibleSelection } from '../../utils/toggleVisibleSelection';
import { useI18n } from '../../i18n/I18nContext';

function SortIcon({ field, sort }) {
  const [currentField, direction] = (sort || '').split(',');

  if (currentField !== field) {
    return (
      <ArrowUpDown
        size={12}
        style={{ opacity: 0.4 }}
      />
    );
  }

  return direction === 'asc'
    ? <ArrowUp size={12} />
    : <ArrowDown size={12} />;
}

export function DataTable({
  columns = [],
  rows = [],
  rowKey = 'id',
  loading = false,
  error,
  onRetry,
  sort,
  onSort,
  selectable = false,
  selected = [],
  onSelect,
  onRowClick,
  rowClassName,
  empty,
}) {
  const { t } = useI18n();
  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        onRetry={onRetry}
      />
    );
  }

  // Loading state
  if (loading) {
    return (
      <Skeleton
        rows={8}
        cols={Math.min(columns.length, 6)}
      />
    );
  }

  // Empty state
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      empty || (
        <EmptyState
          title="No records found"
          message="Try adjusting your search or filters."
        />
      )
    );
  }

  const safeSelected = Array.isArray(selected)
    ? selected
    : [];

  const allSelected =
    selectable &&
    rows.length > 0 &&
    rows.every((row) =>
      safeSelected.includes(row[rowKey])
    );

  const toggleAll = () => {
    if (!onSelect) return;
    onSelect(toggleVisibleSelection(safeSelected, rows.map((row) => row[rowKey]), allSelected));
  };

  const toggleRow = (id) => {
    if (!onSelect) return;

    onSelect(toggleSelectedId(safeSelected, id));
  };

  const sortIt = (field) => {
    if (!onSort) return;

    const [currentField, direction] = (sort || '').split(',');

    const nextDirection =
      currentField === field && direction === 'asc'
        ? 'desc'
        : 'asc';

    onSort(`${field},${nextDirection}`);
  };

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {selectable && (
              <th>
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select current page rows"
                />
              </th>
            )}

            {columns.map((column) => {
              const sortField =
                column.sortKey || column.key;

              return (
                <th
                  key={column.key}
                  className={
                    column.sortable && onSort
                      ? 'sortable'
                      : ''
                  }
                  onClick={() => {
                    if (column.sortable && onSort) {
                      sortIt(sortField);
                    }
                  }}
                >
                  <span
                    className="row"
                    style={{ gap: 4 }}
                  >
                    {t(column.header)}

                    {column.sortable && onSort && (
                      <SortIcon
                        field={sortField}
                        sort={sort}
                      />
                    )}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => {
            const id = row[rowKey];

            return (
              <tr
                key={id}
                className={[
                  onRowClick ? 'clickable' : '',
                  safeSelected.includes(id)
                    ? 'selected'
                    : '',
                  rowClassName?.(row) || '',
                ].filter(Boolean).join(' ')}
                onClick={() => onRowClick?.(row)}
              >
                {selectable && (
                  <td
                    onClick={(event) =>
                      event.stopPropagation()
                    }
                  >
                    <input
                      type="checkbox"
                      checked={safeSelected.includes(id)}
                      onChange={() => toggleRow(id)}
                      aria-label={`Select row ${id}`}
                    />
                  </td>
                )}

                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={column.wrap ? 'wrap' : ''}
                  >
                    {column.render
                      ? column.render(row)
                      : row[column.key] ?? '—'}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
