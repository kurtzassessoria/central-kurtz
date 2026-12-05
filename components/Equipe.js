'use client';
import { useState } from 'react';
import { q, sb, useCarga, tudo, otimista } from '@/lib/db';
import { Estado, Excluir, Formulario, Vazio } from './ui';
import { Texto } from './Pauta';
import { STATUS_TAREFA, dm, hojeISO } from '@/lib/regras';
const nomeDe = (ps, id) => ps.find((p) => p.id === id)?.nome || '—';

// Notas e comentários de um cliente ou lead
export function Notas({ cliente_id, lead_id }) {
  const filtro = (x) => cliente_id ? x.eq('cliente_id', cliente_id) : x.eq('lead_id', lead_id);
  const d = useCarga((s) => tudo({ notas: q(filtro(s.from('notas').select('*')).order('fixada', { ascending: false }).order('em', { ascending: false })), ps: q(s.from('profiles').select('id,nome')) }), [cliente_id, lead_id]);
  const [texto, setTexto] = useState(''); const [ed, setEd] = useState(null); const [erro, setErro] = useState('');
  async function add(e) { e.preventDefault(); if (!texto.trim()) return; try { await q(sb().from('notas').insert({ texto: texto.trim(), cliente_id: cliente_id || null, lead_id: lead_id || null })); setTexto(''); d.recarregar(); } catch (x) { setErro(x.message); } }
  return (<div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <form onSubmit={add} style={{ display: 'flex', gap: 8 }}><textarea rows={2} className="inp" style={{ flex: 1 }} placeholder="Escreva uma nota ou comentário…" value={texto} onChange={(e) => setTexto(e.target.value)} /><button className="btn pri">Adicionar</button></form>
    {erro && <div className="err">{erro}</div>}
    <Estado {...d} vazio={d.notas && !d.notas.length && 'Nenhuma nota ainda.'}>
      {d.notas?.map((n) => <div key={n.id} className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>{n.fixada && <span className="tag g" style={{ marginBottom: 4 }}>Fixada</span>}<Texto texto={n.texto} salvar={(texto) => q(sb().from('notas').update({ texto }).eq('id', n.id))} /><span className="mute">{nomeDe(d.ps, n.por)} · {new Date(n.em).toLocaleString('pt-BR')}</span></div>
        <button className="btn" onClick={() => setEd(n)}>Editar</button></div>)}
    </Estado>
    {ed && <Formulario titulo="Editar nota" inicial={ed} fechar={() => setEd(null)} campos={[{ k: 'texto', l: 'Texto *', tipo: 'textarea', req: true, rows: 5 }, { k: 'fixada', l: 'Fixar no topo', tipo: 'check' }]}
      salvar={async (v) => { await q(sb().from('notas').update(v).eq('id', ed.id)); d.recarregar(); }} excluir={async () => { await q(sb().from('notas').delete().eq('id', ed.id)); d.recarregar(); }} />}
  </div>);
}

export const camposTarefa = (ps, cls) => [{ k: 'titulo', l: 'Tarefa *', req: true, full: true }, { k: 'responsavel', l: 'Responsável', tipo: 'select', op: ps.map((p) => [p.id, p.nome]) },
  { k: 'prazo', l: 'Prazo', tipo: 'date' }, { k: 'status', l: 'Status', tipo: 'select', op: STATUS_TAREFA, req: true },
  ...(cls ? [{ k: 'cliente_id', l: 'Cliente', tipo: 'select', op: cls.map((c) => [c.id, c.nome]) }] : []), { k: 'descricao', l: 'Detalhes', tipo: 'textarea' }];
