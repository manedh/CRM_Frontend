export const PRIORITY={LOW:{label:'Low',tone:'muted'},MEDIUM:{label:'Medium',tone:'info'},HIGH:{label:'High',tone:'warning'},URGENT:{label:'Urgent',tone:'danger'}};
export const PRIORITY_OPTIONS=Object.entries(PRIORITY).map(([value,v])=>({value,label:v.label}));
