'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import NovoLead from './NovoLead';
const MENU = [['/hoje','Hoje'],['/leads','Leads'],['/clientes','Clientes'],['/calendario','Agenda'],['/conteudo','Conteúdo'],['/painel','Painel'],['/configuracoes','Configurações']];
export default function Shell({ children }) {
  const p = usePathname(); const [novo, setNovo] = useState(false);
  if (p.startsWith('/login') || p.startsWith('/auth')) return children;
  return (<div className="app">
    <aside className="side">
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '4px 8px 16px' }}><div style={{ width: 30, height: 30, borderRadius: 7, background: '#1F2430', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>K</div><b>Central Kurtz</b></div>
      {MENU.map(([h, l, f]) => <Link key={h} href={h} className={p.startsWith(h) ? 'on' : ''}><span style={{ flex: 1 }}>{l}</span>{f && <span className="mute">{f}</span>}</Link>)}
      <div style={{ flex: 1 }} /><button className="btn pri" onClick={() => setNovo(true)}>+ Novo lead</button>
    </aside>
    <main className="main">{children}</main>
    <nav className="tabbar">{[['/hoje','Hoje'],['/leads','Leads'],['/calendario','Agenda'],['/clientes','Clientes'],['/painel','Mais']].map(([h, l]) => <Link key={h} href={h} className={p.startsWith(h) ? 'on' : ''}>{l}</Link>)}</nav>
    <button className="fab" onClick={() => setNovo(true)}>+</button>
    {novo && <NovoLead fechar={() => setNovo(false)} />}
  </div>);
}
