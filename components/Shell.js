'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import NovoLead from './NovoLead';
import { sb, eu } from '@/lib/db';
// Os 7 primeiros ficam no menu principal; o resto em "Mais". Receita só aparece para o Admin.
export const MENU = [['/hoje','Hoje','h'],['/leads','Leads','l'],['/clientes','Clientes','c'],['/receita','Receita','r'],['/calendario','Agenda','a'],['/conteudo','Conteúdo','o'],['/painel','Painel','p'],['/tarefas','Tarefas','t'],['/semana','Semana','s'],['/assistente','Assistente IA','i'],['/configuracoes','Configurações','g']];
const PRINCIPAL = 7;
const Lupa = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
const digitando = (e) => ['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName) || e.target.isContentEditable;
function Busca({ fechar }) {
  const r = useRouter(); const [t, setT] = useState(''); const [res, setRes] = useState([]); const [i, setI] = useState(0); const ref = useRef();
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => {
    const paginas = MENU.filter(([, l]) => !t || l.toLowerCase().includes(t.toLowerCase())).map(([h, l]) => ({ h, l, s: 'Página' }));
    if (t.trim().length < 2) { setRes(paginas); setI(0); return; }
    const x = '%' + t.trim() + '%', s = sb();
    const id = setTimeout(async () => {
      const [l, c, ta, p] = await Promise.all([s.from('leads').select('id,delivery,contato,etapa').or(`delivery.ilike.${x},contato.ilike.${x},cidade.ilike.${x},whatsapp.ilike.${x}`).limit(8),
        s.from('clientes').select('id,nome,status').ilike('nome', x).limit(8), s.from('tarefas').select('id,titulo,cliente_id,lead_id').ilike('titulo', x).limit(5), s.from('posts').select('id,tema,cliente_id').ilike('tema', x).limit(5)]);
      setRes([...(c.data || []).map((v) => ({ h: '/clientes/ficha?id=' + v.id, l: v.nome, s: 'Cliente · ' + v.status })), ...(l.data || []).map((v) => ({ h: '/leads/ficha?id=' + v.id, l: v.delivery, s: 'Lead · ' + v.contato + ' · ' + v.etapa })),
        ...(ta.data || []).map((v) => ({ h: v.cliente_id ? '/clientes/ficha?id=' + v.cliente_id + '&aba=Tarefas' : v.lead_id ? '/leads/ficha?id=' + v.lead_id : '/tarefas', l: v.titulo, s: 'Tarefa' })),
        ...(p.data || []).map((v) => ({ h: '/conteudo?aba=posts', l: v.tema, s: 'Post' })), ...paginas]); setI(0);
    }, 200); return () => clearTimeout(id);
  }, [t]);
  const ir = (x) => { if (!x) return; fechar(); r.push(x.h); };
  return (<div className="modal-bg" style={{ alignItems: 'flex-start', paddingTop: '10vh' }} onClick={fechar}><div className="modal" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
    <input ref={ref} className="inp" style={{ fontSize: 17 }} placeholder="Buscar lead, cliente, tarefa, post ou página…" value={t} onChange={(e) => setT(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(res.length - 1, i + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } if (e.key === 'Enter') ir(res[i]); if (e.key === 'Escape') fechar(); }} />
    {!res.length && <span className="vazio">Nada encontrado para “{t}”.</span>}
    {res.map((x, k) => <button key={x.h + k} onMouseEnter={() => setI(k)} onClick={() => ir(x)} className="busca-item" style={{ background: k === i ? '#EEF0F3' : 'transparent' }}><b>{x.l}</b><span className="mute">{x.s}</span></button>)}
    <span className="mute">↑↓ navegar · Enter abrir · Esc fechar</span></div></div>);
}
export default function Shell({ children }) {
  const p = usePathname(); const r = useRouter(); const [novo, setNovo] = useState(false); const [busca, setBusca] = useState(false); const [ajuda, setAjuda] = useState(false);
  const [me, setMe] = useState(null); const [aberto, setAberto] = useState(null);
  useEffect(() => { if (!p.startsWith('/login') && !p.startsWith('/auth')) eu().then(setMe).catch(() => {}); }, [p]);
  useEffect(() => { setAberto(null); }, [p]);
  useEffect(() => { if (!aberto) return; const f = (e) => { if (!e.target.closest('.pop-wrap')) setAberto(null); }; document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f); }, [aberto]);
  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBusca(true); return; }
      if (e.key === 'Escape') { setAjuda(false); return; }
      if (digitando(e) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-bg')) return;
      if (e.key === '/') { e.preventDefault(); setBusca(true); } else if (e.key === 'n') setNovo(true); else if (e.key === '?') setAjuda(true);
      else { const m = MENU.find((x) => x[2] === e.key); if (m) r.push(m[0]); }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [r]);
  if (p.startsWith('/login') || p.startsWith('/auth')) return children;
  const menu = MENU.filter(([h]) => h !== '/receita' || me?.perfil === 'admin'), principal = menu.slice(0, PRINCIPAL), mais = menu.slice(PRINCIPAL), maisOn = mais.some(([h]) => p.startsWith(h));
  const iniciais = (me?.nome || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
  const sair = async () => { await sb().auth.signOut(); location.href = '/login'; };
  return (<div className="app">
    <header className="topo-app">
      <Link href="/hoje" className="marca"><span className="logo">K</span><b>Central Kurtz</b></Link>
      <nav className="menu">{principal.map(([h, l]) => <Link key={h} href={h} className={'mi' + (p.startsWith(h) ? ' on' : '')}>{l}</Link>)}
        <div className="pop-wrap"><button className={'mi' + (maisOn ? ' on' : '')} onClick={() => setAberto(aberto === 'mais' ? null : 'mais')}>Mais ▾</button>
          {aberto === 'mais' && <div className="pop">{mais.map(([h, l, k]) => <Link key={h} href={h} className={p.startsWith(h) ? 'on' : ''}><span style={{ flex: 1 }}>{l}</span><span className="kbd">{k}</span></Link>)}</div>}</div></nav>
      <div className="acoes"><button className="redondo" onClick={() => setBusca(true)} title="Buscar (Ctrl K)" aria-label="Buscar"><Lupa /></button>
        <button className="btn novo so-desk" onClick={() => setNovo(true)} title="Novo lead (n)">+<span> Novo lead</span></button>
        <div className="pop-wrap"><button className="avatar" onClick={() => setAberto(aberto === 'eu' ? null : 'eu')} aria-label="Conta"><i>{iniciais}</i><span>{(me?.nome || '').split(' ')[0]}<small>{me?.perfil}</small></span></button>
          {aberto === 'eu' && <div className="pop" style={{ right: 0, left: 'auto' }}><div style={{ padding: '6px 12px 10px' }}><b>{me?.nome}</b><div className="mute">{me?.email} · {me?.perfil}</div></div>
            <button onClick={() => { setAberto(null); setAjuda(true); }}><span style={{ flex: 1 }}>Atalhos de teclado</span><span className="kbd">?</span></button><button onClick={sair}>Sair</button></div>}</div></div>
    </header>
    <main className="main">{children}</main>
    <nav className="tabbar">{[['/hoje','Hoje'],['/leads','Leads'],['/calendario','Agenda'],['/clientes','Clientes'],['/mais','Mais']].map(([h, l]) => <Link key={h} href={h} className={p.startsWith(h) ? 'on' : ''}>{l}</Link>)}</nav>
    <button className="fab" onClick={() => setNovo(true)} aria-label="Novo lead">+</button>
    {novo && <NovoLead fechar={() => setNovo(false)} />}
    {busca && <Busca fechar={() => setBusca(false)} />}
    {ajuda && <div className="modal-bg" onClick={() => setAjuda(false)}><div className="modal" onClick={(e) => e.stopPropagation()}><h3 style={{ margin: 0 }}>Atalhos</h3>
      {[['Ctrl K ou /', 'Busca global'], ['n', 'Novo lead'], ...menu.map(([, l, k]) => [k, l]), ['?', 'Esta ajuda']].map(([k, l]) => <div key={k} className="row"><span className="kbd">{k}</span><span>{l}</span></div>)}</div></div>}
  </div>);
}
