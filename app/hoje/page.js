'use client';
import { useState } from 'react';
import Link from 'next/link';
import { q, sb, useCarga, config } from '@/lib/db';
import { Estado, Barra, Vazio } from '@/components/ui';
import LeadItem from '@/components/LeadItem';
import { OnboardingHoje } from '@/components/Onboarding';
import { salvarTarefa } from '@/components/Equipe';
import { aberta, hojeISO, diaRuim, segunda, addDias, ciclo, CICLO_NOME, ATIVOS, expandir, dm, brl, diff, DIAS } from '@/lib/regras';

function Bloco({ c, data, itens, reg, recarregar, alvo }) {
  const [min, setMin] = useState(reg?.minutos ?? ''); const feitos = reg?.itens_feitos || []; const chave = c.id + '@' + data;
  const salvar = (patch) => q(sb().from('blocos_entrega').upsert({ chave, cliente_id: c.id, data, semana_ciclo: ciclo(data), itens_feitos: feitos, minutos: min === '' ? null : Number(min), ...patch })).then(recarregar).catch((e) => alert(e.message));
  const total = itens.reduce((s, i) => s + i.minutos, 0), ok = itens.filter((i) => feitos.includes(i.id)).length;
  return (<div className="card" style={{ borderLeft: `4px solid hsl(${c.cor_hue} 70% 50%)`, padding: '12px 14px' }}>
    <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}><Link href={'/clientes/ficha?id=' + c.id} className="b" style={{ flex: 1 }}>{c.nome}</Link>
      <span className="mute">{data === hojeISO() ? 'hoje' : DIAS[new Date(data + 'T12:00').getDay()] + ' ' + dm(data)} · {(c.horario_bloco_terca || '08:00').slice(0, 5)} · {CICLO_NOME[ciclo(data)]}</span></div>
    {itens.map((i) => { const on = feitos.includes(i.id); return <div key={i.id} className="row" style={{ padding: '5px 0' }}>
      <button className={'check' + (on ? ' on' : '')} onClick={() => salvar({ itens_feitos: on ? feitos.filter((x) => x !== i.id) : [...feitos, i.id] })}>{on ? '✓' : ''}</button>
      <span style={{ flex: 1, color: on ? 'var(--mute)' : undefined, textDecoration: on ? 'line-through' : 'none' }}>{i.titulo}</span><span className="mute">{i.minutos} min</span></div>; })}
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}><span className="mute b">{ok} de {itens.length}</span><Barra pct={itens.length ? ok / itens.length * 100 : 0} />
      <span className="mute">previsto {total} min · gasto</span><input className="inp" style={{ width: 70 }} inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} onBlur={() => salvar({})} />
      {Number(min) > alvo && <span className="late">estourou {Number(min) - alvo} min</span>}</div></div>);
}

