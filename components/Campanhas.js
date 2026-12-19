'use client';
import { useState } from 'react';
import { q, sb, useCarga, tudo } from '@/lib/db';
import { Estado, Formulario, Modal, Vazio } from './ui';
import { PeriodoPicker } from './DataPicker';
import { brl, dm, hojeISO, segunda, addDias, mesISO, fimMes, mesNome, addMeses } from '@/lib/regras';

// Regras de saúde da campanha
export const REGRAS = { roas: [2, 3, 5], conversa: [3, 8, 12], cprTicket: 0.25, freq: 3.5, ifood: 0.27 };
const NIVEL = [['Saudável', '#DDF3E6', '#11643A'], ['Ok', '#EEF0F2', '#4B5563'], ['Atenção', '#FFF0CC', '#8A5A00'], ['Crítico', '#FDE2E0', '#B42318']];
const num = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
const div = (a, b) => (num(a) != null && num(b) ? num(a) / num(b) : null);
const ehConversa = (r) => /mensag|convers|whats|direct/i.test(r.objetivo || '');
export function saude(r) {
  const m = []; let n = -1; const sobe = (v, t) => { n = Math.max(n, v); m.push(t); };
  const roas = num(r.roas) ?? div(r.receita_atribuida, r.investimento), cpr = num(r.cpr) ?? div(r.investimento, r.resultados), ticket = num(r.ticket_medio) ?? div(r.fat_cardapio, r.pedidos), fr = num(r.frequencia);
  if (roas != null && num(r.investimento)) { const [c, a, s] = REGRAS.roas; if (roas < c) sobe(3, 'ROAS ' + roas.toFixed(1) + ' (crítico < ' + c + ')'); else if (roas < a) sobe(2, 'ROAS ' + roas.toFixed(1) + ' (atenção < ' + a + ')'); else if (roas < s) sobe(1, 'ROAS ' + roas.toFixed(1)); else sobe(0, 'ROAS ' + roas.toFixed(1) + ' saudável'); }
  if (ehConversa(r) && cpr != null) { const [s, o, a] = REGRAS.conversa; if (cpr <= s) sobe(0, 'Conversa a ' + brl(cpr)); else if (cpr <= o) sobe(1, 'Conversa a ' + brl(cpr)); else if (cpr <= a) sobe(2, 'Conversa a ' + brl(cpr) + ' (atenção > ' + o + ')'); else sobe(3, 'Conversa a ' + brl(cpr) + ' (crítico > ' + a + ')'); }
  if (cpr != null && ticket && cpr > REGRAS.cprTicket * ticket) sobe(2, 'CPR acima de 25% do ticket');
  if (fr != null && fr > REGRAS.freq) sobe(2, 'Frequência ' + fr.toFixed(1) + ' (máx. 3,5)');
  return { n, m };
}
export const Semaforo = ({ r }) => { const s = saude(r); if (s.n < 0) return <span className="mute">—</span>; const [t, bg, cor] = NIVEL[s.n]; return <span className="tag" title={s.m.join(' · ')} style={{ background: bg, color: cor }}>{t}</span>; };
// Completa os campos calculáveis que vierem vazios
export function derivados(v) {
  const r = { ...v }, set = (k, x) => { if (num(r[k]) == null && x != null && isFinite(x)) r[k] = Math.round(x * 100) / 100; };
  set('cpm', div(r.investimento, r.impressoes) != null ? div(r.investimento, r.impressoes) * 1000 : null); set('ctr', div(r.cliques, r.impressoes) != null ? div(r.cliques, r.impressoes) * 100 : null);
  set('cpc', div(r.investimento, r.cliques)); set('cpr', div(r.investimento, r.resultados)); set('roas', div(r.receita_atribuida, r.investimento));
  set('frequencia', div(r.impressoes, r.alcance)); set('ticket_medio', div(r.fat_cardapio, r.pedidos)); return r;
}
const n2 = (v, d = 2) => (num(v) == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d }));
const pct = (a, b) => (a == null || !b ? null : (a / b - 1) * 100), tx = (p) => (p == null ? '—' : (p >= 0 ? '+' : '') + Math.round(p) + '%');
// Soma do período: verba/receita vêm da semana unificada (ou das campanhas, se a semana não tiver o total); faturamento e pedidos são da loja na semana.
function somar(rows, sem = []) {
  const por = {}; rows.forEach((r) => (por[r.semana] ||= []).push(r));
  const S = [...new Set([...Object.keys(por), ...sem.map((w) => w.semana)])];
  let inv = 0, rec = 0, res = 0, conv = 0, fat = null, ped = null;
  S.forEach((sm) => { const w = sem.find((x) => x.semana === sm), cs = por[sm] || [];
    const ci = cs.reduce((t, r) => t + (num(r.investimento) || 0), 0), cr = cs.reduce((t, r) => t + (num(r.receita_atribuida) || 0), 0);
    inv += num(w?.investido) ?? (cs.length ? ci : w?.pago ? num(w.verba_planejada) || 0 : 0); rec += num(w?.fat_anuncio) ?? cr;
    cs.forEach((r) => { res += num(r.resultados) || 0; if (ehConversa(r)) conv += num(r.resultados) || 0; });
    if (num(w?.fat_cardapio) != null) fat = (fat || 0) + num(w.fat_cardapio); if (num(w?.pedidos) != null) ped = (ped || 0) + num(w.pedidos); });
  return { inv, rec, res, conv, fat, ped, semanas: S.length, roas: inv ? rec / inv : null, ticket: fat != null && ped ? fat / ped : null };
}
const CAMPOS = [{ k: 'semana', l: 'Semana (segunda-feira) *', tipo: 'date', req: true }, { k: 'periodo', l: 'Período', ajuda: 'ex.: 03/11 a 09/11' }, { k: 'campanha', l: 'Nome da campanha *', req: true, ajuda: 'Identifica a campanha na semana (ex.: Conversão – Pizzas). Regravar o mesmo nome atualiza, não duplica.' }, { k: 'objetivo', l: 'Objetivo', ajuda: 'Vendas, Mensagens, Reconhecimento…' },
  { k: 'investimento', l: 'Investido', tipo: 'number' }, { k: 'alcance', l: 'Alcance', tipo: 'number' }, { k: 'impressoes', l: 'Impressões', tipo: 'number' },
  { k: 'frequencia', l: 'Frequência', tipo: 'number' }, { k: 'cpm', l: 'CPM', tipo: 'number' }, { k: 'cliques', l: 'Cliques', tipo: 'number' }, { k: 'ctr', l: 'CTR (%)', tipo: 'number' }, { k: 'cpc', l: 'CPC', tipo: 'number' },
  { k: 'resultados', l: 'Resultados', tipo: 'number' }, { k: 'cpr', l: 'Custo por resultado', tipo: 'number' }, { k: 'receita_atribuida', l: 'Faturamento gerado pelo anúncio', tipo: 'number' }, { k: 'roas', l: 'ROAS', tipo: 'number' },
  { k: 'saude', l: 'Saúde (manual)', tipo: 'select', op: ['Saudável', 'Atenção', 'Crítico'] }, { k: 'criativo_ativo', l: 'Criativo ativo' }, { k: 'decisao', l: 'Decisão', tipo: 'textarea' }, { k: 'observacoes', l: 'Observações', tipo: 'textarea' }];

