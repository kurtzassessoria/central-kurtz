'use client';
import { useState } from 'react';
import Link from 'next/link';
import { q, sb, useCarga, tudo, config, otimista } from '@/lib/db';
import { Estado, Vazio, Barra, Abas, Formulario } from '@/components/ui';
import { ListaAlertas } from '@/components/Alertas';
import { consultasCarteira, montarCarteira } from '@/lib/alertas';
import { ATIVOS, STATUS_COR, corCliente, brl, brlK, dm, dmy, hojeISO, addMeses, mesISO, fimMes, mesNome } from '@/lib/regras';

const ABAS = [['geral', 'Visão geral'], ['receitas', 'Receitas'], ['despesas', 'Despesas'], ['clientes', 'Clientes (MRR)'], ['metas', 'Metas']];
const TIPOS_REC = ['Mensalidade', 'Avulso', 'Captação de Imagem', 'Setup', 'PARCEIRO CARDÁPIO WEB'];
const CATS_DES = ['Operacional', 'Transporte', 'Equipamentos', 'Marketing', 'Conhecimento'];
const soma = (a) => a.reduce((s, x) => s + (Number(x.valor) || 0), 0), pagos = (a) => a.filter((x) => x.status === 'Pago'), pend = (a) => a.filter((x) => x.status !== 'Pago');
const rotMes = (k) => (k === '2025' ? '2025 (histórico)' : mesNome(k + '-01'));
const ordem = (a) => [...a].sort((p, r) => (r.data || r.mes + '-00').localeCompare(p.data || p.mes + '-00'));
const idx = (m) => +m.slice(0, 4) * 12 + +m.slice(5, 7);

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
function Grafico({ pts, mx, cm }) {
  return (<><div className="fin-barras">{pts.map((p) => (<div key={p.m} className="fin-b" title={p.tit}>
    {p.tr > 0 && <div className="tr" style={{ height: (p.tr / mx) * 100 + '%' }} />}
    <div className="sol" style={{ height: Math.max(1.5, (p.v / mx) * 100) + '%', background: p.m === cm ? '#16181D' : '#3A3D44', borderRadius: p.tr > 0 ? '0 0 10px 10px' : 10 }} />
    {p.meta > 0 && <div className="mt" style={{ bottom: (p.meta / mx) * 100 + '%' }} />}</div>))}</div>
    <div className="fin-rot">{pts.map((p) => <span key={p.m}>{mesNome(p.m + '-01')}</span>)}</div></>);
}
function CampoMeta({ mes, valor, salvar }) {
  const [v, setV] = useState(valor ?? '');
  return (<label className="meta-linha"><span>{mesNome(mes)}</span>
    <input className="inp" inputMode="decimal" placeholder="—" value={v} onChange={(e) => setV(e.target.value)}
      onBlur={() => { const n = v === '' ? null : Number(String(v).replace(/\./g, '').replace(',', '.')); if (n !== (valor ?? null) && (n == null || !isNaN(n))) salvar(mes, n); }} /></label>);
}
const Linha = ({ t, sub, right, onClick, acao }) => (<div className="lin" style={{ cursor: onClick ? 'pointer' : 'default' }} onClick={onClick}><div className="l1"><b>{t}</b>{sub && <span className="mute">{sub}</span>}</div>
  {right && <b>{right}</b>}{acao}</div>);

