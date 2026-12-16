'use client';
import { useEffect, useRef, useState } from 'react';
import { mdParaHtml, htmlParaMd } from '@/lib/rico';

const FERR = [['B', 'Negrito (Ctrl+B)', () => document.execCommand('bold'), { fontWeight: 800 }], ['I', 'Itálico (Ctrl+I)', () => document.execCommand('italic'), { fontStyle: 'italic', fontWeight: 700 }],
  ['Título', 'Título de bloco', () => { const b = (document.queryCommandValue('formatBlock') || '').toLowerCase(); document.execCommand('formatBlock', false, b === 'h2' ? 'div' : 'h2'); }, {}],
  ['• Lista', 'Lista com marcadores', () => document.execCommand('insertUnorderedList'), {}]];

// Editor visual: o texto aparece já formatado (negrito, título, lista) e o Markdown fica só por baixo, no banco.
export default function EditorRico({ valor, onChange, onBlur, placeholder }) {
  const ref = useRef(null), ultimo = useRef(null); const [vazio, setVazio] = useState(!(valor || '').trim());
  useEffect(() => { const el = ref.current; if (!el) return; if (ultimo.current !== (valor ?? '')) { el.innerHTML = mdParaHtml(valor); ultimo.current = valor ?? ''; setVazio(!(valor || '').trim()); } }, [valor]);
  useEffect(() => { ref.current?.focus(); const s = window.getSelection(), r = document.createRange(); if (ref.current) { r.selectNodeContents(ref.current); r.collapse(false); s.removeAllRanges(); s.addRange(r); } }, []);
  const emite = () => { const el = ref.current; const md = htmlParaMd(el); ultimo.current = md; setVazio(!el.textContent.trim() && !el.querySelector('li')); onChange(md); };
  const tecla = (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'b' || e.key === 'i')) { e.preventDefault(); document.execCommand(e.key === 'b' ? 'bold' : 'italic'); emite(); return; }
    if (e.key === ' ') { // atalho: "- " vira lista, "#" / "##" + espaço vira título
      const sel = window.getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return; const no = sel.anchorNode; if (!no || no.nodeType !== 3) return;
      const antes = no.nodeValue.slice(0, sel.anchorOffset);
      if (/^(-|\*|•)$/.test(antes) && !no.parentElement.closest('li')) { e.preventDefault(); no.nodeValue = no.nodeValue.slice(sel.anchorOffset); document.execCommand('insertUnorderedList'); emite(); }
      else if (/^#{1,3}$/.test(antes)) { e.preventDefault(); no.nodeValue = no.nodeValue.slice(sel.anchorOffset); document.execCommand('formatBlock', false, 'h' + antes.length); emite(); }
    }
  };
  const colar = (e) => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); };
  return (<div className="rico">
    <div className="rico-bar">{FERR.map(([t, dica, fn, st]) => <button key={t} type="button" title={dica} className="rico-b" style={st} onMouseDown={(e) => e.preventDefault()} onClick={() => { ref.current.focus(); fn(); emite(); }}>{t}</button>)}</div>
    <div className={'rico-area' + (vazio ? ' vazio' : '')} data-ph={placeholder} ref={ref} contentEditable suppressContentEditableWarning spellCheck onInput={emite} onKeyDown={tecla} onPaste={colar} onBlur={onBlur} />
  </div>);
}
