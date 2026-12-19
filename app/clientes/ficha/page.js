'use client';
import { Suspense, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { q, sb, useCarga, config, tudo, otimista } from '@/lib/db';
import { Abas, Estado, Excluir, Formulario, Vazio, Esqueleto } from '@/components/ui';
import { Notas, Tarefas, Atividade } from '@/components/Equipe';
import { OnboardingCliente } from '@/components/Onboarding';
import Campanhas from '@/components/Campanhas';
import { Linkar } from '@/components/Pauta';
import { ListaAlertas } from '@/components/Alertas';
import { consultasCarteira, montarCarteira } from '@/lib/alertas';
import { camposCliente } from '@/lib/campos';
import { TIPO_ALINH, TIPO_RENOV, proxPelaRegra, TIPOS_PEND, DIAS, DIAS_OP, ETAPAS_POST, ETAPAS_CRIATIVO, STATUS_COR, FRENTE_COR, corCliente, brl, dm, dmy, diff, dow, addDias, expandir, regraTxt, hojeISO, segunda, frenteNome, wa } from '@/lib/regras';
export default function Pagina() { return <Suspense fallback={<Esqueleto />}><Ficha /></Suspense>; }

// Lista genérica com criar / editar / excluir
function Crud({ tabela, cliente_id, campos, ordem, asc = false, linha, novo, rotuloNovo = '+ Adicionar', chaves = ['id'], acoes, vazio = 'Nada cadastrado ainda.' }) {
  const d = useCarga((s) => tudo({ rows: q(s.from(tabela).select('*').eq('cliente_id', cliente_id).order(ordem, { ascending: asc })) }), [tabela, cliente_id]);
  const [ed, setEd] = useState(null);
  const onde = (x, r) => chaves.reduce((a, k) => a.eq(k, r[k]), x.eq('cliente_id', cliente_id));
  const salvar = async (v) => { if (ed._novo) await q(sb().from(tabela).insert({ ...v, cliente_id })); else await q(onde(sb().from(tabela).update(v), ed)); d.recarregar(); };
  return (<div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn dark" onClick={() => setEd({ ...(novo ? novo() : {}), _novo: true })}>{rotuloNovo}</button></div>
    <Estado {...d} vazio={d.rows && !d.rows.length && vazio}>
      {d.rows?.map((r, i) => <div key={chaves.map((k) => r[k]).join('|') || i} className="row"><div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => setEd(r)}>{linha(r)}</div>
        {acoes && acoes(r, d.recarregar, (patch, p) => otimista(d, (x) => ({ rows: x.rows.map((y) => y === r ? { ...y, ...patch } : y) }), p))}<button className="btn" onClick={() => setEd(r)}>Editar</button></div>)}
    </Estado>
    {ed && <Formulario titulo={ed._novo ? 'Adicionar' : 'Editar'} inicial={ed} campos={campos} fechar={() => setEd(null)} salvar={salvar}
      excluir={!ed._novo && (async () => { await q(onde(sb().from(tabela).delete(), ed)); d.recarregar(); })} />}
  </div>);
}

