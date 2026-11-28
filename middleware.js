import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
// getSession() lê o cookie localmente (sem ida ao Supabase a cada clique). O RLS continua protegendo os dados no banco.
export async function middleware(req) {
  const livre = req.nextUrl.pathname.startsWith('/login') || req.nextUrl.pathname.startsWith('/auth');
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => req.cookies.getAll(), setAll: (l) => { l.forEach(({ name, value }) => req.cookies.set(name, value)); res = NextResponse.next({ request: req }); l.forEach(({ name, value, options }) => res.cookies.set(name, value, options)); } },
  });
  const { data: { session } } = await sb.auth.getSession();
  if (!session && !livre) return NextResponse.redirect(new URL('/login', req.url));
  return res;
}
export const config = { matcher: ['/((?!_next|favicon|.*\\.(?:png|jpg|svg|ico|webp|woff2?)).*)'] };
