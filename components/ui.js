'use client';
import { DataInput } from './DataPicker';
import { useState } from 'react';
export function Modal({ titulo, sub, fechar, children, largo }) {
  return (<div className="modal-bg" onClick={fechar}><div className="modal" style={largo ? { width: 760 } : null} onClick={(e) => e.stopPropagation()}>
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}><div style={{ flex: 1 }}><h3 style={{ margin: 0, fontSize: 20 }}>{titulo}</h3>{sub && <span className="mute">{sub}</span>}</div><button className="btn ic" onClick={fechar} aria-label="Fechar">✕</button></div>
    {children}</div></div>);
}
// Botão de excluir com confirmação em dois cliques
export function Excluir({ onConfirm, texto = 'Excluir', pergunta = 'Excluir mesmo?' }) {
  const [c, setC] = useState(false); const [ocupado, setO] = useState(false);
  if (!c) return <button type="button" className="btn" onClick={(e) => { e.stopPropagation(); e.preventDefault(); setC(true); }}>{texto}</button>;
  return (<span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }} onClick={(e) => e.stopPropagation()}><span className="late">{pergunta}</span>
    <button type="button" className="btn danger" disabled={ocupado} onClick={async () => { setO(true); try { await onConfirm(); } catch (e) { alert(e.message); } setO(false); setC(false); }}>Sim, excluir</button>
    <button type="button" className="btn" onClick={() => setC(false)}>Não</button></span>);
}
export function Estado({ carregando, erro, vazio, children }) {
  if (carregando) return <Esqueleto />;
  if (erro) return <div className="err">Não foi possível carregar: {erro}</div>;
  if (vazio) return <div className="vazio">{vazio}</div>;
  return children || null;
}
// Esqueleto leve no lugar de "Carregando…"
export const Esqueleto = ({ linhas = 3 }) => <div className="card sk-card" aria-busy="true">{Array.from({ length: linhas }, (_, i) => <div key={i} className="sk" style={{ width: [42, 88, 66, 75][i % 4] + '%' }} />)}</div>;
export const Vazio = ({ children }) => <div className="vazio">{children}</div>;
export function Abas({ abas, ativa, mudar }) {
  return <div className="abas">{abas.map((a) => { const [k, l] = Array.isArray(a) ? a : [a, a]; return <button key={k} className={'chip' + (ativa === k ? ' on' : '')} onClick={() => mudar(k)}>{l}</button>; })}</div>;
}
export const Barra = ({ pct, cor = 'var(--accent)' }) => <div style={{ height: 6, background: '#EDEEF0', borderRadius: 3, overflow: 'hidden', flex: 1 }}><div style={{ height: '100%', width: Math.min(100, Math.max(0, pct)) + '%', background: cor }} /></div>;
/*
  Formulário genérico. campos: [{ k, l, tipo: text|textarea|number|date|time|select|multi|check, op, req, full, se:(v)=>bool, ajuda }]
  op: ['a','b'] ou [[valor,rótulo]]. salvar(dados, valoresCompletos) pode lançar erro: ele aparece no formulário.
*/
export function Formulario({ titulo, sub, campos, inicial = {}, salvar, excluir, fechar, textoSalvar = 'Salvar', antes, depois }) {
  const [v, setV] = useState(inicial); const [erro, setErro] = useState(''); const [ocupado, setO] = useState(false);
  const set = (k, x) => setV((o) => ({ ...o, [k]: x }));
  const vis = campos.filter((c) => !c.se || c.se(v));
  async function enviar(e) {
    e.preventDefault(); setErro('');
    const dados = {};
    for (const c of vis) {
      let x = v[c.k];
      if (c.req && (x == null || x === '' || (Array.isArray(x) && !x.length))) return setErro('Preencha: ' + c.l.replace(' *', ''));
      if (c.tipo === 'number' || c.num) x = x === '' || x == null ? null : Number(String(x).replace(',', '.'));
      else if (c.tipo === 'check') x = !!x;
      else if (c.tipo === 'multi') x = x || [];
      else if (x === '' || x === undefined) x = null;
      dados[c.k] = x;
    }
    setO(true);
    try { await salvar(dados, v); fechar(); } catch (x) { setErro(x.message || String(x)); }
    setO(false);
  }
  const ops = (c) => (typeof c.op === 'function' ? c.op(v) : c.op || []).map((o) => Array.isArray(o) ? o : [o, o]);
  return (<Modal titulo={titulo} sub={sub} fechar={fechar}><form onSubmit={enviar} className="form">
    {antes}
    <div className="fgrid">{vis.map((c) => <label key={c.k} className="field" style={c.full || ['textarea','multi'].includes(c.tipo) ? { gridColumn: '1/-1' } : null}>
      {c.tipo === 'check' ? <span style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--ink)', fontSize: 14 }}><input type="checkbox" checked={!!v[c.k]} onChange={(e) => set(c.k, e.target.checked)} />{c.l}</span> : c.l}
      {c.tipo === 'textarea' ? <textarea rows={c.rows || 3} value={v[c.k] ?? ''} onChange={(e) => set(c.k, e.target.value)} />
        : c.tipo === 'select' ? <select value={v[c.k] ?? ''} onChange={(e) => set(c.k, e.target.value)}>{!c.req && <option value="">—</option>}{c.req && v[c.k] == null && <option value="">Escolha…</option>}{ops(c).map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
        : c.tipo === 'multi' ? <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{ops(c).map(([a, b]) => { const on = (v[c.k] || []).includes(a); return <button type="button" key={a} className={'chip' + (on ? ' on' : '')} onClick={() => set(c.k, on ? v[c.k].filter((y) => y !== a) : [...(v[c.k] || []), a])}>{b}</button>; })}</span>
        : c.tipo === 'check' ? null
        : c.tipo === 'date' ? <DataInput value={v[c.k] ?? ''} onChange={(x) => set(c.k, x)} />
        : <input type={c.tipo === 'number' ? 'text' : c.tipo || 'text'} inputMode={c.tipo === 'number' ? 'decimal' : undefined} value={v[c.k] ?? ''} onChange={(e) => set(c.k, e.target.value)} />}
      {c.ajuda && <span className="mute" style={{ fontWeight: 500 }}>{c.ajuda}</span>}</label>)}</div>
    {depois && depois(v, set)}
    {erro && <div className="err">{erro}</div>}
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>{excluir && <Excluir onConfirm={async () => { await excluir(v); fechar(); }} />}<span style={{ flex: 1 }} />
      <button type="button" className="btn" onClick={fechar}>Cancelar</button><button className="btn pri" disabled={ocupado}>{ocupado ? 'Salvando…' : textoSalvar}</button></div>
  </form></Modal>);
}
export const IcArq = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h18v4H3zM5 8v12h14V8M10 12h4" /></svg>;
