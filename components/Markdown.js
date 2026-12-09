'use client';
import { blocos, inline } from '@/lib/markdown';
import { Linkar } from '@/components/Pauta';
const Tx = ({ s }) => inline(s).map((p, i) => p.t === 'b' ? <strong key={i}><Linkar texto={p.v} /></strong> : p.t === 'i' ? <em key={i}><Linkar texto={p.v} /></em> : <Linkar key={i} texto={p.v} />);
const H = { 1: { fontSize: 22, fontWeight: 800, letterSpacing: '-.03em', margin: '10px 0 4px' }, 2: { fontSize: 18, fontWeight: 800, letterSpacing: '-.02em', margin: '10px 0 3px' }, 3: { fontSize: 15, fontWeight: 800, margin: '8px 0 2px' } };
// Texto Markdown como leitura (sem checkbox). O texto cru continua no campo de edição.
export default function Markdown({ texto }) {
  return (<div className="md" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, lineHeight: 1.55, wordBreak: 'break-word' }}>{blocos(texto).map((b, i) =>
    b.t === 'h' ? <div key={i} style={H[b.n]}><Tx s={b.v} /></div>
      : b.t === 'ul' ? <ul key={i} style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 3 }}>{b.itens.map((x, j) => <li key={j}><Tx s={x} /></li>)}</ul>
        : <p key={i} style={{ margin: 0 }}>{b.linhas.map((x, j) => <span key={j}>{j > 0 && <br />}<Tx s={x} /></span>)}</p>)}</div>);
}
