'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { q, sb, useCarga, tudo } from '@/lib/db';
import { Estado, Esqueleto } from '@/components/ui';
import Markdown from '@/components/Markdown';
import EditorRico from '@/components/EditorRico';
import { DataInput } from '@/components/DataPicker';
import { dmy, DIAS } from '@/lib/regras';

export const SECOES = [
  ['resultados_mes', 'Resultados do mês', 'antes'], ['pontos_atencao', 'Pontos de atenção', 'antes'], ['decisoes_pendentes', 'Decisões pendentes', 'antes'], ['fechamento_ano', 'Fechamento de fim de ano', 'antes'],
  ['anotacoes', 'Anotações da reunião', 'durante'], ['decisoes_tomadas', 'Decisões tomadas', 'durante'], ['proximos_passos', 'Próximos passos', 'durante']];
export default function Pagina() { return <Suspense fallback={<Esqueleto />}><Pauta /></Suspense>; }

function Secao({ n, chave, titulo, fase, valor, salvar }) {
  const [txt, setTxt] = useState(valor ?? ''); const [edit, setEdit] = useState(false); const [st, setSt] = useState(''); const tm = useRef(null), ult = useRef(valor ?? ''), pend = useRef(null), salvarRef = useRef(salvar);
  salvarRef.current = salvar;
  // Só puxa do servidor quando o valor de lá muda (antes voltava ao texto antigo ao clicar em Concluir e parecia que não tinha salvo).
  useEffect(() => { if (pend.current === null) { setTxt(valor ?? ''); ult.current = valor ?? ''; } }, [valor]);
  const grava = async (v) => { clearTimeout(tm.current); if (v === ult.current) { pend.current = null; return; } setSt('Salvando…'); try { await salvar(chave, v); ult.current = v; if (pend.current === v) pend.current = null; setSt('Salvo ✓'); } catch (e) { setSt('Erro ao salvar: ' + (e.message || e) + ' — tente de novo.'); } };
  const muda = (v) => { setTxt(v); pend.current = v; setSt('Digitando…'); clearTimeout(tm.current); tm.current = setTimeout(() => grava(v), 800); };
  const fecha = async () => { clearTimeout(tm.current); await grava(txt); setEdit(false); };
  // Se sair da tela (Voltar) com texto ainda pendente, grava antes de ir embora.
  useEffect(() => () => { clearTimeout(tm.current); if (pend.current !== null && pend.current !== ult.current) salvarRef.current(chave, pend.current).catch(() => {}); }, []);
  const vazio = !txt.trim();
  return (<section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ width: 30, height: 30, borderRadius: '50%', background: fase === 'antes' ? '#141311' : '#E8450A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13 }}>{n}</span>
      <div style={{ flex: 1 }}><b style={{ fontSize: 18, letterSpacing: '-.02em' }}>{titulo}</b><div className="mute" style={{ fontSize: 11 }}>{fase === 'antes' ? 'Preparada antes da reunião' : 'Preenchida durante a reunião'}</div></div>
      {st && <span className="mute" style={{ fontSize: 12 }}>{st}</span>}
      <button className="btn" onClick={() => (edit ? fecha() : setEdit(true))}>{edit ? 'Concluir' : vazio ? 'Escrever' : 'Editar'}</button></div>
    {edit ? <EditorRico valor={txt} onChange={muda} onBlur={() => { clearTimeout(tm.current); grava(txt); }} placeholder="Escreva aqui. Use os botões acima (negrito, título, lista) ou Ctrl+B / Ctrl+I." />
      : vazio ? <div onClick={() => setEdit(true)} style={{ cursor: 'pointer', padding: '14px 16px', borderRadius: 18, border: '1.5px dashed #D2C8C0', color: 'var(--mute)', fontWeight: 600 }}>Seção vazia — {fase === 'antes' ? 'ainda não foi preparada.' : 'preencha durante a reunião.'} Clique para escrever.</div>
        : <Markdown texto={txt} />}
  </section>);
}

