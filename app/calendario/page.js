'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const iso = (d) => d.toLocaleDateString('sv-SE');
const add = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const segunda = (s) => { const d = new Date(s + 'T12:00'); return add(s, -((d.getDay() + 6) % 7)); };
export default function Calendario() {
  const sb = supabase(); const [ini, setIni] = useState(segunda(iso(new Date()))); const [evs, setEvs] = useState([]); const [cls, setCls] = useState([]); const [tipos, setTipos] = useState([]); const [novo, setNovo] = useState(null); const [erro, setErro] = useState('');
  const fim = add(ini, 6);
  async function carregar() {
    const [{ data: e }, { data: c }, { data: t }] = await Promise.all([sb.from('eventos').select('*, clientes(nome,cor_hue), leads(delivery)').gte('data', ini).lte('data', fim).eq('cancelado', false).order('hora', { nullsFirst: true }),
      sb.from('clientes').select('id,nome').not('status', 'in', '(Encerrado)').order('nome'), sb.from('listas').select('valor').eq('tipo', 'tipo_evento').eq('ativo', true).order('ordem')]);
    setEvs(e || []); setCls(c || []); setTipos((t || []).map((x) => x.valor));
  }
  useEffect(() => { carregar(); }, [ini]);
  async function salvar(e) {
    e.preventDefault(); setErro('');
    const r = novo.id ? await sb.from('eventos').update(campos(novo)).eq('id', novo.id) : await sb.from('eventos').insert(campos(novo));
    if (r.error) return setErro(r.error.message); setNovo(null); carregar();
  }
  const campos = (n) => ({ titulo: n.titulo, tipo: n.tipo || tipos[0] || 'Outro', data: n.data, hora: n.hora || null, duracao_min: Number(n.duracao_min || 60), cliente_id: n.cliente_id || null });
  async function apagar() { await sb.from('eventos').update({ cancelado: true }).eq('id', novo.id); setNovo(null); carregar(); }
  const hoje = iso(new Date());
  return (<>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}><h1 className="h1" style={{ margin: 0, flex: 1 }}>Agenda</h1>
      <button className="btn" onClick={() => setIni(add(ini, -7))}>←</button><button className="btn" onClick={() => setIni(segunda(hoje))}>Hoje</button><button className="btn" onClick={() => setIni(add(ini, 7))}>→</button>
      <button className="btn pri" onClick={() => setNovo({ data: hoje })}>+ Evento</button></div>
    <p className="mute" style={{ marginTop: -6 }}>{ini.split('-').reverse().join('/')} a {fim.split('-').reverse().join('/')}</p>
    <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => { const dia = add(ini, i); const lst = evs.filter((e) => e.data === dia); return (
        <div key={dia} className="card" style={{ padding: 10, minHeight: 120, borderColor: dia === hoje ? 'var(--accent)' : undefined }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><b>{DIAS[new Date(dia + 'T12:00').getDay()]} {dia.slice(8)}</b><button className="mute" style={{ border: 0, background: 'none', cursor: 'pointer' }} onClick={() => setNovo({ data: dia })}>+</button></div>
          {lst.map((e) => <button key={e.id} onClick={() => setNovo({ ...e, hora: e.hora?.slice(0, 5) })} style={{ display: 'block', width: '100%', textAlign: 'left', border: 0, borderLeft: `3px solid hsl(${e.clientes?.cor_hue ?? 220} 70% 50%)`, background: '#F6F7F9', borderRadius: 6, padding: '5px 7px', marginBottom: 5, cursor: 'pointer' }}>
            <div style={{ fontSize: 12, fontWeight: 700 }}>{e.hora?.slice(0, 5)} {e.titulo || e.tipo}</div><div className="mute">{e.clientes?.nome || e.leads?.delivery || e.tipo}</div></button>)}</div>); })}</div>
    {novo && <div className="modal-bg" onClick={() => setNovo(null)}><form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={salvar}>
      <b>{novo.id ? 'Editar evento' : 'Novo evento'}</b>
      <label className="field">Título<input required value={novo.titulo || ''} onChange={(e) => setNovo({ ...novo, titulo: e.target.value })} /></label>
      <label className="field">Tipo<select value={novo.tipo || tipos[0] || ''} onChange={(e) => setNovo({ ...novo, tipo: e.target.value })}>{tipos.map((t) => <option key={t}>{t}</option>)}</select></label>
      <label className="field">Cliente<select value={novo.cliente_id || ''} onChange={(e) => setNovo({ ...novo, cliente_id: e.target.value })}><option value="">— nenhum —</option>{cls.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
      <div style={{ display: 'flex', gap: 8 }}><label className="field" style={{ flex: 1 }}>Data<input type="date" required value={novo.data} onChange={(e) => setNovo({ ...novo, data: e.target.value })} /></label>
        <label className="field">Hora<input type="time" value={novo.hora || ''} onChange={(e) => setNovo({ ...novo, hora: e.target.value })} /></label>
        <label className="field">Duração (min)<input type="number" value={novo.duracao_min || 60} onChange={(e) => setNovo({ ...novo, duracao_min: e.target.value })} /></label></div>
      {erro && <div className="err">{erro}</div>}
      <div style={{ display: 'flex', gap: 8 }}>{novo.id && <button type="button" className="btn" onClick={apagar}>Excluir</button>}<span style={{ flex: 1 }} /><button type="button" className="btn" onClick={() => setNovo(null)}>Cancelar</button><button className="btn pri">Salvar</button></div></form></div>}
  </>);
}
