import {useI18n} from '../../i18n/I18nContext';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useDebounce } from '../../hooks/useDebounce';

export function SearchInput({
  value = '',
  onChange,
  placeholder = 'Search…',
  ...rest
}) {
  const {t:translate}=useI18n();
  const [t, setT] = useState(value);

  const d = useDebounce(t);

  // Sync local input with parent value
  useEffect(() => {
    setT(value || '');
  }, [value]);

  // Send debounced value to parent
  useEffect(() => {
    if (d !== value) {
      onChange(d);
    }
  }, [d, value, onChange]);

  return (
    <div className="search-input">
      <Search size={15} />

      <input
        className="input"
        value={t}
        onChange={(e) => setT(e.target.value)}
        placeholder={translate(placeholder)}
        {...rest}
      />
    </div>
  );
}