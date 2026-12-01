import { Moon, Sun, Languages } from 'lucide-react';
import { LANGUAGES, useI18n } from '../../i18n/I18nContext';
export function AppearanceControls(){
  const {language,theme,t,setLanguage,toggleTheme}=useI18n();
  const themeLabel=t(theme==='dark'?'Switch to light mode':'Switch to dark mode');
  return <div className="appearance-controls" role="group" aria-label={t('Appearance')}>
    <label className="language-control"><Languages size={16} aria-hidden="true"/><select data-testid="language-select" aria-label={t('Language')} value={language} onChange={event=>setLanguage(event.target.value)}>{LANGUAGES.map(item=><option key={item.value} value={item.value} lang={item.value}>{item.label}</option>)}</select></label>
    <button type="button" data-testid="theme-toggle" className="icon-btn theme-toggle" title={themeLabel} aria-label={themeLabel} aria-pressed={theme==='dark'} onClick={toggleTheme}>{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>
  </div>;
}
