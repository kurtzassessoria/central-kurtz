'use client';
import { IcArq } from './ui';
import { useState } from 'react';
import Link from 'next/link';
import { q, sb, useCarga, tudo } from '@/lib/db';
import { Barra, Estado, Formulario } from './ui';
import { dm, hojeISO, PERFIS } from '@/lib/regras';
const perfilNome = (p) => (PERFIS.find((x) => x[0] === p) || [p, ''])[1];
export const atualizarPasso = (id, v) => q(sb().from('onboarding_passos').update(v).eq('id', id));
function Passo({ p, ps, editar, recarregar }) {
  const hoje = hojeISO(), venc = p.status === 'pendente' && p.prazo && p.prazo < hoje;
  return (<div className="row" style={{ opacity: p.status === 'pulado' ? .6 : 1 }}>
    <button className={'check' + (p.status === 'feito' ? ' on' : '')} aria-label="Feito" onClick={async () => { await atualizarPasso(p.id, { status: p.status === 'feito' ? 'pendente' : 'feito' }); recarregar(); }}>{p.status === 'feito' ? '✓' : ''}</button>
    <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => editar(p)}>
      <div className="b" style={{ textDecoration: p.status !== 'pendente' ? 'line-through' : 'none' }}>{p.titulo}</div>
      <span className="mute">D+{p.prazo_dias} · {dm(p.prazo)} · {ps.find((x) => x.id === p.responsavel)?.nome || perfilNome(p.responsavel_perfil) || 'sem responsável'}
        {p.status === 'feito' && ' · feito ' + dm(p.concluido_em)}{p.status === 'pulado' && ' · pulado: ' + p.motivo_pulo}{p.nota && ' · ' + p.nota}</span></div>
    {venc && <span className="late">venceu {dm(p.prazo)}</span>}
    {p.prazo === hoje && p.status === 'pendente' && <span className="tag r">hoje</span>}
  </div>);
}
const camposPasso = (ps) => [{ k: 'titulo', l: 'Passo *', req: true, full: true }, { k: 'fase', l: 'Fase *', req: true }, { k: 'prazo', l: 'Prazo', tipo: 'date' },
  { k: 'responsavel', l: 'Responsável', tipo: 'select', op: ps.map((p) => [p.id, p.nome]) }, { k: 'status', l: 'Status', tipo: 'select', req: true, op: [['pendente', 'Pendente'], ['feito', 'Feito'], ['pulado', 'Pulado']] },
  { k: 'motivo_pulo', l: 'Motivo do pulo *', req: true, se: (v) => v.status === 'pulado', full: true }, { k: 'nota', l: 'Nota', tipo: 'textarea' }];
