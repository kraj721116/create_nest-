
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
  setUser:(u)=>{
    // Privacy: per-account data must never bleed into another account on the
    // same device. A guest (null) signing in keeps their cart/wishlist (the
    // normal shop-then-sign-in flow), but switching from one signed-in user
    // to a different one wipes the previous account's orders, wishlist,
    // addresses and reviews.
    const cur=get().user;
    if(cur && u && cur.id!==u.id) set({user:u, cart:[], wishlist:[], orders:[], addresses:[], reviews:{}});
    else set({user:u});
  },
  logout:()=>{
    // Privacy: sign-out must wipe ALL per-account state, not just the user.
    // The store is persisted to localStorage; leaving orders (which carry
    // delivery addresses + phone numbers), wishlist, cart or reviews behind
    // would show the previous account's private data to whoever signs in
    // next on the same phone/browser.
    set({user:null, cart:[], wishlist:[], orders:[], addresses:[], reviews:{}});
  },
  addOrder:(o)=>set({orders:[o,...get().orders]}),
  addReview:(pid,r)=>set({reviews:{...get().reviews,[pid]:[...(get().reviews[pid]||[]),r]}}),
}),{name:'createnest-store', partialize:(s)=>({cart:s.cart,wishlist:s.wishlist,user:s.user,orders:s.orders,reviews:s.reviews} as any)}));
