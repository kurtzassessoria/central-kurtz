'use client';
import Link from 'next/link';
import { MENU } from '@/components/Shell';
import { sb } from '@/lib/db';
export default function Mais() {
  return (<><h1 className="h1">Mais</h1><div className="card">{MENU.map(([h, l]) => <Link key={h} href={h} className="row" style={{ textDecoration: 'none', minHeight: 48 }}><b style={{ flex: 1 }}>{l}</b><span className="mute">→</span></Link>)}
    <button className="btn" style={{ marginTop: 10, width: '100%', justifyContent: 'center' }} onClick={async () => { await sb().auth.signOut(); location.href = '/login'; }}>Sair</button></div></>);
}
