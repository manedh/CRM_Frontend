const inr=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
export const formatCurrency=v=>(v===null||v===undefined||v===''?'—':inr.format(Number(v)));
export const formatCompactINR=v=>{if(v===null||v===undefined)return'—';const n=Number(v);if(n>=1e7)return`₹${(n/1e7).toFixed(2)} Cr`;if(n>=1e5)return`₹${(n/1e5).toFixed(2)} L`;return inr.format(n)};
export const formatNumber=v=>(v===null||v===undefined?'—':Number(v).toLocaleString('en-IN'));
