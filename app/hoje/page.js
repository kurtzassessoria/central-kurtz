'use client';
import { useState } from 'react';
import Link from 'next/link';
import { q, sb, useCarga, config, tudo, otimista } from '@/lib/db';
import { COLS_LEAD } from '@/lib/useDados';
import { consultasCarteira, montarCarteira } from '@/lib/alertas';
import { ListaAlertas } from '@/components/Alertas';
import { Pauta } from '@/components/Pauta';
import { Estado, Barra, Vazio, IcArq } from '@/components/ui';
import LeadItem from '@/components/LeadItem';
import { OnboardingHoje } from '@/components/Onboarding';
import { salvarTarefa } from '@/components/Equipe';
import { aberta, hojeISO, diaRuim, segunda, addDias, ciclo, CICLO_NOME, ATIVOS, expandir, dm, brl, diff, DIAS } from '@/lib/regras';

function Bloco({ c, data, itens, reg, recarregar, alvo, arquivar }) {
  const [min, setMin] = useState(reg?.minutos ?? ''); const [loc, setLoc] = useState(null); const feitos = loc || reg?.itens_feitos || []; const chave = c.id + '@' + data;
  const salvar = (patch) => { if (patch.itens_feitos) setLoc(patch.itens_feitos); return q(sb().from('blocos_entrega').upsert({ chave, cliente_id: c.id, data, semana_ciclo: ciclo(data), itens_feitos: feitos, minutos: min === '' ? null : Number(min), ...patch })).then(recarregar).catch((e) => { setLoc(null); alert(e.message); }); };
  const total = itens.reduce((s, i) => s + i.minutos, 0), ok = itens.filter((i) => feitos.includes(i.id)).length;
  return (<div className="card">
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span className="ponto" style={{ background: `hsl(${c.cor_hue} 70% 50%)` }} /><Link href={'/clientes/ficha?id=' + c.id} className="b" style={{ flex: 1 }}>{c.nome}</Link>
      <span className="mute">{data === hojeISO() ? 'hoje' : DIAS[new Date(data + 'T12:00').getDay()] + ' ' + dm(data)} · {(c.horario_bloco_terca || '08:00').slice(0, 5)} · {CICLO_NOME[ciclo(data)]}</span>{arquivar && <button className="btn ic" title="Arquivar" aria-label="Arquivar" onClick={arquivar}><IcArq /></button>}</div>
    {itens.map((i) => { const on = feitos.includes(i.id); return <div key={i.id} className="row" style={{ padding: '5px 0' }}>
      <button className={'check' + (on ? ' on' : '')} onClick={() => salvar({ itens_feitos: on ? feitos.filter((x) => x !== i.id) : [...feitos, i.id] })}>{on ? '✓' : ''}</button>
      <span style={{ flex: 1, color: on ? 'var(--mute)' : undefined, textDecoration: on ? 'line-through' : 'none' }}>{i.titulo}</span><span className="mute">{i.minutos} min</span></div>; })}
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}><span className="mute b">{ok} de {itens.length}</span><Barra pct={itens.length ? ok / itens.length * 100 : 0} />
      <span className="mute">previsto {total} min · gasto</span><input className="inp" style={{ width: 70 }} inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} onBlur={() => salvar({})} />
      {Number(min) > alvo && <span className="late">estourou {Number(min) - alvo} min</span>}</div></div>);
}

