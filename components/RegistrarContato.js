'use client';
import { DataInput } from './DataPicker';
import { useState } from 'react';
import { addDias, hojeISO } from '@/lib/regras';
export default function RegistrarContato({ sb, lead, listas, fechar, pronto }) {
  const [f, setF] = useState({ tipo: 'WhatsApp', resultado: '', nota: '' }); const [passo, setPasso] = useState(1); const [data, setData] = useState(addDias(hojeISO(), 2)); const [erro, setErro] = useState('');
  async function salvar() {
    if (!f.resultado) return setErro('Escolha o resultado.');
    const { error } = await sb.from('lead_contatos').insert({ lead_id: lead.id, ...f }); if (error) return setErro(error.message); setPasso(2);
  }
  async function fu(d) { await sb.from('leads').update({ proximo_followup: d }).eq('id', lead.id); pronto(); }
  return (<div className="modal-bg" onClick={fechar}><div className="modal" onClick={(e) => e.stopPropagation()}>
    <h3 style={{ margin: 0 }}>{passo === 1 ? 'Registrar contato' : 'Próximo follow-up?'}</h3><span className="mute">{lead.delivery} · {lead.contato}</span>
    {passo === 1 ? <>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{(listas.tipo_contato || []).map((x) => <button key={x} className={'chip' + (f.tipo === x ? ' on' : '')} onClick={() => setF({ ...f, tipo: x })}>{x}</button>)}</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{(listas.resultado_contato || []).map((x) => <button key={x} className={'chip' + (f.resultado === x ? ' on' : '')} onClick={() => setF({ ...f, resultado: x })}>{x}</button>)}</div>
      <label className="field">Nota curta<input onChange={(e) => setF({ ...f, nota: e.target.value })} /></label>
      {erro && <div className="err">{erro}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="btn" onClick={fechar}>Cancelar</button><button className="btn pri" onClick={salvar}>Salvar</button></div>
    </> : <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>{[['Amanhã',1],['3 dias',3],['7 dias',7]].map(([l, n]) => <button key={l} className="btn" style={{ justifyContent: 'center', padding: 14 }} onClick={() => fu(addDias(hojeISO(), n))}>{l}</button>)}</div>
      <div style={{ display: 'flex', gap: 8 }}><span style={{ flex: 1 }}><DataInput value={data} onChange={setData} /></span><button className="btn dark" onClick={() => fu(data)}>Usar data</button></div>
      <button className="btn" onClick={() => fu(null)}>Sem follow-up</button>
    </>}
  </div></div>);
}
