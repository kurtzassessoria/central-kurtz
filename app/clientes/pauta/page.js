'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { q, sb, useCarga, tudo } from '@/lib/db';
import { Estado, Esqueleto } from '@/components/ui';
import Markdown from '@/components/Markdown';
import { dmy, DIAS } from '@/lib/regras';

export const SECOES = [
  ['resultados_mes', 'Resultados do mês', 'antes'], ['pontos_atencao', 'Pontos de atenção', 'antes'], ['decisoes_pendentes', 'Decisões pendentes', 'antes'], ['fechamento_ano', 'Fechamento de fim de ano', 'antes'],
  ['anotacoes', 'Anotações da reunião', 'durante'], ['decisoes_tomadas', 'Decisões tomadas', 'durante'], ['proximos_passos', 'Próximos passos', 'durante']];
export default function Pagina() { return <Suspense fallback={<Esqueleto />}><Pauta /></Suspense>; }

function Secao({ n, chave, titulo, fase, valor, salvar }) {
  const [txt, setTxt] = useState(valor ?? ''); const [edit, setEdit] = useState(false); const [st, setSt] = useState(''); const tm = useRef(null), ult = useRef(valor ?? '');
  useEffect(() => { if (!edit) { setTxt(valor ?? ''); ult.current = valor ?? ''; } }, [valor, edit]);
  const grava = async (v) => { if (v === ult.current) return; setSt('Salvando…'); try { await salvar(chave, v); ult.current = v; setSt('Salvo ✓'); } catch (e) { setSt('Erro: ' + (e.message || e)); } };
  const muda = (v) => { setTxt(v); setSt('Digitando…'); clearTimeout(tm.current); tm.current = setTimeout(() => grava(v), 800); };
  const fecha = async () => { clearTimeout(tm.current); await grava(txt); setEdit(false); };
  useEffect(() => () => clearTimeout(tm.current), []);
  const vazio = !txt.trim();
  return (<section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ width: 30, height: 30, borderRadius: '50%', background: fase === 'antes' ? '#141311' : '#E8450A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13 }}>{n}</span>
      <div style={{ flex: 1 }}><b style={{ fontSize: 18, letterSpacing: '-.02em' }}>{titulo}</b><div className="mute" style={{ fontSize: 11 }}>{fase === 'antes' ? 'Preparada antes da reunião' : 'Preenchida durante a reunião'}</div></div>
      {st && <span className="mute" style={{ fontSize: 12 }}>{st}</span>}
      <button className="btn" onClick={() => (edit ? fecha() : setEdit(true))}>{edit ? 'Concluir' : vazio ? 'Escrever' : 'Editar'}</button></div>
    {edit ? <textarea className="inp" rows={Math.max(6, txt.split('\n').length + 1)} autoFocus value={txt} onChange={(e) => muda(e.target.value)} onBlur={() => { clearTimeout(tm.current); grava(txt); }} placeholder="Markdown: **negrito**, *itálico*, # título, - lista" style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 13, resize: 'vertical' }} />
      : vazio ? <div onClick={() => setEdit(true)} style={{ cursor: 'pointer', padding: '14px 16px', borderRadius: 18, border: '1.5px dashed #D2C8C0', color: 'var(--mute)', fontWeight: 600 }}>Seção vazia — {fase === 'antes' ? 'ainda não foi preparada.' : 'preencha durante a reunião.'} Clique para escrever.</div>
        : <Markdown texto={txt} />}
  </section>);
}

function Pauta() {
  const sp = useSearchParams(), cliente = sp.get('cliente'), ev = sp.get('ev'), serie = sp.get('serie'), data = sp.get('data');
  const d = useCarga((s) => tudo({
    c: q(s.from('clientes').select('id,nome').eq('id', cliente).maybeSingle()),
    e: ev ? q(s.from('eventos').select('titulo,tipo,data,hora').eq('id', ev).maybeSingle()) : q(s.from('eventos_series').select('titulo,tipo,hora').eq('id', serie).maybeSingle()),
    p: q(ev ? s.from('pautas_reuniao').select('*').eq('evento_id', ev).maybeSingle() : s.from('pautas_reuniao').select('*').eq('serie_id', serie).eq('data', data).is('evento_id', null).maybeSingle()) }), [cliente, ev, serie, data]);
  const idRef = useRef(null), fila = useRef(Promise.resolve());
  useEffect(() => { if (d.p?.id) idRef.current = d.p.id; }, [d.p]);
  // Cada gravação espera a anterior: a primeira cria a linha, as seguintes atualizam.
  const salvar = (chave, v) => (fila.current = fila.current.catch(() => {}).then(async () => {
    if (idRef.current) return q(sb().from('pautas_reuniao').update({ [chave]: v }).eq('id', idRef.current));
    const r = await q(sb().from('pautas_reuniao').insert({ cliente_id: cliente, evento_id: ev || null, serie_id: ev ? null : serie, data: ev ? null : data, [chave]: v }).select('id').single()); idRef.current = r.id; }));
  if (d.carregando || d.erro) return <Estado {...d} />;
  const e = d.e || {}, dia = ev ? e.data : data, dw = dia ? DIAS[new Date(dia + 'T12:00').getDay()] : '';
  return (<div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 860 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><Link className="btn" href={'/clientes/ficha?id=' + cliente + '&aba=' + encodeURIComponent('Reuniões e notas')}>← Voltar</Link>
      <div><h1 className="h1" style={{ margin: 0, fontWeight: 800, letterSpacing: '-.04em' }}>{d.c?.nome || 'Cliente'}</h1><div className="mute" style={{ fontWeight: 600 }}>{e.tipo || 'Reunião'} · {dia ? dw + ', ' + dmy(dia) : ''}{e.hora ? ' às ' + e.hora.slice(0, 5) : ''}</div></div></div>
    {SECOES.map(([k, t, f], i) => <Secao key={k} n={i + 1} chave={k} titulo={t} fase={f} valor={d.p?.[k]} salvar={salvar} />)}
  </div>);
}
