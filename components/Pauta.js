'use client';
import { useEffect, useState } from 'react';
const RX = /(\*\*[^*]+\*\*|https?:\/\/[^\s)<]+|www\.[^\s)<]+|[\w.+-]+@[\w-]+\.[\w.-]+|@[A-Za-z0-9_.]{2,}|\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b)/g;
const lk = { color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: 2, wordBreak: 'break-word' };
const A = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" style={lk} onClick={(e) => e.stopPropagation()}>{children}</a>;
// Texto com **negrito** e links clicáveis (site, @instagram, e-mail, telefone → WhatsApp).
// forcar: 'ig' | 'url' trata o valor inteiro (sem espaços) como link, mesmo sem http.
export function Linkar({ texto, forcar }) {
  const s = String(texto ?? '');
  if (forcar && s.trim() && !/\s/.test(s.trim())) { const u = s.trim(); return <A href={forcar === 'ig' ? 'https://instagram.com/' + u.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '') : /^https?:/.test(u) ? u : 'https://' + u}>{s}</A>; }
  const out = []; let i = 0, m, k = 0; RX.lastIndex = 0;
  while ((m = RX.exec(s))) { if (m.index > i) out.push(s.slice(i, m.index)); const t = m[0];
    out.push(t.startsWith('**') ? <b key={k++}>{t.slice(2, -2)}</b> : /^https?:/.test(t) ? <A key={k++} href={t.replace(/[.,;]+$/, '')}>{t}</A> : t.startsWith('www.') ? <A key={k++} href={'https://' + t}>{t}</A> : t.startsWith('@') ? <A key={k++} href={'https://instagram.com/' + t.slice(1)}>{t}</A> : t.includes('@') ? <A key={k++} href={'mailto:' + t}>{t}</A> : <A key={k++} href={'https://wa.me/55' + t.replace(/\D/g, '')}>{t}</A>);
    i = m.index + t.length; }
  if (i < s.length) out.push(s.slice(i)); return <>{out}</>;
}
const secCor = (t) => /alert/i.test(t) ? ['#B42318', '#FDE2E0'] : /hoje|prioridade/i.test(t) ? ['#E8450A', '#FFF1EA'] : /agenda|reuni/i.test(t) ? ['#2F6FEB', '#E8F0FD'] : /comercial|lead|venda/i.test(t) ? ['#11643A', '#DDF3E6'] : /tese/i.test(t) ? ['#7C3AED', '#F0EAFD'] : ['#4B5563', '#ECEEF1'];
const PRI = { A: ['#FFE6D9', '#B33A06'], B: ['#FFF0CC', '#8A5A00'], C: ['#ECEEF1', '#4B5563'] };
// Check de cada item: a marcação fica no próprio texto ("[x] ..."), então vale para pauta, tese e notas sem tabela nova.
const marca = (t) => { const m = String(t).match(/^\[([ xX])\]\s*(.*)$/); return m ? [m[2], /[xX]/.test(m[1])] : [t, false]; };
export function alternar(md, idx) {
  const L = String(md || '').replace(/\r/g, '').split('\n'), m = (L[idx] || '').match(/^(\s*(?:\d+[.)]\s+|[-*•]\s+)?)(\[[ xX]\]\s*)?(.*)$/); if (!m) return md;
  L[idx] = m[1] + (m[2] && /[xX]/.test(m[2]) ? '' : '[x] ') + m[3]; return L.join('\n');
}
function blocos(md) {
  const L = String(md || '').replace(/\r/g, '').split('\n'), out = []; let cor = ['#4B5563', '#ECEEF1'], head = null;
  for (let i = 0; i < L.length; i++) { const l = L[i].trim(); if (!l) continue; let m; const c = cor;
    if ((m = l.match(/^##\s+(.*)/))) { cor = secCor(m[1]); head = null; out.push({ t: 'sec', txt: m[1].replace(/\*\*/g, ''), c: cor }); }
    else if ((m = l.match(/^#\s+(.*)/))) out.push({ t: 'h1', txt: m[1] });
    else if (l.startsWith('|')) { const cel = l.replace(/^\||\|$/g, '').split('|').map((x) => x.trim()); if (cel.every((x) => /^:?-{2,}:?$/.test(x))) continue; if (!head && /^\|[\s:|-]+\|?$/.test(L[i + 1]?.trim() || '')) { head = cel; continue; }
      out.push({ t: 'tab', titulo: cel[0] || '—', c, linhas: cel.slice(1).map((v, k) => [head?.[k + 1] || '', v]).filter((x) => x[1] && x[1] !== '—') }); }
    else if ((m = l.match(/^(\d+)[.)]\s+(.*)/))) { const [txt0, feito] = marca(m[2]); let txt = txt0; const p = txt.match(/\s·\s([ABC])\s*$/); if (p) txt = txt.slice(0, p.index); out.push({ t: 'num', n: m[1], txt, pri: p?.[1], c, idx: i, feito }); }
    else if ((m = l.match(/^[-*•]\s+(.*)/))) { const [txt, feito] = marca(m[1]); out.push({ t: 'li', txt, c, idx: i, feito }); }
    else if (/^(\[[ xX]\]\s*)?\*\*Tese/i.test(l)) { const [txt, feito] = marca(l); out.push({ t: 'call', txt, idx: i, feito }); }
    else { const [txt, feito] = marca(l); out.push({ t: 'p', txt, idx: i, feito }); } }
  return out;
}
const Ck = ({ on, f, cor }) => <button type="button" className={'check' + (on ? ' on' : '')} onClick={f} disabled={!f} aria-label={on ? 'Desmarcar' : 'Marcar como feito'} style={cor && !on ? { borderColor: cor } : undefined}>{on ? '✓' : ''}</button>;
// Texto em markdown (pauta do dia, tese da semana, notas): cores por seção, links e um check em cada item. salvar(novoTexto) grava o check; sem salvar fica só leitura.
export function Texto({ texto, salvar }) {
  const [loc, setLoc] = useState(null); useEffect(() => { setLoc(null); }, [texto]);
  const t = loc ?? texto, mud = salvar ? (idx) => { const n = alternar(t, idx); setLoc(n); Promise.resolve(salvar(n)).catch((e) => { setLoc(null); alert(e.message || e); }); } : null;
  const dim = (x) => x ? { color: 'var(--mute)', textDecoration: 'line-through' } : null;
  return (<div style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 14, lineHeight: 1.55 }}>{blocos(t).map((b, i) => {
    const go = mud && (() => mud(b.idx));
    if (b.t === 'h1') return <div key={i} style={{ fontSize: 19, fontWeight: 600, letterSpacing: '-.015em', padding: '2px 0 6px' }}><Linkar texto={b.txt} /></div>;
    if (b.t === 'sec') return <div key={i} style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 8 }}><span className="ponto" style={{ width: 8, height: 8, background: b.c[0] }} /><span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.07em', textTransform: 'uppercase', color: b.c[0] }}>{b.txt}</span></div>;
    if (b.t === 'call') return <div key={i} style={{ background: '#F0EAFD', borderRadius: 18, padding: '13px 16px', margin: '2px 0 4px', display: 'flex', gap: 12, alignItems: 'flex-start' }}><Ck on={b.feito} f={go} /><div style={{ flex: 1, minWidth: 0, ...dim(b.feito) }}><Linkar texto={b.txt} /></div></div>;
    if (b.t === 'num') return <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '9px 0' }}><button type="button" onClick={go} disabled={!go} aria-label={b.feito ? 'Desmarcar' : 'Marcar como feito'} style={{ width: 26, height: 26, borderRadius: '50%', border: 0, background: b.feito ? '#C9CCD2' : b.c[0], color: '#fff', fontWeight: 700, fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', marginTop: 1, cursor: go ? 'pointer' : 'default', padding: 0 }}>{b.feito ? '✓' : b.n}</button><div style={{ flex: 1, minWidth: 0, ...dim(b.feito) }}><Linkar texto={b.txt} /></div>{b.pri && <span style={{ padding: '2px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700, background: PRI[b.pri][0], color: PRI[b.pri][1], flex: 'none' }}>{b.pri}</span>}</div>;
    if (b.t === 'li') return <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '5px 0' }}><span style={{ marginTop: 2 }}><Ck on={b.feito} f={go} cor={b.c[0]} /></span><div style={{ flex: 1, minWidth: 0, paddingTop: 1, ...dim(b.feito) }}><Linkar texto={b.txt} /></div></div>;
    if (b.t === 'tab') return <div key={i} style={{ background: 'var(--soft-bg)', borderRadius: 18, padding: '12px 15px', margin: '3px 0', display: 'flex', flexDirection: 'column', gap: 5 }}><div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="ponto" style={{ width: 8, height: 8, background: b.c[0] }} /><b style={{ fontSize: 15 }}>{b.titulo}</b></div>{b.linhas.map(([l, v], k) => <div key={k} style={{ display: 'flex', gap: 10, fontSize: 13, alignItems: 'baseline' }}><span className="mute" style={{ width: 84, flex: 'none', fontWeight: 600 }}>{l}</span><span style={{ flex: 1, minWidth: 0 }}><Linkar texto={v} /></span></div>)}</div>;
    return <div key={i} style={{ padding: '3px 0', display: 'flex', gap: 10, alignItems: 'flex-start' }}><span style={{ marginTop: 2 }}><Ck on={b.feito} f={go} /></span><div style={{ flex: 1, minWidth: 0, ...dim(b.feito) }}><Linkar texto={b.txt} /></div></div>; })}</div>);
}
// Card no padrão da pauta do dia (minimizar/expandir lembrado no navegador) + check em cada item.
export function Pauta({ texto, extra, titulo = 'Pauta do dia', sub = 'escrita pelo Claude', salvar, chave = 'pauta', acoes }) {
  const [min, setMin] = useState(false);
  useEffect(() => { setMin(localStorage.getItem('ck-' + chave + '-min') === '1'); }, [chave]);
  const alt = () => { localStorage.setItem('ck-' + chave + '-min', min ? '0' : '1'); setMin(!min); };
  const resumo = String(texto).replace(/^#.*\n?/gm, '').replace(/\*\*|\[[ xX]\]\s*/g, '').replace(/\s+/g, ' ').trim().slice(0, 170) + '…';
  return (<section className="card"><div className="sec"><b>{titulo}</b>{sub && <span className="mute">{sub}</span>}{extra}{acoes}<button className="btn" onClick={alt} aria-expanded={!min}>{min ? 'Expandir' : 'Minimizar'}</button></div>
    {min ? <div className="mute" style={{ fontSize: 13, lineHeight: 1.5 }}>{resumo}</div> : <Texto texto={texto} salvar={salvar} />}
  </section>);
}
