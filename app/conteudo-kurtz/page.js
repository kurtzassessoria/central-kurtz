'use client';
import { useState } from 'react';
import { q, sb, useCarga } from '@/lib/db';
import { Abas, Estado, Formulario, Vazio } from '@/components/ui';
import { hojeISO, dm } from '@/lib/regras';
import { Linkar } from '@/components/Pauta';
const ETAPAS = ['Ideia', 'Roteiro', 'Gravado', 'Editado', 'Publicado'], COR = ['#7A7F88', '#2F6FEB', '#C0267A', '#B86E00', '#16884A'], MARCAS = ['Kurtz', 'Pessoal'], FORMATOS = ['Reels', 'Carrossel', 'Stories', 'Post estático', 'Vídeo longo', 'Live'];
// Conteúdo Kurtz: documenta o conteúdo da marca pessoal e da Kurtz (ideia → publicado). Colaboradores com perfil "Conteúdo" veem só esta seção.
export default function ConteudoKurtz() {
  const hoje = hojeISO(); const [marca, setMarca] = useState(''); const [vista, setVista] = useState('quadro'); const [ed, setEd] = useState(null); const [arq, setArq] = useState(false); const [alvo, setAlvo] = useState(null);
  const d = useCarga(async (s) => { const [it, ps] = await Promise.all([q(s.from('conteudo_kurtz').select('*').order('data', { nullsFirst: false })), q(s.from('profiles').select('id,nome').eq('ativo', true))]); return { it, ps }; }, []);
  if (d.carregando || d.erro) return <><div className="topo"><h1 className="h1">Conteúdo Kurtz</h1></div><Estado {...d} /></>;
  const nome = (id) => d.ps.find((p) => p.id === id)?.nome, base = d.it.filter((x) => !!x.arquivado === arq && (!marca || x.marca === marca));
  const mover = (x, etapa) => q(sb().from('conteudo_kurtz').update({ etapa, atualizado_em: new Date().toISOString() }).eq('id', x.id)).then(d.recarregar);
  const campos = [{ k: 'marca', l: 'Marca *', tipo: 'select', req: true, op: MARCAS }, { k: 'etapa', l: 'Etapa *', tipo: 'select', req: true, op: ETAPAS }, { k: 'tema', l: 'Tema *', req: true, full: true },
    { k: 'data', l: 'Data de publicação', tipo: 'date' }, { k: 'formato', l: 'Formato', tipo: 'select', op: FORMATOS }, { k: 'pilar', l: 'Pilar de conteúdo' }, { k: 'dono_alvo', l: 'Para quem (público)' },
    { k: 'tese', l: 'Tese / ideia central', tipo: 'textarea' }, { k: 'gancho', l: 'Gancho (primeiros 3 segundos)', tipo: 'textarea', rows: 2 }, { k: 'roteiro', l: 'Roteiro', tipo: 'textarea', rows: 8 }, { k: 'legenda', l: 'Legenda', tipo: 'textarea', rows: 5 },
    { k: 'cta', l: 'CTA' }, { k: 'metrica_alvo', l: 'Métrica alvo' }, { k: 'responsavel', l: 'Responsável', tipo: 'select', op: d.ps.map((p) => [p.id, p.nome]) }, { k: 'link', l: 'Link (arquivos ou post publicado)', full: true }, { k: 'arquivado', l: 'Arquivado', tipo: 'check' }];
  const abrir = (x) => setEd(x || { marca: marca || 'Kurtz', etapa: 'Ideia', data: hoje, formato: 'Reels' });
  const Card = ({ x }) => (<div className="lcard" draggable onDragStart={(e) => e.dataTransfer.setData('id', x.id)} onClick={() => abrir(x)}>
    <span className="ir" aria-hidden="true">↗</span>
    <b style={{ fontSize: 14, paddingRight: 34 }}>{x.tema}</b>
    {(x.gancho || x.tese) && <span className="mute" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{x.gancho || x.tese}</span>}
    <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}><span className={'tag' + (x.marca === 'Kurtz' ? ' r' : ' g')}>{x.marca}</span>{x.formato && <span className="tag">{x.formato}</span>}</span>
    <span className="mute" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{x.data && <span>{dm(x.data)}</span>}{x.responsavel && <span className="av">{(nome(x.responsavel) || '?')[0]}</span>}{x.link && <span onClick={(e) => e.stopPropagation()}><Linkar texto={x.link} forcar="url" /></span>}</span>
  </div>);
  return (<>
    <div className="topo"><h1 className="h1">Conteúdo Kurtz · {base.length}</h1>
      <Abas abas={[['quadro', 'Quadro'], ['lista', 'Lista']]} ativa={vista} mudar={setVista} />
      <button className={'btn' + (arq ? ' pri' : '')} onClick={() => setArq(!arq)}>{arq ? 'Voltar aos ativos' : 'Arquivados'}</button>
      <button className="btn pri" onClick={() => abrir(null)}>+ Conteúdo</button></div>
    <div className="filtros"><Abas abas={[['', 'Todas as marcas'], ...MARCAS.map((m) => [m, m === 'Pessoal' ? 'Marca pessoal' : 'Kurtz'])]} ativa={marca} mudar={setMarca} /></div>
    {!d.it.length && <Vazio>Nenhum conteúdo ainda. Registre ideias, roteiros e posts da marca pessoal e da Kurtz aqui, para quem for ajudar nas redes ter tudo no mesmo lugar. <button className="btn dark" onClick={() => abrir(null)}>Primeiro conteúdo</button></Vazio>}
    {d.it.length > 0 && vista === 'quadro' && <div className="kanban">{ETAPAS.map((et, i) => { const arr = base.filter((x) => x.etapa === et);
      return (<div key={et} className={'col' + (alvo === et ? ' alvo' : '')} onDragOver={(e) => { e.preventDefault(); setAlvo(et); }} onDragLeave={() => setAlvo(null)} onDrop={(e) => { setAlvo(null); const x = d.it.find((y) => y.id === e.dataTransfer.getData('id')); if (x && x.etapa !== et) mover(x, et); }}>
        <div style={{ display: 'flex', gap: 6, padding: 4 }}><span className="ponto" style={{ background: COR[i], marginTop: 5 }} /><b style={{ fontSize: 13, flex: 1 }}>{et} <span className="mute">{arr.length}</span></b></div>
        {!arr.length && <span className="mute" style={{ padding: 6 }}>Arraste um conteúdo para cá</span>}{arr.map((x) => <Card key={x.id} x={x} />)}</div>); })}</div>}
    {d.it.length > 0 && vista === 'lista' && <div className="card">{!base.length && <Vazio>Nada por aqui.</Vazio>}{base.map((x) => <div key={x.id} className="row" style={{ cursor: 'pointer' }} onClick={() => abrir(x)}>
      <span className="ponto" style={{ background: COR[ETAPAS.indexOf(x.etapa)] }} /><div style={{ flex: 1, minWidth: 0 }}><b>{x.tema}</b><div className="mute">{[x.marca, x.formato, x.pilar, nome(x.responsavel)].filter(Boolean).join(' · ')}</div></div><span className="tag">{x.etapa}</span><span className="mute" style={{ width: 52 }}>{x.data ? dm(x.data) : ''}</span></div>)}</div>}
    {ed && <Formulario titulo={ed.id ? 'Editar conteúdo' : 'Novo conteúdo'} inicial={ed} fechar={() => setEd(null)} campos={campos}
      salvar={(v) => q(ed.id ? sb().from('conteudo_kurtz').update({ ...v, atualizado_em: new Date().toISOString() }).eq('id', ed.id) : sb().from('conteudo_kurtz').insert(v)).then(d.recarregar)}
      excluir={ed.id && (() => q(sb().from('conteudo_kurtz').delete().eq('id', ed.id)).then(d.recarregar))} />}
  </>);
}
