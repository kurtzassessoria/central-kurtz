'use client';
import { useEffect, useRef, useState } from 'react';
import { hojeISO, addDias, segunda, mesISO, fimMes, addMeses, dmy } from '@/lib/regras';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DOW = ['Do', 'Se', 'Te', 'Qu', 'Qu', 'Se', 'Sá'];
const mesNome = (iso) => MESES[+iso.slice(5, 7) - 1] + ' de ' + iso.slice(0, 4);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// 42 células (6 semanas) começando no domingo anterior ao dia 1.
function celulas(mes) { const ini = addDias(mes, -new Date(mes + 'T12:00:00').getDay()); return Array.from({ length: 42 }, (_, i) => addDias(ini, i)); }

function Grade({ mes, escolhido, de, ate, hover, onPick, onHover }) {
  const hoje = hojeISO(), m = mes.slice(0, 7);
  const a = de && (ate || hover) ? (de <= (ate || hover) ? de : ate || hover) : de, b = de && (ate || hover) ? (de <= (ate || hover) ? (ate || hover) : de) : de;
  return (<div className="dp-grade">
    {DOW.map((d, i) => <span key={i} className="dp-dow">{d}</span>)}
    {celulas(mes).map((d) => { const fora = d.slice(0, 7) !== m, sel = d === escolhido || d === de || d === ate, dentro = a && b && d > a && d < b;
      return <button type="button" key={d} className={'dp-dia' + (fora ? ' fora' : '') + (sel ? ' sel' : '') + (dentro ? ' dentro' : '') + (d === hoje ? ' hoje' : '') + (a && d === a && b && a !== b ? ' ini' : '') + (a && d === b && a !== b ? ' fim' : '')} onClick={() => onPick(d)} onMouseEnter={() => onHover && onHover(d)}>{+d.slice(8)}</button>; })}
  </div>);
}

// Posiciona o calendário junto ao campo, sem ser cortado por modais com rolagem.
function Pop({ ancora, largura, fechar, children }) {
  const [pos, setPos] = useState(null), box = useRef(null);
  // Acompanha o campo enquanto a página rola (e ao redimensionar); se não couber embaixo, abre em cima ou encosta na borda da tela.
  useEffect(() => {
    const pos = () => { const el = ancora.current, bx = box.current; if (!el || !bx) return; const r = el.getBoundingClientRect(), h = bx.offsetHeight, W = window.innerWidth, H = window.innerHeight;
      const left = Math.max(10, Math.min(r.left, W - largura - 10)); let top = r.bottom + 8; if (top + h > H - 10) top = r.top - h - 8 >= 10 ? r.top - h - 8 : Math.max(10, H - h - 10); setPos({ left, top }); };
    pos(); window.addEventListener('scroll', pos, true); window.addEventListener('resize', pos); const k = (e) => e.key === 'Escape' && fechar(); window.addEventListener('keydown', k);
    return () => { window.removeEventListener('scroll', pos, true); window.removeEventListener('resize', pos); window.removeEventListener('keydown', k); };
  }, []);
  return (<><div className="dp-fundo" onClick={fechar} /><div ref={box} className="dp-pop" style={{ left: pos?.left ?? -9999, top: pos?.top ?? 0, width: largura }}>{children}</div></>);
}
const Cab = ({ mes, ant, prox, soUm }) => (<div className="dp-cab">{ant ? <button type="button" className="dp-nav" onClick={ant}>‹</button> : <span className="dp-nav vz" />}<b>{cap(mesNome(mes))}</b>{prox ? <button type="button" className="dp-nav" onClick={prox}>›</button> : <span className="dp-nav vz" />}</div>);
const Ic = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="3.5" /><path d="M8 2.5v4M16 2.5v4M3 10h18" /></svg>;