// Aba Onboarding da ficha do cliente
export function OnboardingCliente({ cliente_id, status }) {
  const d = useCarga((s) => tudo({ passos: q(s.from('onboarding_passos').select('*').eq('cliente_id', cliente_id).order('fase_ordem').order('ordem')), ps: q(s.from('profiles').select('id,nome').eq('ativo', true)) }), [cliente_id]);
  const [ed, setEd] = useState(null); const [erro, setErro] = useState('');
  const P = d.passos || [], feitos = P.filter((p) => p.status !== 'pendente').length, fases = [...new Set(P.map((p) => p.fase_ordem + '|' + p.fase))];
  async function gerar() { setErro(''); try { await q(sb().rpc('criar_onboarding', { cid: cliente_id, d0: hojeISO() })); d.recarregar(); } catch (e) { setErro(e.message); } }
  const salvar = async (v) => { if (ed.id) await atualizarPasso(ed.id, v); else await q(sb().from('onboarding_passos').insert({ ...v, cliente_id, fase_ordem: ed.fase_ordem || 9, ordem: 99, prazo_dias: 0 })); d.recarregar(); };
  return (<Estado {...d}><div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    {erro && <div className="err">{erro}</div>}
    {!P.length ? <div className="vazio">Nenhum checklist de onboarding para este cliente. <button className="btn dark" onClick={gerar}>Gerar a partir do modelo</button></div> : <>
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><b>{feitos} de {P.length} passos</b><Barra pct={feitos / P.length * 100} />
        <span className="mute">{status === 'Onboarding' ? 'Ao concluir tudo o cliente vira Ativo.' : 'Status: ' + status}</span>
        <button className="btn" onClick={() => setEd({ status: 'pendente', fase: fases.at(-1)?.split('|')[1] || 'Extra' })}>+ Passo</button></div>
      {fases.map((f) => { const [, nome] = f.split('|'), arr = P.filter((p) => p.fase_ordem + '|' + p.fase === f), ok = arr.filter((p) => p.status !== 'pendente').length, ds = arr.map((p) => p.prazo_dias);
        return (<div key={f} className="card"><div style={{ display: 'flex', gap: 10, alignItems: 'baseline', marginBottom: 4 }}><b style={{ flex: 1 }}>{nome} <span className="mute">D{Math.min(...ds)}{Math.max(...ds) > Math.min(...ds) ? '–D' + Math.max(...ds) : ''}</span></b><span className="mute">{ok}/{arr.length}</span></div>
          {arr.map((p) => <Passo key={p.id} p={p} ps={d.ps} editar={setEd} recarregar={d.recarregar} />)}</div>); })}</>}
    {ed && <Formulario titulo={ed.id ? 'Editar passo' : 'Novo passo'} inicial={ed} fechar={() => setEd(null)} campos={camposPasso(d.ps)} salvar={salvar}
      excluir={ed.id && (async () => { await q(sb().from('onboarding_passos').delete().eq('id', ed.id)); d.recarregar(); })} />}
  </div></Estado>);
}
// Bloco da tela Hoje: passos vencidos ou do dia, por cliente
export function OnboardingHoje({ arq, arquivar }) {
  const hoje = hojeISO();
  const d = useCarga((s) => tudo({ passos: q(s.from('onboarding_passos').select('*, clientes(nome,status)').eq('status', 'pendente').lte('prazo', hoje).order('prazo')), ps: q(s.from('profiles').select('id,nome')) }), []);
  const [pular, setPular] = useState(null);
  const passos = (d.passos || []).filter((p) => !arq?.has('onb:' + p.id)), grupos = {}; passos.forEach((p) => (grupos[p.cliente_id] ||= { nome: p.clientes?.nome, arr: [] }).arr.push(p));
  return (<section className="card"><div className="sec"><b>Onboarding · passos do dia e vencidos</b><span className="mute">{passos.length}</span></div>
    <Estado {...d} vazio={d.passos && !passos.length && 'Nenhum passo de onboarding vencido ou para hoje.'}>
      {Object.entries(grupos).map(([cid, g]) => <div key={cid} style={{ marginTop: 6 }}><Link href={'/clientes/ficha?id=' + cid + '&aba=Onboarding'} className="b">{g.nome} →</Link>
        {g.arr.map((p) => <div key={p.id} className="row"><button className="check" onClick={async () => { await atualizarPasso(p.id, { status: 'feito' }); d.recarregar(); }} aria-label="Feito" />
          <div style={{ flex: 1, minWidth: 0 }}><div>{p.titulo}</div><span className="mute">{p.fase} · {d.ps.find((x) => x.id === p.responsavel)?.nome || perfilNome(p.responsavel_perfil)}</span></div>
          <span className={p.prazo < hoje ? 'late' : 'tag r'}>{p.prazo < hoje ? 'venceu ' + dm(p.prazo) : 'hoje'}</span><button className="btn" onClick={() => setPular(p)}>Pular</button>{arquivar && <button className="btn ic" title="Arquivar" aria-label="Arquivar" onClick={() => arquivar('onb:' + p.id, p.cliente_id, p.titulo)}><IcArq /></button>}</div>)}</div>)}
    </Estado>
    {pular && <Formulario titulo="Pular passo" sub={pular.titulo} inicial={{}} fechar={() => setPular(null)} textoSalvar="Pular" campos={[{ k: 'motivo_pulo', l: 'Motivo *', req: true, full: true }]}
      salvar={async (v) => { await atualizarPasso(pular.id, { status: 'pulado', motivo_pulo: v.motivo_pulo }); d.recarregar(); }} />}
  </section>);
}
