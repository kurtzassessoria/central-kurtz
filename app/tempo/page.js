'use client';
import { useEffect, useState } from 'react';
import { q, sb, useCarga, tudo, todas, config, limparConfig } from '@/lib/db';
import { Abas, Barra, Estado, Formulario, Vazio } from '@/components/ui';
import { hojeISO, addDias, segunda, dm, dmy, brl, corCliente, DIAS } from '@/lib/regras';
import { TEMPO_TIPOS, PROJETOS_PADRAO, tipoNome, ehFoco, grupoDe, diaDe, horaDe, hFrac, seg as dur, hm, hms, paraLocal, deLocal, soma } from '@/lib/tempo';

// Controle de tempo: cada sessão fica ligada a um tipo de trabalho e a um cliente ou projeto. Colaborador vê só o seu; o Admin vê o time todo.
const H0 = 6, H1 = 23;
export default function Tempo() {
  const hoje = hojeISO(); const [aba, setAba] = useState('hoje'); const [dia, setDia] = useState(hoje); const [sem, setSem] = useState(segunda(hoje));
  const [pessoa, setPessoa] = useState('eu'); const [agora, setAgora] = useState(Date.now()); const [ed, setEd] = useState(null); const [metas, setMetas] = useState(false);
  const [f, setF] = useState({ tipo: 'entrega', cliente_id: '', projeto: '', atividade: '' }); const [msg, setMsg] = useState('');
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { const p = new URLSearchParams(window.location.search); if (p.get('cliente')) setF((x) => ({ ...x, cliente_id: p.get('cliente') })); }, []);
  const ref = [dia, sem].sort()[0]; const desde = ref < addDias(hoje, -40) ? ref : addDias(hoje, -40);
  const d = useCarga(async (s, me) => tudo({
    ss: todas(() => s.from('tempo_sessoes').select('*').gte('inicio', desde + 'T00:00:00-03:00').order('inicio')),
    cls: q(s.from('clientes').select('id,nome,status,cor_hue').order('nome')), ps: q(s.from('profiles').select('id,nome').eq('ativo', true)), cfg: config(),
    mrr: me?.perfil === 'admin' ? q(s.from('v_cliente_mrr').select('*')) : Promise.resolve([]) }), [desde]);
  if (d.carregando || d.erro) return <><div className="topo"><h1 className="h1">Tempo</h1></div><Estado {...d} /></>;
  const meu = d.me.id, nomeP = (id) => d.ps.find((p) => p.id === id)?.nome || '—', cli = (id) => d.cls.find((c) => c.id === id);
  const metaDia = Number(d.cfg.tempo_meta_dia) || 8, metaSem = Number(d.cfg.tempo_meta_semana) || 40;
  const minhas = d.ss.filter((s) => s.usuario === meu), rodando = minhas.find((s) => !s.fim);
  const base = aba === 'semana' && d.admin ? (pessoa === 'todos' ? d.ss : d.ss.filter((s) => s.usuario === (pessoa === 'eu' ? meu : pessoa))) : minhas;
  const ativos = d.cls.filter((c) => !['Encerrado'].includes(c.status));
  const projetos = [...new Set([...PROJETOS_PADRAO, ...d.ss.map((s) => s.projeto).filter(Boolean)])];
  const recarregar = () => { setMsg(''); d.recarregar(); };
  const agoraISO = () => new Date().toISOString();
  async function parar(s) { await q(sb().from('tempo_sessoes').update({ fim: agoraISO() }).eq('id', s.id)); recarregar(); }
  async function iniciar(v = f) {
    const grupoCli = ['entrega', 'relatorio', 'trafego', 'conteudo', 'reuniao'].includes(v.tipo);
    if (grupoCli && !v.cliente_id && !v.projeto) return setMsg('Escolha o cliente (ou um projeto) para este tipo de trabalho.');
    try { if (rodando) await q(sb().from('tempo_sessoes').update({ fim: agoraISO() }).eq('id', rodando.id));
      await q(sb().from('tempo_sessoes').insert({ tipo: v.tipo, cliente_id: v.cliente_id || null, lead_id: v.lead_id || null, projeto: v.projeto || null, atividade: v.atividade || null, inicio: agoraISO() })); setF({ ...v, atividade: '' }); recarregar();
    } catch (e) { setMsg(e.message); }
  }
  const ultima = [...minhas].reverse().find((s) => s.fim);
  const alvoTxt = (s) => (s.cliente_id ? cli(s.cliente_id)?.nome : s.projeto) || (s.lead_id ? 'Lead' : '—');
  const cor = (s) => (s.cliente_id ? corCliente(cli(s.cliente_id)?.cor_hue) : 'var(--accent)');

  // números
  const doDia = (arr, iso) => arr.filter((s) => diaDe(s.inicio) === iso);
  const ini = (iso) => segunda(iso), fimSem = addDias(sem, 6), mes = hoje.slice(0, 7);
  const noIntervalo = (arr, a, b) => arr.filter((s) => { const x = diaDe(s.inicio); return x >= a && x <= b; });
  const focoDia = soma(doDia(minhas, hoje), (s) => ehFoco(s.tipo)) + 0, totSemAtual = soma(noIntervalo(minhas, ini(hoje), addDias(ini(hoje), 6)));
  const totMes = soma(minhas, (s) => diaDe(s.inicio).startsWith(mes));
  let uteis = 0; for (let i = 1; i <= +hoje.slice(8); i++) { const w = new Date(mes + '-' + String(i).padStart(2, '0') + 'T12:00').getDay(); if (w > 0 && w < 6) uteis++; }
  const emFocoSem = soma(noIntervalo(minhas, ini(hoje), addDias(ini(hoje), 6)), (s) => ehFoco(s.tipo));

  const campos = (s) => [
    { k: 'tipo', l: 'Tipo de trabalho *', tipo: 'select', req: true, op: TEMPO_TIPOS.map((t) => [t[0], t[1]]) },
    { k: 'cliente_id', l: 'Cliente', tipo: 'select', op: ativos.map((c) => [c.id, c.nome]) }, { k: 'projeto', l: 'Projeto interno (se não for de cliente)' }, { k: 'atividade', l: 'Atividade', full: true },
    { k: 'inicio', l: 'Início *', tipo: 'datetime-local', req: true }, { k: 'fim', l: 'Fim *', tipo: 'datetime-local', req: true }];
  const salvarSessao = (id) => (v) => {
    const a = deLocal(v.inicio), b = deLocal(v.fim); if (b <= a) throw new Error('O fim precisa ser depois do início.');
    const row = { tipo: v.tipo, cliente_id: v.cliente_id || null, projeto: v.projeto || null, atividade: v.atividade || null, inicio: a, fim: b };
    return q(id ? sb().from('tempo_sessoes').update(row).eq('id', id) : sb().from('tempo_sessoes').insert(row)).then(recarregar);
  };

  // ---------- HOJE ----------
  const sd = doDia(minhas, dia);
  const Timer = () => rodando ? (<section className="destaque" style={{ minHeight: 0 }}><span className="rot">Em andamento · {tipoNome(rodando.tipo)}</span>
    <span className="num" style={{ fontVariantNumeric: 'tabular-nums' }}>{hms(dur(rodando, agora))}</span>
    <div className="itens"><span>{alvoTxt(rodando)}</span>{rodando.atividade && <span>{rodando.atividade}</span>}<span>desde {horaDe(rodando.inicio)}</span>{dur(rodando, agora) > 14 * 3600 && <span>⚠ timer há mais de 14h: esqueceu ligado?</span>}</div>
    <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}><button className="btn" onClick={() => parar(rodando)}>Pausar</button><button className="btn" style={{ background: '#fff', color: 'var(--accent)' }} onClick={() => parar(rodando)}>Finalizar</button></div></section>)
    : (<section className="card"><div className="sec"><b>Iniciar tempo</b>{ultima && <button className="btn" onClick={() => iniciar({ tipo: ultima.tipo, cliente_id: ultima.cliente_id, projeto: ultima.projeto, atividade: ultima.atividade })}>↻ Retomar: {alvoTxt(ultima)}</button>}</div>
      <div className="fgrid"><label className="field">Tipo de trabalho<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{TEMPO_TIPOS.map((t) => <option key={t[0]} value={t[0]}>{t[1]}</option>)}</select></label>
        <label className="field">Cliente<select value={f.cliente_id} onChange={(e) => setF({ ...f, cliente_id: e.target.value, projeto: e.target.value ? '' : f.projeto })}><option value="">— sem cliente —</option>{ativos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label className="field">Projeto interno<input list="tp-proj" value={f.projeto} disabled={!!f.cliente_id} placeholder="Central Kurtz, Balleinha…" onChange={(e) => setF({ ...f, projeto: e.target.value })} /><datalist id="tp-proj">{projetos.map((p) => <option key={p} value={p} />)}</datalist></label>
        <label className="field">Atividade (opcional)<input value={f.atividade} placeholder="Ex.: Relatório semanal, 10 abordagens" onChange={(e) => setF({ ...f, atividade: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && iniciar()} /></label></div>
      {msg && <div className="err" style={{ marginTop: 10 }}>{msg}</div>}
      <div style={{ marginTop: 12 }}><button className="btn pri novo" onClick={() => iniciar()}>▶ Iniciar</button></div></section>);
  const Linha = () => {
    const pos = (iso) => Math.min(100, Math.max(0, (hFrac(iso) - H0) / (H1 - H0) * 100));
    return (<div><div style={{ position: 'relative', height: 44, background: '#fff', borderRadius: 14, overflow: 'hidden', boxShadow: 'var(--sombra)' }}>
      {Array.from({ length: H1 - H0 + 1 }, (_, i) => <i key={i} style={{ position: 'absolute', left: (i / (H1 - H0) * 100) + '%', top: 0, bottom: 0, width: 1, background: i % 3 === 0 ? '#DFE1E5' : '#F1F2F4' }} />)}
      {sd.map((s) => { const a = pos(s.inicio), b = s.fim ? pos(s.fim) : dia === hoje ? Math.min(100, Math.max(0, (hFrac(new Date(agora).toISOString())) - H0) / (H1 - H0) * 100) : a; return <i key={s.id} title={alvoTxt(s) + ' · ' + tipoNome(s.tipo)} style={{ position: 'absolute', top: 6, bottom: 6, left: a + '%', width: Math.max(.4, b - a) + '%', background: cor(s), borderRadius: 8 }} />; })}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>{[6, 9, 12, 15, 18, 21].map((h) => <span key={h} className="mute">{String(h).padStart(2, '0')}h</span>)}<span className="mute">23h</span></div></div>);
  };
  const Hoje = () => (<>
    <div className="pilha" style={{ marginBottom: 16 }}>{Timer()}</div>
    <div className="kpis" style={{ marginBottom: 16, gridTemplateColumns: 'repeat(4,minmax(0,1fr))' }}>
      <div className="card"><span className="rot">Foco hoje</span><span className="num2">{hm(focoDia)}</span><Barra pct={focoDia / 3600 / metaDia * 100} /><span className="mute">meta {metaDia}h · total {hm(soma(doDia(minhas, hoje)))}</span></div>
      <div className="card"><span className="rot">Semana</span><span className="num2">{hm(totSemAtual)}</span><Barra pct={totSemAtual / 3600 / metaSem * 100} /><span className="mute">meta {metaSem}h · foco {hm(emFocoSem)}</span></div>
      <div className="card"><span className="rot">Mês</span><span className="num2">{hm(totMes)}</span><span className="mute">{uteis} dias úteis até hoje</span></div>
      <div className="card"><span className="rot">Média por dia útil</span><span className="num2">{uteis ? hm(totMes / uteis) : '—'}</span><span className="mute">no mês corrente</span></div></div>
    <div className="topo"><button className="btn" onClick={() => setDia(addDias(dia, -1))}>←</button><b style={{ fontSize: 16 }}>{dia === hoje ? 'Hoje' : DIAS[new Date(dia + 'T12:00').getDay()]} · {dmy(dia)}</b><button className="btn" onClick={() => setDia(addDias(dia, 1))}>→</button>
      {dia !== hoje && <button className="btn" onClick={() => setDia(hoje)}>Hoje</button>}<span style={{ flex: 1 }} /><span className="mute">{hm(soma(sd))} no dia · {hm(soma(sd, (s) => ehFoco(s.tipo)))} em foco</span>
      <button className="btn" onClick={() => setEd({ tipo: 'entrega', inicio: paraLocal(new Date(Date.now() - 3600e3).toISOString()), fim: paraLocal(agoraISO()), _novo: true })}>+ Registro manual</button></div>
    {Linha()}
    <section className="card" style={{ marginTop: 14 }}>{!sd.length && <Vazio>Nenhuma sessão neste dia.</Vazio>}
      {[...sd].reverse().map((s) => <div key={s.id} className="row"><span className="mute" style={{ width: 104 }}>{horaDe(s.inicio)}–{s.fim ? horaDe(s.fim) : 'agora'}</span><span className="ponto" style={{ background: cor(s) }} />
        <div style={{ flex: 1, minWidth: 0 }}><b>{alvoTxt(s)}</b> <span className="tag">{tipoNome(s.tipo)}</span>{s.atividade && <div className="mute">{s.atividade}</div>}</div>
        <b>{hm(dur(s, agora))}</b>{s.fim ? <button className="btn" onClick={() => setEd({ ...s, inicio: paraLocal(s.inicio), fim: paraLocal(s.fim) })}>Editar</button> : <button className="btn" onClick={() => parar(s)}>Parar</button>}</div>)}</section></>);

  // ---------- REVISÃO DA SEMANA ----------
  const Revisao = () => {
    const ss = noIntervalo(base, sem, fimSem), tot = soma(ss), foco = soma(ss, (s) => ehFoco(s.tipo));
    const grupos = ['Clientes', 'Prospecção', 'Estrutura'].map((g) => [g, soma(ss, (s) => grupoDe(s) === g)]);
    const dias = Array.from({ length: 7 }, (_, i) => { const iso = addDias(sem, i); return [iso, soma(doDia(ss, iso))]; });
    const porCli = d.cls.map((c) => { const sc = ss.filter((s) => s.cliente_id === c.id), mesAll = base.filter((s) => s.cliente_id === c.id && diaDe(s.inicio).startsWith(sem.slice(0, 7))); const mrr = Number(d.mrr.find((m) => m.cliente_id === c.id)?.mrr) || 0, hmes = soma(mesAll) / 3600;
      return { c, sem: soma(sc), mes: soma(mesAll), mrr, rh: mrr && hmes >= 1 ? mrr / hmes : null }; }).filter((x) => x.sem || x.mes).sort((a, b) => b.sem - a.sem);
    const porTipo = TEMPO_TIPOS.map((t) => [t[1], soma(ss, (s) => s.tipo === t[0])]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
    const porProj = [...new Set(ss.filter((s) => !s.cliente_id && s.projeto).map((s) => s.projeto))].map((p) => [p, soma(ss, (s) => !s.cliente_id && s.projeto === p)]).sort((a, b) => b[1] - a[1]);
    const pct = (x) => (tot ? Math.round(x / tot * 100) : 0), mediaRH = (() => { const v = porCli.filter((x) => x.rh); return v.length ? v.reduce((t, x) => t + x.rh, 0) / v.length : 0; })();
    const dPesado = [...dias].sort((a, b) => b[1] - a[1])[0];
    const linhas = [];
    if (tot) {
      linhas.push(`${hm(tot)} registradas (${hm(foco)} em foco) — ${Math.round(tot / 3600 / metaSem * 100)}% da meta de ${metaSem}h.`);
      grupos.forEach(([g, v]) => v && linhas.push(`${g}: ${hm(v)} (${pct(v)}%).`));
      if (porCli[0]?.sem) linhas.push(`Cliente que mais consumiu: ${porCli[0].c.nome} — ${hm(porCli[0].sem)} (${pct(porCli[0].sem)}% do tempo)${porCli[0].rh ? ', rendendo ' + brl(Math.round(porCli[0].rh)) + '/h no mês' : ''}.`);
      const caro = porCli.filter((x) => x.rh).sort((a, b) => a.rh - b.rh)[0]; if (caro && porCli.filter((x) => x.rh).length > 1) linhas.push(`Menor R$/hora no mês: ${caro.c.nome} (${brl(Math.round(caro.rh))}/h).`);
      if (pct(grupos[2][1]) > 30) linhas.push(`Atenção: ${pct(grupos[2][1])}% do tempo foi em estrutura, não em cliente nem prospecção.`);
      if (!grupos[1][1]) linhas.push('Nenhuma hora de prospecção registrada nesta semana.');
      if (dPesado[1]) linhas.push(`Dia mais pesado: ${DIAS[new Date(dPesado[0] + 'T12:00').getDay()]} (${hm(dPesado[1])}).`);
    }
    const texto = '# Tempo da semana ' + dm(sem) + ' a ' + dm(fimSem) + '\n' + linhas.map((l) => '- ' + l).join('\n');
    async function paraNotas() { try { const a = await q(sb().from('notas_semana').select('texto').eq('semana_inicio', sem).maybeSingle()); const ant = (a?.texto || '').replace(/\n*# Tempo da semana[\s\S]*$/, '');
      await q(sb().from('notas_semana').upsert({ semana_inicio: sem, texto: (ant ? ant + '\n\n' : '') + texto, atualizado_em: agoraISO() })); setMsg('Resumo enviado para as Notas da semana.'); } catch (e) { setMsg(e.message); } }
    const Bar = ({ v, max, c }) => <div style={{ height: 8, background: '#EDEEF0', borderRadius: 4, overflow: 'hidden', flex: 1 }}><div style={{ height: '100%', width: Math.min(100, v / (max || 1) * 100) + '%', background: c || 'var(--accent)' }} /></div>;
    return (<>
      <div className="topo"><button className="btn" onClick={() => setSem(addDias(sem, -7))}>←</button><b style={{ fontSize: 16 }}>Semana de {dm(sem)} a {dm(fimSem)}</b><button className="btn" onClick={() => setSem(addDias(sem, 7))}>→</button><button className="btn" onClick={() => setSem(segunda(hoje))}>Esta semana</button><span style={{ flex: 1 }} />
        {d.admin && <select className="btn" value={pessoa} onChange={(e) => setPessoa(e.target.value)}><option value="eu">Só eu</option><option value="todos">Time todo</option>{d.ps.filter((p) => p.id !== meu).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>}
        <button className="btn" onClick={() => navigator.clipboard?.writeText(texto).then(() => setMsg('Resumo copiado.'))}>Copiar resumo</button>{d.admin && <button className="btn dark" onClick={paraNotas}>Enviar para Notas da semana</button>}</div>
      {msg && <div className="aviso" style={{ marginBottom: 12 }}>{msg}</div>}
      {!tot ? <Vazio>Sem horas registradas nesta semana.</Vazio> : <>
      <section className="destaque" style={{ minHeight: 0, marginBottom: 16 }}><span className="rot">Onde foi o tempo</span><span className="num">{hm(tot)}</span><div className="itens"><span>{hm(foco)} em foco</span>{grupos.map(([g, v]) => <span key={g}>{g} {pct(v)}%</span>)}</div></section>
      <div className="col2"><div className="pilha">
        <section className="card"><div className="sec"><b>Resumo da semana</b></div>{linhas.map((l, i) => <div key={i} className="row" style={{ padding: '8px 0' }}><span>{l}</span></div>)}</section>
        <section className="card"><div className="sec"><b>Por cliente</b><span className="mute">{d.admin ? 'R$/h = MRR ÷ horas do mês' : ''}</span></div>
          {!porCli.length && <Vazio>Nenhuma hora de cliente na semana.</Vazio>}
          {porCli.map((x) => <div key={x.c.id} className="row"><span className="ponto" style={{ background: corCliente(x.c.cor_hue) }} /><b style={{ flex: 1, minWidth: 120 }}>{x.c.nome}</b><span style={{ width: 70 }}>{hm(x.sem)}</span><span className="mute" style={{ width: 90 }}>mês {hm(x.mes)}</span>
            {d.admin && <span style={{ width: 130, textAlign: 'right', fontWeight: 700, color: x.rh && mediaRH && x.rh < mediaRH * .6 ? 'var(--accent)' : 'inherit' }}>{x.rh ? brl(Math.round(x.rh)) + '/h' : x.mrr ? '—' : 'sem MRR'}</span>}</div>)}</section>
        <section className="card"><div className="sec"><b>Por tipo de trabalho</b></div>{porTipo.map(([n, v]) => <div key={n} className="row" style={{ flexWrap: 'nowrap' }}><span style={{ width: 210 }}>{n}</span><Bar v={v} max={porTipo[0][1]} /><b style={{ width: 70, textAlign: 'right' }}>{hm(v)}</b></div>)}
          {porProj.length > 0 && <><div className="sec" style={{ marginTop: 14 }}><b>Projetos internos</b></div>{porProj.map(([n, v]) => <div key={n} className="row" style={{ flexWrap: 'nowrap' }}><span style={{ width: 210 }}>{n}</span><Bar v={v} max={porProj[0][1]} c="#2F6FEB" /><b style={{ width: 70, textAlign: 'right' }}>{hm(v)}</b></div>)}</>}</section></div>
      <div className="pilha"><section className="card"><div className="sec"><b>Por dia</b>{d.admin && <button className="btn" onClick={() => setMetas(true)}>Metas</button>}</div>
        {dias.map(([iso, v]) => <div key={iso} className="row" style={{ flexWrap: 'nowrap', padding: '8px 0' }}><span style={{ width: 70 }}>{DIAS[new Date(iso + 'T12:00').getDay()].slice(0, 3)} {dm(iso)}</span><Bar v={v} max={metaDia * 3600} /><b style={{ width: 70, textAlign: 'right' }}>{v ? hm(v) : '—'}</b></div>)}
        <span className="mute">Meta: {metaDia}h por dia · {metaSem}h por semana</span></section></div></div></>}</>);
  };

  // ---------- EQUIPE (Admin) ----------
  const Equipe = () => (<section className="card"><div className="sec"><b>Time</b><span className="mute">semana de {dm(ini(hoje))} · mês {mes.slice(5)}/{mes.slice(0, 4)}</span></div>
    {d.ps.map((p) => { const mine = d.ss.filter((s) => s.usuario === p.id), r = mine.find((s) => !s.fim); const sm = noIntervalo(mine, ini(hoje), addDias(ini(hoje), 6));
      return <div key={p.id} className="row"><span className="av g">{(p.nome || '?')[0]}</span><div style={{ flex: 1, minWidth: 140 }}><b>{p.nome}</b>{r ? <div className="mute">⏱ agora: {alvoTxt(r)} · {tipoNome(r.tipo)} · {hms(dur(r, agora))}</div> : <div className="mute">sem timer ligado</div>}</div>
        <span style={{ width: 120 }}>semana {hm(soma(sm))}</span><span className="mute" style={{ width: 110 }}>mês {hm(soma(mine, (s) => diaDe(s.inicio).startsWith(mes)))}</span></div>; })}</section>);

  return (<>
    <div className="topo"><h1 className="h1">Tempo</h1></div>
    <Abas abas={[['hoje', 'Hoje'], ['semana', 'Revisão da semana'], ...(d.admin ? [['equipe', 'Equipe']] : [])]} ativa={aba} mudar={setAba} />
    {aba === 'hoje' && Hoje()}{aba === 'semana' && Revisao()}{aba === 'equipe' && d.admin && Equipe()}
    {ed && <Formulario titulo={ed._novo ? 'Registro manual' : 'Editar sessão'} inicial={ed} fechar={() => setEd(null)} campos={campos(ed)} salvar={salvarSessao(ed.id)} excluir={!ed._novo && (() => q(sb().from('tempo_sessoes').delete().eq('id', ed.id)).then(recarregar))} />}
    {metas && <Formulario titulo="Metas de tempo" inicial={{ dia: metaDia, semana: metaSem }} fechar={() => setMetas(false)} campos={[{ k: 'dia', l: 'Horas de foco por dia', tipo: 'number' }, { k: 'semana', l: 'Horas por semana', tipo: 'number' }]}
      salvar={async (v) => { await q(sb().from('config').update({ valor: String(v.dia ?? 8) }).eq('chave', 'tempo_meta_dia')); await q(sb().from('config').update({ valor: String(v.semana ?? 40) }).eq('chave', 'tempo_meta_semana')); limparConfig(); recarregar(); }} />}
  </>);
}
