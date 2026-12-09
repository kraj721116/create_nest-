
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Product, ShippingAddress } from '@/lib/types';
export interface CartLine{ productId:string; qty:number }
interface State{
  cart: CartLine[]; wishlist: string[]; user: {id:string;name:string;email:string;role:string}|null;
  addresses: ShippingAddress[]; orders: any[]; reviews: Record<string,{rating:number;comment:string;name:string}[]>;
  addToCart:(id:string,qty?:number)=>void; removeFromCart:(id:string)=>void; setQty:(id:string,qty:number)=>void; clearCart:()=>void;
  toggleWish:(id:string)=>void; setUser:(u:State['user'])=>void; logout:()=>void; addOrder:(o:any)=>void; addReview:(pid:string,r:any)=>void;
}
export const useStore = create<State>()(persist((set,get)=>({
  cart:[], wishlist:[], user:null, addresses:[], orders:[], reviews:{},
  addToCart:(id,qty=1)=>{ const c=[...get().cart]; const f=c.find(x=>x.productId===id); if(f) f.qty=Math.min(99,f.qty+qty); else c.push({productId:id,qty}); set({cart:c}); },
  removeFromCart:(id)=>set({cart:get().cart.filter(x=>x.productId!==id)}),
  setQty:(id,qty)=>set({cart: qty<=0? get().cart.filter(x=>x.productId!==id) : get().cart.map(x=>x.productId===id?{...x,qty}:x)}),
  clearCart:()=>set({cart:[]}),
  toggleWish:(id)=>set({wishlist: get().wishlist.includes(id)? get().wishlist.filter(x=>x!==id): [...get().wishlist,id]}),
  setUser:(u)=>set({user:u}), logout:()=>set({user:null}),
  addOrder:(o)=>set({orders:[o,...get().orders]}),
  addReview:(pid,r)=>set({reviews:{...get().reviews,[pid]:[...(get().reviews[pid]||[]),r]}}),
}),{name:'createnest-store', partialize:(s)=>({cart:s.cart,wishlist:s.wishlist,user:s.user,orders:s.orders,reviews:s.reviews} as any)}));
