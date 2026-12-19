'use client';
import { DataInput } from './DataPicker';
import { useEffect, useState } from 'react';
import { FAIXAS, exige, brl } from '@/lib/regras';
// Pede o dado exigido pela etapa antes de mover. O banco valida de novo (trigger leads_regras).
export default function MoverEtapa({ sb, lead, etapa, listas, fechar, pronto }) {
  const [prods, setProds] = useState([]); const [itens, setItens] = useState([]); const [erro, setErro] = useState('');
  const [f, setF] = useState({ faixa: lead.faixa || '', valor: lead.valor_proposta || '', produto_entrada_id: lead.produto_entrada_id || '', fechado_em: new Date().toLocaleDateString('sv-SE'), motivo_perda: '', retomar_em: '', converter: true });
  const campos = exige(lead, etapa); const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  useEffect(() => { sb.from('produtos').select('*').eq('ativo', true).then(({ data }) => setProds(data || []));
    sb.from('proposta_itens').select('produto_id').eq('lead_id', lead.id).then(({ data }) => setItens((data || []).map((x) => x.produto_id))); }, []);
  const toggle = (id) => { const n = itens.includes(id) ? itens.filter((x) => x !== id) : [...itens, id]; setItens(n); setF({ ...f, valor: n.reduce((s, i) => s + Number((prods.find((p) => p.id === i) || {}).preco || 0), 0) }); };
  async function mover() {
    const patch = { etapa };
    if (campos.includes('faixa')) patch.faixa = f.faixa || null;
    if (campos.includes('itens')) { if (!itens.length || !Number(f.valor)) return setErro('Escolha os produtos e o valor.'); patch.valor_proposta = Number(f.valor);
      await sb.from('proposta_itens').delete().eq('lead_id', lead.id); await sb.from('proposta_itens').insert(itens.map((produto_id) => ({ lead_id: lead.id, produto_id }))); }
    if (campos.includes('produto_entrada_id')) patch.produto_entrada_id = f.produto_entrada_id || null;
    if (campos.includes('fechado_em')) patch.fechado_em = f.fechado_em;
    if (campos.includes('motivo_perda')) patch.motivo_perda = f.motivo_perda || null;
    if (campos.includes('retomar_em')) patch.retomar_em = f.retomar_em || null;
    if (['Fechado','Perdido','Pausado'].includes(etapa)) patch.proximo_followup = null;
    const { error } = await sb.from('leads').update(patch).eq('id', lead.id);
    if (error) return setErro(error.message); pronto();
  }
  const ofertar = etapa === 'Perdido' && ['Preço','Sem verba'].includes(f.motivo_perda);
  return (<div className="modal-bg" onClick={fechar}><div className="modal" onClick={(e) => e.stopPropagation()}>
    <h3 style={{ margin: 0 }}>Mover para {etapa}</h3><span className="mute">{lead.delivery}</span>
    {campos.includes('faixa') && <label className="field">Faixa de faturamento *<select value={f.faixa} onChange={set('faixa')}><option value="">Selecione…</option>{FAIXAS.map((x) => <option key={x}>{x}</option>)}</select></label>}
    {campos.includes('itens') && <><span className="mute b">Produtos da proposta *</span><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{prods.map((p) => <button key={p.id} className={'chip' + (itens.includes(p.id) ? ' on' : '')} onClick={() => toggle(p.id)}>{p.nome}{p.preco ? ' · ' + brl(p.preco) : ''}</button>)}</div>
      <label className="field">Valor total negociado (R$) *<input value={f.valor} onChange={set('valor')} inputMode="numeric" /></label></>}
    {campos.includes('produto_entrada_id') && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{prods.filter((p) => p.tipo !== 'Recorrente').map((p) => <button key={p.id} className={'chip' + (f.produto_entrada_id === p.id ? ' on' : '')} onClick={() => setF({ ...f, produto_entrada_id: p.id })}>{p.nome}</button>)}</div>}
    {campos.includes('fechado_em') && <label className="field">Data do fechamento<DataInput value={f.fechado_em} onChange={(x) => set('fechado_em')({ target: { value: x } })} /></label>}
    {campos.includes('motivo_perda') && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{(listas.motivo_perda || []).map((m) => <button key={m} className={'chip' + (f.motivo_perda === m ? ' on' : '')} onClick={() => setF({ ...f, motivo_perda: m })}>{m}</button>)}</div>}
    {ofertar && <div className="card" style={{ background: '#FFF3D6' }}><b>Oferecer produto de entrada?</b> <button className="btn dark" onClick={() => { fechar(); pronto('Produto de entrada'); }}>Sim</button></div>}
    {campos.includes('retomar_em') && <label className="field">Retomar em *<DataInput value={f.retomar_em} onChange={(x) => set('retomar_em')({ target: { value: x } })} /></label>}
    {erro && <div className="err">{erro}</div>}
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="btn" onClick={fechar}>Cancelar</button><button className="btn pri" onClick={mover}>Mover</button></div>
  </div></div>);
}
