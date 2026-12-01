import {useI18n} from '../../i18n/I18nContext';
import {createContext,useCallback,useContext,useMemo,useState} from 'react';
export const ToastContext=createContext(null);
export function ToastProvider({children}){
  const {t:translate}=useI18n();
  const [list,setList]=useState([]);
  const dismiss=useCallback(id=>setList(v=>v.filter(x=>x.id!==id)),[]);
  const push=useCallback((message,type='success',options={})=>{
    const id=Date.now()+Math.random();
    setList(v=>[...v,{id,message,type,...options}]);
    window.setTimeout(()=>dismiss(id),options.duration??5000);
    return id;
  },[dismiss]);
  const value=useMemo(()=>({
    success:m=>push(m,'success'),error:m=>push(m,'error'),info:(m,options)=>push(m,'info',options),dismiss
  }),[push,dismiss]);
  return <ToastContext.Provider value={value}>{children}<div className="toast-stack" aria-live="polite">
    {list.map(t=><div key={t.id} className={`toast ${t.type}`}>
      <span>{translate(t.message)}</span>
      {t.actionLabel&&<button type="button" className="toast-action" onClick={()=>{dismiss(t.id);t.onAction?.();}}>{translate(t.actionLabel)}</button>}
      <button type="button" className="toast-dismiss" aria-label="Dismiss notification" onClick={()=>dismiss(t.id)}>×</button>
    </div>)}
  </div></ToastContext.Provider>
}
export const useToastContext=()=>useContext(ToastContext);
