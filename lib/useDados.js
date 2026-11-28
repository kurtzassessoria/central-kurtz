'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
// Carrega leads + histórico + listas. RLS decide o que cada usuário recebe.
export function useDados() {
  const [d, setD] = useState({ carregando: true, leads: [], etapas: [], contatos: [], listas: {}, perfil: null });
  const carregar = useCallback(async () => {
    const sb = supabase();
    try {
    const [{ data: { user } }, l, e, c, li] = await Promise.all([sb.auth.getUser(), sb.from('leads').select('*').order('proximo_followup', { nullsFirst: false }),
      sb.from('lead_etapas').select('*'), sb.from('lead_contatos').select('*').order('em', { ascending: false }), sb.from('listas').select('*').eq('ativo', true).order('ordem')]);
    const { data: perfil } = await sb.from('profiles').select('*').eq('id', user.id).single();
    const listas = {}; (li.data || []).forEach((x) => (listas[x.tipo] ||= []).push(x.valor));
    setD({ carregando: false, leads: l.data || [], etapas: e.data || [], contatos: c.data || [], listas, perfil, erro: l.error?.message });
    } catch (x) { setD((o) => ({ ...o, carregando: false, erro: x.message })); }
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  return { ...d, recarregar: carregar, sb: supabase() };
}
