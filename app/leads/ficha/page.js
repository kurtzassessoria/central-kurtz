'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDados } from '@/lib/useDados';
import { TODAS_ETAPAS, rota, exige, wa, brl, dm } from '@/lib/regras';
import MoverEtapa from '@/components/MoverEtapa';
import RegistrarContato from '@/components/RegistrarContato';
import { Suspense } from 'react';
export default function Pagina() { return <Suspense fallback={<p className="mute">Carregando…</p>}><Ficha /></Suspense>; }
function Ficha() {
  const id = useSearchParams().get('id'); const { carregando, leads, etapas, contatos, listas, perfil, sb, recarregar } = useDados(); const [mov, setMov] = useState(null); const [cont, setCont] = useState(false);
  if (carregando) return <p className="mute">Carregando…</p>;
  const l = leads.find((x) => x.id === id); if (!l) return <p>Lead não encontrado.</p>;
  const r = rota(l.faixa);
  const tl = [...etapas.filter((e) => e.lead_id === id).map((e) => ({ em: e.em, t: 'Etapa: ' + e.etapa, s: e.importado ? 'importado' : '', c: '#1F2430' })),
    ...contatos.filter((c) => c.lead_id === id).map((c) => ({ em: c.em, t: c.tipo + ' · ' + c.resultado, s: c.nota || '', c: '#E8450A' }))].sort((a, b) => (a.em < b.em ? 1 : -1));
  async function mover(et) { if (exige(l, et).length) return setMov(et); await sb.from('leads').update({ etapa: et }).eq('id', id); recarregar(); }
  async function virarCliente() {
    const { data: its } = await sb.from('proposta_itens').select('produto_id, produtos(*)').eq('lead_id', id);
    const rec = (its || []).filter((x) => x.produtos.tipo === 'Recorrente'), av = (its || []).filter((x) => x.produtos.tipo === 'Avulso');
    if (!rec.length && !av.length) return alert('Só produto digital: registre a compra no lead (não cria cliente).');
    const { data: c, error } = await sb.from('clientes').insert({ nome: l.delivery, contato_nome: l.contato, contato_whatsapp: l.whatsapp, cidade: l.cidade, segmento: l.segmento, lead_id: l.id }).select().single();
    if (error) return alert(error.message);
    const ini = l.fechado_em || new Date().toLocaleDateString('sv-SE');
    if (rec.length) await sb.from('contratacoes').insert(rec.map((x) => ({ cliente_id: c.id, produto_id: x.produto_id, valor: rec.length === 1 && !av.length ? l.valor_proposta : x.produtos.preco, inicio: ini, meses: 3 })));
    for (const x of av) { const { data: pj } = await sb.from('projetos').insert({ cliente_id: c.id, produto_id: x.produto_id, inicio: ini, prazo: new Date(new Date(ini).getTime() + (x.produtos.prazo_dias || 14) * 864e5).toLocaleDateString('sv-SE') }).select().single();
      if (pj) await sb.from('projeto_itens').insert((x.produtos.entregaveis || []).map((texto, ordem) => ({ projeto_id: pj.id, texto, ordem }))); }
    await sb.from('pendencias').insert({ cliente_id: c.id, tipo: 'Acessos', descricao: 'iFood, cardápio digital e Meta Business', pedido_em: ini });
    await sb.from('leads').update({ cliente_id: c.id }).eq('id', id); alert('Cliente criado com contratações, parcelas e pendência de acessos.'); recarregar();
  }
  const props = [['WhatsApp', l.whatsapp], ['Segmento', l.segmento], ['Cidade', l.cidade], ['Faturamento', l.faixa || 'Não informado'], ['Origem', l.tipo_origem + ' · ' + l.canal_origem], ['Valor da proposta', l.valor_proposta ? brl(l.valor_proposta) : null], ['Próximo follow-up', dm(l.proximo_followup)], ['Retomar em', l.retomar_em && dm(l.retomar_em)], ['Motivo da perda', l.motivo_perda], ['Entrada', dm(l.entrada)]].filter((p) => p[1]);
  return (<div style={{ maxWidth: 760, display: 'flex', flexDirection: 'column', gap: 14 }}>
    <h1 className="h1" style={{ margin: 0 }}>{l.delivery}</h1>
    <div style={{ display: 'flex', gap: 6 }}><span className={'tag' + (r === 'Gestão' ? ' g' : r ? ' r' : '')}>{r ? 'Rota ' + r : 'Sem faixa'}</span><span className="tag">{l.etapa}</span></div>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn pri" onClick={() => setCont(true)}>Registrar contato</button><a className="btn" href={wa(l.whatsapp)} target="_blank">Abrir WhatsApp</a>
      {l.etapa === 'Fechado' && !l.cliente_id && perfil?.perfil === 'admin' && <button className="btn dark" onClick={virarCliente}>Transformar em cliente</button>}</div>
    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{TODAS_ETAPAS.map((e) => <button key={e} className={'chip' + (l.etapa === e ? ' on' : '')} onClick={() => mover(e)}>{e}</button>)}</div>
    <div className="card">{props.map(([k, v]) => <div key={k} className="row"><span className="mute" style={{ width: 150 }}>{k}</span><span className="b">{v}</span></div>)}</div>
    {l.observacao && <div className="card" style={{ whiteSpace: 'pre-wrap' }}>{l.observacao}</div>}
    <div className="card"><b>Linha do tempo</b>{tl.map((t, i) => <div key={i} className="row"><span style={{ width: 8, height: 8, borderRadius: 4, background: t.c }} /><div><div className="b" style={{ fontSize: 13 }}>{t.t}</div><span className="mute">{new Date(t.em).toLocaleString('pt-BR')} {t.s}</span></div></div>)}</div>
    {mov && <MoverEtapa sb={sb} lead={l} etapa={mov} listas={listas} fechar={() => setMov(null)} pronto={(prox) => { setMov(prox || null); recarregar(); }} />}
    {cont && <RegistrarContato sb={sb} lead={l} listas={listas} fechar={() => setCont(false)} pronto={() => { setCont(false); recarregar(); }} />}
  </div>);
}
