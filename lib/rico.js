// Conversão entre o Markdown guardado no banco e o HTML do editor visual (o usuário nunca vê os códigos).
import { blocos, inline } from './markdown.js';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inl = (s) => inline(s).map((p) => p.t === 'b' ? '<strong>' + esc(p.v) + '</strong>' : p.t === 'i' ? '<em>' + esc(p.v) + '</em>' : esc(p.v)).join('');
// Cada linha vira um <div>, linha em branco vira <div><br></div>: é o formato que o navegador usa ao digitar.
export function mdParaHtml(md) {
  const L = String(md ?? '').replace(/\r\n?/g, '\n').split('\n'), out = []; let ul = false;
  const fecha = () => { if (ul) { out.push('</ul>'); ul = false; } };
  for (const raw of L) {
    const l = raw.replace(/\s+$/, ''); let m;
    if (!l.trim()) { fecha(); out.push('<div><br></div>'); continue; }
    if ((m = /^(#{1,3})\s+(.*)$/.exec(l))) { fecha(); out.push(`<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`); continue; }
    if ((m = /^\s*[-*•]\s+(.*)$/.exec(l))) { if (!ul) { out.push('<ul>'); ul = true; } out.push('<li>' + inl(m[1]) + '</li>'); continue; }
    fecha(); out.push('<div>' + inl(l) + '</div>');
  }
  fecha(); return out.join('');
}
const marca = (t, m) => { const r = /^(\s*)([\s\S]*?)(\s*)$/.exec(t); return r[2] ? r[1] + m + r[2] + m + r[3] : t; };
const peso = (n) => { const w = n.style && n.style.fontWeight; return w === 'bold' || w === 'bolder' || +w >= 600; };
function txt(n) {
  let s = '';
  n.childNodes.forEach((c) => {
    if (c.nodeType === 3) s += c.nodeValue.replace(/[ ​]/g, ' ');
    else if (c.nodeType === 1) {
      if (c.nodeName === 'BR') { s += '\n'; return; }
      const t = txt(c), tag = c.nodeName;
      if (tag === 'STRONG' || tag === 'B' || peso(c)) s += marca(t, '**');
      else if (tag === 'EM' || tag === 'I' || (c.style && c.style.fontStyle === 'italic')) s += marca(t, '*');
      else s += t;
    }
  });
  return s;
}
// DOM do editor -> Markdown.
export function htmlParaMd(raiz) {
  const out = [];
  const linhas = (t) => { t = t.replace(/\n$/, ''); out.push(...t.split('\n')); };
  const bloco = (n) => {
    if (n.nodeType === 3) { if (n.nodeValue.trim()) linhas(txt({ childNodes: [n] })); return; }
    if (n.nodeType !== 1) return; const tag = n.nodeName;
    if (/^H[1-6]$/.test(tag)) { out.push('#'.repeat(Math.min(3, +tag[1])) + ' ' + txt(n).replace(/\n/g, ' ').trim()); return; }
    if (tag === 'UL' || tag === 'OL') { n.childNodes.forEach((li) => { if (li.nodeName === 'LI') out.push('- ' + txt(li).replace(/\n/g, ' ').trim()); }); return; }
    if (n.querySelector('ul,ol,h1,h2,h3,h4,h5,h6,div,p')) { n.childNodes.forEach(bloco); return; }
    if (tag === 'DIV' || tag === 'P') { linhas(txt(n)); return; }
    if (tag === 'BR') { out.push(''); return; }
    linhas(txt({ childNodes: [n] }));
  };
  raiz.childNodes.forEach(bloco);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
}
