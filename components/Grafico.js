// Gráfico de colunas no padrão visual Kurtz 2.0: colunas arredondadas bege/preto/laranja, valor em cima,
// linha pontilhada de tendência com pílulas de variação (tendencia) ou linha de meta (meta).
const PAL = { bege: '#D2C8C0', preto: '#141311', laranja: '#E8450A' };
const H = 300, ROT = 44, CORPO = H - ROT, MAXCOL = 176;
export default function Grafico({ dados, tendencia = false, meta = null }) {
  const n = dados.length, max = Math.max(meta?.val || 0, ...dados.map((d) => d.val), 1);
  const alt = (v) => Math.max(v > 0 ? 8 : 3, v / max * MAXCOL), xc = (i) => (i + .5) / n * 100, yTopo = (v) => CORPO - alt(v) - 34;
  const pts = dados.map((d, i) => [xc(i), yTopo(d.val) - 22]);
  const pill = (i) => { const a = dados[i - 1].val, b = dados[i].val; if (!a) return null; const v = (b - a) / a * 100; return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1).replace('.', ',') + '%'; };
  return (<div className="grafico" style={{ height: H }}>
    <svg className="graf-svg" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {tendencia && <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#E8450A" strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
      {meta && <line x1="0" x2="100" y1={CORPO - alt(meta.val)} y2={CORPO - alt(meta.val)} stroke="#E8450A" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}</svg>
    {meta && <span className="graf-meta" style={{ top: CORPO - alt(meta.val) - 22 }}>{meta.rot}</span>}
    {tendencia && dados.slice(1).map((d, i) => { const t = pill(i + 1); return t ? <span key={i} className="graf-pill" style={{ left: (xc(i) + xc(i + 1)) / 2 + '%', top: (pts[i][1] + pts[i + 1][1]) / 2 - 6 }}>{t}</span> : null; })}
    <div className="graf-cols" style={{ height: H }}>{dados.map((d, i) => (<div key={i} className="graf-col" title={d.rot + ': ' + d.txt}>
      <div className="graf-corpo" style={{ height: CORPO }}><span className="graf-val">{d.txt}</span><div className="graf-barra" style={{ height: alt(d.val), background: PAL[d.cor] || PAL.bege }} /></div>
      <span className="graf-rot">{d.rot}</span>{d.sub && <span className="graf-sub">{d.sub}</span>}</div>))}</div></div>);
}