export default function Campanhas({ cliente_id, plataforma, nome, pode, trafego }) {
  const hoje = hojeISO();
  const d = useCarga((s) => tudo({ rows: s.from('campanhas_semanais').select('*').eq('cliente_id', cliente_id).order('semana', { ascending: false }), sem: s.from('desempenho_semanal').select('*').eq('cliente_id', cliente_id), mens: s.from('desempenho_mensal').select('*').eq('cliente_id', cliente_id).order('mes', { ascending: false }) }), [cliente_id]);
  const [ed, setEd] = useState(null); const [edS, setEdS] = useState(null); const [edM, setEdM] = useState(null); const [imp, setImp] = useState(false); const [msg, setMsg] = useState('');
  const [de, setDe] = useState(mesISO(hoje)); const [ate, setAte] = useState(hoje); const [vista, setVista] = useState('semanal'); const [qtd, setQtd] = useState(24);
  if (d.carregando || d.erro) return <Estado {...d} />;
  const rows = d.rows, fat = 'Faturamento via ' + (plataforma === 'iFood' ? 'cardápio digital' : plataforma || 'cardápio digital');
  // mesmo intervalo de dias do mês anterior
  const mesmoDiaAnt = (iso) => { const m = addMeses(mesISO(iso), -1), f = fimMes(m); const x = m.slice(0, 8) + iso.slice(8, 10); return x > f ? f : x; };
  const deA = mesmoDiaAnt(de), ateA = mesmoDiaAnt(ate);
  const sems = d.sem || [], A = somar(rows.filter((r) => r.semana >= de && r.semana <= ate), sems.filter((r) => r.semana >= de && r.semana <= ate)), B = somar(rows.filter((r) => r.semana >= deA && r.semana <= ateA), sems.filter((r) => r.semana >= deA && r.semana <= ateA));
  const DEST = [[fat, A.fat, B.fat, brl], ['Total de pedidos', A.ped, B.ped, (v) => n2(v, 0)], ['Investido', A.inv, B.inv, brl], ['Faturamento gerado pelo anúncio', A.rec, B.rec, brl]];
  // visão mensal: semana conta no mês em que começa; só mês com 4+ semanas é publicável
  const meses = [...new Set([...rows, ...sems].map((r) => mesISO(r.semana)))].sort().reverse().map((m) => { const s = somar(rows.filter((r) => mesISO(r.semana) === m), sems.filter((r) => mesISO(r.semana) === m)); return { mes: m, ...s, completo: s.semanas >= 4, salvo: d.mens.find((x) => x.mes === m) }; });
  const salvar = async (v) => { const r = derivados({ ...v, semana: segunda(v.semana), campanha: (v.campanha || v.objetivo || '').trim() }); if (!r.campanha) throw new Error('Informe o nome da campanha.'); if (ed.id) await q(sb().from('campanhas_semanais').update(r).eq('id', ed.id)); else await q(sb().from('campanhas_semanais').insert({ ...r, cliente_id })); d.recarregar(); };
  const linhaMes = (m) => ({ cliente_id, mes: m.mes, investido: m.inv, receita_atribuida: m.rec, roas: m.roas && Math.round(m.roas * 100) / 100, fat_cardapio: m.fat, pedidos: m.ped, ticket_medio: m.ticket && Math.round(m.ticket * 100) / 100, conversas: m.conv || null, custo_resultado: m.res ? Math.round((m.inv / m.res) * 100) / 100 : null });
  async function gravarMeses() {
    setMsg(''); const ok = meses.filter((m) => m.completo); if (!ok.length) return setMsg('Nenhum mês completo (4 semanas ou mais) para gravar.');
    try { await q(sb().from('desempenho_mensal').upsert(ok.map((m) => ({ ...linhaMes(m), observacoes: m.salvo?.observacoes || null })), { onConflict: 'cliente_id,mes' })); setMsg(ok.length + ' mês(es) completos gravados.'); d.recarregar(); } catch (e) { setMsg('Erro: ' + e.message); }
  }
  const semanas = [...new Set([...rows.map((r) => r.semana), ...sems.map((w) => w.semana)])].sort().reverse();
  return (<div className="pilha">
    <div className="card"><div className="sec" style={{ flexWrap: 'wrap' }}><b>Destaques do período</b>
      <PeriodoPicker de={de} ate={ate} onChange={(x, y) => { setDe(x); setAte(y); }} /></div>
      <span className="mute">Comparado com {dm(deA)} a {dm(ateA)} (mesmo intervalo de dias do mês anterior). Semanas que começam no intervalo.</span>
      <div className="kpis" style={{ marginTop: 12 }}>{DEST.map(([t, a, b, f], i) => { const p = pct(a, b); return (<div key={t} className={i === 0 ? 'destaque' : 'sub'}><span className="rot">{t}</span><span className={i === 0 ? 'num' : 'num2'}>{a == null ? '—' : f(a)}</span>
        <span className={i === 0 ? 'itens' : 'mute'}><span><b style={{ color: i === 0 ? '#fff' : p == null ? undefined : p >= 0 ? '#11643A' : '#B42318' }}>{tx(p)}</b> vs {b == null ? '—' : f(b)}</span></span></div>); })}</div>
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 12 }} className="mute">
        <span>ROAS do período <b className="txt">{A.roas ? A.roas.toFixed(2) + 'x' : '—'}</b></span><span>Ticket médio <b className="txt">{brl(A.ticket && Math.round(A.ticket * 100) / 100)}</b></span>
        {A.fat != null && <span>Economia vs iFood (taxa de 27%) <b className="txt">{brl(Math.round(A.fat * REGRAS.ifood))}</b></span>}</div></div>

    <div className="card" style={{ overflowX: 'auto' }}>
      <div className="sec" style={{ flexWrap: 'wrap' }}><b>Campanhas</b>
        <span className="abas" style={{ margin: 0 }}>{[['semanal', 'Semanal'], ['mensal', 'Mensal']].map(([k, l]) => <button key={k} className={'chip' + (vista === k ? ' on' : '')} onClick={() => setVista(k)}>{l}</button>)}</span>
        {pode && <><button className="btn" onClick={() => setImp(true)}>Importar planilha</button><button className="btn" onClick={() => setEd({ semana: segunda(addDias(hoje, -7)) })}>+ Campanha</button><button className="btn dark" onClick={() => setEdS({ _novo: true, semana: segunda(addDias(hoje, -7)) })}>+ Lançar semana</button></>}</div>
      {msg && <div className={msg.startsWith('Erro') ? 'err' : 'aviso'} style={{ marginBottom: 8 }}>{msg}</div>}
      {vista === 'semanal' && (!semanas.length ? <Vazio>Nenhuma semana lançada. {pode ? 'Lance a semana (faturamento, pedidos e verba) e adicione as campanhas, ou importe a planilha.' : ''}</Vazio> :
        <><table className="tabela" style={{ minWidth: 1380 }}><thead><tr>{['Semana', 'Campanha', 'Investido', 'Resultados', 'CPR', 'ROAS', 'Freq.', 'CTR', 'Fat. anúncio', 'Fat. ' + (plataforma || 'cardápio'), 'Pedidos', 'Ticket', 'Verba', 'Saúde', 'Decisão / obs.'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{semanas.slice(0, qtd).map((s) => { const w = sems.find((x) => x.semana === s), cs = rows.filter((r) => r.semana === s);
            const ci = cs.reduce((t, r) => t + (num(r.investimento) || 0), 0), cr = cs.reduce((t, r) => t + (num(r.receita_atribuida) || 0), 0), rs = cs.reduce((t, r) => t + (num(r.resultados) || 0), 0);
            const inv = num(w?.investido) ?? (cs.length ? ci : w?.pago ? num(w.verba_planejada) : null), rec = num(w?.fat_anuncio) ?? (cs.length ? cr : null);
            return [<tr key={'w' + s} className="sem-linha" onClick={() => pode && setEdS(w || { _novo: true, semana: s })} style={{ cursor: pode ? 'pointer' : 'default' }}>
              <td><b>{dm(s)}</b></td><td><b>Semana</b> <span className="mute">· {cs.length} campanha{cs.length === 1 ? '' : 's'}</span></td><td>{inv == null ? '—' : brl(inv)}</td><td>{cs.length ? n2(rs, 0) : '—'}</td><td>{brl(div(inv, rs))}</td>
              <td>{div(rec, inv) != null ? n2(div(rec, inv)) + 'x' : '—'}</td><td /><td /><td>{rec == null ? '—' : brl(rec)}</td><td>{brl(w?.fat_cardapio)}</td><td>{n2(w?.pedidos, 0)}</td><td>{brl(div(w?.fat_cardapio, w?.pedidos))}</td>
              <td>{w?.verba_planejada != null ? <>{brl(w.verba_planejada)} <span className={'tag ' + (w.pago ? 'ok' : w.pago === false ? 'r' : '')}>{w.pago ? 'Paga' : w.pago === false ? 'Aberta' : '—'}</span></> : '—'}</td>
              <td><Semaforo r={{ roas: div(rec, inv), investimento: inv, receita_atribuida: rec, fat_cardapio: w?.fat_cardapio, pedidos: w?.pedidos }} /></td><td style={{ maxWidth: 220 }} className="mute">{w?.observacoes}</td></tr>,
              ...cs.map((r) => <tr key={r.id} className="camp-linha" onClick={() => pode && setEd(r)} style={{ cursor: pode ? 'pointer' : 'default' }}>
                <td /><td style={{ paddingLeft: 22 }}>{r.campanha || r.objetivo || '—'}{r.objetivo && r.campanha && r.objetivo !== r.campanha ? <span className="mute"> · {r.objetivo}</span> : null}{r.criativo_ativo ? <div className="mute">{r.criativo_ativo}</div> : null}</td>
                <td>{brl(r.investimento)}</td><td>{n2(r.resultados, 0)}</td><td>{brl(r.cpr)}</td><td>{num(r.roas) != null ? n2(r.roas) + 'x' : '—'}</td><td className={num(r.frequencia) > REGRAS.freq ? 'late' : ''}>{n2(r.frequencia, 1)}</td><td>{num(r.ctr) != null ? n2(r.ctr) + '%' : '—'}</td><td>{brl(r.receita_atribuida)}</td>
                <td /><td /><td /><td /><td><Semaforo r={r} />{r.saude ? <div className="mute">{r.saude}</div> : null}</td><td style={{ maxWidth: 220 }} className="mute">{r.decisao}</td></tr>)]; })}</tbody></table>
          {semanas.length > qtd && <button className="btn" style={{ marginTop: 8 }} onClick={() => setQtd(qtd + 24)}>Mostrar mais semanas ({semanas.length - qtd})</button>}</>)}
      {vista === 'mensal' && <>{!meses.length ? <Vazio>Sem semanas lançadas.</Vazio> :
        <table className="tabela" style={{ minWidth: 900 }}><thead><tr>{['Mês', 'Semanas', fat, 'Pedidos', 'Investido', 'Fat. anúncio', 'ROAS', 'Ticket', 'Publicação', ''].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{meses.map((m) => <tr key={m.mes}><td><b>{mesNome(m.mes)}</b></td><td>{m.semanas}</td><td>{brl(m.fat)}</td><td>{n2(m.ped, 0)}</td><td>{brl(m.inv)}</td><td>{brl(m.rec)}</td><td>{m.roas ? m.roas.toFixed(2) + 'x' : '—'}</td><td>{brl(m.ticket && Math.round(m.ticket))}</td>
            <td>{m.completo ? <span className="tag" style={{ background: '#DDF3E6', color: '#11643A' }}>{m.salvo ? 'Completo · gravado' : 'Completo'}</span> : <span className="tag" style={{ background: '#FFF0CC', color: '#8A5A00' }}>Incompleto · não publicar</span>}</td>
            <td>{pode && m.completo && <button className="btn" onClick={() => setEdM({ ...linhaMes(m), ...(m.salvo || {}), _salvo: !!m.salvo })}>{m.salvo ? 'Editar' : 'Revisar'}</button>}</td></tr>)}</tbody></table>}
        {pode && <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}><button className="btn dark" onClick={gravarMeses}>Gravar meses completos</button></div>}
        <span className="mute">Semana que cruza o mês conta no mês em que começa. Só mês com 4 semanas ou mais é publicado.</span></>}
    </div>
    <div className="card"><div className="sec"><b>Regras de saúde</b></div><span className="mute">ROAS crítico abaixo de 2, atenção abaixo de 3, saudável a partir de 5 · custo por conversa até R$ 3 saudável, R$ 8 ok, R$ 12 atenção, acima disso crítico · CPR no máximo 25% do ticket médio · frequência máxima 3,5 · taxa iFood de 27% para a economia.</span></div>

    {ed && <Formulario titulo={ed.id ? 'Editar campanha da semana' : 'Nova linha de campanha'} sub="Campos calculáveis vazios (CPM, CTR, CPC, CPR, ROAS, frequência, ticket) são preenchidos ao salvar." inicial={ed} campos={CAMPOS} fechar={() => setEd(null)} salvar={salvar}
      excluir={ed.id && (async () => { await q(sb().from('campanhas_semanais').delete().eq('id', ed.id)); d.recarregar(); })} />}
    {edS && <Formulario titulo={edS._novo ? 'Lançar semana' : 'Editar semana'} sub="Loja, anúncio e verba da semana. Excluir a semana também remove as campanhas dela." inicial={edS} fechar={() => setEdS(null)}
      campos={[{ k: 'semana', l: 'Semana (segunda-feira) *', tipo: 'date', req: true }, { k: 'fat_cardapio', l: 'Faturamento via ' + (plataforma || 'cardápio'), tipo: 'number' }, { k: 'pedidos', l: 'Total de pedidos', tipo: 'number' },
        { k: 'investido', l: 'Investido no anúncio', tipo: 'number', ajuda: 'Vazio: soma as campanhas da semana (ou a verba paga).' }, { k: 'fat_anuncio', l: 'Faturamento gerado pelo anúncio', tipo: 'number', ajuda: 'Vazio: soma das campanhas.' },
        ...(trafego ? [{ k: 'verba_planejada', l: 'Verba da semana', tipo: 'number' }, { k: 'qr_enviado', l: 'QR enviado', tipo: 'check' }, { k: 'pago', l: 'Verba paga', tipo: 'check' }, { k: 'pago_em', l: 'Pago em', tipo: 'date' }] : []), { k: 'observacoes', l: 'Observações', tipo: 'textarea', full: true }]}
      salvar={async (v) => { await q(sb().from('desempenho_semanal').upsert({ ...v, semana: segunda(v.semana), cliente_id, origem: edS.origem || 'manual' }, { onConflict: 'cliente_id,semana' })); d.recarregar(); }}
      excluir={!edS._novo && (async () => { await q(sb().from('desempenho_semanal').delete().eq('cliente_id', cliente_id).eq('semana', edS.semana)); d.recarregar(); })} />}
    {edM && <Formulario titulo={'Mês de ' + mesNome(edM.mes)} inicial={edM} fechar={() => setEdM(null)}
      campos={[{ k: 'fat_cardapio', l: fat, tipo: 'number' }, { k: 'pedidos', l: 'Total de pedidos', tipo: 'number' }, { k: 'investido', l: 'Investido', tipo: 'number' }, { k: 'receita_atribuida', l: 'Faturamento gerado pelo anúncio', tipo: 'number' },
        { k: 'roas', l: 'ROAS', tipo: 'number' }, { k: 'ticket_medio', l: 'Ticket médio', tipo: 'number' }, { k: 'conversas', l: 'Conversas', tipo: 'number' }, { k: 'custo_resultado', l: 'Custo por resultado', tipo: 'number' }, { k: 'observacoes', l: 'Observações', tipo: 'textarea' }]}
      salvar={async (v) => { await q(sb().from('desempenho_mensal').upsert({ ...v, cliente_id, mes: edM.mes }, { onConflict: 'cliente_id,mes' })); d.recarregar(); }}
      excluir={edM._salvo && (async () => { await q(sb().from('desempenho_mensal').delete().eq('cliente_id', cliente_id).eq('mes', edM.mes)); d.recarregar(); })} />}
    {imp && <ImportarCampanhas cliente_id={cliente_id} nome={nome} fechar={() => { setImp(false); d.recarregar(); }} />}
  </div>);
}

