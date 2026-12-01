import {ChevronLeft,ChevronRight} from 'lucide-react';
import {formatNumber} from '../../utils/formatCurrency';
import {useI18n} from '../../i18n/I18nContext';
const S=[10,25,50,100];
export function Pagination({page=0,size=25,totalElements=0,totalPages=0,onPage,onSize}){
 const {t}=useI18n();if(!totalElements)return null;
 const from=page*size+1,to=Math.min(totalElements,(page+1)*size);
 return <div className="pagination"><span>{t('Showing {from}\u2013{to} of {total}',{from,to,total:formatNumber(totalElements)})}</span><div className="row">
 {onSize&&<select aria-label={t('Rows per page')} className="select" style={{width:100,height:28}} value={size} onChange={e=>onSize(Number(e.target.value))}>{S.map(s=><option key={s} value={s}>{t('{count} / page',{count:s})}</option>)}</select>}
 <button aria-label={t('Previous page')} className="btn btn-secondary btn-sm" disabled={page<=0} onClick={()=>onPage(page-1)}><ChevronLeft size={14}/></button><span>{t('Page {page} of {total}',{page:page+1,total:Math.max(totalPages,1)})}</span><button aria-label={t('Next page')} className="btn btn-secondary btn-sm" disabled={page+1>=totalPages} onClick={()=>onPage(page+1)}><ChevronRight size={14}/></button>
 </div></div>;
}