export default function Financeiro() {
  const hoje = hojeISO(), m0 = mesISO(hoje), cm = m0.slice(0, 7), m5 = addMeses(m0, 11);
  const [aba, setAba] = useState('geral'), [mesF, setMesF] = useState(cm), [stF, setStF] = useState(''), [ed, setEd] = useState(null);
  const d = useCarga((s) => tudo({ ...consultasCarteira(s, hoje), cfg: config(),
    cls: s.from('clientes').select('id,nome,status,cor_hue,encerrado_em'), mrr: s.from('v_cliente_mrr').select('*'),
    contr: s.from('contratacoes').select('id,cliente_id,valor,inicio,meses,fim,status,ate,produtos(tipo),contratacao_valores(ate,valor)'),
    nl: s.from('leads').select('id', { count: 'exact', head: true }).then((r) => r.count || 0), nf: s.from('leads').select('id', { count: 'exact', head: true }).not('cliente_id', 'is', null).then((r) => r.count || 0),
    metas: s.from('metas_mrr').select('*').gte('mes', addMeses(m0, -12)).lte('mes', m5),
    rec: s.from('fin_receitas').select('*').order('data', { ascending: false, nullsFirst: false }), des: s.from('fin_despesas').select('*').order('data', { ascending: false, nullsFirst: false }) }), []);
  if (d.carregando || d.erro) return <><div className="ola"><h1>Financeiro</h1></div><Estado {...d} /></>;
  if (!d.admin) return <><div className="ola"><h1>Financeiro</h1></div><Vazio>Só o Admin vê o financeiro.</Vazio></>;

  const rec = d.rec || [], des = d.des || [];
  const ativos = d.cls.filter((c) => ATIVOS.includes(c.status)), mrrDe = Object.fromEntries(d.mrr.map((x) => [x.cliente_id, Number(x.mrr) || 0]));
  const mrr = ativos.reduce((s, c) => s + (mrrDe[c.id] || 0), 0), pagantes = ativos.filter((c) => mrrDe[c.id] > 0).length, ticket = pagantes ? mrr / pagantes : 0;
  const cart = montarCarteira(d, d.cfg, hoje), idsAtivos = new Set(ativos.map((c) => c.id));
  // metas: valores definidos + interpolação entre marcos (só no gráfico)
  const metas = d.metas.map((m) => ({ m: m.mes.slice(0, 7), v: Number(m.meta) })).filter((x) => x.v).sort((a, b) => a.m.localeCompare(b.m));
  const metaDe = Object.fromEntries(d.metas.map((m) => [m.mes, Number(m.meta)]));
  const metaEf = (m) => { const e = metas.find((x) => x.m === m); if (e) return e.v; const a = [...metas].reverse().find((x) => x.m < m), b = metas.find((x) => x.m > m); return a && b ? a.v + ((b.v - a.v) * (idx(m) - idx(a.m))) / (idx(b.m) - idx(a.m)) : 0; };
  const contr = (m) => d.contr.filter((c) => idsAtivos.has(c.cliente_id)).reduce((s, c) => s + valorNoMes(c, m + '-01', true), 0);
  const ms = Array.from({ length: 12 }, (_, i) => addMeses(m0, i - 5).slice(0, 7));
  const pts = ms.map((m) => { const fut = m > cm, pg = soma(pagos(rec.filter((x) => x.mes === m))), pd = soma(pend(rec.filter((x) => x.mes === m))), v = fut ? contr(m) : pg, meta = metaEf(m);
    return { m, v, meta, tr: fut ? Math.max(0, meta - v) : pd, tit: mesNome(m + '-01') + (fut ? ' · contratado ' : ' · recebido ') + brl(Math.round(v)) + (!fut && pd ? ' · a receber ' + brl(Math.round(pd)) : '') + (meta ? ' · meta ' + brl(Math.round(meta)) : '') }; });
  const mx = Math.max(1, ...pts.map((p) => Math.max(p.v + (p.m > cm ? 0 : p.tr), p.meta))) * 1.05;
  // contatos necessários para a próxima meta
  const alvo = metas.find((x) => x.m >= cm && x.v > mrr), nMes = alvo ? Math.max(1, idx(alvo.m) - idx(cm)) : 0, falta = alvo ? Math.max(0, alvo.v - mrr) : 0, tk = ticket || 1500;
  const real = d.nl >= 20 && d.nf / d.nl >= 0.01, taxa = real ? d.nf / d.nl : 1 / 22, nCli = Math.ceil(falta / tk), nCont = Math.ceil(nCli / taxa), porMes = nMes ? Math.ceil(nCont / nMes) : 0, porSem = Math.ceil(porMes / 4.3);
  const salvarMeta = (mes, n) => otimista(d, (x) => ({ metas: [...x.metas.filter((m) => m.mes !== mes), ...(n == null ? [] : [{ mes, meta: n }])] }),
    n == null ? q(sb().from('metas_mrr').delete().eq('mes', mes)) : q(sb().from('metas_mrr').upsert({ mes, meta: n })));
  const salvarRec = (x) => async (v) => { const o = { ...v, mes: v.data ? v.data.slice(0, 7) : x?.mes || cm }; await q(x ? sb().from('fin_receitas').update(o).eq('id', x.id) : sb().from('fin_receitas').insert(o)); d.recarregar(); };
  const salvarDes = (x) => async (v) => { const o = { ...v, mes: v.data ? v.data.slice(0, 7) : x?.mes || cm }; await q(x ? sb().from('fin_despesas').update(o).eq('id', x.id) : sb().from('fin_despesas').insert(o)); d.recarregar(); };
  const marcarPago = (tab, x) => otimista(d, (s) => ({ [tab === 'fin_receitas' ? 'rec' : 'des']: s[tab === 'fin_receitas' ? 'rec' : 'des'].map((y) => (y.id === x.id ? { ...y, status: 'Pago', data: y.data || hoje } : y)) }), q(sb().from(tab).update({ status: 'Pago', data: x.data || hoje }).eq('id', x.id)));
  const fRec = (x) => setEd({ tipo: 'rec', x }), fDes = (x) => setEd({ tipo: 'des', x });

  const pagoAll = soma(pagos(rec)), pendAll = soma(pend(rec)), recM = rec.filter((x) => x.mes === cm), desM = des.filter((x) => x.mes === cm);
  const recebido = soma(pagos(recM)), aRec = soma(pend(recM)), saiu = soma(pagos(desM)), saiFut = soma(pend(des));
  const lista = (isR) => { const all = isR ? rec : des, meses = [...new Set(all.map((x) => x.mes))].sort().reverse(); const L = ordem(all.filter((x) => (mesF === 'todos' || x.mes === mesF) && (!stF || (stF === 'Pago' ? x.status === 'Pago' : x.status !== 'Pago'))));
    return (<><div className="fin-filtros"><select value={mesF} onChange={(e) => setMesF(e.target.value)}><option value="todos">Todos os meses</option>{meses.map((m) => <option key={m} value={m}>{rotMes(m)}</option>)}</select>
      <select value={stF} onChange={(e) => setStF(e.target.value)}><option value="">Pago e pendente</option><option value="Pago">Só pagos</option><option value="Pendente">Só pendentes</option></select>
      <span className="mute" style={{ alignSelf: 'center' }}>{L.length} lançamentos · pago {brl(Math.round(soma(pagos(L))))} · pendente {brl(Math.round(soma(pend(L))))}</span></div>
      <section className="card" style={{ overflowX: 'auto' }}>{L.length ? <table className="tabela" style={{ minWidth: 640 }}><thead><tr><th>{isR ? 'Cliente / descrição' : 'Item'}</th><th>{isR ? 'Tipo' : 'Categoria'}</th><th>Data</th><th style={{ textAlign: 'right' }}>Valor</th><th>Status</th></tr></thead>
        <tbody>{L.map((x) => <tr key={x.id} style={{ cursor: 'pointer' }} onClick={() => (isR ? fRec(x) : fDes(x))}><td><b>{isR ? x.cliente : x.item}</b></td><td>{(isR ? x.descricao : x.tag) || '—'}</td>
          <td>{x.data ? dmy(x.data) : x.hist ? rotMes(x.mes) : '—'}{x.hist && <span className="mute"> · histórico</span>}</td><td style={{ textAlign: 'right' }}>{brl(x.valor)}</td><td><span className={'tag ' + (x.status === 'Pago' ? 'ok' : 'r')}>{x.status}</span></td></tr>)}</tbody></table> : <Vazio>Nenhum lançamento neste filtro.</Vazio>}</section></>); };
  const botoes = <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}><button className="btn dark" onClick={() => fRec(null)}>+ Receita</button><button className="btn" onClick={() => fDes(null)}>+ Saída</button></div>;
  const Contatos = () => (<section className="card"><div className="sec"><b>Contatos para bater a meta</b><span className="mute">{alvo ? brl(alvo.v) + ' em ' + mesNome(alvo.m + '-01') : 'sem meta futura'}</span></div>
    {alvo ? <>
      <Linha t="MRR atual → meta" right={brl(Math.round(mrr)) + ' → ' + brl(alvo.v)} /><Linha t="Falta" sub={'ticket médio de ' + brl(Math.round(tk)) + (ticket ? '' : ' (referência)')} right={brl(Math.round(falta))} />
      <Linha t="Clientes novos necessários" right={String(nCli)} /><Linha t="Taxa de fechamento" sub={real ? d.nf + ' de ' + d.nl + ' leads viraram cliente' : 'referência: 1 cliente a cada 22 contatos'} right={Math.round(taxa * 1000) / 10 + '%'} />
      <Linha t="Contatos no total" right={String(nCont)} /><Linha t="Média por mês · por semana" sub={'em ' + nMes + (nMes === 1 ? ' mês' : ' meses')} right={porMes + ' · ' + porSem} /></> : <Vazio>Defina metas de MRR na aba Metas.</Vazio>}</section>);
  const Metas = () => (<section className="card"><div className="sec"><b>Metas de MRR</b><span className="mute">salva ao sair do campo</span></div>
    {Array.from({ length: 12 }, (_, i) => addMeses(m0, i)).map((mes) => <CampoMeta key={mes} mes={mes} valor={metaDe[mes]} salvar={salvarMeta} />)}</section>);
  const resumo = [...new Set([...rec, ...des].map((x) => x.mes))].sort().reverse();

  return (<>
    <div className="ola"><h1>Financeiro</h1><span>Faturamento, saídas, MRR e metas · {mesNome(m0)}</span></div>
    {botoes}<Abas abas={ABAS} ativa={aba} mudar={setAba} />
    {aba === 'geral' && <>
      <div className="dash">
        <section className="destaque"><span className="rot">Faturamento total recebido</span><span className="num">{brl(Math.round(pagoAll))}</span>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,.85)' }}>desde 2025 · {brl(Math.round(pendAll))} ainda a receber</span>
          <div className="itens" style={{ marginTop: 'auto' }}><span>MRR {brl(Math.round(mrr))}</span><span>{pagantes} clientes pagantes</span><span>ticket {brl(Math.round(ticket))}</span></div></section>
        <div className="k4">
          <section className="card"><span className="rot">Recebido no mês</span><span className="num2">{brl(Math.round(recebido))}</span><Barra pct={recebido + aRec ? (recebido / (recebido + aRec)) * 100 : 0} /><span className="mute">de {brl(Math.round(recebido + aRec))} previstos</span></section>
          <section className="card"><span className="rot">A receber no mês</span><span className="num2">{brl(Math.round(aRec))}</span><span className="mute">{pend(recM).length} pagamento(s) pendente(s)</span></section>
          <section className="card"><span className="rot">Saídas pagas no mês</span><span className="num2">{brl(Math.round(saiu))}</span><span className="mute">saídas futuras: {brl(Math.round(saiFut))}</span></section>
          <section className="card"><span className="rot">Resultado do mês</span><span className="num2">{brl(Math.round(recebido - saiu))}</span><span className="mute">recebido menos saídas pagas</span></section></div>
        <section className="card graf"><div className="sec"><span className="rot" style={{ flex: 1 }}>MRR · evolução, meta e projeção</span><span className="legenda"><i style={{ background: '#16181D' }} />recebido / contratado <i className="tr" />a receber / falta p/ meta <i style={{ background: '#F5662F', height: 2 }} />meta</span></div>
          <span className="num2">{brlK(mrr)} <span className="mute" style={{ fontWeight: 500 }}>recebido nos últimos 6 meses e contratado nos próximos 6</span></span><Grafico pts={pts} mx={mx} cm={cm} /></section>
      </div>
      <div className="col2"><div className="pilha"><Contatos />
        <section className="card"><div className="sec"><b>A receber</b><span className="mute">{pend(rec).length} pendentes · {brl(Math.round(pendAll))}</span></div>{pend(rec).length ? [...ordem(pend(rec))].reverse().map((x) => <Linha key={x.id} t={x.cliente} sub={(x.descricao || '') + (x.data ? ' · ' + dmy(x.data) : '')} right={brl(x.valor)} onClick={() => fRec(x)} acao={<button className="btn" onClick={(e) => { e.stopPropagation(); marcarPago('fin_receitas', x); }}>Recebido</button>} />) : <Vazio>Nada pendente.</Vazio>}</section>
        <section className="card"><div className="sec"><b>Saídas futuras</b><span className="mute">{pend(des).length} pendentes · {brl(Math.round(saiFut))}</span></div>{pend(des).length ? [...ordem(pend(des))].reverse().map((x) => <Linha key={x.id} t={x.item} sub={(x.tag || '') + (x.data ? ' · ' + dmy(x.data) : '')} right={brl(x.valor)} onClick={() => fDes(x)} acao={<button className="btn" onClick={(e) => { e.stopPropagation(); marcarPago('fin_despesas', x); }}>Pago</button>} />) : <Vazio>Nenhuma saída futura.</Vazio>}</section></div>
        <section className="card"><div className="sec"><b>Alertas da carteira</b><span className="mute">{cart.alertas.length}</span></div><ListaAlertas d={d} alertas={cart.alertas} limite={10} /></section></div>
      <section className="card" style={{ overflowX: 'auto', marginTop: 16 }}><div className="sec"><b>Resumo por mês</b></div>
        <table className="tabela" style={{ minWidth: 640 }}><thead><tr><th>Mês</th><th style={{ textAlign: 'right' }}>Recebido</th><th style={{ textAlign: 'right' }}>A receber</th><th style={{ textAlign: 'right' }}>Saídas pagas</th><th style={{ textAlign: 'right' }}>Saídas futuras</th><th style={{ textAlign: 'right' }}>Resultado</th></tr></thead>
          <tbody>{resumo.map((m) => { const r = soma(pagos(rec.filter((x) => x.mes === m))), p = soma(pend(rec.filter((x) => x.mes === m))), dd = soma(pagos(des.filter((x) => x.mes === m))), df = soma(pend(des.filter((x) => x.mes === m)));
            return <tr key={m} style={{ cursor: 'pointer' }} onClick={() => { setMesF(m); setAba('receitas'); }}><td><b>{rotMes(m)}</b></td><td style={{ textAlign: 'right' }}>{brl(Math.round(r))}</td><td style={{ textAlign: 'right' }}>{p ? brl(Math.round(p)) : '—'}</td><td style={{ textAlign: 'right' }}>{brl(Math.round(dd))}</td><td style={{ textAlign: 'right' }}>{df ? brl(Math.round(df)) : '—'}</td><td style={{ textAlign: 'right' }} className={r - dd < 0 ? 'late' : ''}>{brl(Math.round(r - dd))}</td></tr>; })}</tbody></table></section></>}
    {aba === 'receitas' && lista(true)}
    {aba === 'despesas' && lista(false)}
    {aba === 'clientes' && <section className="card" style={{ overflowX: 'auto' }}><div className="sec"><b>Clientes ativos</b><span className="mute">{ativos.length} · MRR {brl(Math.round(mrr))}</span></div>
      <table className="tabela" style={{ minWidth: 720 }}><thead><tr><th>Cliente</th><th style={{ textAlign: 'right' }}>MRR</th><th style={{ textAlign: 'right' }}>% carteira</th><th>Contrato até</th><th>Próx. alinhamento</th><th>Status</th></tr></thead>
        <tbody>{ativos.map((c) => ({ c, v: mrrDe[c.id] || 0, i: cart.info[c.id] || {} })).sort((a, b) => b.v - a.v).map(({ c, v, i }) => <tr key={c.id}>
          <td><Link href={'/clientes/ficha?id=' + c.id} style={{ display: 'flex', gap: 10, alignItems: 'center', textDecoration: 'none' }}><span className="ponto" style={{ background: corCliente(c.cor_hue) }} /><b>{c.nome}</b></Link></td>
          <td style={{ textAlign: 'right' }}>{brl(v)}</td><td style={{ textAlign: 'right' }}>{mrr ? Math.round((v / mrr) * 100) + '%' : '—'}</td>
          <td>{i.fim ? <>{dmy(i.fim)} <span className={i.dias <= 30 ? 'late' : 'mute'}>{i.dias < 0 ? 'venceu' : i.dias + 'd'}</span></> : <span className="mute">—</span>}</td>
          <td>{i.prox ? dm(i.prox.data) + (i.prox.hora ? ' ' + i.prox.hora.slice(0, 5) : '') : <Link href={'/clientes/ficha?id=' + c.id + '&aba=Agenda&marcar=alinhamento'} className="late">não marcada</Link>}</td>
          <td><span className="tag" style={{ background: STATUS_COR[c.status]?.[0], color: STATUS_COR[c.status]?.[1] }}>{c.status}</span></td></tr>)}</tbody></table></section>}
    {aba === 'metas' && <div className="col2"><Contatos /><Metas /></div>}
    {ed?.tipo === 'rec' && <Formulario titulo={ed.x ? 'Editar receita' : 'Nova receita'} fechar={() => setEd(null)} inicial={ed.x || { status: 'Pendente', data: hoje, descricao: 'Mensalidade' }} salvar={salvarRec(ed.x)}
      excluir={ed.x && (async () => { await q(sb().from('fin_receitas').delete().eq('id', ed.x.id)); d.recarregar(); })}
      campos={[{ k: 'cliente', l: 'Cliente / descrição *', req: true, full: true }, { k: 'valor', l: 'Valor (R$) *', tipo: 'number', req: true }, { k: 'status', l: 'Status', tipo: 'select', req: true, op: ['Pago', 'Pendente'] }, { k: 'data', l: 'Data', tipo: 'date' }, { k: 'descricao', l: 'Tipo', tipo: 'select', op: TIPOS_REC }]} />}
    {ed?.tipo === 'des' && <Formulario titulo={ed.x ? 'Editar saída' : 'Nova saída'} fechar={() => setEd(null)} inicial={ed.x || { status: 'Pago', data: hoje, tag: 'Operacional' }} salvar={salvarDes(ed.x)}
      excluir={ed.x && (async () => { await q(sb().from('fin_despesas').delete().eq('id', ed.x.id)); d.recarregar(); })}
      campos={[{ k: 'item', l: 'Item *', req: true, full: true }, { k: 'valor', l: 'Valor (R$) *', tipo: 'number', req: true }, { k: 'status', l: 'Status', tipo: 'select', req: true, op: ['Pago', 'Pendente'] }, { k: 'data', l: 'Data', tipo: 'date' }, { k: 'tag', l: 'Categoria', tipo: 'select', op: CATS_DES }]} />}
  </>);
}
