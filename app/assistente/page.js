'use client';
import { useState } from 'react';
import { q, sb, useCarga } from '@/lib/db';
import { Estado, Vazio } from '@/components/ui';
import { ATIVOS, addDias, hojeISO, segunda } from '@/lib/regras';
// Monta um resumo do banco (sem acessos/senhas) e manda para a Edge Function "analisar". Sem chave: copie o resumo e cole em outra IA.
async function montarResumo(ctx) {
  const s = sb(), hoje = hojeISO(), desde = addDias(segunda(hoje), -56);
  if (ctx === 'comercial') {
    const ls = await q(s.from('leads').select('etapa,tipo_origem,canal_origem,faixa,rota,entrada,proximo_followup,motivo_perda,valor_proposta'));
    const conta = (k) => ls.reduce((o, l) => ({ ...o, [l[k] || '—']: (o[l[k] || '—'] || 0) + 1 }), {});
    return { data: hoje, total_leads: ls.length, por_etapa: conta('etapa'), por_canal: conta('canal_origem'), por_rota: conta('rota'), motivos_perda: conta('motivo_perda'), followups_vencidos: ls.filter((l) => l.proximo_followup && l.proximo_followup <= hoje).length };
  }
  if (ctx === 'carteira') {
    const [cs, des, onb, pend] = await Promise.all([q(s.from('clientes').select('id,nome,status,servicos,plataforma_pedido').in('status', ATIVOS)), q(s.from('v_desempenho_semanal').select('cliente_id,semana,fat,ped,investido,fat_ad,roas').gte('semana', desde)),
      q(s.from('v_onboarding').select('*')), q(s.from('pendencias').select('cliente_id,tipo,descricao,prazo').is('resolvido_em', null))]);
    return { data: hoje, clientes: cs.map((c) => ({ nome: c.nome, status: c.status, servicos: c.servicos, semanas: des.filter((x) => x.cliente_id === c.id).sort((a, b) => a.semana.localeCompare(b.semana)).map(({ cliente_id, ...r }) => r), onboarding: onb.find((o) => o.cliente_id === c.id), pendencias: pend.filter((p) => p.cliente_id === c.id).map(({ cliente_id, ...r }) => r) })) };
  }
  const [c, des, pend, est, cri, notas, onb] = await Promise.all([q(s.from('clientes').select('nome,status,status_motivo,cidade,segmento,plataforma_pedido,servicos,restricoes,escopo_fora,horario_funcionamento,dia_fechamento').eq('id', ctx).single()),
    q(s.from('v_desempenho_semanal').select('semana,fat,ped,investido,fat_ad,roas,custo_por_pedido,ticket_medio').eq('cliente_id', ctx).gte('semana', addDias(desde, -56)).order('semana')),
    q(s.from('pendencias').select('tipo,descricao,prazo,cobrado_em').eq('cliente_id', ctx).is('resolvido_em', null)), q(s.from('estrategias').select('nome,inicio,fim,status,o_que_foi_feito,resultado').eq('cliente_id', ctx)),
    q(s.from('criativos').select('nome,etapa,subiu_em,resultado').eq('cliente_id', ctx).neq('etapa', 'Pausado/Trocado')), q(s.from('notas').select('texto,em').eq('cliente_id', ctx).order('em', { ascending: false }).limit(10)),
    q(s.from('onboarding_passos').select('fase,titulo,status,prazo').eq('cliente_id', ctx).eq('status', 'pendente'))]);
  return { data: hoje, cliente: c, desempenho_semanal: des, pendencias: pend, estrategias: est, criativos: cri, notas_recentes: notas, onboarding_pendente: onb };
}
export default function Assistente() {
  const d = useCarga(async (s) => ({ cls: await q(s.from('clientes').select('id,nome').in('status', ATIVOS).order('nome')), hist: await q(s.from('ia_analises').select('*').order('em', { ascending: false }).limit(10)) }), []);
  const [ctx, setCtx] = useState('carteira'); const [perg, setPerg] = useState('Faça o diagnóstico e diga as 3 próximas ações mais importantes.'); const [res, setRes] = useState(''); const [erro, setErro] = useState(''); const [ocupado, setO] = useState(false); const [ok, setOk] = useState('');
  async function analisar() {
    setO(true); setErro(''); setRes('');
    try { const resumo = await montarResumo(ctx); const { data, error } = await sb().functions.invoke('analisar', { body: { contexto: perg, resumo, cliente_id: ctx.length > 20 ? ctx : null } });
      if (error || !data?.texto) throw new Error(data?.erro || error?.message || 'sem resposta'); setRes(data.texto); d.recarregar(); }
    catch (e) { setErro('A análise automática não respondeu (' + e.message + '). Use “Copiar resumo” e cole em outra IA.'); }
    setO(false);
  }
  async function copiar() { try { const r = await montarResumo(ctx); await navigator.clipboard.writeText('Você é analista da Assessoria Kurtz (marketing para deliveries). Responda só com os dados abaixo; quando faltar dado, diga "dados insuficientes".\n\n' + perg + '\n\n' + JSON.stringify(r, null, 1)); setOk('Resumo copiado. Cole no Claude ou em outra IA.'); } catch (e) { setErro(e.message); } }
  return (<><h1 className="h1">Assistente IA</h1>
    <Estado {...d}><div className="col2"><div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <label className="field">Contexto<select value={ctx} onChange={(e) => setCtx(e.target.value)}><option value="carteira">Carteira (todos os clientes ativos)</option><option value="comercial">Comercial (funil de leads)</option>{(d.cls || []).map((c) => <option key={c.id} value={c.id}>Cliente: {c.nome}</option>)}</select></label>
      <label className="field">Pergunta<textarea rows={4} value={perg} onChange={(e) => setPerg(e.target.value)} /></label>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn pri" disabled={ocupado} onClick={analisar}>{ocupado ? 'Analisando…' : 'Analisar'}</button><button className="btn" onClick={copiar}>Copiar resumo</button></div>
      <span className="mute">Senhas e acessos nunca entram no resumo.</span>
      {erro && <div className="err">{erro}</div>}{ok && <div className="aviso">{ok}</div>}
      {res && <div className="card texto" style={{ background: '#FAFAFB' }}>{res}</div>}</div>
      <div className="card"><div className="sec"><b>Análises anteriores</b></div>{!d.hist?.length && <Vazio>Nenhuma análise salva.</Vazio>}
        {d.hist?.map((h) => <details key={h.id} className="row" style={{ display: 'block' }}><summary style={{ cursor: 'pointer' }}><b>{h.contexto.slice(0, 60)}</b> <span className="mute">{new Date(h.em).toLocaleString('pt-BR')}</span></summary><div className="texto" style={{ marginTop: 6 }}>{h.resposta}</div></details>)}</div></div></Estado></>);
}
