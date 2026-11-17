'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
const STATUS = ['Onboarding', 'Ativo', 'Em risco', 'Pausado', 'Encerrado'];
const brl = (v) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export default function Clientes() {
  const sb = supabase(); const [cs, setCs] = useState(null); const [mrr, setMrr] = useState({}); const [admin, setAdmin] = useState(false); const [filtro, setFiltro] = useState('Ativos'); const [novo, setNovo] = useState(null); const [erro, setErro] = useState('');
  async function carregar() {
    const { data: { user } } = await sb.auth.getUser();
    const [{ data: p }, { data: c }, { data: m }] = await Promise.all([sb.from('profiles').select('perfil').eq('id', user.id).single(), sb.from('clientes').select('*').order('nome'), sb.from('v_cliente_mrr').select('*')]);
    setAdmin(p?.perfil === 'admin'); setCs(c || []); const o = {}; (m || []).forEach((x) => (o[x.cliente_id] = x)); setMrr(o);
  }
  useEffect(() => { carregar(); }, []);
  async function criar(e) {
    e.preventDefault(); setErro('');
    const { error } = await sb.from('clientes').insert({ nome: novo.nome, contato_nome: novo.contato || null, contato_whatsapp: (novo.whatsapp || '').replace(/\D/g, '') || null, cidade: novo.cidade || null, segmento: novo.segmento || null, status: 'Ativo' });
    if (error) return setErro(error.message); setNovo(null); carregar();
  }
  if (!cs) return <p className="mute">Carregando…</p>;
  const lista = cs.filter((c) => filtro === 'Todos' || (filtro === 'Ativos' ? !['Pausado', 'Encerrado'].includes(c.status) : c.status === filtro));
  const total = cs.filter((c) => !['Pausado', 'Encerrado'].includes(c.status)).reduce((s, c) => s + Number(mrr[c.id]?.mrr || 0), 0);
  return (<>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}><h1 className="h1" style={{ margin: 0, flex: 1 }}>Clientes</h1>
      {admin && <span className="mute">Mensal recorrente: <b style={{ color: 'var(--ink)' }}>{brl(total)}</b></span>}
      {admin && <button className="btn dark" onClick={() => setNovo({})}>+ Novo cliente</button>}</div>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>{['Ativos', ...STATUS, 'Todos'].map((s) => <button key={s} className={'chip' + (filtro === s ? ' on' : '')} onClick={() => setFiltro(s)}>{s}</button>)}</div>
    <div className="card">{lista.length === 0 && <p className="mute">Nenhum cliente aqui ainda. {admin && 'Clique em "+ Novo cliente" ou transforme um lead fechado em cliente.'}</p>}
      {lista.map((c) => <Link key={c.id} href={'/clientes/ficha?id=' + c.id} className="row" style={{ textDecoration: 'none' }}>
        <div style={{ width: 10, height: 10, borderRadius: 5, background: `hsl(${c.cor_hue} 70% 50%)` }} />
        <div style={{ flex: 1 }}><div className="b">{c.nome}</div><div className="mute">{[c.segmento, c.cidade, c.contato_nome].filter(Boolean).join(' · ')}</div></div>
        {admin && <span className="mute">{brl(mrr[c.id]?.mrr)}</span>}
        <span className={'tag' + (c.status === 'Em risco' ? ' r' : c.status === 'Ativo' ? ' g' : '')}>{c.status}</span></Link>)}</div>
    {novo && <div className="modal-bg" onClick={() => setNovo(null)}><form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={criar}>
      <b>Novo cliente</b><p className="mute" style={{ margin: 0 }}>Para clientes que já atendem hoje. Depois, na ficha, cadastre as contratações.</p>
      {[['nome', 'Nome do delivery *'], ['contato', 'Contato'], ['whatsapp', 'WhatsApp'], ['cidade', 'Cidade'], ['segmento', 'Segmento']].map(([k, l]) => <label key={k} className="field">{l}<input required={k === 'nome'} value={novo[k] || ''} onChange={(e) => setNovo({ ...novo, [k]: e.target.value })} /></label>)}
      {erro && <div className="err">{erro}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={() => setNovo(null)}>Cancelar</button><button className="btn pri">Criar</button></div></form></div>}
  </>);
}
