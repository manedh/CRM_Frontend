export function formatPhone(v){if(!v)return'—';const d=String(v).replace(/\D/g,'').slice(-10);return d.length===10?`+91 ${d.slice(0,5)} ${d.slice(5)}`:v}
