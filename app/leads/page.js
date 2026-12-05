'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useDados } from '@/lib/useDados';
import { todas, otimista, q } from '@/lib/db';
import { TODAS_ETAPAS, ETAPA_COR, rota, dm, exige, brl, hojeISO, baixarCSV, aberta } from '@/lib/regras';
import MoverEtapa from '@/components/MoverEtapa';
import LeadItem from '@/components/LeadItem';
import Importar from '@/components/Importar';
import { Abas, Estado, Vazio } from '@/components/ui';
export default function Leads() {
  const D = useDados({ leve: true }); const { carregando, erro, leads, listas, sb, recarregar } = D;
  const [lim, setLim] = useState({}); const [pag, setPag] = useState(60);
  const [f, setF] = useState({ q: '', tipo: '', canal: '', rota: '', fu: false }); const [vista, setVista] = useState('quadro'); const [mov, setMov] = useState(null); const [alvo, setAlvo] = useState(null); const [imp, setImp] = useState(false); const [msg, setMsg] = useState('');
  if (carregando || erro) return <><div className="topo"><h1 className="h1">Leads</h1></div><Estado carregando={carregando} erro={erro} /></>;
  const hoje = hojeISO(), canais = [...new Set(leads.map((l) => l.canal_origem))].sort();
  const L = leads.filter((l) => (!f.q || (l.delivery + ' ' + l.contato + ' ' + (l.cidade || '') + ' ' + l.whatsapp).toLowerCase().includes(f.q.toLowerCase()))
    && (!f.tipo || l.tipo_origem === f.tipo) && (!f.canal || l.canal_origem === f.canal) && (!f.rota || (f.rota === 'Sem faixa' ? !l.faixa : rota(l.faixa) === f.rota))
    && (!f.fu || (aberta(l) && l.proximo_followup && l.proximo_followup <= hoje)));
  async function soltar(id, etapa) {
    setAlvo(null); const l = leads.find((x) => x.id === id); if (!l || l.etapa === etapa) return;
    if (exige(l, etapa).length) return setMov({ l, etapa });
    setMsg(''); otimista(D, (x) => ({ leads: x.leads.map((y) => y.id === id ? { ...y, etapa } : y) }), q(sb.from('leads').update({ etapa }).eq('id', id)));
  }
  const sel = (k, op, rot) => <select className="btn" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">{rot}</option>{op.map((o) => <option key={o}>{o}</option>)}</select>;
  return (<>
    <div className="topo"><h1 className="h1">Leads · {L.length}</h1>
      <Abas abas={[['quadro', 'Quadro'], ['lista', 'Lista']]} ativa={vista} mudar={setVista} />
      <button className="btn" onClick={() => setImp(true)}>Importar</button><button className="btn" onClick={async () => { const ids = new Set(L.map((l) => l.id)); const tudoL = await todas(() => sb.from('leads').select('*').order('id')); baixarCSV('leads', tudoL.filter((l) => ids.has(l.id)).map(({ id, responsavel, cliente_id, rota, ...r }) => r)); }}>Exportar CSV</button></div>
    <div className="filtros">
      <input className="inp" style={{ flex: '1 1 200px' }} placeholder="Buscar nome, contato, cidade, WhatsApp…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
      {sel('tipo', ['Inbound', 'Outbound', 'Outro'], 'Todas as origens')}{sel('canal', canais, 'Todos os canais')}{sel('rota', ['Gestão', 'Raio-X', 'Sem faixa'], 'Todas as rotas')}
      <button className={'chip' + (f.fu ? ' on' : '')} onClick={() => setF({ ...f, fu: !f.fu })}>Follow-up vencido</button>
      {(f.q || f.tipo || f.canal || f.rota || f.fu) && <button className="btn" onClick={() => setF({ q: '', tipo: '', canal: '', rota: '', fu: false })}>Limpar</button>}</div>
    {msg && <div className="err" style={{ marginBottom: 10 }}>{msg}</div>}
    {!leads.length && <Vazio>Nenhum lead ainda. Clique em “+ Novo lead” ou importe sua planilha. <button className="btn dark" onClick={() => setImp(true)}>Importar planilha</button></Vazio>}
    {leads.length > 0 && vista === 'quadro' && <div className="kanban">{TODAS_ETAPAS.map((et) => { const arr = L.filter((l) => l.etapa === et), soma = arr.reduce((s, l) => s + (Number(l.valor_proposta) || 0), 0);
      return (<div key={et} className={'col' + (alvo === et ? ' alvo' : '')} onDragOver={(e) => { e.preventDefault(); setAlvo(et); }} onDragLeave={() => setAlvo(null)} onDrop={(e) => soltar(e.dataTransfer.getData('id'), et)}>
        <div style={{ display: 'flex', gap: 6, padding: 4 }}><span className="ponto" style={{ background: ETAPA_COR[et], marginTop: 5 }} /><b style={{ fontSize: 13, flex: 1 }}>{et} <span className="mute">{arr.length}</span></b>{soma > 0 && <span className="mute b">{brl(soma)}</span>}</div>
        {!arr.length && <span className="mute" style={{ padding: 6 }}>Arraste um lead para cá</span>}
        {arr.slice(0, lim[et] || 30).map((l) => <Link key={l.id} href={'/leads/ficha?id=' + l.id} className="lcard" draggable onDragStart={(e) => e.dataTransfer.setData('id', l.id)}>
          <span className="ir" aria-hidden="true">↗</span><span className="lc-topo"><span className={'av' + (rota(l.faixa) === 'Gestão' ? ' g' : '')}>{(l.delivery || '?')[0].toUpperCase()}</span><span className="lc-nome"><b>{l.delivery}</b><span className="mute">{l.contato} · {l.cidade || '—'}</span></span></span>
          <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><span className={'tag' + (rota(l.faixa) === 'Gestão' ? ' g' : rota(l.faixa) ? ' r' : '')}>{rota(l.faixa) ? 'Rota ' + rota(l.faixa) : 'Sem faixa'}</span><span className="mute">{l.canal_origem}</span></span>
          {l.proximo_followup && <span className={l.proximo_followup <= hoje ? 'late' : 'mute'}>follow-up {dm(l.proximo_followup)}</span>}</Link>)}
        {arr.length > (lim[et] || 30) && <button className="btn" onClick={() => setLim({ ...lim, [et]: (lim[et] || 30) + 60 })}>Mostrar mais ({arr.length - (lim[et] || 30)})</button>}
      </div>); })}</div>}
    {leads.length > 0 && vista === 'lista' && <div className="card">{!L.length && <Vazio>Nenhum lead com esses filtros.</Vazio>}{L.slice(0, pag).map((l) => <LeadItem key={l.id} l={l} extra={l.etapa} />)}
      {L.length > pag && <button className="btn" style={{ marginTop: 10 }} onClick={() => setPag(pag + 100)}>Mostrar mais ({L.length - pag})</button>}</div>}
    {mov && <MoverEtapa sb={sb} lead={mov.l} etapa={mov.etapa} listas={listas} fechar={() => setMov(null)} pronto={(prox) => { setMov(prox ? { l: mov.l, etapa: prox } : null); recarregar(); }} />}
    {imp && <Importar fechar={() => { setImp(false); recarregar(); }} />}
  </>);
}
