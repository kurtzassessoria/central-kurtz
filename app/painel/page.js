'use client';
import { useState } from 'react';
import { useDados } from '@/lib/useDados';
import { MAIN, taxa, alcance, rota, brl, ATIVOS, STATUS_CLIENTE } from '@/lib/regras';
import { q, useCarga } from '@/lib/db';
import { Estado } from '@/components/ui';
function Carteira() {
  const n = new Date(), ini = new Date(n.getFullYear(), n.getMonth(), 1).toLocaleDateString('sv-SE'), fim = new Date(n.getFullYear(), n.getMonth() + 1, 0).toLocaleDateString('sv-SE');
  const d = useCarga(async (s) => ({ cs: await q(s.from('clientes').select('id,nome,status')), mrr: await q(s.from('v_cliente_mrr').select('*')), parc: await q(s.from('parcelas').select('valor,paga_em,vencimento').gte('vencimento', ini).lte('vencimento', fim)), onb: await q(s.from('v_onboarding').select('*')) }), []);
  if (d.carregando || d.erro) return <Estado {...d} />;
  if (!d.admin) return null;
  const prev = d.parc.reduce((s, p) => s + Number(p.valor), 0), rec = d.parc.filter((p) => p.paga_em).reduce((s, p) => s + Number(p.valor), 0), atr = d.parc.filter((p) => !p.paga_em && p.vencimento < n.toLocaleDateString('sv-SE')).reduce((s, p) => s + Number(p.valor), 0);
  const mrr = d.mrr.filter((m) => d.cs.some((c) => c.id === m.cliente_id && ATIVOS.includes(c.status))).reduce((s, m) => s + Number(m.mrr), 0);
  const Num = ({ t, v, s }) => <div className="card"><div className="mute b">{t}</div><div className="big">{v}</div>{s && <div className="mute">{s}</div>}</div>;
  return (<><h2 style={{ margin: '24px 0 10px' }}>Carteira</h2><div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', marginBottom: 16 }}>
    <Num t="Mensal recorrente" v={brl(mrr)} s={d.cs.filter((c) => ATIVOS.includes(c.status)).length + ' clientes ativos'} />
    <Num t="Recebido no mês" v={brl(rec)} s={'de ' + brl(prev) + ' previsto · ' + brl(atr) + ' atrasado'} />
    <Num t="Clientes por status" v={d.cs.filter((c) => c.status === 'Ativo').length + ' ativos'} s={STATUS_CLIENTE.map((st) => st + ': ' + d.cs.filter((c) => c.status === st).length).join(' · ')} />
    <Num t="Onboarding" v={d.onb.filter((o) => o.pendentes > 0).length + ' em andamento'} s={d.onb.reduce((s, o) => s + Number(o.vencidos), 0) + ' passos vencidos'} /></div></>);
}
const PER = { semana: 'Esta semana', mes: 'Este mês', mespassado: 'Mês passado', tudo: 'Todo o período' };
function intervalo(k) { const n = new Date(), y = n.getFullYear(), m = n.getMonth(), iso = (d) => d.toLocaleDateString('sv-SE');
  if (k === 'semana') { const s = new Date(n); s.setDate(n.getDate() - ((n.getDay() + 6) % 7)); const e = new Date(s); e.setDate(s.getDate() + 6); return [iso(s), iso(e)]; }
  if (k === 'mes') return [iso(new Date(y, m, 1)), iso(new Date(y, m + 1, 0))];
  if (k === 'mespassado') return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))];
  return ['2000-01-01', '2999-12-31']; }
