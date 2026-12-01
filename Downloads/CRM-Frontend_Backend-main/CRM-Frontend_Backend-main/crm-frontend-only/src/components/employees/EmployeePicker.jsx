import {useI18n} from '../../i18n/I18nContext';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function EmployeePicker({ employees = [], value = '', onChange, disabled = false, label = 'Choose an employee', allowUnassigned = false }) {
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const {t}=useI18n();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [position, setPosition] = useState({ top: 0, left: 0, width: 280, above: false });
  const selected = employees.find((employee) => String(employee.id) === String(value));
  const matches = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return employees.filter((employee) => !term || [employee.name, employee.role, employee.identifier, employee.email, employee.username]
      .some((part) => String(part || '').toLocaleLowerCase().includes(term)));
  }, [employees, search]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return undefined;
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(Math.max(rect.width, 280), window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const height = menuRef.current?.getBoundingClientRect().height || 280;
      const above = rect.bottom + height + 8 > window.innerHeight && rect.top > height + 8;
      const rawTop = above ? rect.top - height - 6 : rect.bottom + 6;
      const top = Math.max(8, Math.min(rawTop, window.innerHeight - height - 8));
      setPosition({ top, left, width, above });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, matches.length]);

  useEffect(() => {
    if (!open) return undefined;
    const onMouseDown = (event) => {
      if (!triggerRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const choose = (employeeId) => {
    onChange?.(employeeId);
    setSearch('');
    setOpen(false);
  };

  return <>
    <button ref={triggerRef} type="button" className="input employee-dropdown-trigger" disabled={disabled}
      aria-haspopup="listbox" aria-expanded={open} onClick={() => { setSearch(''); setOpen((current) => !current); }}>
      <span>{selected ? `${selected.name} · ${selected.role || 'Employee'}` : t(label)}</span><span aria-hidden="true">▾</span>
    </button>
    {open && createPortal(<div ref={menuRef} className="employee-dropdown-menu" style={{ top: position.top, left: position.left, width: position.width }}>
      <input autoFocus className="input employee-dropdown-search" type="search" value={search}
        placeholder={t('Search name, role, email, or username')} aria-label={t('Search employees')}
        onChange={(event) => setSearch(event.target.value)} />
      <div className="employee-dropdown-options" role="listbox" aria-label="Eligible employees">
        {allowUnassigned && <button type="button" role="option" aria-selected={!value} className="employee-dropdown-option"
          onClick={() => choose('')}><span className="employee-dropdown-name">{t('Leave unassigned')}</span></button>}
        {matches.map((employee) => <button type="button" role="option" key={employee.id}
          aria-selected={String(employee.id) === String(value)} className="employee-dropdown-option"
          onClick={() => choose(String(employee.id))}>
          <span className="employee-dropdown-name">{employee.name}<small>{t(employee.role || 'Employee')}</small></span>
          <small className="employee-dropdown-identifier">{employee.identifier || employee.email || employee.username || ''}</small>
        </button>)}
        {!matches.length && <div className="employee-picker-status">No active employees match that search.</div>}
      </div>
    </div>, document.body)}
  </>;
}