export default function Hoje() {
  const hoje = hojeISO(), seg = segunda(hoje), dom = addDias(seg, 6);
  const d = useCarga(async (s, me) => {
    const cfg = await config();
    const r = await Promise.all([s.from('leads').select('*').order('proximo_followup', { nullsFirst: false }), s.from('lead_contatos').select('lead_id'),
      s.from('clientes').select('*').in('status', ATIVOS).order('nome'), s.from('v_cliente_frentes').select('*'), s.from('rotina_itens').select('*').eq('ativo', true).order('ordem'),
      s.from('blocos_entrega').select('*').gte('data', seg).lte('data', dom), s.from('eventos').select('*, clientes(nome,cor_hue)').eq('data', hoje), s.from('eventos').select('*').not('serie_id', 'is', null).eq('data_original', hoje),
      s.from('eventos_series').select('*, clientes(nome,cor_hue)'), s.from('v_parcelas').select('*, clientes(nome)').is('paga_em', null).lte('vencimento', addDias(hoje, cfg.parcela_aviso_dias || 2)).order('vencimento'),
      s.from('pendencias').select('*, clientes(nome)').is('resolvido_em', null).lt('prazo', hoje), s.from('criativos').select('*, clientes(nome)').eq('etapa', 'No ar'),
      s.from('verba_semanal').select('*').eq('semana', seg), s.from('v_desempenho_semanal').select('*').gte('semana', addDias(seg, -35)), s.from('alertas_vistos').select('chave'),
      s.from('pauta_dia').select('*').eq('data', hoje).maybeSingle(), s.from('tese_semana').select('*').eq('semana_inicio', seg).maybeSingle(),
      s.from('tarefas').select('*, clientes(nome), leads(delivery)').neq('status', 'Feita').lte('prazo', hoje).order('prazo'),
      s.from('contratacoes').select('*, clientes(nome)').eq('status', 'Ativa').lte('fim', addDias(hoje, cfg.renovacao_dias || 30))]);
    const erro = r.find((x) => x.error)?.error; if (erro) throw new Error(erro.message);
    const [leads, cont, cls, fr, rot, blocos, evs, exc, series, parc, pend, cri, verba, des, vistos, pauta, tese, tarefas, renov] = r.map((x) => x.data);
    return { cfg, leads, cont, cls, fr, rot, blocos, evs: expandir(series.filter((x) => !x.cliente_id || cls.some((c) => c.id === x.cliente_id)), [...evs, ...exc], hoje, hoje), parc, pend, cri, verba, des, vistos: new Set(vistos.map((v) => v.chave)), pauta, tese, tarefas, renov };
  }, []);
  if (d.carregando || d.erro) return <><h1 className="h1">Hoje</h1><Estado {...d} /></>;
  const { cfg, leads, cls } = d, frentes = (id) => d.fr.filter((f) => f.cliente_id === id).map((f) => f.frente);
  // Leads
  const comContato = new Set(d.cont.map((c) => c.lead_id)), ontem = addDias(hoje, -Math.ceil((cfg.novo_sem_contato_horas || 24) / 24));
  const novos = leads.filter((l) => l.etapa === 'Novo' && !comContato.has(l.id) && l.entrada <= ontem), ns = new Set(novos.map((l) => l.id));
  const fu = leads.filter((l) => aberta(l) && !ns.has(l.id) && l.proximo_followup && l.proximo_followup <= hoje);
  const paus = leads.filter((l) => l.etapa === 'Pausado' && l.retomar_em && l.retomar_em <= hoje);
  // Blocos da semana
  const blocos = cls.map((c) => { const data = addDias(seg, ((c.dia_bloco ?? 2) + 6) % 7), cy = ciclo(data), fs = frentes(c.id);
    const itens = d.rot.filter((i) => (i.semana_ciclo == null || i.semana_ciclo === cy) && (!i.frente || fs.includes(i.frente)));
    return { c, data, itens, reg: d.blocos.find((b) => b.chave === c.id + '@' + data) }; }).filter((b) => b.itens.length)
    .sort((a, b) => (a.data === hoje ? -1 : 0) - (b.data === hoje ? -1 : 0) || a.data.localeCompare(b.data));
  const blocosHoje = blocos.filter((b) => b.data === hoje), blocosPend = blocos.filter((b) => b.data < hoje && (b.reg?.itens_feitos?.length || 0) < b.itens.length);
  // Alertas
  const al = [];
  d.cri.forEach((x) => { const dias = x.subiu_em ? diff(hoje, x.subiu_em) : 0; if (dias > (cfg.criativo_max_dias || 21)) al.push({ k: 'criativo:' + x.id, c: x.cliente_id, t: x.clientes?.nome + ': criativo "' + x.nome + '" no ar há ' + dias + ' dias', h: '/conteudo?aba=criativos' }); });
  d.pend.forEach((x) => al.push({ k: 'pend:' + x.id + ':' + x.prazo, c: x.cliente_id, t: x.clientes?.nome + ': pendência atrasada · ' + x.descricao + ' (prazo ' + dm(x.prazo) + ')', h: '/clientes/ficha?id=' + x.cliente_id + '&aba=Pendências' }));
  cls.filter((c) => frentes(c.id).includes('trafego')).forEach((c) => { const v = d.verba.find((x) => x.cliente_id === c.id); if (!v || !v.pago) al.push({ k: 'verba:' + c.id + ':' + seg, c: c.id, t: c.nome + ': verba da semana ' + (v ? 'não paga' + (v.qr_enviado ? ' (QR enviado)' : '') : 'não lançada'), h: '/clientes/ficha?id=' + c.id + '&aba=Verba' }); });
  cls.forEach((c) => { const ws = d.des.filter((x) => x.cliente_id === c.id).sort((a, b) => b.semana.localeCompare(a.semana)); const ult = ws.find((x) => x.semana < seg), ant = ws.filter((x) => x.semana < (ult?.semana || '')).slice(0, 4);
    if (ult && ant.length >= 2) { const m = ant.reduce((s, x) => s + Number(x.fat), 0) / ant.length, q2 = (1 - Number(ult.fat) / m) * 100; if (q2 > (cfg.queda_fat_pct || 20)) al.push({ k: 'queda:' + c.id + ':' + ult.semana, c: c.id, t: c.nome + ': faturamento caiu ' + Math.round(q2) + '% na semana de ' + dm(ult.semana) + ' contra a média das anteriores', h: '/clientes/ficha?id=' + c.id + '&aba=Desempenho' }); } });
  d.renov.forEach((x) => al.push({ k: 'renov:' + x.id, c: x.cliente_id, t: x.clientes?.nome + ': contrato termina em ' + dm(x.fim) + ' — abrir renovação', h: '/clientes/ficha?id=' + x.cliente_id + '&aba=Contratações' }));
  const alertas = al.filter((a) => !d.vistos.has(a.k));
  const dispensar = (a) => q(sb().from('alertas_vistos').insert({ chave: a.k, cliente_id: a.c })).then(d.recarregar).catch((e) => alert(e.message));
  const Leads = ({ t, arr }) => { const [todos, setTodos] = useState(false); return (<section className="card"><div className="sec"><b>{t}</b><span className="mute">{arr.length}</span></div>
    {!arr.length && <Vazio>Nada por aqui.</Vazio>}{(todos ? arr : arr.slice(0, 6)).map((l) => <LeadItem key={l.id} l={l} />)}{arr.length > 6 && !todos && <button className="btn" onClick={() => setTodos(true)}>Ver todos ({arr.length})</button>}</section>); };
  const veLeads = ['admin', 'comercial'].includes(d.me?.perfil);
  return (<>
    <span className="mute b" style={{ textTransform: 'capitalize' }}>{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span><h1 className="h1">Hoje</h1>
    <div className="col2">
      <div className="pilha">
        <section className="card"><div className="sec"><b>Pauta do dia</b><span className="mute">escrita pelo Claude</span></div>
          {d.pauta ? <div className="texto">{d.pauta.texto}</div> : <Vazio>A pauta de hoje ainda não foi escrita.</Vazio>}</section>
        {(blocosHoje.length > 0 || blocosPend.length > 0) && <section className="pilha" style={{ gap: 8 }}><div className="sec"><b>Blocos de entrega</b><span className="mute">{blocosHoje.length} hoje{blocosPend.length ? ' · ' + blocosPend.length + ' atrasado(s) da semana' : ''}</span></div>
          {[...blocosHoje, ...blocosPend].map((b) => <Bloco key={b.c.id} {...b} alvo={cfg.bloco_minutos || 60} recarregar={d.recarregar} />)}</section>}
        {!blocosHoje.length && !blocosPend.length && <section className="card"><div className="sec"><b>Blocos de entrega</b></div><Vazio>{blocos.length ? 'Nenhum bloco hoje. Próximos: ' + blocos.filter((b) => b.data > hoje).map((b) => b.c.nome + ' (' + DIAS[new Date(b.data + 'T12:00').getDay()].slice(0, 3) + ')').join(', ') : 'Nenhum cliente ativo com rotina.'}</Vazio></section>}
        {veLeads && <>{diaRuim() && <div className="aviso">Dia ruim para abordar dono de delivery. Melhor de terça à noite a quinta.</div>}
          <Leads t="Follow-ups vencidos e de hoje" arr={fu} /><Leads t="Novos sem primeiro contato" arr={novos} />{paus.length > 0 && <Leads t="Pausados para retomar" arr={paus} />}</>}
      </div>
      <div className="pilha">
        <section className="card"><div className="sec"><b>Tese da semana</b><span className="mute">{dm(seg)} a {dm(dom)}</span></div>
          {d.tese ? <><div className="texto b">{d.tese.tese}</div>{d.tese.prioridades && <div className="texto" style={{ marginTop: 8 }}>{d.tese.prioridades}</div>}</> : <Vazio>A tese desta semana ainda não foi escrita.</Vazio>}
          <Link href="/semana" className="mute" style={{ display: 'block', marginTop: 8 }}>Decisões e notas da semana →</Link></section>
        <section className="card"><div className="sec"><b>Agenda de hoje</b><Link href="/calendario?v=dia" className="mute">abrir</Link></div>
          {!d.evs.length && <Vazio>Nada na agenda hoje.</Vazio>}
          {d.evs.map((e) => <div key={e.id} className="row"><span style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, background: `hsl(${e.clientes?.cor_hue ?? 220} 70% 50%)` }} /><b style={{ width: 44 }}>{e.hora?.slice(0, 5) || 'dia'}</b><div style={{ flex: 1 }}><div className="b">{e.titulo || e.tipo}</div><span className="mute">{e.clientes?.nome || e.tipo}</span></div></div>)}</section>
        {d.admin && <section className="card"><div className="sec"><b>Parcelas vencendo</b><span className="mute">{d.parc.length}</span></div>
          {!d.parc.length && <Vazio>Nenhuma parcela vencida ou vencendo.</Vazio>}
          {d.parc.map((p) => <div key={p.id} className="row"><div style={{ flex: 1 }}><Link href={'/clientes/ficha?id=' + p.cliente_id + '&aba=Parcelas'} className="b">{p.clientes?.nome}</Link><div className="mute">{dm(p.vencimento)} · {p.status}{p.dias_atraso ? ' há ' + p.dias_atraso + 'd' : ''}</div></div><b>{brl(p.valor)}</b>
            <button className="btn dark" onClick={() => q(sb().from('parcelas').update({ paga_em: hoje }).eq('id', p.id)).then(d.recarregar)}>Recebi</button></div>)}</section>}
        <section className="card"><div className="sec"><b>Alertas</b><span className="mute">{alertas.length}</span></div>
          {!alertas.length && <Vazio>Nenhum alerta aberto.</Vazio>}
          {alertas.map((a) => <div key={a.k} className="row"><Link href={a.h} style={{ flex: 1, minWidth: 0, textDecoration: 'none' }}>{a.t}</Link><button className="btn" onClick={() => dispensar(a)}>Visto</button></div>)}</section>
        <OnboardingHoje />
        <section className="card"><div className="sec"><b>Tarefas vencidas e de hoje</b><Link href="/tarefas" className="mute">todas</Link></div>
          {!d.tarefas.length && <Vazio>Nenhuma tarefa para hoje.</Vazio>}
          {d.tarefas.map((t) => <div key={t.id} className="row"><button className="check" onClick={() => salvarTarefa({ status: 'Feita' }, t.id).then(d.recarregar)} aria-label="Concluir" />
            <div style={{ flex: 1 }}><div className="b">{t.titulo}</div><span className="mute">{t.clientes?.nome || t.leads?.delivery || 'Interno'}</span></div><span className={t.prazo < hoje ? 'late' : 'mute'}>{dm(t.prazo)}</span></div>)}</section>
      </div></div></>);
}
