'use client';
import { useState } from 'react';
import { sb } from '@/lib/db';
import { lerArquivo, importar } from '@/lib/importar';
import { Modal } from './ui';
export default function Importar({ fechar }) {
  const [prev, setPrev] = useState(null); const [prog, setProg] = useState(''); const [rodando, setR] = useState(false);
  async function arquivo(e) { const f = e.target.files[0]; if (!f) return; setProg(''); try { const l = await lerArquivo(f); l.length ? setPrev(l) : setProg('Nenhuma linha encontrada. Confira se a primeira linha tem os nomes das colunas.'); } catch (err) { setProg('Não consegui ler o arquivo: ' + err.message); } }
  async function rodar() { setR(true); const r = await importar(sb(), prev, (n) => setProg(n + ' de ' + prev.length)); setProg(r.ok + ' importados' + (r.erros.length ? ' · ' + r.erros.length + ' erros: ' + r.erros.slice(0, 3).join(' | ') : '')); setPrev(null); setR(false); }
  return (<Modal titulo="Importar leads" sub="CSV ou Excel (.xlsx). Datas em dd/mm/aaaa." fechar={fechar}>
    <p className="mute" style={{ margin: 0 }}>Colunas: contato, empresa, whatsapp, segmento, cidade, faixa_faturamento, servico_interesse, etapa, tipo_origem, canal_origem, data_entrada, ultima_interacao, proximo_followup, motivo_perda, observacoes, historico_follows.</p>
    <input type="file" accept=".csv,.xlsx,.xls" onChange={arquivo} />
    {prev && <div className="card"><p style={{ marginTop: 0 }}><b>{prev.length}</b> linhas lidas. Primeiras: {prev.slice(0, 3).map((p) => p.lead.delivery + ' (' + p.lead.etapa + ')').join(', ')}…</p><button className="btn pri" disabled={rodando} onClick={rodar}>Importar agora</button></div>}
    {prog && <div className={prog.includes('erro') || prog.startsWith('Não') || prog.startsWith('Nenhuma') ? 'err' : 'aviso'}>{prog}</div>}
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn" onClick={fechar}>Fechar</button></div>
  </Modal>);
}
