'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { q, sb, useCarga } from '@/lib/db';
import { Abas, Estado, Formulario, Vazio, Esqueleto } from '@/components/ui';
import { DIAS, DIAS_OP, addDias, addMeses, segunda, hojeISO, dm, expandir, regraTxt, dow } from '@/lib/regras';
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
export default function Pagina() { return <Suspense fallback={<Esqueleto />}><Calendario /></Suspense>; }
function intervalo(v, ref) {
  if (v === 'mes') { const i = segunda(ref.slice(0, 8) + '01'); return [i, addDias(i, 41)]; }
  if (v === 'semana') { const i = segunda(ref); return [i, addDias(i, 6)]; }
  if (v === 'dia') return [ref, ref];
  return [ref, addDias(ref, 30)];
}
const H0 = 6, H1 = 23, PX = 52, minDe = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const cor = (e) => `hsl(${e.clientes?.cor_hue ?? 220} 62% 46%)`;
// Grade de horas no estilo do Google Agenda: dias em colunas, horas à esquerda, eventos posicionados pela hora e duração.
function Grade({ dias, evs, tars, hoje, abrir, novo, irDia }) {
  const agora = useRef(null), [min, setMin] = useState(null);
  useEffect(() => { const f = () => { const n = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })); setMin(n.getHours() * 60 + n.getMinutes()); }; f(); const t = setInterval(f, 60000); return () => clearInterval(t); }, []);
  useEffect(() => { agora.current?.scrollIntoView({ block: 'center' }); }, [dias[0], min === null]);
  const cols = { gridTemplateColumns: `56px repeat(${dias.length}, minmax(0,1fr))` }, horas = Array.from({ length: H1 - H0 }, (_, i) => H0 + i);
  const dia = (x) => evs.filter((e) => e.data === x), cDia = (x) => dia(x).filter((e) => e.hora).sort((a, b) => a.hora.localeCompare(b.hora)), todo = (x) => [...dia(x).filter((e) => !e.hora).map((e) => ({ e })), ...tars.filter((t) => t.prazo === x).map((t) => ({ t }))];
  const temTodo = dias.some((x) => todo(x).length);
  function pos(lista) { const fim = [], out = []; lista.forEach((e) => { const ini = minDe(e.hora); let k = fim.findIndex((f) => f <= ini); if (k < 0) { k = fim.length; fim.push(0); } fim[k] = ini + (e.duracao_min || 60); out.push({ e, k }); }); const n = Math.max(1, fim.length); return out.map((o) => ({ ...o, n })); }
  return (<div className="gc">
    <div className="gc-head" style={cols}><span />{dias.map((x) => <button key={x} className={'gc-dh' + (x === hoje ? ' hoje' : '')} onClick={() => irDia(x)}><small>{DIAS[dow(x)].slice(0, 3).toUpperCase()}.</small><b>{Number(x.slice(8))}</b></button>)}</div>
    {temTodo && <div className="gc-todo" style={cols}><span className="gc-fuso">dia todo</span>{dias.map((x) => <div key={x}>{todo(x).map(({ e, t }) => e
      ? <button key={e.id} className="gc-chip" style={{ background: cor(e) }} onClick={() => abrir(e)}>{e.titulo || e.tipo}</button>
      : <Link key={t.id} href="/tarefas" className="gc-chip tar"><i />{t.titulo}</Link>)}</div>)}</div>}
    <div className="gc-body" style={cols}>
      <div className="gc-horas">{horas.map((h) => <span key={h} style={{ height: PX }}><em>{h}:00</em></span>)}</div>
      {dias.map((x) => <div key={x} className="gc-col" style={{ height: (H1 - H0) * PX }} onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(), m = Math.floor((ev.clientY - r.top) / PX * 2) * 30 + H0 * 60; novo(x, String(Math.floor(m / 60)).padStart(2, '0') + ':' + (m % 60 ? '30' : '00')); }}>
        {pos(cDia(x)).map(({ e, k, n }) => { const ini = minDe(e.hora), dur = Math.max(e.duracao_min || 60, 25);
          return <button key={e.id} className="gc-ev" onClick={(ev) => { ev.stopPropagation(); abrir(e); }} style={{ top: (ini - H0 * 60) / 60 * PX + 1, height: dur / 60 * PX - 2, left: `calc(${k / n * 100}% + 2px)`, width: `calc(${100 / n}% - 4px)`, background: cor(e) }}>
            <b>{e.titulo || e.tipo}</b><span>{e.hora.slice(0, 5)}{e.clientes?.nome ? ' · ' + e.clientes.nome : ''}</span></button>; })}
        {x === hoje && min !== null && min >= H0 * 60 && min <= H1 * 60 && <div ref={agora} className="gc-agora" style={{ top: (min - H0 * 60) / 60 * PX }}><i /></div>}
      </div>)}
    </div></div>);
}
function Calendario() {
  const hoje = hojeISO(); const [v, setV] = useState(useSearchParams().get('v') || 'semana'); const [ref, setRef] = useState(hoje); const [ed, setEd] = useState(null); const [cli, setCli] = useState('');
  const [a, b] = intervalo(v, ref);
  const d = useCarga(async (s) => {
    const [evs, ser, cls, tipos, ps, tars] = await Promise.all([q(s.from('eventos').select('*, clientes(nome,cor_hue), leads(delivery)').or(`and(data.gte.${a},data.lte.${b}),and(data_original.gte.${a},data_original.lte.${b})`)),
      q(s.from('eventos_series').select('*, clientes(nome,cor_hue)')), q(s.from('clientes').select('id,nome,status').neq('status', 'Encerrado').order('nome')),
      q(s.from('listas').select('valor').eq('tipo', 'tipo_evento').eq('ativo', true).order('ordem')), q(s.from('profiles').select('id,nome').eq('ativo', true)), q(s.from('tarefas').select('id,titulo,prazo,clientes(nome)').neq('status', 'Feita').gte('prazo', a).lte('prazo', b))]);
    return { evs, ser, cls, tipos: tipos.map((x) => x.valor), ps, tars };
  }, [a, b]);
  const passo = (n) => setRef(v === 'mes' ? addMeses(ref.slice(0, 8) + '01', n) : addDias(ref, n * (v === 'semana' ? 7 : v === 'dia' ? 1 : 30)));
  const lista = d.evs ? expandir(d.ser, d.evs, a, b).filter((e) => !cli || e.cliente_id === cli) : [];
  const doDia = (x) => lista.filter((e) => e.data === x);
  const abrir = (e) => setEd(e.ocorrencia ? { ...e.serie, ...e, id: undefined, _oc: e, escopo: 'esta', hora: e.hora?.slice(0, 5) } : { ...e, hora: e.hora?.slice(0, 5), repetir: '' });
  const novo = (data, hora) => setEd({ data, hora, tipo: d.tipos?.[0], duracao_min: 60, repetir: '', cliente_id: cli || null });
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
  const Ev = ({ e }) => <button className="ev" onClick={(x) => { x.stopPropagation(); abrir(e); }}>
    <b><i style={{ background: `hsl(${e.clientes?.cor_hue ?? 220} 70% 50%)` }} />{e.hora?.slice(0, 5)} {e.titulo || e.tipo}</b>{e.serie_id && <span className="mute"> ↻</span>}<div className="mute">{e.clientes?.nome || e.leads?.delivery || e.tipo}</div></button>;
  const m1 = MESES[Number(a.slice(5, 7)) - 1], m2 = MESES[Number(b.slice(5, 7)) - 1];
  const titulo = v === 'mes' ? MESES[Number(ref.slice(5, 7)) - 1] + ' de ' + ref.slice(0, 4) : v === 'dia' ? DIAS[dow(ref)] + ', ' + Number(ref.slice(8)) + ' de ' + MESES[Number(ref.slice(5, 7)) - 1] + ' de ' + ref.slice(0, 4)
    : v === 'semana' ? (m1 === m2 ? m1 + ' de ' + a.slice(0, 4) : m1.slice(0, 3) + ' – ' + m2.slice(0, 3) + ' de ' + b.slice(0, 4)) : dm(a) + ' a ' + dm(b);
  return (<>
    <div className="gc-bar">
      <button className="btn" onClick={() => setRef(hoje)}>Hoje</button>
      <span className="gc-nav"><button className="btn ic" onClick={() => passo(-1)} aria-label="Anterior">‹</button><button className="btn ic" onClick={() => passo(1)} aria-label="Próximo">›</button></span>
      <h1 className="gc-titulo">{titulo}</h1>
      <select className="btn gc-sel" value={cli} onChange={(e) => setCli(e.target.value)}><option value="">Todos os clientes</option>{(d.cls || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
      <select className="btn gc-sel" value={v} onChange={(e) => setV(e.target.value)} aria-label="Visualização">{[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['lista', 'Lista']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <button className="btn pri" onClick={() => novo(v === 'dia' ? ref : hoje)}>+ Evento</button></div>
    <Estado carregando={d.carregando} erro={d.erro}>
      {v === 'mes' && <div className="cal">{DIAS.map((x, i) => <b key={x} className="mute cal-vazio" style={{ textAlign: 'center' }}>{DIAS[(i + 1) % 7].slice(0, 3)}</b>)}
        {Array.from({ length: 42 }, (_, i) => addDias(a, i)).map((x) => { const fora = x.slice(5, 7) !== ref.slice(5, 7), evs = doDia(x);
          return <div key={x} className={'cal-dia' + (fora && !evs.length ? ' cal-vazio' : '')} onClick={() => novo(x)} style={{ opacity: fora ? .55 : 1, borderColor: x === hoje ? 'var(--accent)' : undefined }}>
            <b style={{ fontSize: 12 }}><span className="so-mobile">{DIAS[dow(x)].slice(0, 3)} </span>{Number(x.slice(8))}</b>{evs.slice(0, 4).map((e) => <Ev key={e.id} e={e} />)}{evs.length > 4 && <span className="mute">+{evs.length - 4}</span>}</div>; })}</div>}
      {(v === 'semana' || v === 'dia') && <Grade dias={v === 'dia' ? [ref] : Array.from({ length: 7 }, (_, i) => addDias(a, i))} evs={lista} tars={d.tars || []} hoje={hoje} abrir={abrir} novo={novo} irDia={(x) => { setRef(x); setV('dia'); }} />}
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
