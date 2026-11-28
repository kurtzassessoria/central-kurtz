'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { q, sb, useCarga } from '@/lib/db';
import { Abas, Estado, Formulario, Vazio } from '@/components/ui';
import { DIAS, DIAS_OP, addDias, addMeses, segunda, hojeISO, dm, expandir, regraTxt, dow } from '@/lib/regras';
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
export default function Pagina() { return <Suspense fallback={<p className="mute">Carregando…</p>}><Calendario /></Suspense>; }
function intervalo(v, ref) {
  if (v === 'mes') { const i = segunda(ref.slice(0, 8) + '01'); return [i, addDias(i, 41)]; }
  if (v === 'semana') { const i = segunda(ref); return [i, addDias(i, 6)]; }
  if (v === 'dia') return [ref, ref];
  return [ref, addDias(ref, 30)];
}
function Calendario() {
  const hoje = hojeISO(); const [v, setV] = useState(useSearchParams().get('v') || 'semana'); const [ref, setRef] = useState(hoje); const [ed, setEd] = useState(null); const [cli, setCli] = useState('');
  const [a, b] = intervalo(v, ref);
  const d = useCarga(async (s) => {
    const [evs, ser, cls, tipos, ps] = await Promise.all([q(s.from('eventos').select('*, clientes(nome,cor_hue), leads(delivery)').or(`and(data.gte.${a},data.lte.${b}),and(data_original.gte.${a},data_original.lte.${b})`)),
      q(s.from('eventos_series').select('*, clientes(nome,cor_hue)')), q(s.from('clientes').select('id,nome,status').neq('status', 'Encerrado').order('nome')),
      q(s.from('listas').select('valor').eq('tipo', 'tipo_evento').eq('ativo', true).order('ordem')), q(s.from('profiles').select('id,nome').eq('ativo', true))]);
    return { evs, ser, cls, tipos: tipos.map((x) => x.valor), ps };
  }, [a, b]);
  const passo = (n) => setRef(v === 'mes' ? addMeses(ref.slice(0, 8) + '01', n) : addDias(ref, n * (v === 'semana' ? 7 : v === 'dia' ? 1 : 30)));
  const lista = d.evs ? expandir(d.ser, d.evs, a, b).filter((e) => !cli || e.cliente_id === cli) : [];
  const doDia = (x) => lista.filter((e) => e.data === x);
  const abrir = (e) => setEd(e.ocorrencia ? { ...e.serie, ...e, id: undefined, _oc: e, escopo: 'esta', hora: e.hora?.slice(0, 5) } : { ...e, hora: e.hora?.slice(0, 5), repetir: '' });
  const novo = (data) => setEd({ data, tipo: d.tipos?.[0], duracao_min: 60, repetir: '', cliente_id: cli || null });
  async function salvar(x) {
    const base = { titulo: x.titulo, tipo: x.tipo, cliente_id: x.cliente_id, hora: x.hora, duracao_min: x.duracao_min || 60, responsavel: x.responsavel };
    if (ed._oc) { const oc = ed._oc;
      if (x.escopo === 'serie') return q(sb().from('eventos_series').update(base).eq('id', oc.serie_id)).then(d.recarregar);
      return q(sb().from('eventos').insert({ ...base, serie_id: oc.serie_id, data_original: oc.data_original, data: x.data, descricao: x.descricao })).then(d.recarregar); }
    if (!ed.id && x.repetir) { const dd = new Date(x.data + 'T12:00');
      return q(sb().from('eventos_series').insert({ ...base, regra: x.repetir, desde: x.data, ate: x.ate, dia_semana: dd.getDay(), nth: Math.ceil(dd.getDate() / 7), dia_mes: dd.getDate(), n_meses: x.n_meses || 2 })).then(d.recarregar); }
    const r = { ...base, data: x.data, descricao: x.descricao };
    return q(ed.id ? sb().from('eventos').update(r).eq('id', ed.id) : sb().from('eventos').insert(r)).then(d.recarregar);
  }
  async function excluir(x) {
    if (ed._oc) { const oc = ed._oc; if (x.escopo === 'serie') return q(sb().from('eventos_series').delete().eq('id', oc.serie_id)).then(d.recarregar);
      return q(sb().from('eventos').insert({ serie_id: oc.serie_id, data_original: oc.data_original, data: oc.data, cancelado: true, cliente_id: oc.cliente_id })).then(d.recarregar); }
    return q(ed.serie_id ? sb().from('eventos').update({ cancelado: true }).eq('id', ed.id) : sb().from('eventos').delete().eq('id', ed.id)).then(d.recarregar);
  }
  const Ev = ({ e }) => <button className="ev" onClick={(x) => { x.stopPropagation(); abrir(e); }} style={{ borderLeft: `3px solid hsl(${e.clientes?.cor_hue ?? 220} 70% 50%)` }}>
    <b>{e.hora?.slice(0, 5)} {e.titulo || e.tipo}</b>{e.serie_id && <span className="mute"> ↻</span>}<div className="mute">{e.clientes?.nome || e.leads?.delivery || e.tipo}</div></button>;
  const titulo = v === 'mes' ? MESES[Number(ref.slice(5, 7)) - 1] + ' ' + ref.slice(0, 4) : v === 'dia' ? DIAS[dow(ref)] + ', ' + dm(ref) : dm(a) + ' a ' + dm(b);
  return (<>
    <div className="topo"><h1 className="h1">Agenda</h1><Abas abas={[['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia'], ['lista', 'Lista']]} ativa={v} mudar={setV} /></div>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
      <button className="btn" onClick={() => passo(-1)}>←</button><button className="btn" onClick={() => setRef(hoje)}>Hoje</button><button className="btn" onClick={() => passo(1)}>→</button>
      <b style={{ flex: 1, textTransform: 'capitalize' }}>{titulo}</b>
      <select className="btn" value={cli} onChange={(e) => setCli(e.target.value)}><option value="">Todos os clientes</option>{(d.cls || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
      <button className="btn pri" onClick={() => novo(v === 'dia' ? ref : hoje)}>+ Evento</button></div>
    <Estado carregando={d.carregando} erro={d.erro}>
      {v === 'mes' && <div className="cal">{DIAS.map((x, i) => <b key={x} className="mute cal-vazio" style={{ textAlign: 'center' }}>{DIAS[(i + 1) % 7].slice(0, 3)}</b>)}
        {Array.from({ length: 42 }, (_, i) => addDias(a, i)).map((x) => { const fora = x.slice(5, 7) !== ref.slice(5, 7), evs = doDia(x);
          return <div key={x} className={'cal-dia' + (fora && !evs.length ? ' cal-vazio' : '')} onClick={() => novo(x)} style={{ opacity: fora ? .55 : 1, borderColor: x === hoje ? 'var(--accent)' : undefined }}>
            <b style={{ fontSize: 12 }}><span className="so-mobile">{DIAS[dow(x)].slice(0, 3)} </span>{Number(x.slice(8))}</b>{evs.slice(0, 4).map((e) => <Ev key={e.id} e={e} />)}{evs.length > 4 && <span className="mute">+{evs.length - 4}</span>}</div>; })}</div>}
      {v === 'semana' && <div className="cal">{Array.from({ length: 7 }, (_, i) => addDias(a, i)).map((x) => <div key={x} className="cal-dia" style={{ minHeight: 220, borderColor: x === hoje ? 'var(--accent)' : undefined }} onClick={() => novo(x)}>
        <b>{DIAS[dow(x)].slice(0, 3)} {dm(x)}</b>{doDia(x).map((e) => <Ev key={e.id} e={e} />)}</div>)}</div>}
      {v === 'dia' && <div className="card">{!doDia(ref).length && <Vazio>Nada neste dia.</Vazio>}{doDia(ref).map((e) => <div key={e.id} className="row" style={{ cursor: 'pointer' }} onClick={() => abrir(e)}><b style={{ width: 54 }}>{e.hora?.slice(0, 5) || 'dia'}</b><span style={{ width: 4, alignSelf: 'stretch', background: `hsl(${e.clientes?.cor_hue ?? 220} 70% 50%)`, borderRadius: 2 }} /><div style={{ flex: 1 }}><b>{e.titulo || e.tipo}</b><div className="mute">{[e.clientes?.nome, e.tipo, e.duracao_min && e.duracao_min + ' min', e.serie && regraTxt(e.serie)].filter(Boolean).join(' · ')}</div></div></div>)}</div>}
      {v === 'lista' && <div className="card">{!lista.length && <Vazio>Nada nos próximos 30 dias.</Vazio>}{lista.map((e) => <div key={e.id} className="row" style={{ cursor: 'pointer' }} onClick={() => abrir(e)}><b style={{ width: 92 }}>{DIAS[dow(e.data)].slice(0, 3)} {dm(e.data)}</b><span style={{ width: 44 }}>{e.hora?.slice(0, 5)}</span><div style={{ flex: 1 }}><b>{e.titulo || e.tipo}</b><div className="mute">{[e.clientes?.nome, e.tipo, e.serie && regraTxt(e.serie)].filter(Boolean).join(' · ')}</div></div></div>)}</div>}
    </Estado>
    {ed && <Formulario titulo={ed._oc ? 'Evento recorrente' : ed.id ? 'Editar evento' : 'Novo evento'} sub={ed._oc && regraTxt(ed._oc.serie)} inicial={ed} fechar={() => setEd(null)} salvar={salvar} excluir={(ed.id || ed._oc) && excluir}
      campos={[...(ed._oc ? [{ k: 'escopo', l: 'Aplicar em', tipo: 'select', req: true, op: [['esta', 'Só nesta data'], ['serie', 'Em toda a série']], full: true }] : []),
        { k: 'titulo', l: 'Título *', req: true, full: true }, { k: 'tipo', l: 'Tipo *', tipo: 'select', req: true, op: d.tipos || [] }, { k: 'cliente_id', l: 'Cliente', tipo: 'select', op: (d.cls || []).map((c) => [c.id, c.nome]) },
        { k: 'data', l: 'Data *', tipo: 'date', req: true, se: (x) => !ed._oc || x.escopo === 'esta' }, { k: 'hora', l: 'Hora', tipo: 'time' }, { k: 'duracao_min', l: 'Duração (min)', tipo: 'number' },
        { k: 'responsavel', l: 'Responsável', tipo: 'select', op: (d.ps || []).map((p) => [p.id, p.nome]) },
        ...(!ed.id && !ed._oc ? [{ k: 'repetir', l: 'Repetir', tipo: 'select', op: [['semanal', 'Toda semana'], ['mensal_nth', 'Todo mês (mesma semana e dia)'], ['dia_mes', 'Todo mês (mesmo dia)'], ['a_cada_n_meses', 'A cada N meses']] },
          { k: 'n_meses', l: 'A cada quantos meses', tipo: 'number', se: (x) => x.repetir === 'a_cada_n_meses' }, { k: 'ate', l: 'Repetir até', tipo: 'date', se: (x) => !!x.repetir }] : []),
        { k: 'descricao', l: 'Descrição', tipo: 'textarea', se: (x) => !ed._oc || x.escopo === 'esta' }]} />}
  </>);
}
