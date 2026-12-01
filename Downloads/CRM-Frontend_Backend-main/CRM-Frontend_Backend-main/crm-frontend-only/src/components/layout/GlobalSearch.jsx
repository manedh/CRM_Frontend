import {useI18n} from '../../i18n/I18nContext';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { searchApi } from '../../api/masterDataApi';
import { queryKeys } from '../../constants/queryKeys';
import { entityRoute } from '../../constants/routes';
import { useDebounce } from '../../hooks/useDebounce';

export function GlobalSearch() {
  const {t}=useI18n();
  const [queryText, setQueryText] = useState('');
  const [open, setOpen] = useState(false);
  const term = useDebounce(queryText.trim());
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: queryKeys.search(term),
    queryFn: () => searchApi.global(term),
    enabled: term.length >= 2,
  });
  const results = query.data || [];

  return (
    <div className="global-search" onBlur={() => setTimeout(() => setOpen(false), 150)}>
      <div className="search-input">
        <Search size={15} />
        <input
          className="input"
          value={queryText}
          onFocus={() => setOpen(true)}
          onChange={(event) => { setQueryText(event.target.value); setOpen(true); }}
          placeholder={t('Search leads and customers')}
        />
      </div>
      {open && term.length >= 2 && (
        <div className="dropdown search-results">
          {query.isFetching && <div className="dropdown-item muted">Searching...</div>}
          {query.isError && <div className="dropdown-item error">Search failed: {query.error.message}</div>}
          {!query.isFetching && !query.isError && !results.length && <div className="dropdown-item muted">No matches</div>}
          {results.map((result) => (
            <button
              key={result.type + '-' + result.id}
              className="dropdown-item"
              onMouseDown={() => {
                const path = entityRoute(result.type, result.id);
                if (path) navigate(path);
                setQueryText('');
                setOpen(false);
              }}
            >
              <span className="badge tone-neutral">{result.type}</span>
              <span>
                <div className="cell-strong">{result.title}</div>
                <div className="cell-sub">{result.subtitle}</div>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}