'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
const ETAPAS = ['Pauta', 'Arte/edição', 'Aguardando aprovação', 'Programado', 'Publicado'];
const dm = (d) => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '';
export default function Conteudo() {
  const sb = supabase(); const [posts, setPosts] = useState([]); const [cls, setCls] = useState([]); const [fmts, setFmts] = useState([]); const [cli, setCli] = useState(''); const [novo, setNovo] = useState(null); const [erro, setErro] = useState('');
  async function carregar() {
    const [{ data: p }, { data: c }, { data: f }] = await Promise.all([sb.from('posts').select('*, clientes(nome)').order('data'), sb.from('clientes').select('id,nome').not('status', 'in', '(Encerrado)').order('nome'), sb.from('listas').select('valor').eq('tipo', 'formato_post').eq('ativo', true).order('ordem')]);
    setPosts(p || []); setCls(c || []); setFmts((f || []).map((x) => x.valor));
  }
  useEffect(() => { carregar(); }, []);
  async function salvar(e) {
    e.preventDefault(); setErro('');
    const v = { cliente_id: novo.cliente_id, data: novo.data, hora: novo.hora || null, formato: novo.formato || fmts[0] || 'Reels', tema: novo.tema, legenda: novo.legenda || null, link_arquivos: novo.link_arquivos || null, status: novo.status || 'Pauta', link_publicado: novo.link_publicado || null };
    const r = novo.id ? await sb.from('posts').update(v).eq('id', novo.id) : await sb.from('posts').insert(v);
    if (r.error) return setErro(r.error.message); setNovo(null); carregar();
  }
  const mover = (p, s) => sb.from('posts').update({ status: s }).eq('id', p.id).then(carregar);
  const lista = posts.filter((p) => !cli || p.cliente_id === cli);
  return (<>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}><h1 className="h1" style={{ margin: 0, flex: 1 }}>Conteúdo</h1>
      <select className="btn" value={cli} onChange={(e) => setCli(e.target.value)}><option value="">Todos os clientes</option>{cls.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
      <button className="btn pri" disabled={!cls.length} onClick={() => setNovo({ cliente_id: cli || cls[0]?.id, data: new Date().toLocaleDateString('sv-SE') })}>+ Post</button></div>
    {!cls.length && <div className="card"><p className="mute">Cadastre um cliente primeiro.</p></div>}
    <div style={{ display: 'flex', gap: 10, overflowX: 'auto', alignItems: 'flex-start', paddingBottom: 10 }}>
      {ETAPAS.map((s, i) => <div key={s} style={{ width: 240, flex: 'none', background: '#EEF0F3', borderRadius: 12, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <b style={{ padding: '2px 4px' }}>{s} <span className="mute">{lista.filter((p) => p.status === s).length}</span></b>
        {lista.filter((p) => p.status === s).map((p) => <div key={p.id} className="lcard" style={{ cursor: 'pointer' }} onClick={() => setNovo({ ...p, hora: p.hora?.slice(0, 5) })}>
          <div className="mute">{dm(p.data)} · {p.formato} · {p.clientes?.nome}</div><div className="b">{p.tema}</div>
          <div style={{ display: 'flex', gap: 4 }} onClick={(e) => e.stopPropagation()}>{i > 0 && <button className="chip" onClick={() => mover(p, ETAPAS[i - 1])}>←</button>}{i < ETAPAS.length - 1 && <button className="chip" onClick={() => mover(p, ETAPAS[i + 1])}>{ETAPAS[i + 1]} →</button>}</div></div>)}</div>)}</div>
    {novo && <div className="modal-bg" onClick={() => setNovo(null)}><form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={salvar}>
      <b>{novo.id ? 'Editar post' : 'Novo post'}</b>
      <label className="field">Cliente<select required value={novo.cliente_id || ''} onChange={(e) => setNovo({ ...novo, cliente_id: e.target.value })}>{cls.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
      <label className="field">Tema<input required value={novo.tema || ''} onChange={(e) => setNovo({ ...novo, tema: e.target.value })} /></label>
      <div style={{ display: 'flex', gap: 8 }}><label className="field" style={{ flex: 1 }}>Data<input type="date" required value={novo.data} onChange={(e) => setNovo({ ...novo, data: e.target.value })} /></label>
        <label className="field">Hora<input type="time" value={novo.hora || ''} onChange={(e) => setNovo({ ...novo, hora: e.target.value })} /></label>
        <label className="field">Formato<select value={novo.formato || fmts[0] || ''} onChange={(e) => setNovo({ ...novo, formato: e.target.value })}>{fmts.map((f) => <option key={f}>{f}</option>)}</select></label></div>
      <label className="field">Etapa<select value={novo.status || 'Pauta'} onChange={(e) => setNovo({ ...novo, status: e.target.value })}>{ETAPAS.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="field">Legenda<textarea rows={4} value={novo.legenda || ''} onChange={(e) => setNovo({ ...novo, legenda: e.target.value })} /></label>
      <label className="field">Link dos arquivos<input value={novo.link_arquivos || ''} onChange={(e) => setNovo({ ...novo, link_arquivos: e.target.value })} /></label>
      {novo.status === 'Publicado' && <label className="field">Link publicado<input value={novo.link_publicado || ''} onChange={(e) => setNovo({ ...novo, link_publicado: e.target.value })} /></label>}
      {erro && <div className="err">{erro}</div>}
      <div style={{ display: 'flex', gap: 8 }}>{novo.id && <button type="button" className="btn" onClick={() => sb.from('posts').delete().eq('id', novo.id).then(() => { setNovo(null); carregar(); })}>Excluir</button>}<span style={{ flex: 1 }} /><button type="button" className="btn" onClick={() => setNovo(null)}>Cancelar</button><button className="btn pri">Salvar</button></div></form></div>}
  </>);
}
