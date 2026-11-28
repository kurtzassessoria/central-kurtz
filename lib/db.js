'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
export const sb = () => supabase();
// Lança o erro do Supabase em vez de devolver silenciosamente
export async function q(p) { const { data, error } = await p; if (error) throw new Error(error.message); return data; }
const resposta = (r) => r && typeof r === 'object' && 'error' in r && 'data' in r && 'status' in r;
// Roda todas as consultas juntas: tudo({ clientes: s.from('clientes').select('*'), cfg: config() })
export async function tudo(obj) {
  const ks = Object.keys(obj);
  const vs = await Promise.all(ks.map(async (k) => { const r = await obj[k]; if (resposta(r)) { if (r.error) throw new Error(r.error.message); return r.data; } return r; }));
  return Object.fromEntries(ks.map((k, i) => [k, vs[i]]));
}
// Busca todas as linhas em páginas de 1000 (limite do Supabase). mk = () => s.from(...).select(...)
export async function todas(mk, passo = 1000) {
  let out = [], i = 0;
  for (;;) { const r = await q(mk().range(i, i + passo - 1)); out = out.concat(r); if (r.length < passo) return out; i += passo; }
}
let euCache = null, euProm = null;
// Usuário logado: sessão lida localmente (getSession) + perfil, uma vez por aba.
export async function eu() {
  if (euCache) return euCache;
  if (!euProm) euProm = (async () => {
    const { data: { session } } = await sb().auth.getSession(); const user = session?.user; if (!user) return null;
    const { data } = await sb().from('profiles').select('*').eq('id', user.id).maybeSingle();
    euCache = data || { id: user.id, email: user.email, nome: user.email, perfil: 'operacional' }; return euCache;
  })().finally(() => { euProm = null; });
  return euProm;
}
export const limparEu = () => { euCache = null; };
// Cache por tela: ao voltar para uma tela ela aparece na hora e se atualiza em segundo plano.
const CACHE = new Map();
/*
  useCarga(fn, deps): fn(sb, me) devolve um objeto (use tudo({...}) para rodar as consultas juntas).
  recarregar() não bloqueia (roda em segundo plano). mudar(x => patch) altera o estado local na hora (atualização otimista).
*/
export function useCarga(fn, deps = []) {
  const chave = fn.toString() + '|' + JSON.stringify(deps);
  const [s, setS] = useState(() => CACHE.get(chave) || { carregando: true });
  const seq = useRef(0); const ch = useRef(chave); ch.current = chave;
  const go = useCallback(async () => {
    const n = ++seq.current;
    try {
      const [me, r] = await Promise.all([eu(), fn.length > 1 ? eu().then((m) => fn(sb(), m)) : fn(sb())]);
      if (n !== seq.current) return;
      const v = { carregando: false, me, admin: me?.perfil === 'admin', ...r }; CACHE.set(chave, v); setS(v);
    } catch (e) { if (n === seq.current) setS((x) => ({ ...x, carregando: false, erro: e.message })); }
  }, deps); // eslint-disable-line
  useEffect(() => { const c = CACHE.get(chave); setS(c || { carregando: true }); go(); }, [go]); // eslint-disable-line
  const recarregar = useCallback(() => { go(); }, [go]);
  const mudar = useCallback((f) => setS((x) => { const v = { ...x, ...f(x) }; CACHE.set(ch.current, v); return v; }), []);
  return { ...s, recarregar, mudar };
}
// Atualização otimista: aplica na tela, grava no banco; se der erro, avisa e recarrega.
export function otimista(d, patch, promessa) {
  d.mudar(patch);
  return Promise.resolve(promessa).then(() => d.recarregar()).catch((e) => { alert(e.message); d.recarregar(); });
}
let cfgCache = null, cfgEm = 0;
export async function config() {
  if (cfgCache && Date.now() - cfgEm < 300000) return cfgCache;
  const r = await q(sb().from('config').select('*')); const o = {}; r.forEach((x) => (o[x.chave] = Number(x.valor) || x.valor)); cfgCache = o; cfgEm = Date.now(); return o;
}
export const limparConfig = () => { cfgCache = null; };
