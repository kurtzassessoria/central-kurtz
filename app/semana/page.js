'use client';
import { useState } from 'react';
import { q, sb, useCarga, tudo } from '@/lib/db';
import { Estado, Formulario, Vazio } from '@/components/ui';
import { Texto } from '@/components/Pauta';
import { segunda, addDias, hojeISO, dm, dmy } from '@/lib/regras';
// Tese, notas e decisões da semana. O Claude grava em tese_semana, notas_semana, decisoes e pauta_dia.
export default function Semana() {
  const [seg, setSeg] = useState(segunda(hojeISO())); const [ed, setEd] = useState(null); const fim = addDias(seg, 6);
  const d = useCarga((s) => tudo({ tese: q(s.from('tese_semana').select('*').eq('semana_inicio', seg).maybeSingle()), nota: q(s.from('notas_semana').select('*').eq('semana_inicio', seg).maybeSingle()),
    dec: q(s.from('decisoes').select('*').order('data', { ascending: false }).limit(60)), pautas: q(s.from('pauta_dia').select('*').gte('data', seg).lte('data', fim).order('data')) }), [seg]);
  if (d.carregando || d.erro) return <><h1 className="h1">Semana</h1><Estado {...d} /></>;
  const agora = () => new Date().toISOString();
  const gTese = d.admin ? (texto) => { const [t, ...r] = texto.split('\n\n## Prioridades\n'); return q(sb().from('tese_semana').upsert({ semana_inicio: seg, tese: t, prioridades: r.join('') || null, atualizado_em: agora() })); } : null;
  const gNota = d.admin ? (texto) => q(sb().from('notas_semana').upsert({ semana_inicio: seg, texto, atualizado_em: agora() })) : null;
  const del = (t, col, v) => q(sb().from(t).delete().eq(col, v)).then(d.recarregar);
  return (<>
    <div className="topo"><h1 className="h1">Semana de {dm(seg)} a {dm(fim)}</h1><button className="btn" onClick={() => setSeg(addDias(seg, -7))}>←</button><button className="btn" onClick={() => setSeg(segunda(hojeISO()))}>Esta semana</button><button className="btn" onClick={() => setSeg(addDias(seg, 7))}>→</button></div>
    <div className="col2"><div className="pilha">
      <section className="card"><div className="sec"><b>Tese da semana</b>{d.admin && <button className="btn" onClick={() => setEd({ t: 'tese', ...(d.tese || {}) })}>{d.tese ? 'Editar' : 'Escrever'}</button>}</div>
        {d.tese ? <Texto texto={d.tese.tese + (d.tese.prioridades ? '\n\n## Prioridades\n' + d.tese.prioridades : '')} salvar={gTese} /> : <Vazio>Sem tese para esta semana.</Vazio>}</section>
      <section className="card"><div className="sec"><b>Pautas do dia</b><span className="mute">{d.pautas.length}</span></div>{!d.pautas.length && <Vazio>Nenhuma pauta nesta semana.</Vazio>}
        {d.pautas.map((p) => <div key={p.data} className="row" style={{ alignItems: 'flex-start' }}><b style={{ width: 54 }}>{dm(p.data)}</b><div style={{ flex: 1, minWidth: 0 }}><Texto texto={p.texto} salvar={d.admin ? (texto) => q(sb().from('pauta_dia').upsert({ data: p.data, texto, atualizado_em: agora() })) : null} /></div>{d.admin && <button className="btn" onClick={() => setEd({ t: 'pauta', ...p })}>Editar</button>}</div>)}
        {d.admin && <button className="btn" style={{ marginTop: 8 }} onClick={() => setEd({ t: 'pauta', data: hojeISO(), _novo: true })}>+ Pauta</button>}</section>
      <section className="card"><div className="sec"><b>Notas da semana</b>{d.admin && <button className="btn" onClick={() => setEd({ t: 'nota', ...(d.nota || {}) })}>{d.nota ? 'Editar' : 'Escrever'}</button>}</div>
        {d.nota ? <Texto texto={d.nota.texto} salvar={gNota} /> : <Vazio>Sem notas nesta semana.</Vazio>}</section></div>
    <section className="card"><div className="sec"><b>Decisões</b>{d.admin && <button className="btn dark" onClick={() => setEd({ t: 'dec', data: hojeISO() })}>+ Decisão</button>}</div>
      {!d.dec.length && <Vazio>Nenhuma decisão registrada.</Vazio>}
      {d.dec.map((x) => <div key={x.id} className="row" style={{ alignItems: 'flex-start', cursor: d.admin ? 'pointer' : 'default' }} onClick={() => d.admin && setEd({ t: 'dec', ...x })}><span className="mute" style={{ width: 80 }}>{dmy(x.data)}</span><div style={{ flex: 1 }}><b>{x.titulo}</b>{x.contexto && <div className="texto mute">{x.contexto}</div>}</div></div>)}</section></div>
    {ed?.t === 'tese' && <Formulario titulo="Tese da semana" inicial={ed} fechar={() => setEd(null)} campos={[{ k: 'tese', l: 'Tese *', tipo: 'textarea', req: true }, { k: 'prioridades', l: 'Prioridades', tipo: 'textarea', rows: 6 }]}
      salvar={(v) => q(sb().from('tese_semana').upsert({ ...v, semana_inicio: seg, atualizado_em: new Date().toISOString() })).then(d.recarregar)} excluir={d.tese && (() => del('tese_semana', 'semana_inicio', seg))} />}
    {ed?.t === 'nota' && <Formulario titulo="Notas da semana" inicial={ed} fechar={() => setEd(null)} campos={[{ k: 'texto', l: 'Texto *', tipo: 'textarea', req: true, rows: 8 }]}
      salvar={(v) => q(sb().from('notas_semana').upsert({ ...v, semana_inicio: seg, atualizado_em: new Date().toISOString() })).then(d.recarregar)} excluir={d.nota && (() => del('notas_semana', 'semana_inicio', seg))} />}
    {ed?.t === 'pauta' && <Formulario titulo="Pauta do dia" inicial={ed} fechar={() => setEd(null)} campos={[{ k: 'data', l: 'Data *', tipo: 'date', req: true }, { k: 'texto', l: 'Pauta *', tipo: 'textarea', req: true, rows: 10 }]}
      salvar={(v) => q(sb().from('pauta_dia').upsert({ ...v, atualizado_em: new Date().toISOString() })).then(d.recarregar)} excluir={!ed._novo && (() => del('pauta_dia', 'data', ed.data))} />}
    {ed?.t === 'dec' && <Formulario titulo={ed.id ? 'Editar decisão' : 'Nova decisão'} inicial={ed} fechar={() => setEd(null)} campos={[{ k: 'data', l: 'Data *', tipo: 'date', req: true }, { k: 'titulo', l: 'Decisão *', req: true }, { k: 'contexto', l: 'Contexto', tipo: 'textarea', rows: 5 }]}
      salvar={(v) => q(ed.id ? sb().from('decisoes').update(v).eq('id', ed.id) : sb().from('decisoes').insert(v)).then(d.recarregar)} excluir={ed.id && (() => del('decisoes', 'id', ed.id))} />}
  </>);
}