const corDe = () => null; // layout novo: cartões sem borda colorida
function semanaSeg() { return addDias(segunda(hojeISO()), -7); }
// 4 cards de destaque: última semana fechada vs anterior e vs média de 4 semanas
function Kpis({ id, plataforma }) {
  const s0 = semanaSeg();
  const d = useCarga((s) => tudo({ ws: q(s.from('v_desempenho_semanal').select('*').eq('cliente_id', id).gte('semana', addDias(s0, -28)).lte('semana', s0)) }), [id]);
  if (d.carregando || d.erro) return <Estado {...d} />;
  const W = [0, 1, 2, 3, 4].map((i) => d.ws.find((w) => w.semana === addDias(s0, -7 * i)));
  const pct = (a, b) => (a == null || b == null || !Number(b) ? null : (Number(a) / Number(b) - 1) * 100), tx = (p) => (p == null ? '—' : (p >= 0 ? '+' : '') + Math.round(p) + '%'), cr = (p) => (p == null ? 'var(--mute)' : p >= 0 ? '#11643A' : '#B42318');
  const M = [['Faturamento via ' + (plataforma || 'cardápio'), 'fat', brl, '#16884A'], ['Total de pedidos', 'ped', (v) => String(v), '#2F6FEB'], ['Investido', 'investido', brl, '#E8450A'], ['Faturamento gerado pelo anúncio', 'fat_ad', brl, '#7C3AED']];
  return (<div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span className="mute b">Semana de {dm(s0)} a {dm(addDias(s0, 6))}</span>
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(210px,100%),1fr))', gap: 12 }}>{M.map(([n, k, fm, cor]) => { const cur = W[0]?.[k], ant = W.slice(1).map((w) => w?.[k]).filter((v) => v != null), m = ant.length ? ant.reduce((a, b) => a + Number(b), 0) / ant.length : null, va = pct(cur, W[1]?.[k]), vm = pct(cur, m);
      const dest = k === 'fat', crD = (p) => dest ? '#fff' : cr(p);
      return <div key={k} className={dest ? 'destaque' : 'card'} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span className="rot">{n}</span><span className={dest ? 'num' : 'num2'}>{cur == null ? '—' : fm(cur)}</span>
        <span className={dest ? 'itens' : 'mute'}><span><b style={{ color: crD(va) }}>{tx(va)}</b> vs semana anterior · <b style={{ color: crD(vm) }}>{tx(vm)}</b> vs média 4 sem.</span></span></div>; })}</div></div>);
}
// Gráficos de barras: 12 semanas, última em destaque, tracejado = média das 4 anteriores
function Graficos({ rows, plataforma }) {
  const s0 = semanaSeg(), sem = Array.from({ length: 12 }, (_, i) => addDias(s0, -7 * (11 - i)));
  if (!rows.length) return null;
  const M = [['Faturamento via ' + (plataforma || 'cardápio'), 'fat', brl, '#16884A'], ['Pedidos', 'ped', (v) => String(Math.round(v)), '#2F6FEB'], ['Investido', 'investido', brl, '#E8450A'], ['ROAS', 'roas', (v) => Number(v).toFixed(1) + 'x', '#7C3AED']];
  return (<div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(330px,100%),1fr))', gap: 14 }}>{M.map(([n, k, fm, cor]) => {
    const vals = sem.map((s) => { const r = rows.find((x) => x.semana === s); return r?.[k] == null ? null : Number(r[k]); }), ok = vals.filter((v) => v != null), mx = Math.max(1e-9, ...ok), ant = vals.slice(7, 11).filter((v) => v != null), m = ant.length ? ant.reduce((a, b) => a + b, 0) / ant.length : null;
    return (<div key={k} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}><b style={{ flex: 1 }}>{n}</b><span className="mute">média 4 sem. <b style={{ color: '#E8450A' }}>{m == null ? '—' : fm(m)}</b></span></div>
      <span className="big" style={{ fontSize: 24 }}>{vals[11] == null ? '—' : fm(vals[11])}</span>
      <div style={{ position: 'relative', height: 130, display: 'flex', alignItems: 'flex-end', gap: 4 }}>
        {vals.map((v, i) => <div key={i} title={dm(sem[i]) + ': ' + (v == null ? 'sem dado' : fm(v))} style={{ flex: 1, height: v == null ? '2%' : Math.max(3, v / mx * 100) + '%', background: v == null ? '#EEF0F3' : i === 11 ? '#16181D' : '#C9CCD2', borderRadius: 6 }} />)}
        {m != null && <div style={{ position: 'absolute', left: 0, right: 0, bottom: Math.min(100, m / mx * 100) + '%', borderTop: '2px dashed #F5662F' }} />}</div>
      <div style={{ display: 'flex', gap: 4 }}>{sem.map((s) => <span key={s} style={{ flex: 1, fontSize: 9, textAlign: 'center' }} className="mute">{dm(s)}</span>)}</div></div>); })}</div>);
}
function Ficha() {
  const sp = useSearchParams(), id = sp.get('id'), router = useRouter();
  const ALIAS = { Resumo: 'Visão geral', Verba: 'Campanhas', Desempenho: 'Campanhas', Contratações: 'Contratos e parcelas', Parcelas: 'Contratos e parcelas', Notas: 'Reuniões e notas', Estratégias: 'Campanhas' };
  const [aba, setAba] = useState(ALIAS[sp.get('aba')] || sp.get('aba') || 'Visão geral'); const [ed, setEd] = useState(false); const [msg, setMsg] = useState('');
  const d = useCarga((s) => tudo({ c: q(s.from('clientes').select('*').eq('id', id).maybeSingle()), ps: q(s.from('profiles').select('id,nome,perfil').eq('ativo', true)), fr: q(s.from('v_cliente_frentes').select('frente').eq('cliente_id', id)),
    seg: q(s.from('listas').select('valor').eq('tipo', 'segmento').eq('ativo', true).order('ordem')).then((r) => r.map((x) => x.valor)) }), [id]);
  if (d.carregando || d.erro) return <Estado {...d} />;
  if (!d.c) return <div className="vazio">Cliente não encontrado (ou sem acesso). <Link href="/clientes">Voltar</Link></div>;
  const { c, admin } = d, hoje = hojeISO(), cor = corCliente(c.cor_hue), fs = [...new Set(d.fr.map((x) => x.frente))];
  const abas = ['Visão geral', 'Onboarding', ...(admin ? ['Contratos e parcelas'] : []), 'Pendências', ...(admin ? ['Acessos'] : []), 'Agenda', 'Campanhas', 'Conteúdo', 'Reuniões e notas', 'Arquivos', 'Tarefas', 'Histórico'];
  async function criarRotina() {
    setMsg('');
    try {
      const ex = (await q(sb().from('eventos_series').select('chave_rotina').eq('cliente_id', id))).map((x) => x.chave_rotina);
      const contr = admin ? await q(sb().from('contratacoes').select('dia_cobranca,periodicidade').eq('cliente_id', id).eq('status', 'Ativa').limit(1)) : [];
      const base = { cliente_id: id, desde: hoje, duracao_min: 60, responsavel: c.responsavel };
      const novas = [
        { ...base, chave_rotina: 'bloco-' + id, titulo: 'Bloco de entrega · ' + c.nome, tipo: 'Bloco de entrega', regra: 'semanal', dia_semana: c.dia_bloco ?? 2, hora: c.horario_bloco_terca || '08:00' },
        { ...base, chave_rotina: 'relatorio-' + id, titulo: 'Relatório semanal · ' + c.nome, tipo: 'Relatório semanal', regra: 'semanal', dia_semana: 1, hora: '09:00', duracao_min: 30 },
        { ...base, chave_rotina: 'alinhamento-' + id, titulo: 'Reunião de alinhamento · ' + c.nome, tipo: 'Reunião de alinhamento', regra: 'mensal_nth', nth: c.alinhamento_nth || 1, dia_semana: c.alinhamento_dow ?? 3, hora: c.alinhamento_hora || '10:00' },
        ...(admin ? [{ ...base, chave_rotina: 'cobranca-' + id, titulo: 'Cobrança · ' + c.nome, tipo: 'Cobrança', regra: 'semanal', dia_semana: contr[0]?.dia_cobranca ?? 1, hora: '10:00', duracao_min: 15 }] : [])].filter((x) => !ex.includes(x.chave_rotina));
      if (novas.length) await q(sb().from('eventos_series').insert(novas));
      setMsg(novas.length ? novas.length + ' eventos recorrentes criados no calendário.' : 'Os eventos recorrentes deste cliente já existem.');
    } catch (e) { setMsg('Erro: ' + e.message); }
  }
  const info = [['Contato', c.contato_nome && <>{c.contato_nome} {c.contato_whatsapp && <a href={wa(c.contato_whatsapp)} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>{c.contato_whatsapp}</a>}</>], ['Cidade', c.cidade], ['Segmento', c.segmento], ['Sistema de pedidos', c.plataforma_pedido], ['Instagram', c.instagram && <Linkar texto={c.instagram} forcar="ig" />],
    ['Conta de anúncios', c.conta_anuncios], ['Funcionamento', c.horario_funcionamento], ['Fecha', c.dia_fechamento != null && DIAS[c.dia_fechamento]], ['Bloco de entrega', DIAS[c.dia_bloco ?? 2] + ' ' + (c.horario_bloco_terca || '08:00').slice(0, 5)],
    ['Responsável na Kurtz', d.ps.find((p) => p.id === c.responsavel)?.nome], ['Google Meu Negócio', c.link_google && <Linkar texto={c.link_google} forcar="url" />], ['Cardápio online', c.link_cardapio && <Linkar texto={c.link_cardapio} forcar="url" />], ['Restrições', c.restricoes && <Linkar texto={c.restricoes} />], ['Fora do escopo', c.escopo_fora && <Linkar texto={c.escopo_fora} />], ['Motivo do status', c.status_motivo], ['Observações', c.observacao && <Linkar texto={c.observacao} />]].filter((x) => x[1]);
  const sc = STATUS_COR[c.status] || STATUS_COR.Encerrado;
  return (<div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 1100 }}>
    <Link href="/clientes" className="mute">← Clientes</Link>
    <div className="topo" style={{ marginBottom: 0, alignItems: 'flex-start' }}><span style={{ width: 14, height: 14, borderRadius: '50%', background: cor, marginTop: 16 }} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}><h1 className="h1" style={{ margin: 0 }}>{c.nome}</h1><span className="mute b">{[c.segmento, c.cidade, c.plataforma_pedido].filter(Boolean).join(' · ')}</span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><span className="tag" style={{ background: sc[0], color: sc[1], borderColor: sc[0], fontSize: 12 }}>{c.status}</span>
          {fs.map((f) => <span key={f} className="tag" style={{ background: FRENTE_COR[f]?.[0], color: FRENTE_COR[f]?.[1], borderColor: FRENTE_COR[f]?.[0], fontSize: 12 }}>{frenteNome(f)}</span>)}</div></div>
      <button className="btn" onClick={() => setEd(true)}>Editar</button></div>
    {c.restricoes && <div className="aviso"><b>Restrição:</b> {c.restricoes}</div>}
    <Kpis id={id} plataforma={c.plataforma_pedido} />
    <Abas abas={abas} ativa={aba} mudar={(a) => { setAba(a); setMsg(''); }} />
    {msg && <div className={msg.startsWith('Erro') ? 'err' : 'aviso'}>{msg}</div>}

    {aba === 'Visão geral' && <div className="col2"><div className="pilha"><div className="card" style={corDe(cor)}><div className="sec"><b>Dados do cliente</b></div>
      {info.map(([k, v]) => <div key={k} className="row" style={{ alignItems: 'flex-start' }}><span className="mute" style={{ width: 150, flex: 'none' }}>{k}</span><span className="b texto" style={{ flex: 1 }}>{v}</span></div>)}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}><button className="btn" onClick={criarRotina}>Criar eventos recorrentes</button>
        {admin && <Excluir texto="Excluir cliente" pergunta="Apaga o cliente e tudo dele." onConfirm={async () => { await q(sb().from('clientes').delete().eq('id', id)); router.push('/clientes'); }} />}</div></div>
      {admin && <Equipe id={id} ps={d.ps} />}</div>
      <div className="pilha"><AlertasCliente id={id} admin={admin} irPara={setAba} /><Projetos id={id} /><ProximosEventos id={id} /></div></div>}
    {aba === 'Onboarding' && <OnboardingCliente cliente_id={id} status={c.status} />}
    {aba === 'Agenda' && <AgendaCliente c={c} marcar={sp.get('marcar')} />}
    {aba === 'Campanhas' && <div className="pilha"><Desempenho id={id} plataforma={c.plataforma_pedido} trafego={fs.includes('trafego')} /><Campanhas cliente_id={id} nome={c.nome} plataforma={c.plataforma_pedido} pode={admin || d.me?.perfil === 'trafego'} /></div>}
    {aba === 'Tarefas' && <Tarefas cliente_id={id} />}
    {aba === 'Histórico' && <Atividade cliente_id={id} />}
    {aba === 'Pendências' && <Crud tabela="pendencias" cliente_id={id} ordem="pedido_em" rotuloNovo="+ Pendência" vazio="Nenhuma pendência com o cliente."
      novo={() => ({ tipo: 'Outro', pedido_em: hoje })}
      campos={[{ k: 'tipo', l: 'Tipo *', tipo: 'select', req: true, op: TIPOS_PEND }, { k: 'descricao', l: 'O que falta *', req: true, full: true }, { k: 'pedido_em', l: 'Pedido em', tipo: 'date' }, { k: 'prazo', l: 'Prazo', tipo: 'date' },
        { k: 'cobrado_em', l: 'Cobrado em', tipo: 'date' }, { k: 'resolvido_em', l: 'Resolvido em', tipo: 'date' }, { k: 'como', l: 'Como foi resolvido', ajuda: 'Oferta/preço: registre o OK por escrito no grupo.' }]}
      linha={(p) => <span style={{ opacity: p.resolvido_em ? .5 : 1, ...corDe(p.resolvido_em ? '#16884A' : p.prazo && p.prazo < hoje ? '#B42318' : '#B86E00'), paddingLeft: 10, display: 'block' }}><b>{p.descricao}</b> {!p.resolvido_em && p.prazo && p.prazo < hoje && <span className="late">atrasada</span>}<br /><span className="mute">{p.tipo} · pedido {dm(p.pedido_em)} · prazo {dm(p.prazo)}{p.cobrado_em ? ' · cobrado ' + dm(p.cobrado_em) : ''}{p.resolvido_em ? ' · resolvido ' + dm(p.resolvido_em) + (p.como ? ' (' + p.como + ')' : '') : ''}</span></span>}
      acoes={(p, rec) => !p.resolvido_em && <><button className="btn" onClick={() => q(sb().from('pendencias').update({ cobrado_em: hoje }).eq('id', p.id)).then(rec)}>Cobrei</button><button className="btn dark" onClick={() => q(sb().from('pendencias').update({ resolvido_em: hoje }).eq('id', p.id)).then(rec)}>Resolvido</button></>} />}
    {aba === 'Contratos e parcelas' && <div className="col2"><Contratacoes id={id} /><Crud tabela="parcelas" cliente_id={id} ordem="vencimento" asc rotuloNovo="+ Parcela avulsa" vazio="Nenhuma parcela. Cadastre uma contratação."
      novo={() => ({ vencimento: hoje })} campos={[{ k: 'vencimento', l: 'Vencimento *', tipo: 'date', req: true }, { k: 'valor', l: 'Valor *', tipo: 'number', req: true }, { k: 'paga_em', l: 'Paga em', tipo: 'date' }, { k: 'link_pagamento', l: 'Link de pagamento', full: true }, { k: 'nota', l: 'Nota', full: true }]}
      linha={(p) => { const st = p.paga_em ? 'Paga' : p.vencimento < hoje ? 'Atrasada' : p.vencimento === hoje ? 'Vence hoje' : 'A vencer'; return <span style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ width: 90 }}>{dmy(p.vencimento)}</b><span style={{ width: 90 }}>{brl(p.valor)}</span><span className={'tag' + (st === 'Atrasada' ? ' r' : st === 'Paga' ? ' ok' : '')}>{st}{p.paga_em ? ' ' + dm(p.paga_em) : ''}</span>{p.link_pagamento && <a href={p.link_pagamento} target="_blank" onClick={(e) => e.stopPropagation()} className="mute">link</a>}</span>; }}
      acoes={(p, rec, oti) => <button className={'btn' + (p.paga_em ? '' : ' dark')} onClick={() => oti({ paga_em: p.paga_em ? null : hoje }, q(sb().from('parcelas').update({ paga_em: p.paga_em ? null : hoje }).eq('id', p.id)))}>{p.paga_em ? 'Desfazer' : 'Recebi'}</button>} /></div>}
    {aba === 'Acessos' && <Acessos id={id} />}
    {aba === 'Conteúdo' && <ConteudoCliente id={id} />}
    {aba === 'Reuniões e notas' && <div className="col2"><Reunioes id={id} nome={c.nome} /><Notas cliente_id={id} /></div>}
    {aba === 'Arquivos' && <Crud tabela="arquivos" cliente_id={id} ordem="enviado_em" rotuloNovo="+ Arquivo" vazio="Nenhum arquivo. Guarde aqui links do Drive, contratos, fotos e materiais." novo={() => ({ categoria: 'Material' })}
      campos={[{ k: 'nome', l: 'Nome *', req: true }, { k: 'categoria', l: 'Categoria', tipo: 'select', op: ['Contrato', 'Material', 'Fotos e vídeos', 'Relatório', 'Outro'] }, { k: 'caminho', l: 'Link *', req: true, full: true }]}
      linha={(f) => <span><b>{f.nome}</b> <span className="tag">{f.categoria}</span><br /><span className="mute"><Linkar texto={f.caminho} forcar="url" /></span></span>}
      acoes={(f) => <a className="btn" href={f.caminho} target="_blank" onClick={(e) => e.stopPropagation()}>Abrir</a>} />}

    {ed && <Formulario titulo="Editar cliente" inicial={c} campos={camposCliente(d.ps, { segmento: d.seg })} fechar={() => setEd(false)}
      salvar={async (v) => { await q(sb().from('clientes').update({ ...v, encerrado_em: v.status === 'Encerrado' ? (c.encerrado_em || hoje) : null, atualizado_em: new Date().toISOString() }).eq('id', id));
        if (v.status !== c.status && admin) await q(sb().from('cliente_status_log').insert({ cliente_id: id, status: v.status, motivo: v.status_motivo })); d.recarregar(); }} />}
  </div>);
}

