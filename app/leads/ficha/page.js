'use client';
import { Suspense, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useDados } from '@/lib/useDados';
import { Linkar } from '@/components/Pauta';
import { q } from '@/lib/db';
import { TODAS_ETAPAS, FAIXAS, FRENTES, DIAS_OP, rota, exige, wa, brl, dm, hojeISO, addDias } from '@/lib/regras';
import MoverEtapa from '@/components/MoverEtapa';
import RegistrarContato from '@/components/RegistrarContato';
import { Abas, Estado, Excluir, Formulario, Esqueleto } from '@/components/ui';
import { Notas, Tarefas, Atividade } from '@/components/Equipe';
export default function Pagina() { return <Suspense fallback={<Esqueleto />}><Ficha /></Suspense>; }
function Ficha() {
  const id = useSearchParams().get('id'); const router = useRouter();
  const { carregando, erro, leads, etapas, contatos, listas, perfil, sb, recarregar } = useDados({ leadId: id });
  const [mov, setMov] = useState(null); const [cont, setCont] = useState(false); const [ed, setEd] = useState(false); const [virar, setVirar] = useState(null); const [aba, setAba] = useState('Linha do tempo');
  if (carregando || erro) return <Estado carregando={carregando} erro={erro} />;
  const l = leads.find((x) => x.id === id); if (!l) return <div className="vazio">Lead não encontrado. <Link href="/leads">Voltar para Leads</Link></div>;
  const r = rota(l.faixa), admin = perfil?.perfil === 'admin';
  const tl = [...etapas.filter((e) => e.lead_id === id).map((e) => ({ k: 'e' + e.id, em: e.em, t: 'Etapa: ' + e.etapa, s: e.importado ? 'importado' : '', c: '#1F2430' })),
    ...contatos.filter((c) => c.lead_id === id).map((c) => ({ k: 'c' + c.id, id: c.id, em: c.em, t: c.tipo + ' · ' + c.resultado, s: c.nota || '', c: '#E8450A' }))].sort((a, b) => (a.em < b.em ? 1 : -1));
  async function mover(et) { if (exige(l, et).length) return setMov(et); const { error } = await sb.from('leads').update({ etapa: et }).eq('id', id); if (error) alert(error.message); recarregar(); }
  async function abrirVirar() {
    const its = await q(sb.from('proposta_itens').select('produto_id, produtos(*)').eq('lead_id', id));
    const fr = await q(sb.from('produto_frentes').select('*').in('produto_id', its.map((x) => x.produto_id).concat(['00000000-0000-0000-0000-000000000000'])));
    setVirar({ its, nome: l.delivery, valor: l.valor_proposta, inicio: l.fechado_em || hojeISO(), meses: '3', periodicidade: 'semanal', dia_cobranca: '3', servicos: [...new Set(fr.map((x) => x.frente))], plataforma_pedido: 'CardápioWeb' });
  }
  async function criarCliente(v) {
    const its = virar.its, rec = its.filter((x) => x.produtos.tipo === 'Recorrente'), av = its.filter((x) => x.produtos.tipo === 'Avulso');
    const c = await q(sb.from('clientes').insert({ nome: v.nome, contato_nome: l.contato, contato_whatsapp: l.whatsapp, cidade: l.cidade, segmento: l.segmento, instagram: l.instagram, lead_id: l.id, servicos: v.servicos, plataforma_pedido: v.plataforma_pedido, status: 'Onboarding' }).select().single());
    if (rec.length || !av.length) await q(sb.from('contratacoes').insert({ cliente_id: c.id, produto_id: rec.length === 1 ? rec[0].produto_id : null, descricao: rec.length > 1 ? rec.map((x) => x.produtos.nome).join(' + ') : rec.length ? null : 'Gestão', valor: v.valor, inicio: v.inicio, meses: Number(v.meses), periodicidade: v.periodicidade, dia_cobranca: v.dia_cobranca === null ? null : Number(v.dia_cobranca) }));
    for (const x of av) { const pj = await q(sb.from('projetos').insert({ cliente_id: c.id, produto_id: x.produto_id, inicio: v.inicio, prazo: addDias(v.inicio, x.produtos.prazo_dias || 14) }).select().single());
      if (x.produtos.entregaveis?.length) await q(sb.from('projeto_itens').insert(x.produtos.entregaveis.map((texto, ordem) => ({ projeto_id: pj.id, texto, ordem })))); }
    await q(sb.from('leads').update({ cliente_id: c.id }).eq('id', id));
    router.push('/clientes/ficha?id=' + c.id + '&aba=Onboarding');
  }
  const campos = [{ k: 'delivery', l: 'Delivery *', req: true }, { k: 'contato', l: 'Contato *', req: true }, { k: 'whatsapp', l: 'WhatsApp *', req: true }, { k: 'cidade', l: 'Cidade' },
    { k: 'segmento', l: 'Segmento', tipo: 'select', op: listas.segmento || [] }, { k: 'instagram', l: 'Instagram' }, { k: 'faixa', l: 'Faturamento', tipo: 'select', op: FAIXAS },
    { k: 'tipo_origem', l: 'Tipo de origem *', tipo: 'select', req: true, op: ['Inbound', 'Outbound', 'Outro'] },
    { k: 'canal_origem', l: 'Canal *', tipo: 'select', req: true, op: (v) => (v.tipo_origem === 'Inbound' ? listas.canal_inbound : v.tipo_origem === 'Outbound' ? listas.canal_outbound : listas.canal_outro) || [] },
    { k: 'servico_interesse', l: 'Serviço de interesse' }, { k: 'proximo_followup', l: 'Próximo follow-up', tipo: 'date' }, { k: 'valor_proposta', l: 'Valor da proposta', tipo: 'number' }, { k: 'observacao', l: 'Observação', tipo: 'textarea' }];
  const props = [['WhatsApp', l.whatsapp && <Linkar texto={l.whatsapp} />], ['Segmento', l.segmento], ['Cidade', l.cidade], ['Instagram', l.instagram && <Linkar texto={l.instagram} forcar="ig" />], ['Faturamento', l.faixa || 'Não informado'], ['Origem', l.tipo_origem + ' · ' + l.canal_origem], ['Valor da proposta', l.valor_proposta ? brl(l.valor_proposta) : null], ['Próximo follow-up', dm(l.proximo_followup)], ['Retomar em', l.retomar_em && dm(l.retomar_em)], ['Motivo da perda', l.motivo_perda], ['Entrada', dm(l.entrada)]].filter((p) => p[1]);
  return (<div style={{ maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 14 }}>
    <Link href="/leads" className="mute">← Leads</Link>
    <div className="topo" style={{ marginBottom: 0 }}><h1 className="h1">{l.delivery}</h1><button className="btn" onClick={() => setEd(true)}>Editar</button><Excluir onConfirm={async () => { await q(sb.from('leads').delete().eq('id', id)); router.push('/leads'); }} /></div>
    <div style={{ display: 'flex', gap: 6 }}><span className={'tag' + (r === 'Gestão' ? ' g' : r ? ' r' : '')}>{r ? 'Rota ' + r : 'Sem faixa'}</span><span className="tag">{l.etapa}</span>{l.cliente_id && <Link className="tag ok" href={'/clientes/ficha?id=' + l.cliente_id}>Cliente →</Link>}</div>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn pri" onClick={() => setCont(true)}>Registrar contato</button><a className="btn" href={wa(l.whatsapp)} target="_blank">Abrir WhatsApp</a>
      {l.etapa === 'Fechado' && !l.cliente_id && admin && <button className="btn dark" onClick={() => abrirVirar().catch((e) => alert(e.message))}>Transformar em cliente</button>}</div>
    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{TODAS_ETAPAS.map((e) => <button key={e} className={'chip' + (l.etapa === e ? ' on' : '')} onClick={() => mover(e)}>{e}</button>)}</div>
    <div className="card">{props.map(([k, v]) => <div key={k} className="row"><span className="mute" style={{ width: 150 }}>{k}</span><span className="b">{v}</span></div>)}</div>
    {l.observacao && <div className="card texto">{l.observacao}</div>}
    <Abas abas={['Linha do tempo', 'Notas', 'Tarefas', 'Histórico']} ativa={aba} mudar={setAba} />
    {aba === 'Linha do tempo' && <div className="card">{!tl.length && <span className="mute">Sem registros.</span>}{tl.map((t) => <div key={t.k} className="row"><span style={{ width: 8, height: 8, borderRadius: 4, background: t.c }} /><div style={{ flex: 1 }}><div className="b" style={{ fontSize: 13 }}>{t.t}</div><span className="mute">{new Date(t.em).toLocaleString('pt-BR')} {t.s}</span></div>
      {t.id && <Excluir onConfirm={async () => { await q(sb.from('lead_contatos').delete().eq('id', t.id)); recarregar(); }} />}</div>)}</div>}
    {aba === 'Notas' && <Notas lead_id={id} />}
    {aba === 'Tarefas' && <Tarefas lead_id={id} />}
    {aba === 'Histórico' && <Atividade lead_id={id} />}
    {mov && <MoverEtapa sb={sb} lead={l} etapa={mov} listas={listas} fechar={() => setMov(null)} pronto={(prox) => { setMov(prox || null); recarregar(); }} />}
    {cont && <RegistrarContato sb={sb} lead={l} listas={listas} fechar={() => setCont(false)} pronto={() => { setCont(false); recarregar(); }} />}
    {ed && <Formulario titulo="Editar lead" inicial={l} campos={campos} fechar={() => setEd(false)} salvar={async (v) => { await q(sb.from('leads').update({ ...v, whatsapp: String(v.whatsapp).replace(/\D/g, '') }).eq('id', id)); recarregar(); }} />}
    {virar && <Formulario titulo="Transformar em cliente" sub={'Produtos: ' + (virar.its.map((x) => x.produtos.nome).join(', ') || 'nenhum')} inicial={virar} fechar={() => setVirar(null)} textoSalvar="Criar cliente e onboarding"
      campos={[{ k: 'nome', l: 'Nome do cliente *', req: true }, { k: 'plataforma_pedido', l: 'Sistema de pedidos', tipo: 'select', op: ['CardápioWeb', 'SAIPOS', 'Anota AI', 'iFood'] }, { k: 'valor', l: 'Valor mensal (R$) *', tipo: 'number', req: true },
        { k: 'inicio', l: 'Início do contrato *', tipo: 'date', req: true }, { k: 'meses', l: 'Meses', tipo: 'select', req: true, op: ['1', '3', '6', '12'] }, { k: 'periodicidade', l: 'Cobrança', tipo: 'select', req: true, op: [['semanal', 'Semanal (4 parcelas/mês)'], ['quinzenal', 'Quinzenal'], ['mensal', 'Mensal']] },
        { k: 'dia_cobranca', l: 'Dia da cobrança', tipo: 'select', op: DIAS_OP }, { k: 'servicos', l: 'Serviços', tipo: 'multi', op: FRENTES }]}
      salvar={criarCliente} antes={<div className="aviso">Cria o cliente em Onboarding, a contratação, as parcelas e o checklist de onboarding a partir do modelo.</div>} />}
  </div>);
}
