'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import NovoLead from './NovoLead';
import { sb, eu } from '@/lib/db';
// Barra lateral com todos os itens (Configurações fica no menu do perfil). Financeiro só aparece para o Admin.
export const MENU = [['/hoje','Hoje','h'],['/leads','Leads','l'],['/clientes','Clientes','c'],['/financeiro','Financeiro','f'],['/calendario','Agenda','a'],['/tempo','Tempo','m'],['/conteudo','Conteúdo','o'],['/conteudo-kurtz','Conteúdo Kurtz','k'],['/painel','Painel','p'],['/tarefas','Tarefas','t'],['/semana','Semana','s'],['/assistente','Assistente IA','i'],['/configuracoes','Configurações','g']];
const IC = { '/hoje': 'M3 11l9-8 9 8M5 10v10h14V10', '/leads': 'M3 4h18l-7 8v7l-4 2v-9z', '/clientes': 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8', '/financeiro': 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6', '/calendario': 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4', '/tempo': 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', '/conteudo': 'M4 4h16v16H4zM4 15l5-5 4 4 3-3 4 4', '/conteudo-kurtz': 'M12 2l2.4 6.6L21 9l-5 4.4L17.6 20 12 16.5 6.4 20 8 13.4 3 9l6.6-.4z', '/painel': 'M4 20V10M10 20V4M16 20v-8M22 20H2', '/tarefas': 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9', '/semana': 'M3 6h18M3 12h18M3 18h12', '/assistente': 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z', cfg: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1', atalhos: 'M2 6h20v12H2zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10', sair: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9' };
const Ico = ({ k, ...r }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...r}><path d={IC[k] || IC['/hoje']} /></svg>;
const Lupa = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
function TempoPill({ me, p }) {
  const [r, setR] = useState(null); const [, tick] = useState(0);
  useEffect(() => { if (!me?.id || p.startsWith('/tempo')) { setR(null); return; } let vivo = true; const ler = () => sb().from('tempo_sessoes').select('inicio,tipo,projeto,cliente:clientes(nome)').eq('usuario', me.id).is('fim', null).maybeSingle().then(({ data }) => vivo && setR(data || null)); ler(); const a = setInterval(ler, 30000); return () => { vivo = false; clearInterval(a); }; }, [me?.id, p]);
  useEffect(() => { if (!r) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [r]);
  if (!r) return null; const sec = Math.max(0, Math.round((Date.now() - new Date(r.inicio)) / 1000)); const t = [Math.floor(sec / 3600), Math.floor(sec % 3600 / 60), sec % 60].map((x) => String(x).padStart(2, '0')).join(':');
  return <Link href="/tempo" className="tempo-pill" title="Timer em andamento"><i />{t}<span>{r.cliente?.nome || r.projeto || 'em andamento'}</span></Link>;
}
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
  return (<div className="modal-bg" data-livre="1" style={{ alignItems: 'flex-start', paddingTop: '10vh' }} onClick={fechar}><div className="modal" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
    <input ref={ref} className="inp" style={{ fontSize: 17 }} placeholder="Buscar lead, cliente, tarefa, post ou página…" value={t} onChange={(e) => setT(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(res.length - 1, i + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } if (e.key === 'Enter') ir(res[i]); if (e.key === 'Escape') fechar(); }} />
    {!res.length && <span className="vazio">Nada encontrado para “{t}”.</span>}
    {res.map((x, k) => <button key={x.h + k} onMouseEnter={() => setI(k)} onClick={() => ir(x)} className="busca-item" style={{ background: k === i ? '#EEF0F3' : 'transparent' }}><b>{x.l}</b><span className="mute">{x.s}</span></button>)}
    <span className="mute">↑↓ navegar · Enter abrir · Esc fechar</span></div></div>);
}
export default function Shell({ children }) {
  const p = usePathname(); const r = useRouter(); const [novo, setNovo] = useState(false); const [busca, setBusca] = useState(false); const [ajuda, setAjuda] = useState(false);
  const [me, setMe] = useState(null); const [aberto, setAberto] = useState(null); const [conf, setConf] = useState(false); const forcar = useRef(false);
  useEffect(() => { if (!p.startsWith('/login') && !p.startsWith('/auth')) eu().then(setMe).catch(() => {}); }, [p]);
  useEffect(() => { setAberto(null); }, [p]);
  useEffect(() => { if (me?.perfil === 'conteudo' && !p.startsWith('/conteudo-kurtz') && !p.startsWith('/login') && !p.startsWith('/auth')) r.replace('/conteudo-kurtz'); }, [me, p, r]);
  useEffect(() => { if (!aberto) return; const f = (e) => { if (!e.target.closest('.pop-wrap')) setAberto(null); }; document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f); }, [aberto]);
  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBusca(true); return; }
      if (e.key === 'Escape') { if (document.querySelector('.modal-bg[data-conf]')) { setConf(false); return; } if (document.querySelector('.modal-bg:not([data-livre])')) { setConf(true); return; } setAjuda(false); return; }
      if (digitando(e) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-bg')) return;
      if (e.key === '/') { e.preventDefault(); setBusca(true); } else if (e.key === 'n') setNovo(true); else if (e.key === '?') setAjuda(true);
      else { const m = MENU.find((x) => x[2] === e.key); if (m) r.push(m[0]); }
    };
    // Clicar fora de um card aberto não fecha: pede confirmação (busca e atalhos continuam fechando direto)
    const fora = (e) => { const bg = e.target; if (forcar.current || !bg.classList?.contains('modal-bg') || bg.dataset.livre || bg.dataset.conf) return; e.stopPropagation(); e.preventDefault(); setConf(true); };
    window.addEventListener('keydown', h); document.addEventListener('click', fora, true); return () => { window.removeEventListener('keydown', h); document.removeEventListener('click', fora, true); };
  }, [r]);
  const descartar = () => { setConf(false); const bg = [...document.querySelectorAll('.modal-bg:not([data-livre]):not([data-conf])')].pop(); if (!bg) return; forcar.current = true; bg.click(); forcar.current = false; };
  if (p.startsWith('/login') || p.startsWith('/auth')) return children;
  const admin = me?.perfil === 'admin', menu = MENU.filter(([h]) => me?.perfil === 'conteudo' ? h === '/conteudo-kurtz' : (h !== '/financeiro' || admin) && (h !== '/conteudo-kurtz' || ['admin', 'operacional'].includes(me?.perfil))), lateral = menu.filter(([h]) => h !== '/configuracoes');
  const iniciais = (me?.nome || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
  const sair = async () => { await sb().auth.signOut(); location.href = '/login'; };
  const perfilMenu = (<div className="pop"><div style={{ padding: '6px 12px 10px' }}><b>{me?.nome}</b><div className="mute">{me?.email} · {me?.perfil}</div></div>
    {admin && <Link href="/configuracoes"><Ico k="cfg" width="18" height="18" /><span style={{ flex: 1 }}>Configurações</span><span className="kbd">g</span></Link>}
    <button onClick={() => { setAberto(null); setAjuda(true); }}><Ico k="atalhos" width="18" height="18" /><span style={{ flex: 1 }}>Atalhos de teclado</span><span className="kbd">?</span></button>
    <button onClick={sair} style={{ color: '#B42318' }}><Ico k="sair" width="18" height="18" />Sair</button></div>);
  return (<div className="app">
    <aside className="lado so-desk">
      <Link href="/hoje" className="lado-marca" title="Central Kurtz"><img src="/logo-kurtz.png" alt="Kurtz" width="40" height="40" /><b className="lt">Central Kurtz</b></Link>
      <nav className="lado-nav">{lateral.map(([h, l, k]) => <Link key={h} href={h} title={l + ' (' + k + ')'} className={'li' + (p === h || p.startsWith(h + '/') ? ' on' : '')}><Ico k={h} /><span className="lt">{l}</span><span className="lt kbd">{k}</span></Link>)}</nav>
      <div className="pop-wrap lado-perfil"><button className="lado-eu" onClick={() => setAberto(aberto === 'eu' ? null : 'eu')} aria-label="Perfil"><i>{iniciais}</i><span className="lt"><b>{(me?.nome || '').split(' ')[0]}</b><small>{me?.perfil}</small></span><span className="lt mute">⋯</span></button>
        {aberto === 'eu' && perfilMenu}</div>
    </aside>
    <div className="corpo">
    <header className="topo-app">
      <Link href="/hoje" className="marca so-mobile"><img src="/logo-kurtz.png" alt="Kurtz" width="32" height="32" style={{ borderRadius: 10 }} /><b>Central Kurtz</b></Link>
      <div className="acoes"><TempoPill me={me} p={p} /><button className="busca-pill so-desk" onClick={() => setBusca(true)} title="Buscar (Ctrl K)" aria-label="Buscar"><Lupa /><span>Buscar lead, cliente, tarefa…</span><span className="kbd">Ctrl K</span></button>
        <button className="redondo so-mobile" onClick={() => setBusca(true)} aria-label="Buscar"><Lupa /></button>
        <button className="btn novo so-desk" onClick={() => setNovo(true)} title="Novo lead (n)">+<span> Novo lead</span></button>
        <div className="pop-wrap so-mobile"><button className="avatar" onClick={() => setAberto(aberto === 'eum' ? null : 'eum')} aria-label="Conta"><i>{iniciais}</i></button>
          {aberto === 'eum' && <div style={{ display: 'contents' }}>{perfilMenu}</div>}</div></div>
    </header>
    <main className="main">{children}</main>
    </div>
    <nav className="tabbar">{(me?.perfil === 'conteudo' ? [['/conteudo-kurtz','Conteúdo Kurtz']] : [['/hoje','Hoje'],['/leads','Leads'],['/calendario','Agenda'],['/clientes','Clientes'],['/mais','Mais']]).map(([h, l]) => <Link key={h} href={h} className={p.startsWith(h) ? 'on' : ''}>{l}</Link>)}</nav>
    <button className="fab" onClick={() => setNovo(true)} aria-label="Novo lead">+</button>
    {novo && <NovoLead fechar={() => setNovo(false)} />}
    {busca && <Busca fechar={() => setBusca(false)} />}
    {conf && <div className="modal-bg" data-conf="1" data-livre="1" style={{ zIndex: 90 }} onClick={() => setConf(false)}><div className="modal" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}><h3 style={{ margin: 0 }}>Fechar sem salvar?</h3><span className="mute">O que você preencheu neste card será descartado.</span>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}><button className="btn" onClick={descartar}>Descartar e fechar</button><button className="btn pri" autoFocus onClick={() => setConf(false)}>Continuar editando</button></div></div></div>}
    {ajuda && <div className="modal-bg" data-livre="1" onClick={() => setAjuda(false)}><div className="modal" onClick={(e) => e.stopPropagation()}><h3 style={{ margin: 0 }}>Atalhos</h3>
      {[['Ctrl K ou /', 'Busca global'], ['n', 'Novo lead'], ...menu.map(([, l, k]) => [k, l]), ['?', 'Esta ajuda']].map(([k, l]) => <div key={k} className="row"><span className="kbd">{k}</span><span>{l}</span></div>)}</div></div>}
  </div>);
}
