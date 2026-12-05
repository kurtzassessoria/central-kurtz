'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { q, sb, useCarga, config } from '@/lib/db';
import { Abas, Estado, Formulario, Vazio, Excluir, Esqueleto } from '@/components/ui';
import { ETAPAS_POST, ETAPAS_CRIATIVO, addDias, hojeISO, dm, diff } from '@/lib/regras';
export default function Pagina() { return <Suspense fallback={<Esqueleto />}><Conteudo /></Suspense>; }
function Quadro({ etapas, itens, campo, mover, abrir, cartao }) {
  const [alvo, setAlvo] = useState(null);
  return (<div className="kanban">{etapas.map((s, i) => { const arr = itens.filter((p) => p[campo] === s);
    return (<div key={s} className={'col' + (alvo === s ? ' alvo' : '')} onDragOver={(e) => { e.preventDefault(); setAlvo(s); }} onDragLeave={() => setAlvo(null)} onDrop={(e) => { setAlvo(null); const p = itens.find((x) => x.id === e.dataTransfer.getData('id')); if (p && p[campo] !== s) mover(p, s); }}>
      <b style={{ padding: '2px 4px', fontSize: 13 }}>{s} <span className="mute">{arr.length}</span></b>
      {arr.map((p) => <div key={p.id} className="lcard" draggable onDragStart={(e) => e.dataTransfer.setData('id', p.id)} onClick={() => abrir(p)}><span className="ir" aria-hidden="true">↗</span>{cartao(p)}
        <div style={{ display: 'flex', gap: 4 }} onClick={(e) => e.stopPropagation()}>{i > 0 && <button className="chip" onClick={() => mover(p, etapas[i - 1])}>←</button>}{i < etapas.length - 1 && <button className="chip" onClick={() => mover(p, etapas[i + 1])}>{etapas[i + 1]} →</button>}</div></div>)}
    </div>); })}</div>);
}
function Conteudo() {
  const [aba, setAba] = useState(useSearchParams().get('aba') || 'criativos'); const [cli, setCli] = useState(''); const [ed, setEd] = useState(null); const hoje = hojeISO();
  const d = useCarga(async (s) => {
    const [cfg, cls, fmts, posts, cri, camp, mod] = await Promise.all([config(), q(s.from('clientes').select('id,nome').neq('status', 'Encerrado').order('nome')), q(s.from('listas').select('valor').eq('tipo', 'formato_post').eq('ativo', true).order('ordem')),
      q(s.from('posts').select('*, clientes(nome)').order('data')), q(s.from('criativos').select('*, clientes(nome)').order('criado_em')), q(s.from('campanhas').select('*, campanha_clientes(cliente_id)').order('data_principal', { ascending: false })), q(s.from('modelos_campanha').select('*').order('nome'))]);
    return { cfg, cls, fmts: fmts.map((x) => x.valor), posts, cri, camp, mod };
  }, []);
  if (d.carregando || d.erro) return <><h1 className="h1">Conteúdo</h1><Estado {...d} /></>;
  const max = d.cfg.criativo_max_dias || 21, opCli = d.cls.map((c) => [c.id, c.nome]), f = (arr) => arr.filter((x) => !cli || x.cliente_id === cli);
  const upd = (t, id, v) => q(sb().from(t).update(v).eq('id', id)).then(d.recarregar).catch((e) => alert(e.message));
  const moverCri = (p, s) => upd('criativos', p.id, { etapa: s, ...(s === 'No ar' && !p.subiu_em ? { subiu_em: hoje } : {}), ...(s === 'Pausado/Trocado' ? { pausado_em: hoje } : {}) });
  const salvarEm = (t, id, v) => q(id ? sb().from(t).update(v).eq('id', id) : sb().from(t).insert(v)).then(d.recarregar);
  const apagar = (t, id) => q(sb().from(t).delete().eq('id', id)).then(d.recarregar);
  const semCli = !d.cls.length && <Vazio>Cadastre um cliente primeiro.</Vazio>;
  const alertas = d.cri.filter((c) => c.etapa === 'No ar' && c.subiu_em && diff(hoje, c.subiu_em) > max).length;
  async function salvarCampanha(v) {
    const { clientes: cs, ...c } = v;
    let id = ed.id;
    if (id) await q(sb().from('campanhas').update(c).eq('id', id)); else id = (await q(sb().from('campanhas').insert(c).select().single())).id;
    await q(sb().from('campanha_clientes').delete().eq('campanha_id', id));
    if (cs.length) await q(sb().from('campanha_clientes').insert(cs.map((cliente_id) => ({ campanha_id: id, cliente_id }))));
    const m = d.mod.find((x) => x.id === c.modelo_id);
    if (m && !ed.id) { const ps = cs.flatMap((cliente_id) => (m.itens || []).map((it, i) => ({ cliente_id, campanha_id: id, slot_modelo: i, data: addDias(c.data_principal, it.offset || 0), formato: it.formato || 'Reels', tema: c.nome + ' · ' + it.nome })));
      if (ps.length) await q(sb().from('posts').insert(ps)); }
    d.recarregar();
  }
  return (<>
    <div className="topo"><h1 className="h1">Conteúdo</h1>
      <select className="btn" value={cli} onChange={(e) => setCli(e.target.value)}><option value="">Todos os clientes</option>{d.cls.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
    <Abas abas={[['criativos', 'Criativos de anúncio' + (alertas ? ' · ' + alertas + ' alerta' : '')], ['posts', 'Posts'], ['campanhas', 'Campanhas'], ['modelos', 'Modelos']]} ativa={aba} mudar={setAba} />
    {aba === 'criativos' && <>{semCli}<div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}><span className="mute">Criativo no ar há mais de {max} dias fica em vermelho: hora de trocar.</span><button className="btn pri" disabled={!d.cls.length} onClick={() => setEd({ t: 'cri', cliente_id: cli || d.cls[0]?.id, etapa: 'Material recebido' })}>+ Criativo</button></div>
      <Quadro etapas={ETAPAS_CRIATIVO} itens={f(d.cri)} campo="etapa" mover={moverCri} abrir={(p) => setEd({ ...p, t: 'cri' })} cartao={(p) => { const dias = p.etapa === 'No ar' && p.subiu_em ? diff(hoje, p.subiu_em) : null;
        return <><div className="mute">{p.clientes?.nome}{p.formato ? ' · ' + p.formato : ''}</div><div className="b">{p.nome}</div>{dias != null && <span className={dias > max ? 'tag r' : 'mute'}>{dias} dias no ar{dias > max ? ' · trocar' : ''}</span>}</>; }} /></>}
    {aba === 'posts' && <>{semCli}<div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}><button className="btn pri" disabled={!d.cls.length} onClick={() => setEd({ t: 'post', cliente_id: cli || d.cls[0]?.id, data: hoje, status: 'Pauta', formato: d.fmts[0] })}>+ Post</button></div>
      <Quadro etapas={ETAPAS_POST} itens={f(d.posts)} campo="status" mover={(p, s) => upd('posts', p.id, { status: s })} abrir={(p) => setEd({ ...p, t: 'post', hora: p.hora?.slice(0, 5) })}
        cartao={(p) => <><div className={p.status !== 'Publicado' && p.data < hoje ? 'late' : 'mute'}>{dm(p.data)} · {p.formato} · {p.clientes?.nome}</div><div className="b">{p.tema}</div></>} /></>}
    {aba === 'campanhas' && <div className="card"><div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn pri" onClick={() => setEd({ t: 'camp', clientes: cli ? [cli] : [], data_principal: hoje, inicio: hoje, fim: hoje })}>+ Campanha</button></div>
      {!d.camp.length && <Vazio>Nenhuma campanha. Crie uma a partir de um modelo e os posts entram no quadro de cada cliente.</Vazio>}
      {d.camp.filter((c) => !cli || c.campanha_clientes.some((x) => x.cliente_id === cli)).map((c) => <div key={c.id} className="row" style={{ cursor: 'pointer' }} onClick={() => setEd({ ...c, t: 'camp', clientes: c.campanha_clientes.map((x) => x.cliente_id) })}>
        <div style={{ flex: 1 }}><b>{c.nome}</b><div className="mute">{dm(c.inicio)} a {dm(c.fim)} · dia principal {dm(c.data_principal)} · {c.campanha_clientes.map((x) => d.cls.find((k) => k.id === x.cliente_id)?.nome).filter(Boolean).join(', ') || 'sem clientes'}</div></div>
        <span className="mute">{d.posts.filter((p) => p.campanha_id === c.id).length} posts</span></div>)}</div>}
    {aba === 'modelos' && <div className="card"><div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn pri" onClick={() => setEd({ t: 'mod', linhas: '-3;Anúncio da oferta;Carrossel\n0;É hoje;Reels' })}>+ Modelo</button></div>
      {!d.mod.length && <Vazio>Nenhum modelo.</Vazio>}
      {d.mod.map((m) => <div key={m.id} className="row" style={{ cursor: 'pointer' }} onClick={() => setEd({ ...m, t: 'mod', linhas: (m.itens || []).map((i) => [i.offset, i.nome, i.formato].join(';')).join('\n') })}><div style={{ flex: 1 }}><b>{m.nome}</b><div className="mute">{(m.itens || []).map((i) => 'D' + (i.offset >= 0 ? '+' : '') + i.offset + ' ' + i.nome).join(' · ')}</div></div></div>)}</div>}

    {ed?.t === 'cri' && <Formulario titulo={ed.id ? 'Editar criativo' : 'Novo criativo'} inicial={ed} fechar={() => setEd(null)} excluir={ed.id && (() => apagar('criativos', ed.id))}
      salvar={(v) => salvarEm('criativos', ed.id, v)} campos={[{ k: 'cliente_id', l: 'Cliente *', tipo: 'select', req: true, op: opCli }, { k: 'nome', l: 'Nome do criativo *', req: true }, { k: 'etapa', l: 'Etapa *', tipo: 'select', req: true, op: ETAPAS_CRIATIVO },
        { k: 'formato', l: 'Formato', tipo: 'select', op: d.fmts }, { k: 'campanha_meta', l: 'Campanha no Meta' }, { k: 'subiu_em', l: 'Subiu em', tipo: 'date' }, { k: 'pausado_em', l: 'Pausado em', tipo: 'date' }, { k: 'link_arquivo', l: 'Link do arquivo', full: true }, { k: 'resultado', l: 'Resultado', tipo: 'textarea' }]} />}
    {ed?.t === 'post' && <Formulario titulo={ed.id ? 'Editar post' : 'Novo post'} inicial={ed} fechar={() => setEd(null)} excluir={ed.id && (() => apagar('posts', ed.id))}
      salvar={(v) => salvarEm('posts', ed.id, v)} campos={[{ k: 'cliente_id', l: 'Cliente *', tipo: 'select', req: true, op: opCli }, { k: 'tema', l: 'Tema *', req: true }, { k: 'data', l: 'Data *', tipo: 'date', req: true }, { k: 'hora', l: 'Hora', tipo: 'time' },
        { k: 'formato', l: 'Formato *', tipo: 'select', req: true, op: d.fmts }, { k: 'status', l: 'Etapa *', tipo: 'select', req: true, op: ETAPAS_POST }, { k: 'legenda', l: 'Legenda', tipo: 'textarea' }, { k: 'roteiro', l: 'Roteiro', tipo: 'textarea' },
        { k: 'link_arquivos', l: 'Link dos arquivos', full: true }, { k: 'link_publicado', l: 'Link publicado', full: true, se: (v) => v.status === 'Publicado' }, { k: 'views', l: 'Views', tipo: 'number', se: (v) => v.status === 'Publicado' }, { k: 'pedidos_atribuidos', l: 'Pedidos atribuídos', tipo: 'number', se: (v) => v.status === 'Publicado' }]} />}
    {ed?.t === 'camp' && <Formulario titulo={ed.id ? 'Editar campanha' : 'Nova campanha'} sub={!ed.id && 'Com modelo: cria os posts para cada cliente marcado.'} inicial={ed} fechar={() => setEd(null)} excluir={ed.id && (() => apagar('campanhas', ed.id))} salvar={salvarCampanha}
      campos={[{ k: 'nome', l: 'Nome *', req: true }, { k: 'modelo_id', l: 'Modelo', tipo: 'select', op: d.mod.map((m) => [m.id, m.nome]) }, { k: 'data_principal', l: 'Dia principal *', tipo: 'date', req: true }, { k: 'inicio', l: 'Início *', tipo: 'date', req: true }, { k: 'fim', l: 'Fim *', tipo: 'date', req: true },
        { k: 'objetivo', l: 'Objetivo', full: true }, { k: 'clientes', l: 'Clientes', tipo: 'multi', op: opCli }]} />}
    {ed?.t === 'mod' && <Formulario titulo={ed.id ? 'Editar modelo' : 'Novo modelo'} inicial={ed} fechar={() => setEd(null)} excluir={ed.id && (() => apagar('modelos_campanha', ed.id))}
      salvar={(v) => salvarEm('modelos_campanha', ed.id, { nome: v.nome, itens: (v.linhas || '').split('\n').filter((l) => l.trim()).map((l) => { const [o, n, fm] = l.split(';'); return { offset: Number(o) || 0, nome: (n || '').trim(), formato: (fm || 'Reels').trim() }; }) })}
      campos={[{ k: 'nome', l: 'Nome *', req: true, full: true }, { k: 'linhas', l: 'Posts (um por linha: dias em relação ao dia principal;nome;formato)', tipo: 'textarea', rows: 8 }]} />}
  </>);
}
