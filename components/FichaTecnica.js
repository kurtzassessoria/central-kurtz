'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { q, sb, tudo } from '@/lib/db';
import { Barra, Esqueleto, Modal } from '@/components/ui';
import { DIAS } from '@/lib/regras';
import { AUTONOMIA, ESTADOS, SECOES, SENHA_OK, aplicarEdicao, contar, estadoDe, fmtDataHora, gerarMd, nomeArquivo, parecesenha, percentual, sugestoesHub } from '@/lib/ficha';

const seguro = (p, def) => Promise.resolve(p).then((r) => (r.error ? def : r.data ?? def)).catch(() => def);

function baixar(nome, texto) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: 'text/markdown;charset=utf-8' })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); } catch { const t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
}

export default function FichaTecnica({ cliente, ps }) {
  const id = cliente.id;
  const [d, setD] = useState(null); const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        let f = await q(sb().from('fichas_tecnicas').select('*').eq('cliente_id', id).maybeSingle());
        if (!f) { await q(sb().rpc('ficha_salvar', { p_cliente: id, p_valores: {} })); f = await q(sb().from('fichas_tecnicas').select('*').eq('cliente_id', id).maybeSingle()); }
        const s = sb();
        const ex = await tudo({
          ctrs: seguro(s.from('contratacoes').select('*, produtos(nome)').eq('cliente_id', id).order('inicio', { ascending: false }), []),
          mrr: seguro(s.from('v_cliente_mrr').select('*').eq('cliente_id', id).maybeSingle(), null),
          pend: seguro(s.from('pendencias').select('descricao,prazo').eq('cliente_id', id).is('resolvido_em', null).order('prazo'), []),
          mensal: seguro(s.from('desempenho_mensal').select('mes,fat_cardapio,pedidos,investido').eq('cliente_id', id).order('mes', { ascending: false }).limit(3), []),
        });
        if (vivo) setD({ f, ex });
      } catch (e) { if (vivo) setErro(e.message); }
    })();
    return () => { vivo = false; };
  }, [id]);
  if (erro) return <div className="err">Não foi possível carregar a ficha: {erro}</div>;
  if (!d) return <Esqueleto linhas={4} />;
  return <Editor cliente={cliente} ps={ps} ficha={d.f} extras={d.ex} />;
}

