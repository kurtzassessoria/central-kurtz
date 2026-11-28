'use client';
import { useCarga, tudo, todas, sb } from '@/lib/db';
// Colunas usadas no quadro, na lista, no Hoje e no MoverEtapa (o resto só na ficha)
export const COLS_LEAD = 'id,delivery,contato,whatsapp,cidade,canal_origem,tipo_origem,faixa,etapa,proximo_followup,retomar_em,valor_proposta,produto_entrada_id,fechado_em,entrada,cliente_id';
/*
  Leads + histórico + listas. RLS decide o que cada usuário recebe.
  useDados()                 tudo (Painel)
  useDados({ leve: true })   só colunas do quadro, sem histórico (Leads)
  useDados({ leadId })       só um lead (ficha)
*/
export function useDados(o = {}) {
  const { leve = false, leadId = null } = o;
  const d = useCarga((s) => tudo({
    leads: leadId ? s.from('leads').select('*').eq('id', leadId) : todas(() => s.from('leads').select(leve ? COLS_LEAD : '*').order('proximo_followup', { nullsFirst: false }).order('id')),
    etapas: leve ? [] : leadId ? s.from('lead_etapas').select('*').eq('lead_id', leadId) : todas(() => s.from('lead_etapas').select('id,lead_id,etapa,em').order('id')),
    contatos: leve ? [] : leadId ? s.from('lead_contatos').select('*').eq('lead_id', leadId).order('em', { ascending: false }) : todas(() => s.from('lead_contatos').select('id,lead_id,em,tipo,resultado').order('id')),
    li: s.from('listas').select('tipo,valor').eq('ativo', true).order('ordem'),
  }).then((r) => { const listas = {}; r.li.forEach((x) => (listas[x.tipo] ||= []).push(x.valor)); return { ...r, listas }; }), [leve, leadId]);
  return { ...d, leads: d.leads || [], etapas: d.etapas || [], contatos: d.contatos || [], listas: d.listas || {}, perfil: d.me, sb: sb() };
}
