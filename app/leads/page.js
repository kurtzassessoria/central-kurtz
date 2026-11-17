'use client';
import { useState } from 'react';
import Link from 'next/link';
import Papa from 'papaparse';
import { useDados } from '@/lib/useDados';
import { TODAS_ETAPAS, rota, dm, exige, brl, hojeISO } from '@/lib/regras';
import MoverEtapa from '@/components/MoverEtapa';
import LeadItem from '@/components/LeadItem';
export default function Leads() {
  const { carregando, leads, listas, sb, recarregar } = useDados(); const [q, setQ] = useState(''); const [tipo, setTipo] = useState(''); const [mov, setMov] = useState(null); const [aberto, setAberto] = useState({});
  if (carregando) return <p className="mute">Carregando…</p>;
  const f = leads.filter((l) => (!q || (l.delivery + ' ' + l.contato + ' ' + (l.cidade || '')).toLowerCase().includes(q.toLowerCase())) && (!tipo || l.tipo_origem === tipo));
  async function soltar(id, etapa) { const l = leads.find((x) => x.id === id); if (!l || l.etapa === etapa) return;
    if (exige(l, etapa).length) return setMov({ l, etapa }); await sb.from('leads').update({ etapa }).eq('id', id); recarregar(); }
  function exportar() { const csv = Papa.unparse(leads.map(({ id, responsavel, cliente_id, ...r }) => r));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'leads-' + hojeISO() + '.csv'; a.click(); }
  return (<><div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}><h1 className="h1" style={{ margin: 0, flex: 1 }}>Leads · {f.length}</h1>
    <input className="btn" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
    <select className="btn" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Inbound e Outbound</option><option>Inbound</option><option>Outbound</option><option>Outro</option></select>
    <Link className="btn" href="/configuracoes#importar">Importar CSV</Link><button className="btn" onClick={exportar}>Exportar CSV</button></div>
    <div className="kanban">{TODAS_ETAPAS.map((et) => { const arr = f.filter((l) => l.etapa === et), soma = arr.reduce((s, l) => s + (Number(l.valor_proposta) || 0), 0);
      return (<div key={et} className="col" onDragOver={(e) => e.preventDefault()} onDrop={(e) => soltar(e.dataTransfer.getData('id'), et)}>
        <div style={{ display: 'flex', gap: 6, padding: 4 }}><b style={{ fontSize: 13, flex: 1 }}>{et} <span className="mute">{arr.length}</span></b>{soma > 0 && <span className="mute b">{brl(soma)}</span>}</div>
        {arr.map((l) => <Link key={l.id} href={'/leads/ficha?id=' + l.id} className="lcard" draggable onDragStart={(e) => e.dataTransfer.setData('id', l.id)}>
          <b style={{ fontSize: 13 }}>{l.delivery}</b><span className="mute">{l.contato} · {l.cidade || '—'}</span>
          <span style={{ display: 'flex', gap: 6 }}><span className={'tag' + (rota(l.faixa) === 'Gestão' ? ' g' : rota(l.faixa) ? ' r' : '')}>{rota(l.faixa) ? 'Rota ' + rota(l.faixa) : 'Sem faixa'}</span><span className="mute">{l.canal_origem}</span></span>
          <span className={l.proximo_followup && l.proximo_followup <= hojeISO() ? 'late' : 'mute'}>{l.proximo_followup ? 'follow-up ' + dm(l.proximo_followup) : ''}</span></Link>)}
      </div>); })}</div>
    <div className="so-mobile">{TODAS_ETAPAS.map((et) => { const arr = f.filter((l) => l.etapa === et); return (<div key={et} className="card" style={{ marginBottom: 10, padding: '6px 14px' }}>
      <button onClick={() => setAberto({ ...aberto, [et]: !aberto[et] })} style={{ width: '100%', height: 44, border: 0, background: 'none', display: 'flex', fontWeight: 800 }}><span style={{ flex: 1, textAlign: 'left' }}>{et}</span><span className="mute">{arr.length}</span></button>
      {aberto[et] && arr.map((l) => <LeadItem key={l.id} l={l} />)}</div>); })}</div>
    {mov && <MoverEtapa sb={sb} lead={mov.l} etapa={mov.etapa} listas={listas} fechar={() => setMov(null)} pronto={(prox) => { setMov(prox ? { l: mov.l, etapa: prox } : null); recarregar(); }} />}
  </>);
}
