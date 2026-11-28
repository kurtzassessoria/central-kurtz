'use client';
import { useState } from 'react';
import Link from 'next/link';
import { q, sb, useCarga, tudo, config, otimista } from '@/lib/db';
import { Estado, Vazio, Barra } from '@/components/ui';
import { ListaAlertas } from '@/components/Alertas';
import { consultasCarteira, montarCarteira } from '@/lib/alertas';
import { ATIVOS, STATUS_COR, corCliente, brl, brlK, dm, dmy, hojeISO, addMeses, mesISO, fimMes, mesNome } from '@/lib/regras';

// Valor que a contratação fatura no mês m (yyyy-mm-01): conta se um aniversário de cobrança cai no mês. Não supõe renovação.
function valorNoMes(c, m, futuro) {
  if ((c.produtos?.tipo || 'Recorrente') !== 'Recorrente') return 0;
  if (futuro && c.status !== 'Ativa') return 0;
  for (let k = 0; k < (c.meses || 1); k++) {
    const a = addMeses(c.inicio, k);
    if (a.slice(0, 7) !== m.slice(0, 7)) continue;
    if (c.ate && a > c.ate) return 0;
    const promo = (c.contratacao_valores || []).filter((v) => a <= v.ate).sort((x, y) => x.ate.localeCompare(y.ate))[0];
    return Number(promo ? promo.valor : c.valor) || 0;
  }
  return 0;
}

