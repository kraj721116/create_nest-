
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
// Protects /admin and /seller server-side. Frontend checks alone are never trusted.
export async function middleware(req: NextRequest){
  const res = NextResponse.next();
  if(!process.env.NEXT_PUBLIC_SUPABASE_URL) return res; // demo mode: no auth to check
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies:{ get(n:string){return req.cookies.get(n)?.value}, set(n:string,v:string,o:CookieOptions){res.cookies.set({name:n,value:v,...o})}, remove(n:string,o:CookieOptions){res.cookies.set({name:n,value:'',...o})} }
  });
  const { data:{user} } = await sb.auth.getUser();
  if(req.nextUrl.pathname.startsWith('/admin')){
    if(!user) return NextResponse.redirect(new URL('/login', req.url));
    const { data } = await sb.from('profiles').select('role,is_suspended').eq('id',user.id).single();
    if(!data || data.role!=='admin' || data.is_suspended) return NextResponse.redirect(new URL('/', req.url));
  }
  if(req.nextUrl.pathname.startsWith('/seller') && !user) return NextResponse.redirect(new URL('/login', req.url));
  return res;
}
export const config = { matcher: ['/admin/:path*','/seller/:path*'] };
