
export const inr = (n:number)=> '₹' + Math.round(n).toLocaleString('en-IN');
export const usd = (n:number)=> '$' + n.toFixed(2);
export const money = (n:number)=> inr(n); // prices in seed data are INR; change to usd() for USD stores
export const stars = (r:number)=> '★'.repeat(Math.round(r)) + '☆'.repeat(5-Math.round(r));