// Uma data. Clicar no dia escolhe e fecha.
export function DataInput({ value, onChange, placeholder = 'Selecionar data', required, className = '' }) {
  const [aberto, setAberto] = useState(false), [mes, setMes] = useState(mesISO(value || hojeISO())), ref = useRef(null);
  const abre = () => { setMes(mesISO(value || hojeISO())); setAberto(true); };
  const escolhe = (d) => { onChange(d); setAberto(false); };
  return (<span className={'dp-campo ' + className}><button type="button" ref={ref} className={'dp-botao' + (value ? '' : ' vazio')} onClick={abre}><span>{value ? dmy(value) : placeholder}</span><Ic /></button>
    {aberto && <Pop ancora={ref} largura={300} fechar={() => setAberto(false)}>
      <Cab mes={mes} ant={() => setMes(addMeses(mes, -1))} prox={() => setMes(addMeses(mes, 1))} />
      <Grade mes={mes} escolhido={value} onPick={escolhe} />
      <div className="dp-rodape"><button type="button" className="dp-link" onClick={() => escolhe('')}>Limpar</button><button type="button" className="dp-link" onClick={() => escolhe(hojeISO())}>Hoje</button></div></Pop>}</span>);
}

// Período (de/até) com atalhos, no padrão do seletor de referência.
export function PeriodoPicker({ de, ate, onChange }) {
  const [aberto, setAberto] = useState(false), ref = useRef(null), hoje = hojeISO(), m0 = mesISO(hoje);
  const [a, setA] = useState(de), [b, setB] = useState(ate), [mes, setMes] = useState(mesISO(de || hoje)), [hv, setHv] = useState(null);
  const abre = () => { setA(de); setB(ate); setMes(mesISO(de || hoje)); setHv(null); setAberto(true); };
  const mAnt = (n) => addMeses(m0, -n), ult = (n) => [addMeses(m0, -n), hoje];
  const ATALHOS = [['Hoje', [hoje, hoje]], ['Ontem', [addDias(hoje, -1), addDias(hoje, -1)]], ['Esta semana', [segunda(hoje), addDias(segunda(hoje), 6)]], ['Semana passada', [addDias(segunda(hoje), -7), addDias(segunda(hoje), -1)]],
    ['Este mês', [m0, fimMes(m0)]], ['Mês passado', [mAnt(1), fimMes(mAnt(1))]], ...[2, 3, 4].map((n) => [cap(MESES[+mAnt(n).slice(5, 7) - 1]) + '/' + mAnt(n).slice(0, 4), [mAnt(n), fimMes(mAnt(n))]]),
    ['Últimos 2 meses', ult(2)], ['Últimos 3 meses', ult(3)], ['Últimos 6 meses', ult(6)]];
  const pick = (d) => { if (!a || b) { setA(d); setB(null); } else if (d < a) { setB(a); setA(d); } else setB(d); };
  const ok = () => { const x = a, y = b || a; if (x) onChange(x <= y ? x : y, x <= y ? y : x); setAberto(false); };
  return (<span className="dp-campo"><button type="button" ref={ref} className="dp-botao largo" onClick={abre}><span>{de ? dmy(de) : '—'} <i>até</i> {ate ? dmy(ate) : '—'}</span><Ic /></button>
    {aberto && <Pop ancora={ref} largura={700} fechar={() => setAberto(false)}>
      <div className="dp-topo">{a ? dmy(a) : '—'} <i>~</i> {b ? dmy(b) : a ? dmy(a) : '—'}</div>
      <div className="dp-corpo"><div className="dp-atalhos">{ATALHOS.map(([t, [x, y]]) => <button type="button" key={t} className={a === x && (b || a) === y ? 'on' : ''} onClick={() => { setA(x); setB(y); setMes(mesISO(x)); }}>{t}</button>)}</div>
        <div className="dp-dois"><div><Cab mes={mes} ant={() => setMes(addMeses(mes, -1))} /><Grade mes={mes} de={a} ate={b} hover={a && !b ? hv : null} onPick={pick} onHover={setHv} /></div>
          <div><Cab mes={addMeses(mes, 1)} prox={() => setMes(addMeses(mes, 1))} /><Grade mes={addMeses(mes, 1)} de={a} ate={b} hover={a && !b ? hv : null} onPick={pick} onHover={setHv} /></div></div></div>
      <div className="dp-rodape"><button type="button" className="dp-link" onClick={() => setAberto(false)}>Cancelar</button><button type="button" className="dp-ok" onClick={ok}>OK</button></div></Pop>}</span>);
}
