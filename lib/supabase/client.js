import { createBrowserClient } from '@supabase/ssr';
// Cliente único no navegador (singleton): uma conexão, uma sessão em memória.
let cliente = null;
export const supabase = () => cliente || (cliente = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));
