import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Info, MoreHorizontal, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { EMPLOYEE_NAV, NAV } from './navConfig';
import { usePermission } from '../../hooks/usePermission';
import { useAuth } from '../../hooks/useAuth';
import { useI18n } from '../../i18n/I18nContext';

export function Sidebar({ collapsed, mobileOpen, onToggle, onNavigate }) {
  const { t } = useI18n();
  const { can } = usePermission();
  const { user } = useAuth();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [infoFor, setInfoFor] = useState(null);
  const isEmployee = user?.role === 'EMPLOYEE';
  const navigation = isEmployee ? EMPLOYEE_NAV : NAV;

  return (
    <>
      <div className={`sidebar-backdrop ${mobileOpen ? 'show' : ''}`} onClick={onNavigate} />
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark">BL</span>
          <span className="brand-text">BTech Loan Wala</span>
        </div>
        <nav className="sidebar-nav">
          {navigation.map((group, groupIndex) => {
            const items = group.items.filter((item) => !item.perm || can(item.perm));
            if (!items.length) return null;

            const isMore = isEmployee && group.group === 'More';
            const moreActive = isMore && items.some((item) => (
              location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
            ));
            const showMoreItems = moreOpen || moreActive;

            return (
              <div key={group.group || groupIndex}>
                {group.group && (isMore ? (
                  <button
                    type="button"
                    className={`nav-group-toggle ${moreActive ? 'active' : ''}`}
                    aria-expanded={showMoreItems}
                    onClick={() => setMoreOpen((open) => !open)}
                  >
                    <MoreHorizontal size={16} />
                    <span className="nav-label employee-more-label">{t('More')}</span>
                    {!collapsed && <ChevronDown className={showMoreItems ? 'rotated' : ''} size={14} />}
                  </button>
                ) : (
                  <div className="nav-group-label">{t(group.group)}</div>
                ))}
                {(!isMore || showMoreItems) && items.map((item) => (
                  <div className={isEmployee ? 'employee-nav-item' : undefined} key={item.to}>
                    <div className={isEmployee ? 'employee-nav-row' : undefined}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        title={t(item.label)}
                        onClick={onNavigate}
                        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      >
                        <item.icon size={17} />
                        <span className="nav-label">{t(item.label)}</span>
                      </NavLink>
                      {isEmployee && item.description && !collapsed && (
                        <button
                          type="button"
                          className="nav-info-button"
                          aria-label={`About ${item.label}`}
                          aria-expanded={infoFor === item.to}
                          onClick={() => setInfoFor((current) => current === item.to ? null : item.to)}
                        >
                          <Info size={14} />
                        </button>
                      )}
                    </div>
                    {isEmployee && infoFor === item.to && !collapsed && (
                      <div className="employee-nav-description" role="status">{t(item.description)}</div>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-footer desktop-only">
          <button className="nav-link" style={{ width: '100%', border: 'none', background: 'none', cursor: 'pointer' }} onClick={onToggle}>
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            <span className="nav-label">{t('Collapse')}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
