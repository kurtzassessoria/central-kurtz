'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
export const sb = () => supabase();
// Lança o erro do Supabase em vez de devolver silenciosamente
export async function q(p) { const { data, error } = await p; if (error) throw new Error(error.message); return data; }
let euCache = null;
export async function eu() {
  if (euCache) return euCache;
  const { data: { user } } = await sb().auth.getUser(); if (!user) return null;
  const { data } = await sb().from('profiles').select('*').eq('id', user.id).maybeSingle();
  euCache = data || { id: user.id, email: user.email, nome: user.email, perfil: 'operacional' }; return euCache;
}
export const limparEu = () => { euCache = null; };
// Carrega dados com estado de carregando/erro e recarregar()
export function useCarga(fn, deps = []) {
  const [s, setS] = useState({ carregando: true });
  const go = useCallback(async () => {
    try { const me = await eu(); const r = await fn(sb(), me); setS({ carregando: false, me, admin: me?.perfil === 'admin', ...r }); }
    catch (e) { setS((x) => ({ ...x, carregando: false, erro: e.message })); }
  }, deps); // eslint-disable-line
  useEffect(() => { go(); }, [go]);
  return { ...s, recarregar: go };
}
export async function config() { const r = await q(sb().from('config').select('*')); const o = {}; r.forEach((x) => (o[x.chave] = Number(x.valor) || x.valor)); return o; }
