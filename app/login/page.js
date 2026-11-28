'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase/client';
export default function Login() {
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [erro, setErro] = useState(''); const [carregando, setCarregando] = useState(false);
  async function entrar(e) {
    e.preventDefault(); setErro(''); setCarregando(true);
    const { error } = await supabase().auth.signInWithPassword({ email, password: senha });
    setCarregando(false);
    if (error) return setErro(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message);
    location.href = '/hoje';
  }
  return (<div className="app" style={{ alignItems: 'center', justifyContent: 'center', padding: 16 }}>
    <form onSubmit={entrar} className="card" style={{ width: 400, maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: 14, padding: 32, borderRadius: 28 }}>
      <span className="marca" style={{ alignSelf: 'flex-start', background: 'var(--soft-bg)' }}><span className="logo">K</span><b>Central Kurtz</b></span>
      <div><h1 className="h1" style={{ margin: '8px 0 4px' }}>Entrar</h1><span className="mute">Use o e-mail e a senha cadastrados pelo Admin.</span></div>
      <label className="field">E-mail<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field">Senha<input type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
      {erro && <div className="err">{erro}</div>}
      <button className="btn pri" disabled={carregando} style={{ minHeight: 46 }}>{carregando ? 'Entrando…' : 'Entrar'}</button>
    </form></div>);
}