function Projecao({ meses }) {
  const W = 640, H = 230, pb = 34, pt = 22, n = meses.length, bw = 46, gap = (W - n * bw) / n;
  const mx = Math.max(1, ...meses.map((m) => Math.max(m.contratado, m.meta || 0))) * 1.1, y = (v) => H - pb - (v / mx) * (H - pb - pt);
  const xs = meses.map((_, i) => gap / 2 + i * (bw + gap));
  const linha = meses.map((m, i) => (m.meta ? `${xs[i] + bw / 2},${y(m.meta)}` : null)).filter(Boolean).join(' ');
  return (<svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="MRR contratado por mês">
    {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1="0" x2={W} y1={y(mx * f / 1.1)} y2={y(mx * f / 1.1)} stroke="#EEF0F2" />)}
    {meses.map((m, i) => { const falta = m.meta && m.meta > m.contratado; return (<g key={m.mes}>
      {falta && <rect x={xs[i]} y={y(m.meta)} width={bw} height={y(m.contratado) - y(m.meta)} rx="10" fill="#FFF1EA" stroke="#F5662F" strokeWidth="1.5" strokeDasharray="5 4" />}
      <rect x={xs[i]} y={y(m.contratado)} width={bw} height={Math.max(2, H - pb - y(m.contratado))} rx="10" fill={i === 0 ? '#16181D' : '#3A3D44'} />
      <text x={xs[i] + bw / 2} y={y(Math.max(m.contratado, m.meta || 0)) - 7} textAnchor="middle" fontSize="12" fontWeight="700" fill="#16181D">{brlK(m.contratado)}</text>
      <text x={xs[i] + bw / 2} y={H - 12} textAnchor="middle" fontSize="12" fill="#7A7F88">{mesNome(m.mes)}</text></g>); })}
    {linha && <polyline points={linha} fill="none" stroke="#F5662F" strokeWidth="2" />}
    {meses.map((m, i) => m.meta ? <circle key={i} cx={xs[i] + bw / 2} cy={y(m.meta)} r="4" fill="#fff" stroke="#F5662F" strokeWidth="2" /> : null)}
  </svg>);
}
function Historico({ meses }) {
  const W = 640, H = 120, pb = 22, n = meses.length, bw = (W / n) * 0.62, mx = Math.max(1, ...meses.map((m) => m.v)) * 1.12, y = (v) => H - pb - (v / mx) * (H - pb - 14);
  return (<svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Evolução do MRR">
    {meses.map((m, i) => { const x = (W / n) * i + (W / n - bw) / 2; return (<g key={m.mes}><title>{mesNome(m.mes) + ': ' + brl(m.v)}</title>
      <rect x={x} y={y(m.v)} width={bw} height={Math.max(2, H - pb - y(m.v))} rx="6" fill={i === n - 1 ? '#F5662F' : '#C9CCD2'} />
      <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#7A7F88">{mesNome(m.mes).slice(0, 3)}</text></g>); })}
  </svg>);
}
function CampoMeta({ mes, valor, salvar }) {
  const [v, setV] = useState(valor ?? '');
  return (<label className="meta-linha"><span>{mesNome(mes)}</span>
    <input className="inp" inputMode="decimal" placeholder="—" value={v} onChange={(e) => setV(e.target.value)}
      onBlur={() => { const n = v === '' ? null : Number(String(v).replace(/\./g, '').replace(',', '.')); if (n !== (valor ?? null) && (n == null || !isNaN(n))) salvar(mes, n); }} /></label>);
}

export default function Receita() {
  const hoje = hojeISO(), m0 = mesISO(hoje), m5 = addMeses(m0, 5);
  const d = useCarga((s) => tudo({ ...consultasCarteira(s, hoje), cfg: config(),
    cls: s.from('clientes').select('id,nome,status,cor_hue,encerrado_em'), mrr: s.from('v_cliente_mrr').select('*'),
    contr: s.from('contratacoes').select('id,cliente_id,valor,inicio,meses,fim,status,ate,produtos(tipo),contratacao_valores(ate,valor)'),
    parc: s.from('parcelas').select('id,valor,paga_em,vencimento').gte('vencimento', m0).lte('vencimento', fimMes(m0)),
    metas: s.from('metas_mrr').select('*').gte('mes', addMeses(m0, -12)).lte('mes', m5) }), []);
  if (d.carregando || d.erro) return <><div className="ola"><h1>Receita</h1></div><Estado {...d} /></>;
  if (!d.admin) return <><div className="ola"><h1>Receita</h1></div><Vazio>Só o Admin vê a receita.</Vazio></>;
  const ativos = d.cls.filter((c) => ATIVOS.includes(c.status)), mrrDe = Object.fromEntries(d.mrr.map((x) => [x.cliente_id, Number(x.mrr) || 0]));
  const mrr = ativos.reduce((s, c) => s + (mrrDe[c.id] || 0), 0), pagantes = ativos.filter((c) => mrrDe[c.id] > 0).length, ticket = pagantes ? mrr / pagantes : 0;
  const metaDe = Object.fromEntries(d.metas.map((m) => [m.mes, Number(m.meta)])), meta = metaDe[m0];
  const falta = meta ? Math.max(0, meta - mrr) : null, faltamCli = falta && ticket ? Math.ceil(falta / ticket) : 0;
  const pagas = d.parc.filter((p) => p.paga_em).reduce((s, p) => s + Number(p.valor), 0), previstas = d.parc.reduce((s, p) => s + Number(p.valor), 0);
  const cart = montarCarteira(d, d.cfg, hoje), N = Number(d.cfg.renovacao_dias) || 30;
  const renov = ativos.filter((c) => cart.info[c.id]?.fim && cart.info[c.id].dias <= N), mrrRenov = renov.reduce((s, c) => s + (mrrDe[c.id] || 0), 0);
  const idsAtivos = new Set(ativos.map((c) => c.id));
  const proj = Array.from({ length: 6 }, (_, i) => { const mes = addMeses(m0, i); return { mes, meta: metaDe[mes] || 0, contratado: d.contr.filter((c) => idsAtivos.has(c.cliente_id)).reduce((s, c) => s + valorNoMes(c, mes, true), 0) }; });
  const hist = Array.from({ length: 12 }, (_, i) => { const mes = addMeses(m0, i - 11); return { mes, v: d.contr.reduce((s, c) => s + valorNoMes(c, mes, false), 0) }; });
  const churn = d.cls.filter((c) => c.encerrado_em && c.encerrado_em >= m0 && c.encerrado_em <= fimMes(m0));
  const perdido = churn.reduce((s, c) => { const u = d.contr.filter((x) => x.cliente_id === c.id).sort((a, b) => b.inicio.localeCompare(a.inicio))[0]; return s + (Number(u?.valor) || 0); }, 0);
  const salvarMeta = (mes, n) => otimista(d, (x) => ({ metas: [...x.metas.filter((m) => m.mes !== mes), ...(n == null ? [] : [{ mes, meta: n }])] }),
    n == null ? q(sb().from('metas_mrr').delete().eq('mes', mes)) : q(sb().from('metas_mrr').upsert({ mes, meta: n })));
  const linhas = ativos.map((c) => ({ c, v: mrrDe[c.id] || 0, i: cart.info[c.id] || {} })).sort((a, b) => b.v - a.v);
  return (<>
    <div className="ola"><h1>Receita</h1><span>MRR, metas e renovações · {mesNome(m0)}</span></div>
    <div className="dash">
      <section className="destaque"><span className="rot">MRR atual</span><span className="num">{brl(Math.round(mrr))}</span>
        <span style={{ fontSize: 13, color: 'rgba(255,255,255,.85)' }}>clientes Onboarding, Ativo, Em renovação e Em risco</span>
        <div className="itens" style={{ marginTop: 'auto' }}><span>{pagantes} clientes pagantes</span><span>ticket médio {brl(Math.round(ticket))}</span></div></section>
      <div className="k4">
        <section className="card"><span className="rot">Meta do mês</span><span className="num2">{meta ? brl(meta) : '—'}</span>
          {meta ? <><Barra pct={(mrr / meta) * 100} /><span className="mute">{falta > 0 ? <>faltam <b className="txt">{brl(Math.round(falta))}</b> · {faltamCli} cliente(s) ao ticket</> : <b style={{ color: '#11643A' }}>Meta batida</b>}</span></> : <span className="mute">defina em Metas de MRR</span>}</section>
        <section className="card"><span className="rot">Recebido no mês</span><span className="num2">{brl(pagas)}</span><Barra pct={previstas ? (pagas / previstas) * 100 : 0} /><span className="mute">de {brl(previstas)} previstos</span></section>
        <section className="card"><span className="rot">Renovam em até {N} dias</span><span className="num2">{renov.length}</span><span className="mute">{brl(mrrRenov)} de MRR em jogo</span></section>
        <section className="card"><span className="rot">Churn do mês</span><span className="num2">{churn.length}</span><span className="mute">{churn.length ? brl(perdido) + ' · ' + churn.map((c) => c.nome).join(', ') : 'nenhum encerramento em ' + mesNome(m0)}</span></section>
      </div>
      <section className="card graf"><div className="sec"><span className="rot" style={{ flex: 1 }}>Próximos 6 meses</span><span className="legenda"><i style={{ background: '#16181D' }} />contratado <i className="tr" />falta para a meta <i style={{ background: '#F5662F', height: 2 }} />meta</span></div>
        <span className="num2">{brlK(proj[0].contratado)} <span className="mute" style={{ fontWeight: 500 }}>contratado em {mesNome(m0)}, sem supor renovação</span></span>
        <Projecao meses={proj} /></section>
    </div>
    <section className="card" style={{ overflowX: 'auto', marginBottom: 16 }}><div className="sec"><b>Clientes ativos</b><span className="mute">{ativos.length}</span></div>
      <table className="tabela" style={{ minWidth: 720 }}><thead><tr><th>Cliente</th><th style={{ textAlign: 'right' }}>MRR</th><th style={{ textAlign: 'right' }}>% carteira</th><th>Contrato até</th><th>Próx. alinhamento</th><th>Status</th></tr></thead>
        <tbody>{linhas.map(({ c, v, i }) => <tr key={c.id}>
          <td><Link href={'/clientes/ficha?id=' + c.id} style={{ display: 'flex', gap: 10, alignItems: 'center', textDecoration: 'none' }}><span className="ponto" style={{ background: corCliente(c.cor_hue) }} /><b>{c.nome}</b></Link></td>
          <td style={{ textAlign: 'right' }}>{brl(v)}</td><td style={{ textAlign: 'right' }}>{mrr ? Math.round((v / mrr) * 100) + '%' : '—'}</td>
          <td>{i.fim ? <>{dmy(i.fim)} <span className={i.dias <= N ? 'late' : 'mute'}>{i.dias < 0 ? 'venceu' : i.dias + 'd'}</span></> : <span className="mute">—</span>}</td>
          <td>{i.prox ? dm(i.prox.data) + (i.prox.hora ? ' ' + i.prox.hora.slice(0, 5) : '') : <Link href={'/clientes/ficha?id=' + c.id + '&aba=Agenda&marcar=alinhamento'} className="late">não marcada</Link>}</td>
          <td><span className="tag" style={{ background: STATUS_COR[c.status]?.[0], color: STATUS_COR[c.status]?.[1] }}>{c.status}</span></td></tr>)}</tbody></table></section>
    <div className="col2">
      <section className="card"><div className="sec"><b>Alertas da carteira</b><span className="mute">{cart.alertas.length}</span></div><ListaAlertas d={d} alertas={cart.alertas} limite={10} /></section>
      <div className="pilha">
        <section className="card"><div className="sec"><b>Metas de MRR</b><span className="mute">salva ao sair do campo</span></div>
          {proj.map((m) => <CampoMeta key={m.mes} mes={m.mes} valor={metaDe[m.mes]} salvar={salvarMeta} />)}</section>
        <section className="card"><div className="sec"><b>Evolução do MRR</b><span className="mute">12 meses</span></div><Historico meses={hist} />
          <span className="mute">Estimado a partir das contratações cadastradas.</span></section>
      </div>
    </div>
  </>);
}
