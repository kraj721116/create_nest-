
export function clean(s:string){ return s.trim().replace(/<[^>]*>/g,''); }
export function isEmail(s:string){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }
export function isPrice(n:number){ return Number.isFinite(n) && n>=0 && n<=10000000; }
export function isQty(n:number){ return Number.isInteger(n) && n>=0 && n<=10000; }