export default function Painel() {
  const { carregando, erro, leads, etapas, contatos } = useDados(); const [per, setPer] = useState('tudo');
  if (carregando || erro) return <><h1 className="h1">Painel</h1><Estado carregando={carregando} erro={erro} /></>;
  const [a, b] = intervalo(per), L = leads.filter((l) => l.entrada >= a && l.entrada <= b), R = (l) => alcance(l, etapas);
  const fn = MAIN.map((e, i) => ({ e, n: L.filter((l) => R(l) >= i).length })), mx = Math.max(1, fn[0].n);
  const linha = (nome, arr, tot) => { const calls = arr.filter((l) => R(l) >= 2).length, props = arr.filter((l) => R(l) >= 4).length, fe = arr.filter((l) => l.etapa === 'Fechado'), cv = fe.filter((l) => Number(l.valor_proposta) > 0), rec = cv.reduce((s, l) => s + Number(l.valor_proposta), 0);
    return { nome, tot, leads: arr.length, calls, props, fech: fe.length, lc: taxa(calls, arr.length), pf: taxa(fe.length, props), rec: !fe.length ? '—' : cv.length ? brl(rec) : 'dados insuf.', tk: cv.length ? brl(rec / cv.length) : '—' }; };
  const rows = []; ['Inbound','Outbound','Outro'].forEach((t) => { const g = L.filter((l) => l.tipo_origem === t); if (!g.length) return; [...new Set(g.map((l) => l.canal_origem))].map((c) => linha(c, g.filter((l) => l.canal_origem === c))).sort((x, y) => y.leads - x.leads).forEach((r) => rows.push(r)); rows.push(linha('Total ' + t, g, true)); });
  const ap = leads.filter((l) => l.etapa === 'Proposta enviada'), cv = ap.filter((l) => Number(l.valor_proposta) > 0), fe = leads.filter((l) => l.etapa === 'Fechado');
  const ciclo = fe.length >= 3 ? Math.round(fe.reduce((s, l) => s + (new Date(l.fechado_em) - new Date(l.entrada)) / 864e5, 0) / fe.length) + ' dias' : 'Dados insuficientes';
  const perd = leads.filter((l) => l.etapa === 'Perdido'), mot = {}; perd.forEach((l) => (mot[l.motivo_perda] = (mot[l.motivo_perda] || 0) + 1));
  const cts = contatos.filter((c) => c.em.slice(0, 10) >= a && c.em.slice(0, 10) <= b);
  const Num = ({ t, v, s }) => <div className="card"><div className="mute b">{t}</div><div className="big">{v}</div>{s && <div className="mute">{s}</div>}</div>;
  return (<><div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}><h1 className="h1" style={{ margin: 0, flex: 1 }}>Painel comercial</h1>{Object.entries(PER).map(([k, t]) => <button key={k} className={'chip' + (per === k ? ' on' : '')} onClick={() => setPer(k)}>{t}</button>)}</div>
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', marginBottom: 16 }}>
      <Num t="Pipeline em propostas" v={cv.length ? brl(cv.reduce((s, l) => s + Number(l.valor_proposta), 0)) : 'Dados insuficientes'} s={ap.length + ' abertas · ' + cv.length + ' com valor'} />
      <Num t="Ciclo de venda" v={ciclo} s={fe.length + ' fechado(s) · mínimo 3'} />
      <Num t="Rota dos leads" v={L.filter((l) => rota(l.faixa) === 'Gestão').length + ' Gestão · ' + L.filter((l) => rota(l.faixa) === 'Raio-X').length + ' Raio-X'} s={L.filter((l) => !l.faixa).length + ' sem faixa'} />
      <Num t="Atividade no período" v={cts.length + ' contatos'} s={cts.filter((c) => ['Conversando','Reunião marcada'].includes(c.resultado)).length + ' respostas · ' + cts.filter((c) => c.tipo === 'Call').length + ' calls'} /></div>
    <div className="grid" style={{ marginBottom: 16 }}>
      <div className="card"><b>Funil</b>{fn.map((f, i) => <div key={f.e} style={{ display: 'grid', gridTemplateColumns: '150px 1fr 110px', gap: 10, alignItems: 'center', marginTop: 8, fontSize: 13 }}><span>{f.e}</span><div style={{ height: 22, background: '#F1F3F6', borderRadius: 5 }}><div style={{ height: '100%', width: Math.max(1.5, f.n / mx * 100) + '%', background: '#2F6FEB', borderRadius: 5 }} /></div><span><b>{f.n}</b> <span className="mute">{i ? taxa(f.n, fn[i - 1].n) : ''}</span></span></div>)}</div>
      <div className="card"><b>Motivos de perda</b>{Object.entries(mot).sort((x, y) => y[1] - x[1]).map(([m, n]) => <div key={m} className="row"><span style={{ flex: 1 }}>{m}</span><b>{n}</b></div>)}{!perd.length && <p className="mute">Dados insuficientes.</p>}</div></div>
    <div className="card" style={{ overflowX: 'auto' }}><b>Por canal de origem</b><table style={{ width: '100%', minWidth: 900, borderCollapse: 'collapse', marginTop: 10, fontSize: 13 }}><thead><tr className="mute">{['Canal','Leads','Calls','Propostas','Fechados','Lead → call','Proposta → fechado','Receita','Ticket'].map((h) => <th key={h} style={{ textAlign: h === 'Canal' ? 'left' : 'right', padding: 8 }}>{h}</th>)}</tr></thead>
      <tbody>{!rows.length && <tr><td colSpan={9} className="mute" style={{ padding: 8 }}>Dados insuficientes no período.</td></tr>}{rows.map((r) => <tr key={r.nome} style={{ background: r.tot ? '#F7F8FA' : '', fontWeight: r.tot ? 800 : 500, borderTop: '1px solid #F1F3F6' }}>{[r.nome, r.leads, r.calls, r.props, r.fech, r.lc, r.pf, r.rec, r.tk].map((v, i) => <td key={i} style={{ textAlign: i ? 'right' : 'left', padding: 8 }}>{v}</td>)}</tr>)}</tbody></table></div><Carteira /></>);
}