function AlertasCliente({ id, admin, irPara }) {
  const hoje = hojeISO();
  const d = useCarga((s) => tudo({ cfg: config(), pend: q(s.from('pendencias').select('*').eq('cliente_id', id).is('resolvido_em', null).lt('prazo', hoje)), cri: q(s.from('criativos').select('*').eq('cliente_id', id).eq('etapa', 'No ar')),
    onb: q(s.from('onboarding_passos').select('*').eq('cliente_id', id).eq('status', 'pendente').lt('prazo', hoje)), verba: q(s.from('desempenho_semanal').select('semana,verba_planejada,pago,qr_enviado').eq('cliente_id', id).eq('semana', segunda(hoje)).maybeSingle()),
    parc: admin ? q(s.from('parcelas').select('*').eq('cliente_id', id).is('paga_em', null).lt('vencimento', hoje)) : [], fr: q(s.from('v_cliente_frentes').select('frente').eq('cliente_id', id)) }), [id]);
  if (d.carregando || d.erro) return <Estado {...d} />;
  const max = d.cfg.criativo_max_dias || 21, al = [
    ...d.pend.map((p) => ['Pendência atrasada: ' + p.descricao, 'Pendências']), ...d.cri.filter((x) => x.subiu_em && diff(hoje, x.subiu_em) > max).map((x) => ['Criativo “' + x.nome + '” no ar há ' + diff(hoje, x.subiu_em) + ' dias', 'Conteúdo']),
    ...d.onb.slice(0, 3).map((p) => ['Onboarding atrasado: ' + p.titulo + ' (' + dm(p.prazo) + ')', 'Onboarding']), ...(d.fr.some((f) => f.frente === 'trafego') && !d.verba?.pago ? [['Verba da semana ' + (d.verba?.verba_planejada != null ? 'não paga' : 'não lançada'), 'Campanhas']] : []),
    ...d.parc.map((p) => ['Parcela atrasada ' + dm(p.vencimento) + ' · ' + brl(p.valor), 'Contratos e parcelas'])];
  return (<div className="card" style={corDe('#B42318')}><div className="sec"><b>Alertas</b><span className="mute">{al.length}</span></div>{!al.length && <Vazio>Nenhum alerta aberto.</Vazio>}
    {al.map(([t, a], i) => <div key={i} className="row" style={{ cursor: 'pointer' }} onClick={() => irPara(a)}><span style={{ width: 8, height: 8, borderRadius: 4, background: '#B42318', flex: 'none' }} /><span style={{ flex: 1 }}>{t}</span></div>)}</div>);
}
function Projetos({ id }) {
  const d = useCarga((s) => tudo({ pj: q(s.from('projetos').select('*, produtos(nome,entregaveis), projeto_itens(*)').eq('cliente_id', id).order('prazo')), prod: q(s.from('produtos').select('*').eq('tipo', 'Avulso').eq('ativo', true)) }), [id]);
  const [ed, setEd] = useState(null); const [item, setItem] = useState(null); const hoje = hojeISO();
  const COR = { 'A fazer': ['#ECEEF1', '#4B5563'], 'Em produção': ['#DCE8FF', '#1D4ED8'], 'Aguardando cliente': ['#FFF0CC', '#8A5A00'], Entregue: ['#DDF3E6', '#11643A'] };
  async function salvar(v) {
    if (ed.id) return q(sb().from('projetos').update(v).eq('id', ed.id)).then(d.recarregar);
    const p = await q(sb().from('projetos').insert({ ...v, cliente_id: id }).select().single()), ent = d.prod.find((x) => x.id === v.produto_id)?.entregaveis || [];
    if (ent.length) await q(sb().from('projeto_itens').insert(ent.map((texto, ordem) => ({ projeto_id: p.id, texto, ordem })))); d.recarregar();
  }
  return (<div className="card" style={corDe('#B86E00')}><div className="sec"><b>Projetos avulsos</b><button className="btn" onClick={() => setEd({ produto_id: d.prod?.[0]?.id, inicio: hoje, prazo: addDias(hoje, d.prod?.[0]?.prazo_dias || 14), status: 'A fazer' })}>+ Projeto</button></div>
    <Estado {...d} vazio={d.pj && !d.pj.length && 'Nenhum projeto.'}>{d.pj?.map((p) => { const its = [...p.projeto_itens].sort((a, b) => a.ordem - b.ordem); return (<div key={p.id} style={{ borderTop: '1px solid #F1F3F6', padding: '8px 0' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ flex: 1 }}>{p.produtos?.nome}</b><span className="tag" style={{ background: COR[p.status][0], color: COR[p.status][1], borderColor: COR[p.status][0] }}>{p.status}</span>
        <span className={p.status !== 'Entregue' && p.prazo < hoje ? 'late' : 'mute'}>prazo {dm(p.prazo)} · {its.filter((i) => i.feito).length}/{its.length}</span><button className="btn" onClick={() => setItem(p)}>+ Item</button><button className="btn" onClick={() => setEd(p)}>Editar</button></div>
      {its.map((i) => <div key={i.id} className="row" style={{ padding: '4px 0' }}><button className={'check' + (i.feito ? ' on' : '')} onClick={() => q(sb().from('projeto_itens').update({ feito: !i.feito }).eq('id', i.id)).then(d.recarregar)}>{i.feito ? '✓' : ''}</button><span style={{ flex: 1, textDecoration: i.feito ? 'line-through' : 'none' }}>{i.texto}</span>
        <Excluir texto="×" onConfirm={async () => { await q(sb().from('projeto_itens').delete().eq('id', i.id)); d.recarregar(); }} /></div>)}</div>); })}</Estado>
    {ed && <Formulario titulo={ed.id ? 'Editar projeto' : 'Novo projeto avulso'} inicial={ed} fechar={() => setEd(null)} salvar={salvar} excluir={ed.id && (async () => { await q(sb().from('projetos').delete().eq('id', ed.id)); d.recarregar(); })}
      campos={[{ k: 'produto_id', l: 'Produto *', tipo: 'select', req: true, op: (d.prod || []).map((x) => [x.id, x.nome]) }, { k: 'inicio', l: 'Início *', tipo: 'date', req: true }, { k: 'prazo', l: 'Prazo *', tipo: 'date', req: true }, { k: 'status', l: 'Status *', tipo: 'select', req: true, op: ['A fazer', 'Em produção', 'Aguardando cliente', 'Entregue'] }]} />}
    {item && <Formulario titulo="Novo entregável" inicial={{}} fechar={() => setItem(null)} campos={[{ k: 'texto', l: 'Entregável *', req: true, full: true }]} salvar={(v) => q(sb().from('projeto_itens').insert({ ...v, projeto_id: item.id, ordem: 99 })).then(d.recarregar)} />}
  </div>);
}
function ProximosEventos({ id }) {
  const hoje = hojeISO(), fim = addDias(hoje, 30);
  const d = useCarga((s) => tudo({ evs: q(s.from('eventos').select('*').eq('cliente_id', id).gte('data', hoje).lte('data', fim)), exc: q(s.from('eventos').select('*').eq('cliente_id', id).not('serie_id', 'is', null).gte('data_original', hoje).lte('data_original', fim)), ser: q(s.from('eventos_series').select('*').eq('cliente_id', id)) }), [id]);
  if (d.carregando || d.erro) return <Estado {...d} />;
  const L = expandir(d.ser, [...d.evs, ...d.exc], hoje, fim).slice(0, 8);
  return (<div className="card" style={corDe('#2F6FEB')}><div className="sec"><b>Próximos eventos</b><Link href="/calendario?v=lista" className="mute">agenda</Link></div>{!L.length && <Vazio>Nada nos próximos 30 dias.</Vazio>}
    {L.map((e) => <div key={e.id} className="row"><b style={{ width: 78 }}>{DIAS[dow(e.data)].slice(0, 3)} {dm(e.data)}</b><span style={{ width: 42 }}>{e.hora?.slice(0, 5)}</span><div style={{ flex: 1 }}><b>{e.titulo || e.tipo}</b><div className="mute">{e.tipo}{e.serie ? ' · ' + regraTxt(e.serie) : ''}</div></div></div>)}</div>);
}
function Reunioes({ id, nome }) {
  const hoje = hojeISO(), a = addDias(hoje, -60), b = addDias(hoje, 60);
  const d = useCarga((s) => tudo({ evs: q(s.from('eventos').select('*').eq('cliente_id', id).gte('data', a).lte('data', b)), exc: q(s.from('eventos').select('*').eq('cliente_id', id).not('serie_id', 'is', null).gte('data_original', a).lte('data_original', b)), ser: q(s.from('eventos_series').select('*').eq('cliente_id', id)) }), [id]);
  const [novo, setNovo] = useState(false);
  const L = d.evs ? expandir(d.ser, [...d.evs, ...d.exc], a, b).filter((e) => /Reunião|Call/.test(e.tipo || '')) : [];
  return (<div className="card" style={corDe('#7C3AED')}><div className="sec"><b>Reuniões</b><button className="btn dark" onClick={() => setNovo(true)}>+ Reunião</button></div>
    <Estado {...d} vazio={d.evs && !L.length && 'Nenhuma reunião. Use “Criar eventos recorrentes” na Visão geral.'}>{L.map((e) => <Link key={e.id} href={'/clientes/pauta?cliente=' + id + (e.ocorrencia ? '&serie=' + e.serie_id + '&data=' + e.data : '&ev=' + e.id)} className="row" style={{ cursor: 'pointer', textDecoration: 'none', color: 'inherit' }}><b style={{ width: 78 }}>{dm(e.data)}</b><span style={{ width: 42 }}>{e.hora?.slice(0, 5)}</span><span style={{ flex: 1 }}>{e.titulo || e.tipo}</span>
      <span className="tag" style={e.data < hoje ? null : { background: '#EFE3FF', color: '#6D28D9', borderColor: '#EFE3FF' }}>{e.data < hoje ? 'feita' : e.data === hoje ? 'hoje' : 'próxima'}</span><span className="mute" style={{ fontWeight: 700 }}>Pauta →</span></Link>)}</Estado>
    {novo && <Formulario titulo="Nova reunião" inicial={{ titulo: 'Reunião de alinhamento · ' + nome, data: hoje, hora: '10:00', duracao_min: 60 }} fechar={() => setNovo(false)}
      campos={[{ k: 'titulo', l: 'Título *', req: true, full: true }, { k: 'data', l: 'Data *', tipo: 'date', req: true }, { k: 'hora', l: 'Hora', tipo: 'time' }, { k: 'duracao_min', l: 'Duração (min)', tipo: 'number' }, { k: 'descricao', l: 'Pauta', tipo: 'textarea' }]}
      salvar={(v) => q(sb().from('eventos').insert({ ...v, cliente_id: id, tipo: 'Reunião de alinhamento' })).then(d.recarregar)} />}
  </div>);
}
function ConteudoCliente({ id }) {
  const d = useCarga((s) => tudo({ f: q(s.from('listas').select('valor').eq('tipo', 'formato_post').eq('ativo', true).order('ordem')).then((r) => r.map((x) => x.valor)) }), []);
  if (d.carregando || d.erro) return <Estado {...d} />;
  const hoje = hojeISO();
  return (<div className="col2"><Crud tabela="criativos" cliente_id={id} ordem="criado_em" rotuloNovo="+ Criativo" vazio="Nenhum criativo." novo={() => ({ etapa: 'Material recebido' })}
    campos={[{ k: 'nome', l: 'Nome do criativo *', req: true }, { k: 'etapa', l: 'Etapa *', tipo: 'select', req: true, op: ETAPAS_CRIATIVO }, { k: 'formato', l: 'Formato', tipo: 'select', op: d.f }, { k: 'campanha_meta', l: 'Campanha no Meta' }, { k: 'subiu_em', l: 'Subiu em', tipo: 'date' }, { k: 'pausado_em', l: 'Pausado em', tipo: 'date' }, { k: 'link_arquivo', l: 'Link do arquivo', full: true }, { k: 'resultado', l: 'Resultado', tipo: 'textarea' }]}
    linha={(p) => { const dias = p.etapa === 'No ar' && p.subiu_em ? diff(hoje, p.subiu_em) : null; return <span><b>{p.nome}</b> <span className="tag">{p.etapa}</span>{dias > 21 && <span className="late"> trocar</span>}<br /><span className="mute">{[p.formato, p.campanha_meta, dias != null && dias + ' dias no ar'].filter(Boolean).join(' · ')}</span></span>; }} />
    <Crud tabela="posts" cliente_id={id} ordem="data" rotuloNovo="+ Post" vazio="Nenhum post." novo={() => ({ data: hoje, status: 'Pauta', formato: d.f[0] })}
      campos={[{ k: 'tema', l: 'Tema *', req: true }, { k: 'data', l: 'Data *', tipo: 'date', req: true }, { k: 'hora', l: 'Hora', tipo: 'time' }, { k: 'formato', l: 'Formato *', tipo: 'select', req: true, op: d.f }, { k: 'status', l: 'Etapa *', tipo: 'select', req: true, op: ETAPAS_POST }, { k: 'legenda', l: 'Legenda', tipo: 'textarea' }, { k: 'link_arquivos', l: 'Link dos arquivos', full: true }]}
      linha={(p) => <span><b>{p.tema}</b> <span className="tag">{p.status}</span><br /><span className={p.status !== 'Publicado' && p.data < hoje ? 'late' : 'mute'}>{dm(p.data)} · {p.formato}</span></span>} /></div>);
}

