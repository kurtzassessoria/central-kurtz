// Markdown mínimo da Central: **negrito**, *itálico*, #/##/### títulos, "- " listas (sem checkbox), parágrafos e quebras de linha.
export const inline = (s) => {
  const out = []; const rx = /\*\*([^*\n]+?)\*\*|\*([^*\s][^*\n]*?)\*/g; let i = 0, m;
  while ((m = rx.exec(s))) { if (m.index > i) out.push({ t: 'x', v: s.slice(i, m.index) }); out.push(m[1] != null ? { t: 'b', v: m[1] } : { t: 'i', v: m[2] }); i = m.index + m[0].length; }
  if (i < s.length) out.push({ t: 'x', v: s.slice(i) }); return out;
};
export function blocos(md) {
  const L = String(md ?? '').replace(/\r\n?/g, '\n').split('\n'), out = []; let ul = null, p = null;
  const fecha = () => { ul = null; p = null; };
  for (const raw of L) {
    const l = raw.replace(/\s+$/, ''); let m;
    if (!l.trim()) { fecha(); continue; }
    if ((m = /^(#{1,3})\s+(.*)$/.exec(l))) { fecha(); out.push({ t: 'h', n: m[1].length, v: m[2] }); continue; }
    if ((m = /^\s*[-*•]\s+(.*)$/.exec(l))) { p = null; if (!ul) { ul = { t: 'ul', itens: [] }; out.push(ul); } ul.itens.push(m[1]); continue; }
    ul = null; if (!p) { p = { t: 'p', linhas: [] }; out.push(p); } p.linhas.push(l);
  }
  return out;
}