function Editor({ cliente: c, ps, ficha, extras }) {
  const id = c.id;
  const [resp, setResp] = useState(ficha.respostas || {});
  const [meta, setMeta] = useState({ atualizado_em: ficha.atualizado_em, versao: ficha.versao });
  const [st, setSt] = useState(''); const [aberto, setAberto] = useState({ 0: true });
  const [copiado, setCopiado] = useState(false); const [hist, setHist] = useState(false);
  const pend = useRef({}); const timer = useRef(null); const metaRef = useRef({ atualizado_em: ficha.atualizado_em, versao: ficha.versao });
  const hub = useMemo(() => sugestoesHub({ c, ps, mrr: extras.mrr, ctrs: extras.ctrs, pend: extras.pend, mensal: extras.mensal, DIAS }), [c, ps, extras]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const v = pend.current; pend.current = {};
    if (!Object.keys(v).length) return true;
    try {
      await q(sb().rpc('ficha_salvar', { p_cliente: id, p_valores: v }));
      const m = await q(sb().from('fichas_tecnicas').select('atualizado_em,versao').eq('cliente_id', id).maybeSingle());
      if (m) { metaRef.current = m; setMeta(m); }
      setSt(Object.keys(pend.current).length ? 'Salvando…' : 'Salvo');
      return true;
    } catch (e) { pend.current = { ...v, ...pend.current }; setSt('Erro ao salvar: ' + e.message); return false; }
  }, [id]);
  const flushRef = useRef(flush); flushRef.current = flush;
  const respRef = useRef(resp); respRef.current = resp;
  useEffect(() => () => { flushRef.current(); }, []);

  const gravar = useCallback((k, val) => {
    setResp((r) => ({ ...r, [k]: val })); pend.current[k] = val; setSt('Salvando…');
    clearTimeout(timer.current); timer.current = setTimeout(() => flushRef.current(), 700);
  }, []);
  const base = (f) => resp[f.k] ?? (hub[f.k] ? { ...hub[f.k], h: true } : undefined);
  const mudar = (f, patch) => gravar(f.k, aplicarEdicao(base(f), patch));

  const total = contar(resp), pct = percentual(resp);
  const naoAplicadas = SECOES.flatMap((s) => s.campos).filter((f) => !resp[f.k] && hub[f.k]);
  async function aplicarHub() {
    const patch = {}; for (const f of naoAplicadas) patch[f.k] = { ...hub[f.k], e: 'preenchido', h: true };
    setResp((r) => ({ ...r, ...patch })); Object.assign(pend.current, patch); setSt('Salvando…'); await flush();
  }
  const md = () => gerarMd({ nome: c.nome, atualizadoEm: metaRef.current.atualizado_em, versao: metaRef.current.versao, resp: respRef.current });
  async function gerar() { await flush(); baixar(nomeArquivo(c.nome), md()); }
  async function copy() { await flush(); await copiar(md()); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }

  return (<div className="pilha ft">
    <div className="card ft-topo">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 130 }}><span className="ft-pct">{pct}%</span><span className="mute b">preenchido · {total.ok} de {total.total} campos</span></div>
      <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 8 }}><Barra pct={pct} />
        <span className="mute">Atualizada em {fmtDataHora(meta.atualizado_em)} · Versão {meta.versao}{st && <> · <b style={{ color: st.startsWith('Erro') ? '#B42318' : st === 'Salvo' ? '#11643A' : 'var(--mute)' }}>{st}</b></>}</span>
        {naoAplicadas.length > 0 && <span className="mute">{naoAplicadas.length} {naoAplicadas.length === 1 ? 'campo sugerido pelo HUB ainda não foi confirmado' : 'campos sugeridos pelo HUB ainda não foram confirmados'}; no .md eles saem como A DEFINIR até você confirmar.</span>}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {naoAplicadas.length > 0 && <button className="btn" onClick={aplicarHub}>Aplicar sugestões do HUB ({naoAplicadas.length})</button>}
        <button className="btn" onClick={() => setHist(true)}>Versões</button>
        <button className="btn" onClick={copy}>{copiado ? 'Copiado ✓' : 'Copiar'}</button>
        <button className="btn lar" onClick={gerar}>Gerar .md</button></div>
    </div>
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
      <button className="btn" onClick={() => setAberto(Object.fromEntries(SECOES.map((s) => [s.id, true])))}>Expandir tudo</button>
      <button className="btn" onClick={() => setAberto({})}>Recolher tudo</button></div>
    {SECOES.map((s) => { const n = contar(resp, s), on = !!aberto[s.id]; return (
      <div key={s.id} className="card ft-sec" style={{ '--c': s.cor }}>
        <button className="ft-cab" onClick={() => setAberto((a) => ({ ...a, [s.id]: !a[s.id] }))} aria-expanded={on}>
          <span className="ft-num">{s.id}</span>
          <span style={{ flex: 1, minWidth: 0 }}><span className="ft-tit">{s.titulo}</span>{s.hub && <span className="ft-sub">{s.hub}</span>}</span>
          <span className={'ft-cont' + (n.ok === n.total ? ' ok' : '')}>{n.ok} de {n.total} preenchidos</span>
          <span className="ft-seta" style={{ transform: on ? 'rotate(90deg)' : 'none' }}>›</span></button>
        {on && <div className="ft-corpo">{s.campos.map((f) => <Campo key={f.k} f={f} val={resp[f.k]} sug={hub[f.k]} mudar={(p) => mudar(f, p)} />)}</div>}
      </div>); })}
    {hist && <Versoes ficha={ficha} c={c} atual={{ resp, meta }} fechar={() => setHist(false)} />}
  </div>);
}

function Estados({ val, onChange }) {
  const e = estadoDe(val);
  return (<div className="ft-est" role="group" aria-label="Estado da resposta">{ESTADOS.map(([k, nome, cor, bg]) => <button key={k} type="button" title={nome} className={'ft-e' + (e === k ? ' on' : '')} style={e === k ? { background: bg, color: cor } : null} onClick={() => onChange(k)}><i style={{ background: cor }} />{nome}</button>)}</div>);
}

