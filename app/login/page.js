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
  return (<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
    <form onSubmit={entrar} className="card" style={{ width: 380, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h1 className="h1" style={{ margin: 0 }}>Central Kurtz</h1>
      <label className="field">E-mail<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field">Senha<input type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
      {erro && <div className="err">{erro}</div>}
      <button className="btn pri" disabled={carregando} style={{ justifyContent: 'center' }}>{carregando ? 'Entrando…' : 'Entrar'}</button>
    </form></div>);
}
