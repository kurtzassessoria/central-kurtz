'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { lerArquivo, importar } from '@/lib/importar';
const NOMES = { canal_inbound: 'Canais Inbound', canal_outbound: 'Canais Outbound', servico: 'Serviços', motivo_perda: 'Motivos de perda', tipo_evento: 'Tipos de evento', etapa_conteudo: 'Etapas de conteúdo', formato_post: 'Formatos', tipo_contato: 'Tipos de contato', resultado_contato: 'Resultados de contato', segmento: 'Segmentos' };
export default function Config() {
  const sb = supabase(); const [itens, setItens] = useState([]); const [sel, setSel] = useState('canal_inbound'); const [novo, setNovo] = useState(''); const [prev, setPrev] = useState(null); const [prog, setProg] = useState(''); 
  const carregar = () => sb.from('listas').select('*').order('ordem').then(({ data }) => setItens(data || []));
  useEffect(() => { carregar(); }, []);
  async function add() { if (!novo.trim()) return; await sb.from('listas').insert({ tipo: sel, valor: novo.trim(), ordem: 99 }); setNovo(''); carregar(); }
  async function desativar(id) { await sb.from('listas').update({ ativo: false }).eq('id', id); carregar(); }
  async function arquivo(e) { const f = e.target.files[0]; if (!f) return; setProg(''); try { const l = await lerArquivo(f); l.length ? setPrev(l) : setProg('Nenhuma linha encontrada. Confira se a primeira linha tem os nomes das colunas.'); } catch (err) { setProg('Não consegui ler o arquivo: ' + err.message); } }
  async function rodar() { const r = await importar(sb, prev, (n) => setProg(n + ' de ' + prev.length)); setProg(r.ok + ' importados' + (r.erros.length ? ' · ' + r.erros.length + ' erros: ' + r.erros.slice(0, 3).join(' | ') : '')); setPrev(null); }
  return (<><h1 className="h1">Configurações</h1>
    <div className="card" style={{ marginBottom: 16 }}><b>Listas editáveis</b>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '10px 0' }}>{Object.entries(NOMES).map(([k, n]) => <button key={k} className={'chip' + (sel === k ? ' on' : '')} onClick={() => setSel(k)}>{n}</button>)}</div>
      {itens.filter((i) => i.tipo === sel && i.ativo).map((i) => <div key={i.id} className="row"><span style={{ flex: 1 }}>{i.valor}</span><button className="btn" onClick={() => desativar(i.id)}>Remover</button></div>)}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}><input className="btn" style={{ flex: 1 }} value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Novo item" /><button className="btn dark" onClick={add}>Adicionar</button></div></div>
    <div className="card" id="importar"><b>Importar leads (CSV ou Excel)</b><p className="mute">Colunas: contato, empresa, whatsapp, segmento, cidade, faixa_faturamento, servico_interesse, etapa, tipo_origem, canal_origem, data_entrada, ultima_interacao, proximo_followup, motivo_perda, observacoes, historico_follows.</p>
      <input type="file" accept=".csv,.xlsx,.xls" onChange={arquivo} />
      {prev && <div style={{ marginTop: 10 }}><p><b>{prev.length}</b> linhas lidas. Primeiras: {prev.slice(0, 3).map((p) => p.lead.delivery + ' (' + p.lead.etapa + ')').join(', ')}…</p><button className="btn pri" onClick={rodar}>Importar agora</button></div>}
      {prog && <p className="b">{prog}</p>}</div></>);
}