function GrafLeads({ leads, comContato, hoje }) {
  const s0 = segunda(hoje), ws = Array.from({ length: 8 }, (_, i) => addDias(s0, -7 * (8 - i)));
  const L = ws.map((w) => { const ls = leads.filter((l) => l.entrada && l.entrada >= w && l.entrada <= addDias(w, 6)); return { w, n: ls.length, sem: ls.filter((l) => !comContato.has(l.id)).length }; });
  const mx = Math.max(1, ...L.map((x) => x.n)), H = 150;
  return (<><span className="num2">{L[7].n} <span className="mute" style={{ fontWeight: 500 }}>na última semana · {L[7].sem} sem primeiro contato</span></span>
    <div style={{ height: H, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: 10, marginTop: 6 }}>{L.map((x, i) => { const hc = ((x.n - x.sem) / mx) * 100, ht = (x.sem / mx) * 100;
      return (<div key={x.w} title={dm(x.w) + ': ' + x.n + ' leads (' + x.sem + ' sem contato)'} style={{ flex: 1, maxWidth: 56, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
        {ht > 0.5 && <div style={{ height: ht + '%', border: '1.5px dashed #F5662F', borderBottom: 0, background: '#FFF1EA', borderRadius: '10px 10px 0 0' }} />}
        <div style={{ height: Math.max(1.5, hc) + '%', background: i === 7 ? '#16181D' : '#3A3D44', borderRadius: ht > 0.5 ? '0 0 10px 10px' : 10 }} /></div>); })}</div>
    <div style={{ display: 'flex', justifyContent: 'space-around', gap: 10 }}>{L.map((x) => <span key={x.w} style={{ flex: 1, maxWidth: 56, fontSize: 10, color: 'var(--mute)', textAlign: 'center' }}>{dm(x.w)}</span>)}</div></>);
}
function Arquivados({ itens, restaurar }) {
  const [ab, setAb] = useState(false); if (!itens.length) return null; const T = { lead: 'Lead', bloco: 'Bloco', tarefa: 'Tarefa', parcela: 'Parcela', evento: 'Agenda', onb: 'Onboarding' };
  return (<section className="card"><div className="sec"><b>Arquivados</b><span className="mute">{itens.length}</span><button className="btn" onClick={() => setAb(!ab)}>{ab ? 'Ocultar' : 'Ver'}</button></div>
    {ab && itens.map((v) => <div key={v.chave} className="row"><span className="tag">{T[v.chave.split(':')[0]]}</span><span style={{ flex: 1, minWidth: 0 }}>{v.nota || v.chave}</span><button className="btn" onClick={() => restaurar(v.chave)}>Restaurar</button></div>)}</section>);
}
const veLeadsF = (me) => ['admin', 'comercial'].includes(me?.perfil);
export default function Hoje() {
  const hoje = hojeISO(), seg = segunda(hoje), dom = addDias(seg, 6);
  const d = useCarga(async (s, me) => {
    const [cfg, k] = await Promise.all([config(), tudo(consultasCarteira(s, hoje))]);
    const r = await Promise.all([s.from('leads').select(COLS_LEAD).not('etapa', 'in', '("Fechado","Perdido")').order('proximo_followup', { nullsFirst: false }), s.from('lead_contatos').select('lead_id'),
      s.from('clientes').select('*').in('status', ATIVOS).order('nome'), s.from('v_cliente_frentes').select('*'), s.from('rotina_itens').select('*').eq('ativo', true).order('ordem'),
      s.from('blocos_entrega').select('*').gte('data', seg).lte('data', dom), s.from('eventos').select('*, clientes(nome,cor_hue)').eq('data', hoje), s.from('eventos').select('*').not('serie_id', 'is', null).eq('data_original', hoje),
      s.from('eventos_series').select('*, clientes(nome,cor_hue)'), s.from('v_parcelas').select('*, clientes(nome)').is('paga_em', null).lte('vencimento', addDias(hoje, cfg.parcela_aviso_dias || 2)).order('vencimento'),
      s.from('pendencias').select('*, clientes(nome)').is('resolvido_em', null).lt('prazo', hoje), s.from('criativos').select('*, clientes(nome)').eq('etapa', 'No ar'),
      s.from('desempenho_semanal').select('cliente_id,semana,verba_planejada,pago,qr_enviado').eq('semana', seg), s.from('v_desempenho_semanal').select('*').gte('semana', addDias(seg, -35)), s.from('alertas_vistos').select('chave,nota,em'),
      s.from('pauta_dia').select('*').eq('data', hoje).maybeSingle(), s.from('tese_semana').select('*').eq('semana_inicio', seg).maybeSingle(),
      s.from('tarefas').select('id,titulo,prazo,status,cliente_id,lead_id, clientes(nome), leads(delivery)').neq('status', 'Feita').lte('prazo', hoje).order('prazo')]);
    const erro = r.find((x) => x.error)?.error; if (erro) throw new Error(erro.message);
    const [leads, cont, cls, fr, rot, blocos, evs, exc, series, parc, pend, cri, verba, des, vistos, pauta, tese, tarefas] = r.map((x) => x.data);
    return { ...k, cfg, leads, cont, cls, fr, rot, blocos, evs: expandir(series.filter((x) => !x.cliente_id || cls.some((c) => c.id === x.cliente_id)), [...evs, ...exc], hoje, hoje), parc, pend, cri, verba, des, vistos, pauta, tese, tarefas };
  }, []);
  if (d.carregando || d.erro) return <><div className="ola"><h1>Hoje</h1></div><Estado {...d} /></>;
  const arq = new Set(d.vistos.map((v) => v.chave)), arquivar = (chave, cid, nota) => otimista(d, (x) => ({ vistos: [...x.vistos, { chave, nota }] }), q(sb().from('alertas_vistos').upsert({ chave, cliente_id: cid || null, nota })));
  const restaurar = (chave) => otimista(d, (x) => ({ vistos: x.vistos.filter((v) => v.chave !== chave) }), q(sb().from('alertas_vistos').delete().eq('chave', chave)));
  const { cfg, leads, cls } = d, frentes = (id) => d.fr.filter((f) => f.cliente_id === id).map((f) => f.frente);
  // Leads
  const comContato = new Set(d.cont.map((c) => c.lead_id)), ontem = addDias(hoje, -Math.ceil((cfg.novo_sem_contato_horas || 24) / 24));
  const novos = leads.filter((l) => l.etapa === 'Novo' && !comContato.has(l.id) && l.entrada <= ontem), ns = new Set(novos.map((l) => l.id));
  const fu = leads.filter((l) => aberta(l) && !ns.has(l.id) && l.proximo_followup && l.proximo_followup <= hoje && !arq.has('lead:' + l.id));
  const paus = leads.filter((l) => l.etapa === 'Pausado' && l.retomar_em && l.retomar_em <= hoje && !arq.has('lead:' + l.id)), novosV = novos.filter((l) => !arq.has('lead:' + l.id));
  // Blocos da semana
  const blocos = cls.map((c) => { const data = addDias(seg, ((c.dia_bloco ?? 2) + 6) % 7), cy = ciclo(data), fs = frentes(c.id);
    const itens = d.rot.filter((i) => (i.semana_ciclo == null || i.semana_ciclo === cy) && (!i.frente || fs.includes(i.frente)));
    return { c, data, itens, reg: d.blocos.find((b) => b.chave === c.id + '@' + data) }; }).filter((b) => b.itens.length && !arq.has('bloco:' + b.c.id + '@' + b.data))
    .sort((a, b) => (a.data === hoje ? -1 : 0) - (b.data === hoje ? -1 : 0) || a.data.localeCompare(b.data));
  const blocosHoje = blocos.filter((b) => b.data === hoje), blocosPend = blocos.filter((b) => b.data < hoje && (b.reg?.itens_feitos?.length || 0) < b.itens.length);
  // Alertas
  const al = [];
  d.cri.forEach((x) => { const dias = x.subiu_em ? diff(hoje, x.subiu_em) : 0; if (dias > (cfg.criativo_max_dias || 21)) al.push({ k: 'criativo:' + x.id, c: x.cliente_id, t: x.clientes?.nome + ': criativo "' + x.nome + '" no ar há ' + dias + ' dias', h: '/conteudo?aba=criativos' }); });
  d.pend.forEach((x) => al.push({ k: 'pend:' + x.id + ':' + x.prazo, c: x.cliente_id, t: x.clientes?.nome + ': pendência atrasada · ' + x.descricao + ' (prazo ' + dm(x.prazo) + ')', h: '/clientes/ficha?id=' + x.cliente_id + '&aba=Pendências' }));
  cls.filter((c) => frentes(c.id).includes('trafego')).forEach((c) => { const v = d.verba.find((x) => x.cliente_id === c.id); if (!v || v.verba_planejada == null || !v.pago) al.push({ k: 'verba:' + c.id + ':' + seg, c: c.id, t: c.nome + ': verba da semana ' + (v && v.verba_planejada != null ? 'não paga' + (v.qr_enviado ? ' (QR enviado)' : '') : 'não lançada'), h: '/clientes/ficha?id=' + c.id + '&aba=Campanhas' }); });
  cls.forEach((c) => { const ws = d.des.filter((x) => x.cliente_id === c.id).sort((a, b) => b.semana.localeCompare(a.semana)); const ult = ws.find((x) => x.semana < seg), ant = ws.filter((x) => x.semana < (ult?.semana || '')).slice(0, 4);
    if (ult && ant.length >= 2) { const m = ant.reduce((s, x) => s + Number(x.fat), 0) / ant.length, q2 = (1 - Number(ult.fat) / m) * 100; if (q2 > (cfg.queda_fat_pct || 20)) al.push({ k: 'queda:' + c.id + ':' + ult.semana, c: c.id, t: c.nome + ': faturamento caiu ' + Math.round(q2) + '% na semana de ' + dm(ult.semana) + ' contra a média das anteriores', h: '/clientes/ficha?id=' + c.id + '&aba=Desempenho' }); } });
  const vistos = new Set(d.vistos.map((v) => v.chave)), alertas = al.filter((a) => !vistos.has(a.k));
  const dispensar = (a) => otimista(d, (x) => ({ vistos: [...x.vistos, { chave: a.k }] }), q(sb().from('alertas_vistos').insert({ chave: a.k, cliente_id: a.c })));
  const carteira = montarCarteira(d, cfg, hoje);
  const tarefas = d.tarefas.filter((t) => !arq.has('tarefa:' + t.id)), parcelas = d.parc.filter((p) => !arq.has('parcela:' + p.id)), evs = d.evs.filter((e) => !arq.has('evento:' + (e.id || e.serie_id) + '@' + hoje));
  const nFu = veLeadsF(d.me) ? fu.length : 0, nTar = tarefas.length, nBl = blocosHoje.length + blocosPend.length, total = nFu + nTar + nBl + carteira.alertas.length;
  const hora = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' })), saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const Leads = ({ t, arr }) => { const [todos, setTodos] = useState(false); return (<section className="card"><div className="sec"><b>{t}</b><span className="mute">{arr.length}</span></div>
    {!arr.length && <Vazio>Nada por aqui.</Vazio>}{(todos ? arr : arr.slice(0, 6)).map((l) => <LeadItem key={l.id} l={l} arquivar={() => arquivar('lead:' + l.id, null, l.delivery)} />)}{arr.length > 6 && !todos && <button className="btn" onClick={() => setTodos(true)}>Ver todos ({arr.length})</button>}</section>); };
  const veLeads = veLeadsF(d.me);
  return (<>
    <div className="ola"><h1>{saud}, {(d.me?.nome || '').split(' ')[0]}</h1><span style={{ textTransform: 'capitalize' }}>{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · {CICLO_NOME[ciclo(hoje)]}</span></div>
    <div className="dash">
      <section className="destaque"><span className="rot">Para resolver hoje</span><span className="num">{total}</span>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,.85)' }}>{CICLO_NOME[ciclo(hoje)]}</span><div className="itens" style={{ marginTop: 'auto' }}>{nBl > 0 && <span>{nBl} bloco(s) de entrega</span>}{nTar > 0 && <span>{nTar} tarefa(s)</span>}{nFu > 0 && <span>{nFu} lead(s) para contatar</span>}{carteira.alertas.length > 0 && <span>{carteira.alertas.length} alerta(s) de carteira</span>}{!total && <span>Tudo em dia.</span>}</div></section>
      <div className="k4">
        <section className="card"><span className="rot">Follow-ups de hoje</span><span className="num2">{veLeads ? fu.length : '—'}</span><span className="mute">{veLeads ? novosV.length + ' novos sem contato' : 'perfil sem leads'}</span></section>
        <section className="card"><span className="rot">Tarefas vencendo</span><span className="num2">{nTar}</span><span className="mute">{tarefas.filter((t) => t.prazo < hoje).length} atrasadas</span></section>
        <section className="card"><span className="rot">Blocos de entrega</span><span className="num2">{nBl}</span><Barra pct={blocos.length ? (blocos.filter((b) => (b.reg?.itens_feitos?.length || 0) >= b.itens.length).length / blocos.length) * 100 : 0} /><span className="mute">{blocos.length} na semana</span></section>
        <section className="card"><span className="rot">Agenda de hoje</span><span className="num2">{evs.length}</span><span className="mute">{evs[0] ? 'próximo ' + (evs[0].hora || '').slice(0, 5) + ' ' + (evs[0].titulo || evs[0].tipo) : 'livre'}</span></section>
      </div>
      {veLeads && <section className="card graf"><div className="sec"><span className="rot" style={{ flex: 1 }}>Leads que entraram · 8 semanas</span><span className="legenda"><i style={{ background: '#16181D' }} />contatados <i className="tr" />sem primeiro contato</span></div><GrafLeads leads={leads} comContato={comContato} hoje={hoje} /></section>}
    </div>
    <div className="col2">
      <div className="pilha">
        
        {d.pauta ? <Pauta texto={d.pauta.texto} salvar={d.admin ? (texto) => q(sb().from('pauta_dia').upsert({ data: hoje, texto, atualizado_em: new Date().toISOString() })) : null} /> : <section className="card"><div className="sec"><b>Pauta do dia</b></div><Vazio>A pauta de hoje ainda não foi escrita.</Vazio></section>}
        {(blocosHoje.length > 0 || blocosPend.length > 0) && <section className="pilha" style={{ gap: 8 }}><div className="sec"><b>Blocos de entrega</b><span className="mute">{blocosHoje.length} hoje{blocosPend.length ? ' · ' + blocosPend.length + ' atrasado(s) da semana' : ''}</span></div>
          {[...blocosHoje, ...blocosPend].map((b) => <Bloco key={b.c.id} {...b} alvo={cfg.bloco_minutos || 60} recarregar={d.recarregar} arquivar={() => arquivar('bloco:' + b.c.id + '@' + b.data, b.c.id, 'Bloco · ' + b.c.nome)} />)}</section>}
        {!blocosHoje.length && !blocosPend.length && <section className="card"><div className="sec"><b>Blocos de entrega</b></div><Vazio>{blocos.length ? 'Nenhum bloco hoje. Próximos: ' + blocos.filter((b) => b.data > hoje).map((b) => b.c.nome + ' (' + DIAS[new Date(b.data + 'T12:00').getDay()].slice(0, 3) + ')').join(', ') : 'Nenhum cliente ativo com rotina.'}</Vazio></section>}
        {veLeads && <>{diaRuim() && <div className="aviso">Dia ruim para abordar dono de delivery. Melhor de terça à noite a quinta.</div>}
          <Leads t="Follow-ups vencidos e de hoje" arr={fu} /><Leads t="Novos sem primeiro contato" arr={novosV} />{paus.length > 0 && <Leads t="Pausados para retomar" arr={paus} />}</>}
      </div>
      <div className="pilha">
        {d.tese ? <Pauta chave="tese" titulo="Tese da semana" sub={dm(seg) + ' a ' + dm(dom)} texto={d.tese.tese + (d.tese.prioridades ? '\n\n## Prioridades\n' + d.tese.prioridades : '')}
          salvar={d.admin ? (texto) => { const [t, ...r] = texto.split('\n\n## Prioridades\n'); return q(sb().from('tese_semana').upsert({ semana_inicio: seg, tese: t, prioridades: r.join('') || null, atualizado_em: new Date().toISOString() })); } : null}
          acoes={<Link href="/semana" className="mute">Semana →</Link>} /> : <section className="card"><div className="sec"><b>Tese da semana</b><span className="mute">{dm(seg)} a {dm(dom)}</span></div><Vazio>A tese desta semana ainda não foi escrita.</Vazio><Link href="/semana" className="mute" style={{ display: 'block', marginTop: 8 }}>Decisões e notas da semana →</Link></section>}
        <section className="card"><div className="sec"><b>Agenda de hoje</b><Link href="/calendario?v=dia" className="mute">abrir</Link></div>
          {!evs.length && <Vazio>Nada na agenda hoje.</Vazio>}
          {evs.map((e) => <div key={e.id || e.serie_id} className="row"><span style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, background: `hsl(${e.clientes?.cor_hue ?? 220} 70% 50%)` }} /><b style={{ width: 44 }}>{e.hora?.slice(0, 5) || 'dia'}</b><div style={{ flex: 1 }}><div className="b">{e.titulo || e.tipo}</div><span className="mute">{e.clientes?.nome || e.tipo}</span></div><button className="btn ic" title="Arquivar" aria-label="Arquivar" onClick={() => arquivar('evento:' + (e.id || e.serie_id) + '@' + hoje, e.cliente_id, e.titulo || e.tipo)}><IcArq /></button></div>)}</section>
        {d.admin && <section className="card"><div className="sec"><b>Parcelas vencendo</b><span className="mute">{parcelas.length}</span></div>
          {!parcelas.length && <Vazio>Nenhuma parcela vencida ou vencendo.</Vazio>}
          {parcelas.map((p) => <div key={p.id} className="row"><div style={{ flex: 1 }}><Link href={'/clientes/ficha?id=' + p.cliente_id + '&aba=Parcelas'} className="b">{p.clientes?.nome}</Link><div className="mute">{dm(p.vencimento)} · {p.status}{p.dias_atraso ? ' há ' + p.dias_atraso + 'd' : ''}</div></div><b>{brl(p.valor)}</b>
            <button className="btn dark" onClick={() => otimista(d, (x) => ({ parc: x.parc.filter((y) => y.id !== p.id), k_parc: (x.k_parc || []).filter((y) => y.id !== p.id) }), q(sb().from('parcelas').update({ paga_em: hoje }).eq('id', p.id)))}>Recebi</button><button className="btn ic" title="Arquivar" aria-label="Arquivar" onClick={() => arquivar('parcela:' + p.id, p.cliente_id, 'Parcela · ' + (p.clientes?.nome || ''))}><IcArq /></button></div>)}</section>}
        <section className="card"><div className="sec"><b>Carteira</b><span className="mute">{carteira.alertas.length}</span>{d.admin && <Link href="/financeiro" className="mute">receita</Link>}</div><ListaAlertas d={d} alertas={carteira.alertas} /></section>
        <section className="card"><div className="sec"><b>Alertas de operação</b><span className="mute">{alertas.length}</span></div>
          {!alertas.length && <Vazio>Nenhum alerta aberto.</Vazio>}
          {alertas.map((a) => <div key={a.k} className="row"><Link href={a.h} style={{ flex: 1, minWidth: 0, textDecoration: 'none' }}>{a.t}</Link><button className="btn ic" title="Dispensar" onClick={() => dispensar(a)}>✕</button></div>)}</section>
        <OnboardingHoje arq={arq} arquivar={arquivar} />
        <section className="card"><div className="sec"><b>Tarefas vencidas e de hoje</b><Link href="/tarefas" className="mute">todas</Link></div>
          {!tarefas.length && <Vazio>Nenhuma tarefa para hoje.</Vazio>}
          {tarefas.map((t) => <div key={t.id} className="row"><button className="check" onClick={() => otimista(d, (x) => ({ tarefas: x.tarefas.filter((y) => y.id !== t.id) }), salvarTarefa({ status: 'Feita' }, t.id))} aria-label="Concluir" />
            <div style={{ flex: 1 }}><div className="b">{t.titulo}</div><span className="mute">{t.clientes?.nome || t.leads?.delivery || 'Interno'}</span></div><span className={t.prazo < hoje ? 'late' : 'mute'}>{dm(t.prazo)}</span><button className="btn ic" title="Arquivar" aria-label="Arquivar" onClick={() => arquivar('tarefa:' + t.id, t.cliente_id, t.titulo)}><IcArq /></button></div>)}</section>
        <Arquivados itens={d.vistos.filter((v) => /^(lead|bloco|tarefa|parcela|evento|onb):/.test(v.chave))} restaurar={restaurar} />
      </div></div></>);
}
