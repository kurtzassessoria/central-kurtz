'use client';
import { useState } from 'react';
import Link from 'next/link';
import { q, sb, useCarga, tudo, config } from '@/lib/db';
import { consultasCarteira, montarCarteira } from '@/lib/alertas';
import { Etiqueta } from '@/components/Alertas';
import { Estado, Formulario, Vazio, Barra } from '@/components/ui';
import { STATUS_CLIENTE, ATIVOS, STATUS_COR, corCliente, brl, dm, segunda, addDias, hojeISO, frenteNome } from '@/lib/regras';
import { camposCliente } from '@/lib/campos';
export default function Clientes() {
  const [sem, setSem] = useState(addDias(segunda(hojeISO()), -7)); const [filtro, setFiltro] = useState('Ativos'); const [busca, setBusca] = useState(''); const [novo, setNovo] = useState(null);
  const d = useCarga((s) => tudo({ ...consultasCarteira(s), cfg: config(), cs: q(s.from('clientes').select('*').order('nome')), mrr: q(s.from('v_cliente_mrr').select('*')), des: q(s.from('v_desempenho_semanal').select('*').eq('semana', sem)),
    onb: q(s.from('v_onboarding').select('*')), ps: q(s.from('profiles').select('id,nome').eq('ativo', true)), seg: q(s.from('listas').select('valor').eq('tipo', 'segmento').eq('ativo', true).order('ordem')).then((r) => r.map((x) => x.valor)) }), [sem]);
  if (d.carregando || d.erro) return <><h1 className="h1">Clientes</h1><Estado {...d} /></>;
  const by = (arr, k = 'cliente_id') => Object.fromEntries(arr.map((x) => [x[k], x]));
  const mrr = by(d.mrr), des = by(d.des), onb = by(d.onb), cart = montarCarteira(d, d.cfg).info, hoje = hojeISO();
  const lista = d.cs.filter((c) => (filtro === 'Todos' || (filtro === 'Ativos' ? ATIVOS.includes(c.status) : c.status === filtro)) && (!busca || c.nome.toLowerCase().includes(busca.toLowerCase())));
  const total = d.cs.filter((c) => ATIVOS.includes(c.status)).reduce((s, c) => s + Number(mrr[c.id]?.mrr || 0), 0);
  const soma = (k) => lista.reduce((s, c) => s + Number(des[c.id]?.[k] || 0), 0);
  return (<>
    <div className="topo"><h1 className="h1">Clientes</h1>{d.admin && <span className="mute">Mensal recorrente: <b style={{ color: 'var(--ink)' }}>{brl(total)}</b></span>}
      {d.admin && <button className="btn dark" onClick={() => setNovo({ status: 'Ativo', servicos: [], plataforma_pedido: 'CardápioWeb', dia_bloco: 2, cor_hue: 35 })}>+ Novo cliente</button>}</div>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>{['Ativos', ...STATUS_CLIENTE, 'Todos'].map((s) => <button key={s} className={'chip' + (filtro === s ? ' on' : '')} style={filtro !== s && STATUS_COR[s] ? { background: STATUS_COR[s][0], color: STATUS_COR[s][1], borderColor: STATUS_COR[s][0] } : null} onClick={() => setFiltro(s)}>{s} <span className="mute">{s === 'Todos' ? d.cs.length : s === 'Ativos' ? d.cs.filter((c) => ATIVOS.includes(c.status)).length : d.cs.filter((c) => c.status === s).length}</span></button>)}
      <input className="inp" style={{ flex: '1 1 160px' }} placeholder="Buscar cliente…" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}><b>Semana de {dm(sem)} a {dm(addDias(sem, 6))}</b>
      <button className="btn" onClick={() => setSem(addDias(sem, -7))}>←</button><button className="btn" onClick={() => setSem(addDias(sem, 7))}>→</button>
      <span className="mute">Totais: fat. cardápio {brl(soma('fat'))} · {soma('ped')} pedidos · investido {brl(soma('investido'))} · fat. anúncio {brl(soma('fat_ad'))}</span></div>
    <div className="card" style={{ overflowX: 'auto' }}>{!lista.length ? <Vazio>Nenhum cliente aqui. {d.admin && 'Clique em “+ Novo cliente” ou transforme um lead fechado em cliente.'}</Vazio> :
      <table className="tabela" style={{ minWidth: 1080 }}><thead><tr><th>Cliente</th><th>Status</th><th style={{ textAlign: 'right' }}>Fat. cardápio</th><th style={{ textAlign: 'right' }}>Pedidos</th><th style={{ textAlign: 'right' }}>Investido</th><th style={{ textAlign: 'right' }}>Fat. anúncio</th><th>Próxima reunião</th><th>Sinal</th>{d.admin && <th style={{ textAlign: 'right' }}>Mensal</th>}</tr></thead>
        <tbody>{lista.map((c) => { const x = des[c.id], o = onb[c.id]; return (<tr key={c.id}>
          <td><Link href={'/clientes/ficha?id=' + c.id} style={{ display: 'flex', gap: 8, alignItems: 'center', textDecoration: 'none' }}><span style={{ width: 10, height: 10, borderRadius: 5, flex: 'none', background: corCliente(c.cor_hue) }} /><span><b>{c.nome}</b><br /><span className="mute">{[c.plataforma_pedido, c.cidade, (c.servicos || []).map(frenteNome).join(', ')].filter(Boolean).join(' · ')}</span></span></Link></td>
          <td><span className="tag" style={{ background: STATUS_COR[c.status]?.[0], color: STATUS_COR[c.status]?.[1] }}>{c.status}</span>{c.status === 'Onboarding' && o && <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4, minWidth: 110 }}><Barra pct={(o.total - o.pendentes) / o.total * 100} /><span className="mute">{o.total - o.pendentes}/{o.total}</span></div>}</td>
          <td style={{ textAlign: 'right' }}>{x ? brl(x.fat) : '—'}</td><td style={{ textAlign: 'right' }}>{x ? x.ped : '—'}</td><td style={{ textAlign: 'right' }}>{x?.investido != null ? brl(x.investido) : '—'}</td><td style={{ textAlign: 'right' }}>{x?.fat_ad != null ? brl(x.fat_ad) : '—'}</td>
          <td>{!cart[c.id] ? <span className="mute">—</span> : cart[c.id].prox ? <span>{dm(cart[c.id].prox.data)}{cart[c.id].prox.hora ? ' ' + cart[c.id].prox.hora.slice(0, 5) : ''}</span> : <Link href={'/clientes/ficha?id=' + c.id + '&aba=Agenda&marcar=alinhamento'} className="late">não marcada</Link>}</td>
          <td>{cart[c.id]?.sinal ? <span title={cart[c.id].sinal.t} style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start' }}><Etiqueta tipo={cart[c.id].sinal.tipo} /><span className="mute" style={{ maxWidth: 220 }}>{cart[c.id].sinal.t}</span></span> : cart[c.id] ? <span className="tag" style={{ background: '#DDF3E6', color: '#11643A' }}>Em dia</span> : <span className="mute">—</span>}</td>
          {d.admin && <td style={{ textAlign: 'right' }}>{brl(mrr[c.id]?.mrr)}</td>}</tr>); })}</tbody></table>}</div>
    {novo && <Formulario titulo="Novo cliente" sub="Status Onboarding cria o checklist automaticamente." inicial={novo} fechar={() => setNovo(null)} campos={camposCliente(d.ps, { segmento: d.seg })}
      salvar={async (v) => { const c = await q(sb().from('clientes').insert(v).select().single()); location.href = '/clientes/ficha?id=' + c.id; }} />}
  </>);
}
