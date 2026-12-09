
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
// Server client — anon key only. Service-role key is used ONLY in src/lib/supabase/admin.ts
// and NEVER imported by client components.
export function createServerSupabase(){
  const store = cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies:{ get(n:string){return store.get(n)?.value}, set(n:string,v:string,o:CookieOptions){try{store.set({name:n,value:v,...o})}catch{}}, remove(n:string,o:CookieOptions){try{store.set({name:n,value:'',...o})}catch{}} }
  });
}
export async function getCurrentProfile(){
  const sb = createServerSupabase();
  const { data:{user} } = await sb.auth.getUser();
  if(!user) return null;
  const { data } = await sb.from('profiles').select('*').eq('id',user.id).single();
  return data as any;
}
export async function requireRole(role:'admin'|'seller'){
  const p = await getCurrentProfile();
  if(!p) throw new Error('Not signed in');
  if(role==='admin' && p.role!=='admin') throw new Error('Admin only');
  if(role==='seller' && !['seller','admin'].includes(p.role)) throw new Error('Seller only');
  return p;
}