// ---------- Importação CSV/XLSX ----------
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const SIN = { semana: ['semana', 'data', 'inicio', 'semana_inicio', 'data_inicio', 'segunda'], periodo: ['periodo'], campanha: ['campanha', 'nome_da_campanha', 'nome_campanha'], objetivo: ['objetivo'], verba_planejada: ['verba_planejada', 'verba', 'orcamento'],
  investimento: ['investimento', 'investido', 'valor_gasto', 'valor_usado', 'gasto'], alcance: ['alcance'], impressoes: ['impressoes'], frequencia: ['frequencia', 'freq'], cpm: ['cpm'], cliques: ['cliques', 'cliques_no_link'], ctr: ['ctr'], cpc: ['cpc'],
  resultados: ['resultados', 'conversas', 'mensagens', 'conversas_iniciadas'], cpr: ['cpr', 'custo_por_resultado', 'custo_resultado', 'custo_por_conversa'], receita_atribuida: ['receita_atribuida', 'receita', 'faturamento_anuncio', 'fat_anuncio', 'faturamento_gerado_pelo_anuncio'],
  roas: ['roas'], fat_cardapio: ['fat_cardapio', 'faturamento_cardapio', 'faturamento_via_cardapio', 'faturamento_via_cardapio_digital', 'faturamento'], pedidos: ['pedidos', 'total_de_pedidos'], ticket_medio: ['ticket_medio', 'ticket'],
  saude: ['saude'], criativo_ativo: ['criativo_ativo', 'criativo'], decisao: ['decisao'], observacoes: ['observacoes', 'obs', 'observacao'] };
