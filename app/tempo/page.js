'use client';
import { useEffect, useState } from 'react';
import { q, sb, useCarga, tudo, todas, config, limparConfig } from '@/lib/db';
import { Abas, Barra, Estado, Formulario, Vazio } from '@/components/ui';
import { hojeISO, addDias, segunda, dm, dmy, brl, corCliente, DIAS } from '@/lib/regras';
import { TEMPO_TIPOS, PROJETOS_PADRAO, tipoNome, ehFoco, grupoDe, diaDe, horaDe, hFrac, seg as dur, hm, hms, paraLocal, deLocal, soma, restante, mmss, variacao, pctTxt, manchete, pausada, pausarPatch, retomarPatch, finalizarPatch } from '@/lib/tempo';
import { desbloquearAudio, pedirNotificacao } from '@/lib/alarme';
import Grafico from '@/components/Grafico';

// Controle de tempo: cada sessão fica ligada a um tipo de trabalho e a um cliente ou projeto. Colaborador vê só o seu; o Admin vê o time todo.
const H0 = 6, H1 = 23;
export default function Tempo() {
  const hoje = hojeISO(); const [aba, setAba] = useState('hoje'); const [dia, setDia] = useState(hoje); const [sem, setSem] = useState(segunda(hoje));
  const [pessoa, setPessoa] = useState('eu'); const [agora, setAgora] = useState(Date.now()); const [ed, setEd] = useState(null); const [metas, setMetas] = useState(false);
  const [f, setF] = useState({ tipo: 'entrega', cliente_id: '', projeto: '', atividade: '', modo: 'livre', min: '60' }); const [msg, setMsg] = useState('');
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { const p = new URLSearchParams(window.location.search); if (p.get('cliente')) setF((x) => ({ ...x, cliente_id: p.get('cliente') })); }, []);
  const ref = [dia, addDias(sem, -21)].sort()[0]; const desde = ref < addDias(hoje, -40) ? ref : addDias(hoje, -40);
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
  const recarregar = () => { setMsg(''); d.recarregar(); window.dispatchEvent(new Event('tempo:mudou')); };
  const agoraISO = () => new Date().toISOString();
  async function parar(s) { await q(sb().from('tempo_sessoes').update(finalizarPatch(s)).eq('id', s.id)); recarregar(); }
  async function pausar(s) { await q(sb().from('tempo_sessoes').update(pausarPatch()).eq('id', s.id)); recarregar(); }
  async function retomar(s) { desbloquearAudio(); await q(sb().from('tempo_sessoes').update(retomarPatch(s)).eq('id', s.id)); recarregar(); }
  async function iniciar(v = f) {
    const grupoCli = ['entrega', 'relatorio', 'trafego', 'conteudo', 'reuniao'].includes(v.tipo);
    if (grupoCli && !v.cliente_id && !v.projeto) return setMsg('Escolha o cliente (ou um projeto) para este tipo de trabalho.');
    const lim = v.modo === 'regressivo' ? Math.round(Number(String(v.min).replace(',', '.')) * 60) : null; if (v.modo === 'regressivo' && !(lim >= 60 && lim <= 43200)) return setMsg('Informe o tempo do timer entre 1 minuto e 12 horas.');
    desbloquearAudio(); if (lim) pedirNotificacao();
    try { if (rodando) await q(sb().from('tempo_sessoes').update(finalizarPatch(rodando)).eq('id', rodando.id));
      await q(sb().from('tempo_sessoes').insert({ tipo: v.tipo, cliente_id: v.cliente_id || null, lead_id: v.lead_id || null, projeto: v.projeto || null, atividade: v.atividade || null, inicio: agoraISO(), limite_seg: lim })); setF({ ...v, atividade: '' }); recarregar();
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
  const Timer = () => { const rest = rodando ? restante(rodando, agora) : null;
    return rodando ? (<section className="destaque" style={{ minHeight: 0 }}><span className="rot">{pausada(rodando) ? '⏸ Pausado · ' : ''}{rest != null ? 'Timer regressivo' : 'Cronômetro'} · {tipoNome(rodando.tipo)}</span>
    <span className="num" style={{ fontVariantNumeric: 'tabular-nums' }}>{rest != null ? mmss(rest) : hms(dur(rodando, agora))}</span>
    <div className="itens"><span>{alvoTxt(rodando)}</span>{rodando.atividade && <span>{rodando.atividade}</span>}<span>desde {horaDe(rodando.inicio)}</span>{rest != null && <span>{rest <= 0 ? 'passou do limite de ' + mmss(rodando.limite_seg) : 'de ' + mmss(rodando.limite_seg)}</span>}{dur(rodando, agora) > 14 * 3600 && <span>⚠ timer há mais de 14h: esqueceu ligado?</span>}</div>
    <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>{pausada(rodando) ? <button className="btn" onClick={() => retomar(rodando)}>▶ Retomar</button> : <button className="btn" onClick={() => pausar(rodando)}>⏸ Pausar</button>}<button className="btn" onClick={() => parar(rodando)}>Finalizar</button>
      {rest != null && !pausada(rodando) && [5, 15].map((m) => <button key={m} className="btn" onClick={async () => { await q(sb().from('tempo_sessoes').update({ limite_seg: rodando.limite_seg + m * 60 }).eq('id', rodando.id)); recarregar(); }}>+{m} min</button>)}</div></section>)
    : (<section className="card"><div className="sec"><b>Iniciar tempo</b>{ultima && <button className="btn" onClick={() => iniciar({ tipo: ultima.tipo, cliente_id: ultima.cliente_id, projeto: ultima.projeto, atividade: ultima.atividade, modo: ultima.limite_seg ? 'regressivo' : 'livre', min: ultima.limite_seg ? String(ultima.limite_seg / 60) : '60' })}>↻ Retomar: {alvoTxt(ultima)}</button>}</div>
      <div className="seg-modo"><button type="button" className={f.modo === 'livre' ? 'on' : ''} onClick={() => setF({ ...f, modo: 'livre' })}>⏱ Cronômetro</button><button type="button" className={f.modo === 'regressivo' ? 'on' : ''} onClick={() => setF({ ...f, modo: 'regressivo' })}>⏰ Timer com alarme</button></div>
      {f.modo === 'regressivo' && <div className="presets"><span className="mute">Avisa com alarme quando zerar:</span>{['15', '25', '30', '45', '60', '90'].map((m) => <button type="button" key={m} className={'chip' + (String(f.min) === m ? ' on' : '')} onClick={() => setF({ ...f, min: m })}>{m} min</button>)}<label className="mini"><input className="inp" style={{ width: 76 }} inputMode="decimal" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} />min</label></div>}
      <div className="fgrid" style={{ marginTop: 12 }}><label className="field">Tipo de trabalho<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{TEMPO_TIPOS.map((t) => <option key={t[0]} value={t[0]}>{t[1]}</option>)}</select></label>
        <label className="field">Cliente<select value={f.cliente_id} onChange={(e) => setF({ ...f, cliente_id: e.target.value, projeto: e.target.value ? '' : f.projeto })}><option value="">— sem cliente —</option>{ativos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label className="field">Projeto interno<input list="tp-proj" value={f.projeto} disabled={!!f.cliente_id} placeholder="Central Kurtz, Balleinha…" onChange={(e) => setF({ ...f, projeto: e.target.value })} /><datalist id="tp-proj">{projetos.map((p) => <option key={p} value={p} />)}</datalist></label>
        <label className="field">Atividade (opcional)<input value={f.atividade} placeholder="Ex.: Relatório semanal, 10 abordagens" onChange={(e) => setF({ ...f, atividade: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && iniciar()} /></label></div>
      {msg && <div className="err" style={{ marginTop: 10 }}>{msg}</div>}
      <div style={{ marginTop: 12 }}><button className="btn pri novo" onClick={() => iniciar()}>▶ {f.modo === 'regressivo' ? 'Iniciar timer de ' + (f.min || '?') + ' min' : 'Iniciar'}</button></div></section>); };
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

  // ---------- REVISÃO DA SEMANA (ID visual Kurtz 2.0) ----------
  const Revisao = () => {
    const ss = noIntervalo(base, sem, fimSem), tot = soma(ss), foco = soma(ss, (s) => ehFoco(s.tipo)), ant = noIntervalo(base, addDias(sem, -7), addDias(sem, -1)), totAnt = soma(ant);
    const grupos = ['Clientes', 'Prospecção', 'Estrutura'].map((g) => [g, soma(ss, (s) => grupoDe(s) === g), soma(ant, (s) => grupoDe(s) === g)]);
    const dias = Array.from({ length: 7 }, (_, i) => { const iso = addDias(sem, i); return [iso, soma(doDia(ss, iso))]; });
    const sem4 = [3, 2, 1, 0].map((k) => { const a0 = addDias(sem, -7 * k); return [a0, soma(noIntervalo(base, a0, addDias(a0, 6)))]; });
    const porCli = d.cls.map((c) => { const sc = ss.filter((s) => s.cliente_id === c.id), mesAll = base.filter((s) => s.cliente_id === c.id && diaDe(s.inicio).startsWith(sem.slice(0, 7))); const mrr = Number(d.mrr.find((m) => m.cliente_id === c.id)?.mrr) || 0, hmes = soma(mesAll) / 3600;
      return { c, sem: soma(sc), mes: soma(mesAll), mrr, rh: mrr && hmes >= 1 ? mrr / hmes : null }; }).filter((x) => x.sem || x.mes).sort((a, b) => b.sem - a.sem);
    const porTipo = TEMPO_TIPOS.map((t) => [t[1], soma(ss, (s) => s.tipo === t[0])]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
    const porProj = [...new Set(ss.filter((s) => !s.cliente_id && s.projeto).map((s) => s.projeto))].map((p) => [p, soma(ss, (s) => !s.cliente_id && s.projeto === p)]).sort((a, b) => b[1] - a[1]);
    const pct = (x) => (tot ? Math.round(x / tot * 100) : 0), rhs = porCli.filter((x) => x.rh), mediaRH = rhs.length ? rhs.reduce((t, x) => t + x.rh, 0) / rhs.length : 0;
    const dPesado = [...dias].sort((a, b) => b[1] - a[1])[0], H = (s) => s / 3600, fh = (s) => hm(s), vTot = variacao(tot, totAnt), vFoco = variacao(foco, soma(ant, (s) => ehFoco(s.tipo)));
    const linhas = [];
    if (tot) {
      linhas.push(`${hm(tot)} registradas (${hm(foco)} em foco) — ${Math.round(tot / 3600 / metaSem * 100)}% da meta de ${metaSem}h.`);
      grupos.forEach(([g, v]) => v && linhas.push(`${g}: ${hm(v)} (${pct(v)}%).`));
      if (porCli[0]?.sem) linhas.push(`Cliente que mais consumiu: ${porCli[0].c.nome} — ${hm(porCli[0].sem)} (${pct(porCli[0].sem)}% do tempo)${porCli[0].rh ? ', rendendo ' + brl(Math.round(porCli[0].rh)) + '/h no mês' : ''}.`);
      const caro = rhs.sort((a, b) => a.rh - b.rh)[0]; if (caro && rhs.length > 1) linhas.push(`Menor R$/hora no mês: ${caro.c.nome} (${brl(Math.round(caro.rh))}/h).`);
      if (pct(grupos[2][1]) > 30) linhas.push(`Atenção: ${pct(grupos[2][1])}% do tempo foi em estrutura, não em cliente nem prospecção.`);
      if (!grupos[1][1]) linhas.push('Nenhuma hora de prospecção registrada nesta semana.');
      if (dPesado[1]) linhas.push(`Dia mais pesado: ${DIAS[new Date(dPesado[0] + 'T12:00').getDay()]} (${hm(dPesado[1])}).`);
    }
    const texto = '# Tempo da semana ' + dm(sem) + ' a ' + dm(fimSem) + '\n' + linhas.map((l) => '- ' + l).join('\n');
    async function paraNotas() { try { const a = await q(sb().from('notas_semana').select('texto').eq('semana_inicio', sem).maybeSingle()); const ant2 = (a?.texto || '').replace(/\n*# Tempo da semana[\s\S]*$/, '');
      await q(sb().from('notas_semana').upsert({ semana_inicio: sem, texto: (ant2 ? ant2 + '\n\n' : '') + texto, atualizado_em: agoraISO() })); setMsg('Resumo enviado para as Notas da semana.'); } catch (e) { setMsg(e.message); } }
    const mx = Math.max(...dias.map((x) => x[1]), 1), dN = (iso) => DIAS[new Date(iso + 'T12:00').getDay()].slice(0, 3);
    const Delta = ({ v, sufixo = 'vs semana anterior' }) => v == null ? <span className="d">sem semana anterior</span> : <span className={'d ' + (v >= 0 ? 'up' : 'down')}>{v >= 0 ? '▲' : '▼'} {pctTxt(v).replace(/^[+−]/, '')} {sufixo}</span>;
    const T = ({ c, v, l, children }) => <div className={'kt ' + c}><span className="v">{v}</span><span className="l">{l}</span>{children}</div>;
    const v4 = sem4[0][1] > 0 ? variacao(sem4[3][1], sem4[0][1]) : null, lab4 = sem4.map(([a0]) => dm(a0));
    return (<>
      <div className="topo"><button className="btn" onClick={() => setSem(addDias(sem, -7))}>←</button><b style={{ fontSize: 16 }}>Semana de {dm(sem)} a {dm(fimSem)}</b><button className="btn" onClick={() => setSem(addDias(sem, 7))}>→</button><button className="btn" onClick={() => setSem(segunda(hoje))}>Esta semana</button><span style={{ flex: 1 }} />
        {d.admin && <select className="btn" value={pessoa} onChange={(e) => setPessoa(e.target.value)}><option value="eu">Só eu</option><option value="todos">Time todo</option>{d.ps.filter((p) => p.id !== meu).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>}
        <button className="btn" onClick={() => navigator.clipboard?.writeText(texto).then(() => setMsg('Resumo copiado.'))}>Copiar resumo</button>{d.admin && <button className="btn dark" onClick={paraNotas}>Enviar para Notas da semana</button>}</div>
      {msg && <div className="aviso" style={{ marginBottom: 12 }}>{msg}</div>}
      {!tot ? <Vazio>Sem horas registradas nesta semana.</Vazio> : <div className="k2">
      <h2 className="manchete">{manchete(tot, totAnt)}: <em>{hm(tot)}</em> registradas{vTot != null ? <>, {pctTxt(vTot).replace(/^\+/, '')} {vTot >= 0 ? 'a mais' : 'a menos'} que na semana anterior.</> : '.'}</h2>
      <p className="manchete-sub">{hm(tot)} contra {hm(totAnt)}. {hm(foco)} em áreas de foco ({pct(foco)}%). {porCli[0]?.sem ? porCli[0].c.nome + ' foi o cliente que mais consumiu tempo: ' + hm(porCli[0].sem) + '.' : ''}</p>
      <div className="kgrid">
        <T c="o" v={hm(tot)} l="Horas registradas na semana"><Delta v={vTot} /></T>
        <T c="p" v={hm(foco)} l="Em áreas de foco (trabalho que gera resultado)"><Delta v={vFoco} /></T>
        <T c="b" v={Math.round(tot / 3600 / metaSem * 100) + '%'} l={'Da meta de ' + metaSem + 'h na semana'}><span className="d">{tot / 3600 >= metaSem ? 'meta batida' : 'faltaram ' + hm(Math.max(0, metaSem * 3600 - tot))}</span></T>
        <T c="p" v={hm(grupos[0][1])} l="Em clientes (entrega, relatório, tráfego, conteúdo)"><Delta v={variacao(grupos[0][1], grupos[0][2])} /></T>
        <T c="b" v={hm(grupos[1][1])} l="Em prospecção e vendas"><Delta v={variacao(grupos[1][1], grupos[1][2])} /></T>
        <T c="o" v={d.admin && mediaRH ? brl(Math.round(mediaRH)) : hm(grupos[2][1])} l={d.admin && mediaRH ? 'R$ por hora trabalhada (média dos clientes)' : 'Em estrutura (Central, processos, admin)'}><span className="d">{d.admin && mediaRH ? 'MRR ÷ horas do mês' : pct(grupos[2][1]) + '% do tempo'}</span></T></div>
      <div className="graf"><h3 className="graf-t">Horas em 4 semanas <em>{pctTxt(v4)}</em></h3><span className="graf-leg"><i />Horas registradas por semana</span>
        <Grafico dados={sem4.map(([a0, v], i) => ({ rot: 'Sem. ' + dm(a0), val: v, txt: hm(v), cor: i === 3 ? 'laranja' : i === 2 ? 'preto' : 'bege' }))} tendencia /></div>
      <div className="graf"><h3 className="graf-t">Horas <em>por dia</em></h3><span className="graf-leg"><i />Horas registradas · meta {metaDia}h por dia</span>
        <Grafico dados={dias.map(([iso, v]) => ({ rot: dN(iso) + ' ' + dm(iso), val: v, txt: v ? hm(v) : '—', cor: v === mx && v ? 'laranja' : H(v) >= metaDia ? 'preto' : 'bege' }))} meta={{ val: metaDia * 3600, rot: 'meta ' + metaDia + 'h' }} /></div>
      <div className="graf"><h3 className="graf-t">Onde foi <em>o tempo</em></h3><span className="graf-leg"><i />Clientes · prospecção · estrutura</span>
        <Grafico dados={grupos.map(([g, v], i) => ({ rot: g, val: v, txt: hm(v) + ' · ' + pct(v) + '%', cor: ['laranja', 'preto', 'bege'][i] }))} /></div>
      {porCli.length > 0 && <div className="graf"><h3 className="graf-t">Horas <em>por cliente</em></h3><span className="graf-leg"><i />Horas na semana{d.admin ? ' · R$/h do mês' : ''}</span>
        <Grafico dados={porCli.slice(0, 6).map((x, i) => ({ rot: x.c.nome.length > 14 ? x.c.nome.slice(0, 13) + '…' : x.c.nome, val: x.sem, txt: hm(x.sem), sub: d.admin && x.rh ? brl(Math.round(x.rh)) + '/h' : '', cor: ['laranja', 'preto', 'bege'][i % 3] }))} /></div>}
      <div className="col2"><div className="pilha">
        <section className="card"><div className="sec"><b>Resumo da semana</b></div>{linhas.map((l, i) => <div key={i} className="row" style={{ padding: '8px 0' }}><span>{l}</span></div>)}</section>
        <section className="card"><div className="sec"><b>Por cliente</b><span className="mute">{d.admin ? 'R$/h = MRR ÷ horas do mês' : ''}</span></div>
          {!porCli.length && <Vazio>Nenhuma hora de cliente na semana.</Vazio>}
          {porCli.map((x) => <div key={x.c.id} className="row"><span className="ponto" style={{ background: corCliente(x.c.cor_hue) }} /><b style={{ flex: 1, minWidth: 120 }}>{x.c.nome}</b><span style={{ width: 70 }}>{hm(x.sem)}</span><span className="mute" style={{ width: 90 }}>mês {hm(x.mes)}</span>
            {d.admin && <span style={{ width: 130, textAlign: 'right', fontWeight: 700, color: x.rh && mediaRH && x.rh < mediaRH * .6 ? 'var(--accent)' : 'inherit' }}>{x.rh ? brl(Math.round(x.rh)) + '/h' : x.mrr ? '—' : 'sem MRR'}</span>}</div>)}</section></div>
      <div className="pilha"><section className="card"><div className="sec"><b>Por tipo de trabalho</b>{d.admin && <button className="btn" onClick={() => setMetas(true)}>Metas</button>}</div>{porTipo.map(([n, v]) => <div key={n} className="row"><span style={{ flex: 1 }}>{n}</span><b>{hm(v)}</b></div>)}
          {porProj.length > 0 && <><div className="sec" style={{ marginTop: 14 }}><b>Projetos internos</b></div>{porProj.map(([n, v]) => <div key={n} className="row"><span style={{ flex: 1 }}>{n}</span><b>{hm(v)}</b></div>)}</>}</section></div></div></div>}</>);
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
