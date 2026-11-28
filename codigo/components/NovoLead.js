'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { FAIXAS, rota } from '@/lib/regras';
// Cadastro rápido: 5 obrigatórios, opcionais recolhidos. Meta: menos de 30 s no celular.
export default function NovoLead({ fechar }) {
  const sb = supabase(); const [listas, setListas] = useState({}); const [f, setF] = useState({ tipo_origem: '' }); const [erro, setErro] = useState('');
  useEffect(() => { sb.from('listas').select('tipo,valor').eq('ativo', true).order('ordem').then(({ data }) => { const o = {}; (data || []).forEach((x) => (o[x.tipo] ||= []).push(x.valor)); setListas(o); }); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const canais = f.tipo_origem === 'Inbound' ? listas.canal_inbound : f.tipo_origem === 'Outbound' ? listas.canal_outbound : listas.canal_outro;
  async function salvar() {
    const w = String(f.whatsapp || '').replace(/\D/g, '');
    if (!f.contato || !f.delivery || w.length < 10 || !f.tipo_origem || !f.canal_origem) return setErro('Preencha contato, delivery, WhatsApp com DDD, tipo e canal.');
    const { error } = await sb.from('leads').insert({ ...f, whatsapp: w, faixa: f.faixa || null, proximo_followup: new Date().toLocaleDateString('sv-SE') });
    if (error) return setErro(error.message); fechar(); location.reload();
  }
  return (<div className="modal-bg" onClick={fechar}><div className="modal" onClick={(e) => e.stopPropagation()}>
    <h3 style={{ margin: 0, fontSize: 22 }}>Novo lead</h3>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
      <label className="field">Contato *<input autoFocus onChange={set('contato')} /></label>
      <label className="field">Delivery *<input onChange={set('delivery')} /></label></div>
    <label className="field">WhatsApp *<input inputMode="tel" onChange={set('whatsapp')} /></label>
    <div style={{ display: 'flex', gap: 6 }}>{['Inbound','Outbound','Outro'].map((t) => <button key={t} className={'chip' + (f.tipo_origem === t ? ' on' : '')} style={{ flex: 1, padding: 10 }} onClick={() => setF({ ...f, tipo_origem: t, canal_origem: '' })}>{t}</button>)}</div>
    {f.tipo_origem && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{(canais || []).map((c) => <button key={c} className={'chip' + (f.canal_origem === c ? ' on' : '')} onClick={() => setF({ ...f, canal_origem: c })}>{c}</button>)}</div>}
    {(f.canal_origem || '').startsWith('Instagram') && <label className="field">Conteúdo de origem (link)<input onChange={set('conteudo_origem')} /></label>}
    <details><summary className="mute b" style={{ cursor: 'pointer' }}>Opcionais</summary>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
        <label className="field">Segmento<select onChange={set('segmento')}><option value="">—</option>{(listas.segmento || []).map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="field">Cidade<input onChange={set('cidade')} /></label>
        <label className="field">Instagram<input onChange={set('instagram')} /></label>
        <label className="field">Faturamento<select onChange={set('faixa')}><option value="">Não sei ainda</option>{FAIXAS.map((s) => <option key={s}>{s}</option>)}</select></label></div>
      <label className="field" style={{ marginTop: 8 }}>Observação<textarea rows={2} onChange={set('observacao')} /></label></details>
    {f.faixa && <b>→ Rota {rota(f.faixa)}</b>}
    {erro && <div className="err">{erro}</div>}
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="btn" onClick={fechar}>Cancelar</button><button className="btn pri" onClick={salvar}>Salvar</button></div>
  </div></div>);
}
