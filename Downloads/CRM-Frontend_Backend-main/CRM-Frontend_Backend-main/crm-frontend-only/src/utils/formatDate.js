const TZ='Asia/Kolkata'; const dateFmt=new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric',timeZone:TZ}); const dtFmt=new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:TZ}); const timeFmt=new Intl.DateTimeFormat('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:TZ});
const valid=v=>v&&!Number.isNaN(new Date(v).getTime()); export const formatDate=v=>valid(v)?dateFmt.format(new Date(v)):'—'; export const formatDateTime=v=>valid(v)?dtFmt.format(new Date(v)):'—';
export function timeAgo(v){if(!valid(v))return'—';const s=Math.round((Date.now()-new Date(v).getTime())/1000),a=Math.abs(s),u=a<3600?[60,'m']:a<86400?[3600,'h']:[86400,'d'],n=Math.max(1,Math.round(a/u[0]));return s>=0?`${n}${u[1]} ago`:`in ${n}${u[1]}`}

export const formatTime=v=>valid(v)?timeFmt.format(new Date(v)):'—';
export const formatDurationMinutes=v=>{const n=Number(v||0);const h=Math.floor(n/60),m=Math.round(n%60);return h?`${h}h ${m}m`:`${m}m`;};

export const toLocalDateTimeString = (value) => {
	if (!value) return undefined;
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return undefined;
	const pad = (part) => String(part).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};
