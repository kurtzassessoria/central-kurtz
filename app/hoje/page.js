'use client';
import { useState } from 'react';
import { useDados } from '@/lib/useDados';
import LeadItem from '@/components/LeadItem';
import { aberta, hojeISO, diaRuim } from '@/lib/regras';
// Fase 1: follow-ups, novos sem contato, pausados. Fase 2/3 somam agenda, posts e alertas aqui.
export default function Hoje() {
  const { carregando, leads, contatos } = useDados(); const [todos, setTodos] = useState({});
  if (carregando) return <p className="mute">Carregando…</p>;
  const hoje = hojeISO(), comContato = new Set(contatos.map((c) => c.lead_id)), ontem = new Date(Date.now() - 864e5).toLocaleDateString('sv-SE');
  const novos = leads.filter((l) => l.etapa === 'Novo' && !comContato.has(l.id) && l.entrada <= ontem);
  const ns = new Set(novos.map((l) => l.id));
  const fu = leads.filter((l) => aberta(l) && !ns.has(l.id) && l.proximo_followup && l.proximo_followup <= hoje);
  const paus = leads.filter((l) => l.etapa === 'Pausado' && l.retomar_em && l.retomar_em <= hoje);
  const Bloco = ({ k, t, arr }) => (<section className="card"><div style={{ display: 'flex', gap: 10, alignItems: 'baseline', marginBottom: 6 }}><b style={{ fontSize: 18 }}>{t}</b><span className="mute">{arr.length}</span></div>
    {(todos[k] ? arr : arr.slice(0, 6)).map((l) => <LeadItem key={l.id} l={l} />)}
    {arr.length > 6 && !todos[k] && <button className="btn" onClick={() => setTodos({ ...todos, [k]: true })}>Ver todos</button>}
    {!arr.length && <span className="mute">Nada por aqui.</span>}</section>);
  return (<><span className="mute b">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span><h1 className="h1">Hoje</h1>
    <div className="grid"><div>{diaRuim() && <div className="card" style={{ background: '#FFF3D6', marginBottom: 10, fontSize: 13 }}>Dia ruim para abordar dono de delivery. Melhor de terça à noite a quinta.</div>}<Bloco k="fu" t="Follow-ups vencidos e de hoje" arr={fu} /></div><Bloco k="nv" t="Novos sem primeiro contato (+24h)" arr={novos} /><Bloco k="pa" t="Pausados para retomar" arr={paus} /></div></>);
}