function Campo({ f, val, sug, mudar }) {
  const ef = val ?? (sug ? { ...sug, h: true } : undefined);
  const doHub = !!ef?.h && (!val || val.h);
  const setEstado = (e) => mudar({ e, h: ef?.h });
  const e = estadoDe(ef);
  return (<div className={'ft-campo ft-e-' + e}>
    <div className="ft-top"><label className="ft-nome">{f.nome}</label>{doHub && <span className="ft-hub">do HUB</span>}<Estados val={ef} onChange={setEstado} /></div>
    {e === 'na' ? <span className="mute">Não se aplica a este cliente.</span> : <>
      {f.tipo === 'texto' && <input className="ft-in" type="text" value={ef?.v ?? ''} onChange={(x) => mudar({ v: x.target.value })} />}
      {f.tipo === 'longo' && <textarea className="ft-in" rows={3} value={ef?.v ?? ''} onChange={(x) => mudar({ v: x.target.value })} />}
      {f.tipo === 'chips' && <><Chips opcoes={f.opcoes} marcadas={ef?.o || []} onChange={(o) => mudar({ o })} /><input className="ft-in" type="text" placeholder="Outro / detalhe" value={ef?.v ?? ''} onChange={(x) => mudar({ v: x.target.value })} /></>}
      {f.tipo === 'radio' && <><Chips opcoes={f.opcoes} marcadas={ef?.r ? [ef.r] : []} unico onChange={(o) => mudar({ r: o[0] || '' })} />
        {f.chips && <Chips opcoes={f.chips} marcadas={ef?.o || []} onChange={(o) => mudar({ o })} />}
        {!['s0_status', 's0_tipo', 's0_kpi'].includes(f.k) && <input className="ft-in" type="text" placeholder="Outro / detalhe" value={ef?.v ?? ''} onChange={(x) => mudar({ v: x.target.value })} />}</>}
      {f.tipo === 'autonomia' && <div className="ft-aut">{AUTONOMIA.map(([k, cor, bg]) => { const on = ef?.r === k; return <button key={k} type="button" className={'ft-a' + (on ? ' on' : '') + (!ef?.r && f.sug === k ? ' sug' : '')} style={on ? { background: bg, color: cor, borderColor: cor } : null} onClick={() => mudar({ r: on ? '' : k })}>{k}{!ef?.r && f.sug === k && <small>sugerido</small>}</button>; })}</div>}
      {f.tipo === 'senha' && <Senha val={ef} mudar={mudar} />}
    </>}
    {e === 'confirmar' && <input className="ft-in ft-nota" type="text" placeholder="O que precisa ser confirmado? (vai no .md depois de A CONFIRMAR)" value={ef?.n ?? ''} onChange={(x) => mudar({ n: x.target.value })} />}
    {f.dica && e !== 'na' && <span className="ft-dica">{f.dica}</span>}
  </div>);
}

function Chips({ opcoes, marcadas, onChange, unico }) {
  return (<div className="ft-chips">{opcoes.map((o) => { const on = marcadas.includes(o); return <button key={o} type="button" className={'ft-chip' + (on ? ' on' : '')} aria-pressed={on}
    onClick={() => onChange(unico ? (on ? [] : [o]) : on ? marcadas.filter((x) => x !== o) : [...marcadas, o])}>{o}</button>; })}</div>);
}

// Campo de senhas: só aceita onde ela está guardada, nunca a senha em si
function Senha({ val, mudar }) {
  const [t, setT] = useState(val?.v ?? ''); const ruim = parecesenha(t);
  const on = (x) => { setT(x); if (!parecesenha(x)) mudar({ v: x }); };
  return (<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    <div className="ft-chips"><button type="button" className={'ft-chip' + (t === SENHA_OK ? ' on' : '')} onClick={() => on(t === SENHA_OK ? '' : SENHA_OK)}>{SENHA_OK}</button></div>
    <input className="ft-in" type="text" placeholder="Ou escreva onde está guardada (nunca a senha)" value={t} onChange={(x) => on(x.target.value)} autoComplete="off" />
    {ruim && <div className="err">Isto parece uma senha e não foi salvo. Escreva só onde ela está guardada, por exemplo: {SENHA_OK}.</div>}</div>);
}

function Versoes({ ficha, c, atual, fechar }) {
  const [v, setV] = useState(null); const [erro, setErro] = useState('');
  useEffect(() => { q(sb().from('fichas_tecnicas_versoes').select('*').eq('ficha_id', ficha.id).order('versao', { ascending: false })).then(setV).catch((e) => setErro(e.message)); }, [ficha.id]);
  return (<Modal titulo="Versões da ficha" sub="Cada vez que você volta a editar depois de um tempo parado, a versão anterior fica guardada aqui." fechar={fechar}>
    {erro && <div className="err">{erro}</div>}
    <div className="row"><b style={{ flex: 1 }}>Versão {atual.meta.versao} (atual)</b><span className="mute">{fmtDataHora(atual.meta.atualizado_em)}</span></div>
    {v && !v.length && <div className="vazio">Ainda não há versões anteriores.</div>}
    {v?.map((x) => <div key={x.id} className="row"><b style={{ flex: 1 }}>Versão {x.versao}</b><span className="mute">guardada em {fmtDataHora(x.criado_em)}</span>
      <button className="btn" onClick={() => baixar(nomeArquivo(c.nome).replace('_v2.md', '_v' + x.versao + '_historico.md'), gerarMd({ nome: c.nome, atualizadoEm: x.criado_em, versao: x.versao, resp: x.respostas }))}>Baixar .md</button></div>)}
  </Modal>);
}