export async function salvarTarefa(v, id) {
  const r = { ...v, concluida_em: v.status === 'Feita' ? hojeISO() : null };
  return q(id ? sb().from('tarefas').update(r).eq('id', id) : sb().from('tarefas').insert(r));
}
// Lista de tarefas (de um cliente, de um lead ou todas que eu vejo)
export function Tarefas({ cliente_id, lead_id, comCliente }) {
  const d = useCarga(async (s) => {
    let t = s.from('tarefas').select('*, clientes(nome), leads(delivery)').order('status').order('prazo', { nullsFirst: false });
    if (cliente_id) t = t.eq('cliente_id', cliente_id); if (lead_id) t = t.eq('lead_id', lead_id);
    return tudo({ ts: t, ps: s.from('profiles').select('id,nome').eq('ativo', true), cls: comCliente ? s.from('clientes').select('id,nome').order('nome') : null });
  }, [cliente_id, lead_id]);
  const [ed, setEd] = useState(null); const [verFeitas, setVer] = useState(false); const hoje = hojeISO();
  const lista = (d.ts || []).filter((t) => verFeitas || t.status !== 'Feita');
  const toggle = (t) => { const status = t.status === 'Feita' ? 'A fazer' : 'Feita'; otimista(d, (x) => ({ ts: x.ts.map((y) => y.id === t.id ? { ...y, status } : y) }), salvarTarefa({ status }, t.id)); };
  return (<div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b style={{ flex: 1 }}>Tarefas</b>
      <label className="mute" style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={verFeitas} onChange={(e) => setVer(e.target.checked)} />mostrar feitas</label>
      <button className="btn dark" onClick={() => setEd({ status: 'A fazer', responsavel: d.me?.id, cliente_id, lead_id })}>+ Tarefa</button></div>
    <Estado {...d} vazio={d.ts && !lista.length && 'Nenhuma tarefa aberta.'}>
      {lista.map((t) => <div key={t.id} className="row">
        <button className={'check' + (t.status === 'Feita' ? ' on' : '')} onClick={() => toggle(t)} aria-label="Concluir">{t.status === 'Feita' ? '✓' : ''}</button>
        <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => setEd(t)}><div className="b" style={{ textDecoration: t.status === 'Feita' ? 'line-through' : 'none' }}>{t.titulo}</div>
          <span className="mute">{[t.clientes?.nome || t.leads?.delivery, nomeDe(d.ps || [], t.responsavel), t.status !== 'A fazer' && t.status].filter(Boolean).join(' · ')}</span></div>
        {t.prazo && <span className={t.status !== 'Feita' && t.prazo < hoje ? 'late' : 'mute'}>{t.prazo < hoje && t.status !== 'Feita' ? 'venceu ' : ''}{dm(t.prazo)}</span>}</div>)}
    </Estado>
    {ed && <Formulario titulo={ed.id ? 'Editar tarefa' : 'Nova tarefa'} inicial={ed} fechar={() => setEd(null)} campos={camposTarefa(d.ps || [], d.cls)}
      salvar={async (v) => { await salvarTarefa({ ...v, cliente_id: v.cliente_id ?? cliente_id ?? null, lead_id: lead_id || ed.lead_id || null }, ed.id); d.recarregar(); }}
      excluir={ed.id && (async () => { await q(sb().from('tarefas').delete().eq('id', ed.id)); d.recarregar(); })} />}
  </div>);
}

const TAB = { leads: 'Lead', clientes: 'Cliente', contratacoes: 'Contratação', parcelas: 'Parcela', pendencias: 'Pendência', verba_semanal: 'Verba', desempenho: 'Desempenho', estrategias: 'Estratégia', eventos: 'Evento', eventos_series: 'Evento recorrente', posts: 'Post', criativos: 'Criativo', campanhas: 'Campanha', onboarding_passos: 'Onboarding', tarefas: 'Tarefa', notas: 'Nota', produtos: 'Produto', listas: 'Lista', profiles: 'Usuário', onboarding_modelo: 'Modelo de onboarding', projetos: 'Projeto', config: 'Configuração', rotina_itens: 'Rotina' };
export function Atividade({ cliente_id, lead_id, limite = 100 }) {
  const d = useCarga(async (s) => {
    let a = s.from('atividade').select('*').order('em', { ascending: false }).limit(limite);
    if (cliente_id) a = a.eq('cliente_id', cliente_id); if (lead_id) a = a.eq('lead_id', lead_id);
    return tudo({ as: a, ps: s.from('profiles').select('id,nome') });
  }, [cliente_id, lead_id]);
  return (<div className="card"><Estado {...d} vazio={d.as && !d.as.length && 'Nenhuma alteração registrada ainda.'}>
    {d.as?.map((a) => <div key={a.id} className="row" style={{ alignItems: 'flex-start' }}>
      <span className="mute" style={{ width: 118, flex: 'none' }}>{new Date(a.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
      <div style={{ minWidth: 0 }}><b>{a.por ? nomeDe(d.ps, a.por) : 'Sistema/Claude'}</b> {a.acao} <b>{TAB[a.tabela] || a.tabela}</b><div className="mute" style={{ wordBreak: 'break-word' }}>{a.resumo}</div></div></div>)}
  </Estado></div>);
}
export { Vazio };
