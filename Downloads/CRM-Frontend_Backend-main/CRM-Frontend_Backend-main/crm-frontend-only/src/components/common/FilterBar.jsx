import { X } from 'lucide-react';
import { Select } from './Select';
import { SearchInput } from './SearchInput';
import { Button } from './Button';
import { useI18n } from '../../i18n/I18nContext';

export function FilterBar({
  search,
  searchPlaceholder,
  filters = [],
  values = {},
  onChange,
  onReset,
  children
}) {
  const { t } = useI18n();

  const active =
    filters.some(
      (f) => values[f.key]
    ) || Boolean(values.search);


  return (
    <div className="filter-bar">

      {search && (
        <SearchInput
          value={
            typeof values.search === 'string'
              ? values.search
              : ''
          }

          onChange={(value) => {
            onChange({
              search: value
            });
          }}

          placeholder={
            searchPlaceholder ||
            'Search...'
          }
        />
      )}


      {filters.map((f) => (

        f.type === 'date' ? (

          <input
            key={f.key}
            type="date"
            className="input"
            title={t(f.label)}
            value={
              values[f.key] || ''
            }
            onChange={(e) =>
              onChange({
                [f.key]: e.target.value
              })
            }
          />

        ) : (

          <Select
            key={f.key}
            placeholder={f.label}
            options={
              f.options || []
            }
            value={
              values[f.key] || ''
            }
            onChange={(e) =>
              onChange({
                [f.key]: e.target.value
              })
            }
          />

        )

      ))}


      {children}


      {active && onReset && (

        <Button
          variant="ghost"
          size="sm"
          icon={X}
          onClick={onReset}
        >
          Clear
        </Button>

      )}

    </div>
  );
}