const TEXTO = ['periodo', 'campanha', 'objetivo', 'saude', 'criativo_ativo', 'decisao', 'observacoes'];
const numBR = (v) => { if (v == null || v === '') return null; if (typeof v === 'number') return v; let s = String(v).replace(/[R$%x\s]/gi, ''); if (/,\d{1,2}$/.test(s) || (s.includes(',') && s.includes('.'))) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(',', '.'); const n = Number(s); return isNaN(n) ? null : n; };
const dataDe = (v) => {
  if (!v) return null; if (v instanceof Date) return v.toLocaleDateString('sv-SE');
  if (typeof v === 'number' && v > 20000) return new Date(Math.round((v - 25569) * 864e5) + 12 * 36e5).toISOString().slice(0, 10);
  const s = String(v).trim(), m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
};
async function lerPlanilha(file, nome) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  const brutas = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null, raw: true });
  const mapa = {}; Object.keys(brutas[0] || {}).forEach((h) => { const n = norm(h); for (const [k, ls] of Object.entries(SIN)) if (!mapa[h] && ls.includes(n)) mapa[h] = k; if (n === 'cliente' || n === 'restaurante') mapa[h] = '_cliente'; });
  const alvo = norm(nome);
  return brutas.map((b) => { const r = {}; Object.entries(b).forEach(([h, v]) => { const k = mapa[h]; if (!k) return; r[k] = k === 'semana' ? dataDe(v) : k === '_cliente' || TEXTO.includes(k) ? (v == null ? null : String(v).trim() || null) : numBR(v); }); return r; })
    .filter((r) => r.semana && (!r._cliente || !alvo || norm(r._cliente).includes(alvo) || alvo.includes(norm(r._cliente))))
    .map(({ _cliente, ...r }) => derivados({ ...r, semana: segunda(r.semana), campanha: r.campanha || r.objetivo || 'Campanha' }));
}
function ImportarCampanhas({ cliente_id, nome, fechar }) {
  const [linhas, setL] = useState(null); const [msg, setMsg] = useState(''); const [rodando, setR] = useState(false);
  async function arquivo(e) { const f = e.target.files[0]; if (!f) return; setMsg(''); try { const l = await lerPlanilha(f, nome); l.length ? setL(l) : setMsg('Nenhuma linha com semana válida' + (nome ? ' para ' + nome : '') + '. Confira a coluna "semana" (data da segunda-feira).'); } catch (x) { setMsg('Não consegui ler: ' + x.message); } }
  async function rodar() {
    setR(true); setMsg('');
    try {
      // Regrava por (cliente, semana, campanha): atualiza o que já existe e cria o que falta, sem apagar nada. A semana unificada (faturamento, pedidos, verba) é atualizada pelo banco.
      const un = new Map(); linhas.forEach((l) => un.set(l.semana + '|' + l.campanha, { ...l, cliente_id }));
      const lote = [...un.values()]; let ok = 0;
      for (let i = 0; i < lote.length; i += 100) { await q(sb().from('campanhas_semanais').upsert(lote.slice(i, i + 100), { onConflict: 'cliente_id,semana,campanha' })); ok += Math.min(100, lote.length - i); }
      setMsg(ok + ' campanhas gravadas em ' + new Set(lote.map((l) => l.semana)).size + ' semanas (nada foi apagado).'); setL(null);
    } catch (x) { setMsg('Erro: ' + x.message); }
    setR(false);
  }
  return (<Modal titulo="Importar campanhas" sub={'CSV ou Excel · ' + (nome || '')} fechar={fechar}>
    <p className="mute" style={{ margin: 0 }}>Uma linha por campanha por semana. Colunas reconhecidas: semana, campanha, periodo, objetivo, verba_planejada, investimento, alcance, impressoes, frequencia, cpm, cliques, ctr, cpc, resultados, cpr, receita_atribuida, roas, fat_cardapio, pedidos, ticket_medio, saude, criativo_ativo, decisao, observacoes. Se houver coluna “cliente”, só entram as linhas deste cliente.</p>
    <input type="file" accept=".csv,.xlsx,.xls" onChange={arquivo} />
    {linhas && <div className="card"><p style={{ marginTop: 0 }}><b>{linhas.length}</b> linhas em <b>{new Set(linhas.map((l) => l.semana)).size}</b> semanas ({dm(linhas.map((l) => l.semana).sort()[0])} a {dm(linhas.map((l) => l.semana).sort().at(-1))}).</p>
      <p className="mute">Linhas com a mesma semana e o mesmo nome de campanha atualizam a que já existe; as outras são criadas. Nada é apagado.</p>
      <button className="btn pri" disabled={rodando} onClick={rodar}>{rodando ? 'Importando…' : 'Importar agora'}</button></div>}
    {msg && <div className={msg.startsWith('Erro') || msg.startsWith('Não') || msg.startsWith('Nenhuma') ? 'err' : 'aviso'}>{msg}</div>}
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn" onClick={fechar}>Fechar</button></div>
  </Modal>);
}