function QuandoReuniao({ dia, hora, tipo, mover }) {
  const [ed, setEd] = useState(false), [dt, setDt] = useState(dia || ''), [hr, setHr] = useState((hora || '').slice(0, 5)), [st, setSt] = useState('');
  const dw = dia ? DIAS[new Date(dia + 'T12:00').getDay()] : '';
  const abre = () => { setDt(dia || ''); setHr((hora || '').slice(0, 5)); setSt(''); setEd(true); };
  const salva = async () => { if (!dt) { setSt('Escolha a data.'); return; } setSt('Salvando…'); try { await mover(dt, hr); setEd(false); setSt(''); } catch (x) { setSt('Erro: ' + (x.message || x)); } };
  if (!ed) return (<div className="mute" style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>{tipo || 'Reunião'} · {dia ? dw + ', ' + dmy(dia) : ''}{hora ? ' às ' + hora.slice(0, 5) : ''}
    <button className="btn" style={{ padding: '4px 12px', fontSize: 12 }} onClick={abre}>Alterar data</button></div>);
  return (<div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
    <DataInput value={dt} onChange={setDt} /><input className="inp" type="time" value={hr} onChange={(e) => setHr(e.target.value)} />
    <button className="btn" onClick={salva}>Salvar</button><button className="btn" onClick={() => setEd(false)}>Cancelar</button>{st && <span className="mute" style={{ fontSize: 12 }}>{st}</span>}</div>);
}

function Pauta() {
  const router = useRouter();
  const sp = useSearchParams(), cliente = sp.get('cliente'), ev = sp.get('ev'), serie = sp.get('serie'), data = sp.get('data');
  const d = useCarga((s) => tudo({
    c: q(s.from('clientes').select('id,nome').eq('id', cliente).maybeSingle()),
    e: ev ? q(s.from('eventos').select('titulo,tipo,data,hora').eq('id', ev).maybeSingle()) : q(s.from('eventos_series').select('titulo,tipo,hora,duracao_min,responsavel').eq('id', serie).maybeSingle()),
    p: q(ev ? s.from('pautas_reuniao').select('*').eq('evento_id', ev).maybeSingle() : s.from('pautas_reuniao').select('*').eq('serie_id', serie).eq('data', data).is('evento_id', null).maybeSingle()) }), [cliente, ev, serie, data]);
  const idRef = useRef(null), fila = useRef(Promise.resolve());
  useEffect(() => { if (d.p?.id) idRef.current = d.p.id; }, [d.p]);
  // Cada gravação espera a anterior: a primeira cria a linha, as seguintes atualizam.
  const salvar = (chave, v) => (fila.current = fila.current.catch(() => {}).then(async () => {
    if (idRef.current) return q(sb().from('pautas_reuniao').update({ [chave]: v }).eq('id', idRef.current));
    const r = await q(sb().from('pautas_reuniao').insert({ cliente_id: cliente, evento_id: ev || null, serie_id: ev ? null : serie, data: ev ? null : data, [chave]: v }).select('id').single()); idRef.current = r.id; }));
  // Reagendar: evento avulso atualiza a linha; ocorrência de série vira exceção (como no Calendário) e a pauta acompanha.
  const mover = async (novaData, novaHora) => {
    const hora = novaHora || null;
    if (ev) { await q(sb().from('eventos').update({ data: novaData, hora }).eq('id', ev)); return d.recarregar(); }
    const ja = await q(sb().from('eventos').select('id').eq('serie_id', serie).eq('data_original', data).maybeSingle());
    let id = ja?.id;
    if (id) await q(sb().from('eventos').update({ data: novaData, hora, cancelado: false }).eq('id', id));
    else id = (await q(sb().from('eventos').insert({ serie_id: serie, data_original: data, data: novaData, hora, titulo: d.e?.titulo, tipo: d.e?.tipo, cliente_id: cliente, duracao_min: d.e?.duracao_min || 60, responsavel: d.e?.responsavel }).select('id').single())).id;
    await fila.current.catch(() => {});
    if (idRef.current) await q(sb().from('pautas_reuniao').update({ evento_id: id, serie_id: null, data: null }).eq('id', idRef.current));
    router.replace('/clientes/pauta?cliente=' + cliente + '&ev=' + id);
  };
  if (d.carregando || d.erro) return <Estado {...d} />;
  const e = d.e || {}, dia = ev ? e.data : data;
  return (<div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 860 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><Link className="btn" href={'/clientes/ficha?id=' + cliente + '&aba=' + encodeURIComponent('Reuniões e notas')}>← Voltar</Link>
      <div><h1 className="h1" style={{ margin: 0, fontWeight: 800, letterSpacing: '-.04em' }}>{d.c?.nome || 'Cliente'}</h1><QuandoReuniao dia={dia} hora={e.hora} tipo={e.tipo} mover={mover} /></div></div>
    {SECOES.map(([k, t, f], i) => <Secao key={k} n={i + 1} chave={k} titulo={t} fase={f} valor={d.p?.[k]} salvar={salvar} />)}
  </div>);
}