function Desempenho({ id, plataforma, trafego }) {
  const d = useCarga((s) => tudo({ rows: q(s.from('v_desempenho_semanal').select('*').eq('cliente_id', id).order('semana', { ascending: false })), sem: q(s.from('desempenho_semanal').select('*').eq('cliente_id', id).order('semana', { ascending: false })) }), [id]);
  const [ed, setEd] = useState(null); const hoje = hojeISO();
  const bruto = (sem) => d.sem?.find((x) => x.semana === sem);
  const verbas = (d.sem || []).filter((x) => x.verba_planejada != null).slice(0, 8);
  return (<div className="pilha">
    {d.rows && <Graficos rows={d.rows} plataforma={plataforma} />}
    <div className="card" style={{ overflowX: 'auto', ...corDe('#16884A') }}>
      <div className="sec"><b>Desempenho semanal</b><button className="btn dark" onClick={() => setEd({ _novo: true, semana: semanaSeg() })}>+ Lançar semana</button></div>
      <Estado {...d} vazio={d.rows && !d.rows.length && 'Nenhuma semana lançada. Lance a primeira para ver os gráficos (o Claude também grava aqui toda segunda, junto com as campanhas).'}>
        <table className="tabela" style={{ minWidth: 700 }}><thead><tr>{['Semana', 'Fat. ' + (plataforma || 'cardápio'), 'Pedidos', 'Ticket', 'Investido', 'Fat. anúncio', 'ROAS', 'Custo/pedido', ''].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{d.rows?.map((x) => <tr key={x.semana}><td><b>{dm(x.semana)}</b></td><td>{brl(x.fat)}</td><td>{x.ped}</td><td>{brl(x.ticket_medio)}</td><td>{x.investido == null ? '—' : brl(x.investido)}</td><td>{brl(x.fat_ad)}</td><td>{x.roas ? Number(x.roas).toFixed(1) + 'x' : '—'}</td><td>{brl(x.custo_por_pedido)}</td>
            <td><button className="btn" onClick={() => setEd(bruto(x.semana) || { _novo: true, semana: x.semana })}>Editar</button></td></tr>)}</tbody></table>
      </Estado></div>
    <div className="col2">
      {trafego ? <div className="card"><div className="sec"><b>Verba semanal</b><button className="btn dark" onClick={() => setEd({ _novo: true, semana: segunda(hoje), _verba: true })}>+ Verba da semana</button></div>
        {!verbas.length ? <span className="mute">Nenhuma verba lançada.</span> : verbas.map((v) => <div key={v.semana} className="row"><div style={{ flex: 1 }}><b>Verba · semana de {dm(v.semana)}</b> · {brl(v.verba_planejada)} <span className={'tag ' + (v.pago ? 'ok' : 'r')}>{v.pago ? 'Pago' : 'Aberto'}</span><br /><span className="mute">{v.pago ? 'Pago ' + dm(v.pago_em) : v.qr_enviado ? 'QR enviado, aguardando' : 'QR não enviado'}</span></div>
          <button className="btn" onClick={() => setEd(v)}>Editar</button>{!v.pago && <button className="btn dark" onClick={() => q(sb().from('desempenho_semanal').update({ pago: true, pago_em: hoje, qr_enviado: true }).eq('cliente_id', id).eq('semana', v.semana)).then(d.recarregar)}>Marcar pago</button>}</div>)}</div> : <div />}
      <Crud tabela="estrategias" cliente_id={id} ordem="inicio" rotuloNovo="+ Estratégia" vazio="Nenhuma estratégia registrada." novo={() => ({ inicio: hoje, status: 'Testando' })}
        campos={[{ k: 'nome', l: 'Estratégia *', req: true, full: true }, { k: 'inicio', l: 'Início *', tipo: 'date', req: true }, { k: 'fim', l: 'Fim', tipo: 'date' }, { k: 'status', l: 'Status', tipo: 'select', req: true, op: ['Testando', 'Funcionou – escalar', 'Não funcionou', 'Pausada'] }, { k: 'o_que_foi_feito', l: 'O que foi feito', tipo: 'textarea' }, { k: 'resultado', l: 'Resultado', tipo: 'textarea' }]}
        linha={(e) => <span><b>{e.nome}</b> <span className="tag">{e.status}</span><br /><span className="mute">{dm(e.inicio)}{e.fim ? ' a ' + dm(e.fim) : ''} · {e.resultado || e.o_que_foi_feito || ''}</span></span>} /></div>
    {ed && <Formulario titulo={ed._novo ? 'Lançar semana' : 'Editar semana'} sub="Uma linha por semana: loja, anúncio e verba juntos. As campanhas da semana ficam logo abaixo." inicial={ed} fechar={() => setEd(null)}
      campos={[{ k: 'semana', l: 'Semana (segunda-feira) *', tipo: 'date', req: true }, { k: 'fat_cardapio', l: 'Faturamento via ' + (plataforma || 'cardápio'), tipo: 'number' }, { k: 'pedidos', l: 'Total de pedidos', tipo: 'number' },
        { k: 'investido', l: 'Investido no anúncio', tipo: 'number', ajuda: 'Vazio: soma as campanhas da semana (ou a verba paga).' }, { k: 'fat_anuncio', l: 'Faturamento gerado pelo anúncio', tipo: 'number', ajuda: 'Vazio: soma das campanhas.' },
        ...(trafego ? [{ k: 'verba_planejada', l: 'Verba da semana', tipo: 'number' }, { k: 'qr_enviado', l: 'QR enviado', tipo: 'check' }, { k: 'pago', l: 'Verba paga', tipo: 'check' }, { k: 'pago_em', l: 'Pago em', tipo: 'date' }] : []), { k: 'observacoes', l: 'Observações', tipo: 'textarea', full: true }]}
      salvar={async (v) => { await q(sb().from('desempenho_semanal').upsert({ ...v, semana: segunda(v.semana), cliente_id: id, origem: ed.origem || 'manual' }, { onConflict: 'cliente_id,semana' })); d.recarregar(); }}
      excluir={!ed._novo && (async () => { await q(sb().from('desempenho_semanal').delete().eq('cliente_id', id).eq('semana', ed.semana)); d.recarregar(); })} />}
  </div>);
}

function Contratacoes({ id }) {
  const d = useCarga((s) => tudo({ rows: q(s.from('contratacoes').select('*, produtos(nome,tipo), contratacao_valores(*)').eq('cliente_id', id).order('inicio', { ascending: false })), prod: q(s.from('produtos').select('*').eq('ativo', true).order('nome')) }), [id]);
  const [ed, setEd] = useState(null); const [msg, setMsg] = useState('');
  async function salvar(v) {
    const { promo_valor, promo_ate, ...r } = v; r.meses = Number(r.meses);
    let cid = ed.id;
    if (ed._novo) cid = (await q(sb().from('contratacoes').insert({ ...r, cliente_id: id }).select().single())).id; else await q(sb().from('contratacoes').update(r).eq('id', cid));
    await q(sb().from('contratacao_valores').delete().eq('contratacao_id', cid));
    if (promo_valor && promo_ate) await q(sb().from('contratacao_valores').insert({ contratacao_id: cid, valor: promo_valor, ate: promo_ate }));
    if (!ed._novo || (promo_valor && promo_ate)) await q(sb().rpc('gerar_parcelas_de', { cid }));
    d.recarregar();
  }
  return (<div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn dark" onClick={() => setEd({ _novo: true, inicio: hojeISO(), meses: '3', periodicidade: 'semanal', status: 'Ativa' })}>+ Contratação</button></div>
    {msg && <div className="aviso">{msg}</div>}
    <Estado {...d} vazio={d.rows && !d.rows.length && 'Nenhuma contratação.'}>
      {d.rows?.map((x) => <div key={x.id} className="row"><div style={{ flex: 1, minWidth: 0 }}><b>{x.produtos?.nome || x.descricao || 'Contratação'}</b> <span className="tag">{x.status}</span>
        <div className="mute">{dmy(x.inicio)} a {dmy(x.fim)} · {x.meses} meses · {x.periodicidade}{x.dia_cobranca != null ? ' às ' + DIAS[x.dia_cobranca].toLowerCase() + 's' : ''}{x.contratacao_valores?.map((cv) => ' · ' + brl(cv.valor) + ' até ' + dm(cv.ate)).join('')}</div></div>
        <b>{brl(x.valor)}/mês</b><button className="btn" onClick={async () => { const n = await q(sb().rpc('gerar_parcelas_de', { cid: x.id })); setMsg(n + ' parcelas em aberto geradas (as pagas ficaram).'); }}>Regerar parcelas</button>
        <button className="btn" onClick={() => setEd({ ...x, meses: String(x.meses), promo_valor: x.contratacao_valores?.[0]?.valor, promo_ate: x.contratacao_valores?.[0]?.ate })}>Editar</button></div>)}
    </Estado>
    {ed && <Formulario titulo={ed._novo ? 'Nova contratação' : 'Editar contratação'} sub="Ao salvar, as parcelas em aberto são regeradas." inicial={ed} fechar={() => setEd(null)} salvar={salvar}
      excluir={!ed._novo && (async () => { await q(sb().from('contratacoes').delete().eq('id', ed.id)); d.recarregar(); })}
      campos={[{ k: 'produto_id', l: 'Produto do catálogo', tipo: 'select', op: (d.prod || []).map((p) => [p.id, p.nome + (p.preco ? ' · ' + brl(p.preco) : '')]) }, { k: 'descricao', l: 'Descrição (se não for do catálogo)' },
        { k: 'valor', l: 'Valor mensal *', tipo: 'number', req: true }, { k: 'inicio', l: 'Início *', tipo: 'date', req: true }, { k: 'meses', l: 'Meses *', tipo: 'select', req: true, op: ['1', '3', '6', '12'] },
        { k: 'periodicidade', l: 'Cobrança *', tipo: 'select', req: true, op: [['semanal', 'Semanal (4 parcelas/mês)'], ['quinzenal', 'Quinzenal'], ['mensal', 'Mensal']] }, { k: 'dia_cobranca', l: 'Dia da cobrança', tipo: 'select', op: DIAS_OP, num: true },
        { k: 'status', l: 'Status', tipo: 'select', req: true, op: ['Ativa', 'Pausada', 'Encerrada'] }, { k: 'promo_valor', l: 'Valor promocional', tipo: 'number' }, { k: 'promo_ate', l: 'Promocional até', tipo: 'date' }]} />}
  </div>);
}

function Acessos({ id }) {
  const d = useCarga((s) => tudo({ a: q(s.from('clientes_acessos').select('*').eq('cliente_id', id).maybeSingle()) }), [id]);
  const [t, setT] = useState(null); const [ok, setOk] = useState('');
  return (<Estado {...d}><div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span className="mute">Só o Admin vê. Prefira convites a senhas.</span>
    <textarea rows={12} className="inp" style={{ fontFamily: 'monospace' }} value={t ?? d.a?.notas ?? ''} onChange={(e) => setT(e.target.value)} />
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-end' }}>{ok && <span className="mute">{ok}</span>}<button className="btn pri" onClick={() => q(sb().from('clientes_acessos').upsert({ cliente_id: id, notas: t ?? d.a?.notas ?? '', atualizado_em: new Date().toISOString() })).then(() => setOk('Salvo')).catch((e) => setOk(e.message))}>Salvar</button></div></div></Estado>);
}

function Equipe({ id, ps }) {
  const d = useCarga((s) => tudo({ m: q(s.from('cliente_membros').select('*').eq('cliente_id', id)) }), [id]);
  const tem = (u) => d.m?.some((x) => x.user_id === u);
  const alternar = async (u) => { if (tem(u)) await q(sb().from('cliente_membros').delete().eq('cliente_id', id).eq('user_id', u)); else await q(sb().from('cliente_membros').insert({ cliente_id: id, user_id: u })); d.recarregar(); };
  const equipe = ps.filter((p) => ['trafego', 'operacional'].includes(p.perfil));
  return (<Estado {...d}><div className="card"><span className="mute">Tráfego e Operacional só veem os clientes marcados aqui.</span>
    {!equipe.length && <Vazio>Nenhum usuário de Tráfego ou Operacional. Cadastre em Configurações → Usuários.</Vazio>}
    {equipe.map((p) => <div key={p.id} className="row"><button className={'check' + (tem(p.id) ? ' on' : '')} onClick={() => alternar(p.id)}>{tem(p.id) ? '✓' : ''}</button><span style={{ flex: 1 }}><b>{p.nome}</b> <span className="mute">{p.perfil}</span></span></div>)}</div></Estado>);
}

// Aba Agenda: próxima reunião de alinhamento / renovação + marcar
function AgendaCliente({ c, marcar }) {
  const id = c.id, hoje = hojeISO();
  const d = useCarga((s) => tudo({ ...consultasCarteira(s, hoje), cfg: config() }), [id]);
  const [novo, setNovo] = useState(marcar ? (marcar === 'renovacao' ? TIPO_RENOV : TIPO_ALINH) : null); const [ver, setVer] = useState(0);
  if (d.carregando || d.erro) return <Estado {...d} />;
  const so = { ...d, k_cls: (d.k_cls || []).filter((x) => x.id === id) }, cart = montarCarteira(so, d.cfg, hoje), i = cart.info[id] || {};
  const sugerida = proxPelaRegra(c, hoje), quando = (e) => e ? DIAS[dow(e.data)] + ', ' + dmy(e.data) + (e.hora ? ' às ' + e.hora.slice(0, 5) : '') : null;
  const inicial = novo && { tipo: novo, titulo: (novo === TIPO_RENOV ? 'Reunião de renovação · ' : 'Reunião de alinhamento · ') + c.nome, data: novo === TIPO_RENOV && i.fim ? (diff(i.fim, hoje) > 7 ? addDias(i.fim, -7) : hoje) : sugerida, hora: (c.alinhamento_hora || '10:00').slice(0, 5), duracao_min: 60 };
  return (<div className="col2"><div className="pilha">
    <div className="card"><div className="sec"><b>Reuniões mensais</b><button className="btn pri" onClick={() => setNovo(TIPO_ALINH)}>Marcar próxima reunião</button></div>
      <div className="row"><span className="mute" style={{ width: 170 }}>Próximo alinhamento</span>{i.prox ? <b>{quando(i.prox)}</b> : <span className="late">não marcada</span>}</div>
      <div className="row"><span className="mute" style={{ width: 170 }}>Regra do cliente</span><span>{(c.alinhamento_nth || 1)}ª {DIAS[c.alinhamento_dow ?? 3].toLowerCase()} do mês · {(c.alinhamento_hora || '10:00').slice(0, 5)} <span className="mute">(sugere {dm(sugerida)})</span></span></div>
      <div className="row"><span className="mute" style={{ width: 170 }}>Contrato até</span>{i.fim ? <span>{dmy(i.fim)} <span className={i.dias <= (Number(d.cfg.renovacao_dias) || 30) ? 'late' : 'mute'}>{i.dias < 0 ? 'venceu' : 'em ' + i.dias + ' dias'}</span></span> : <span className="mute">sem contrato ativo</span>}</div>
      <div className="row"><span className="mute" style={{ width: 170 }}>Reunião de renovação</span>{i.proxRenov ? <b>{quando(i.proxRenov)}</b> : <><span className="mute">não marcada</span><button className="btn" onClick={() => setNovo(TIPO_RENOV)}>Marcar renovação</button></>}</div></div>
    <div className="card"><div className="sec"><b>Alertas</b></div><ListaAlertas d={d} alertas={cart.alertas} nome={false} /></div>
    </div><div className="pilha" key={ver}><ProximosEventos id={id} /><Reunioes id={id} nome={c.nome} /></div>
    {novo && <Formulario titulo={novo === TIPO_RENOV ? 'Marcar reunião de renovação' : 'Marcar próxima reunião'} sub="Cria o evento na Agenda." inicial={inicial} fechar={() => setNovo(null)}
      campos={[{ k: 'tipo', l: 'Tipo *', tipo: 'select', req: true, op: [TIPO_ALINH, TIPO_RENOV] }, { k: 'titulo', l: 'Título *', req: true, full: true }, { k: 'data', l: 'Data *', tipo: 'date', req: true }, { k: 'hora', l: 'Hora', tipo: 'time' }, { k: 'duracao_min', l: 'Duração (min)', tipo: 'number' }, { k: 'descricao', l: 'Pauta', tipo: 'textarea' }]}
      salvar={async (v) => { await q(sb().from('eventos').insert({ ...v, cliente_id: id, responsavel: c.responsavel || null })); d.recarregar(); setVer((n) => n + 1); }} />}
  </div>);
}
