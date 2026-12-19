'use client';
import { useState } from 'react';
import { q, sb, useCarga, limparEu, tudo, limparConfig } from '@/lib/db';
import { Abas, Estado, Excluir, Formulario, Vazio } from '@/components/ui';
import Importar from '@/components/Importar';
import { FRENTES, PERFIS, CICLO_NOME, brl, frenteNome, baixarCSV, hojeISO } from '@/lib/regras';
const NOMES = { canal_inbound: 'Canais Inbound', canal_outbound: 'Canais Outbound', canal_outro: 'Canais Outro', motivo_perda: 'Motivos de perda', motivo_encerramento: 'Motivos de encerramento', tipo_evento: 'Tipos de evento', formato_post: 'Formatos de post', tipo_contato: 'Tipos de contato', resultado_contato: 'Resultados de contato', segmento: 'Segmentos' };
const TABELAS = ['leads', 'lead_contatos', 'clientes', 'contratacoes', 'parcelas', 'pendencias', 'verba_semanal', 'desempenho', 'desempenho_semanal', 'campanhas_semanais', 'eventos', 'eventos_series', 'posts', 'criativos', 'campanhas', 'tarefas', 'notas', 'onboarding_passos', 'estrategias', 'decisoes', 'pauta_dia', 'tese_semana', 'notas_semana', 'atividade', 'produtos', 'listas'];
// troca a ordem de dois itens vizinhos
async function trocar(t, a, b, col = 'ordem') { if (!a || !b) return; const x = a[col] === b[col] ? b[col] + 1 : b[col]; await q(sb().from(t).update({ [col]: x }).eq('id', a.id)); await q(sb().from(t).update({ [col]: a[col] }).eq('id', b.id)); }
const Setas = ({ arr, i, t, rec, col }) => <span style={{ display: 'inline-flex', gap: 4 }}><button className="btn" disabled={!i} onClick={() => trocar(t, arr[i], arr[i - 1], col).then(rec)} aria-label="Subir">↑</button><button className="btn" disabled={i === arr.length - 1} onClick={() => trocar(t, arr[i], arr[i + 1], col).then(rec)} aria-label="Descer">↓</button></span>;

export default function Config() {
  const [aba, setAba] = useState(typeof location !== 'undefined' && location.hash === '#importar' ? 'dados' : 'produtos');
  const d = useCarga(async () => ({}), []);
  if (d.carregando) return <h1 className="h1">Configurações</h1>;
  if (!d.admin) return <><h1 className="h1">Configurações</h1><Vazio>Só o Admin altera as configurações. Fale com o responsável pela Central.</Vazio></>;
  return (<><h1 className="h1">Configurações</h1>
    <Abas abas={[['produtos', 'Produtos'], ['listas', 'Listas'], ['alertas', 'Limites de alerta'], ['usuarios', 'Usuários e perfis'], ['rotina', 'Rotina do bloco'], ['onboarding', 'Modelo de onboarding'], ['dados', 'Importar e exportar']]} ativa={aba} mudar={setAba} />
    {aba === 'produtos' && <Produtos />}{aba === 'listas' && <Listas />}{aba === 'alertas' && <Alertas />}{aba === 'usuarios' && <Usuarios />}
    {aba === 'rotina' && <Rotina />}{aba === 'onboarding' && <Modelo />}{aba === 'dados' && <Dados />}</>);
}

function Produtos() {
  const d = useCarga((s) => tudo({ ps: q(s.from('produtos').select('*, produto_frentes(frente)').order('tipo').order('nome')) }), []); const [ed, setEd] = useState(null);
  async function salvar(v) { const { frentes, entreg, ...p } = v; p.entregaveis = (entreg || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const id = ed.id || (await q(sb().from('produtos').insert(p).select().single())).id; if (ed.id) await q(sb().from('produtos').update(p).eq('id', id));
    await q(sb().from('produto_frentes').delete().eq('produto_id', id)); if (frentes.length) await q(sb().from('produto_frentes').insert(frentes.map((frente) => ({ produto_id: id, frente })))); d.recarregar(); }
  return (<div className="card"><div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn dark" onClick={() => setEd({ tipo: 'Recorrente', ativo: true, frentes: [] })}>+ Produto</button></div>
    <Estado {...d} vazio={d.ps && !d.ps.length && 'Nenhum produto.'}>{d.ps?.map((p) => <div key={p.id} className="row" style={{ cursor: 'pointer', opacity: p.ativo ? 1 : .5 }} onClick={() => setEd({ ...p, frentes: p.produto_frentes.map((f) => f.frente), entreg: (p.entregaveis || []).join('\n') })}>
      <div style={{ flex: 1 }}><b>{p.nome}</b> <span className="tag">{p.tipo}</span>{!p.ativo && <span className="tag">inativo</span>}<div className="mute">{p.codigo} · {p.produto_frentes.map((f) => frenteNome(f.frente)).join(', ') || 'sem frentes'}{p.prazo_dias ? ' · ' + p.prazo_dias + ' dias' : ''}</div></div><b>{p.preco == null ? 'a definir' : brl(p.preco)}</b></div>)}</Estado>
    {ed && <Formulario titulo={ed.id ? 'Editar produto' : 'Novo produto'} inicial={ed} fechar={() => setEd(null)} salvar={salvar} excluir={ed.id && (async () => { await q(sb().from('produtos').delete().eq('id', ed.id)); d.recarregar(); })}
      campos={[{ k: 'nome', l: 'Nome *', req: true }, { k: 'codigo', l: 'Código' }, { k: 'preco', l: 'Preço (vazio = a definir)', tipo: 'number' }, { k: 'tipo', l: 'Tipo *', tipo: 'select', req: true, op: ['Recorrente', 'Avulso', 'Produto digital'] },
        { k: 'prazo_dias', l: 'Prazo (dias, avulso)', tipo: 'number' }, { k: 'ativo', l: 'Ativo', tipo: 'check' }, { k: 'frentes', l: 'Frentes que o produto liga', tipo: 'multi', op: FRENTES }, { k: 'entreg', l: 'Entregáveis (um por linha)', tipo: 'textarea' }]} />}
  </div>);
}

function Listas() {
  const d = useCarga((s) => tudo({ it: q(s.from('listas').select('*').order('ordem')) }), []); const [sel, setSel] = useState('canal_inbound'); const [novo, setNovo] = useState(''); const [ed, setEd] = useState(null); const [erro, setErro] = useState('');
  const tipos = [...new Set([...Object.keys(NOMES), ...(d.it || []).map((i) => i.tipo)])], arr = (d.it || []).filter((i) => i.tipo === sel);
  async function add(e) { e.preventDefault(); if (!novo.trim()) return; setErro(''); try { await q(sb().from('listas').insert({ tipo: sel, valor: novo.trim(), ordem: (arr.at(-1)?.ordem || 0) + 1 })); setNovo(''); d.recarregar(); } catch (x) { setErro(x.message); } }
  return (<div className="card"><div className="abas">{tipos.map((k) => <button key={k} className={'chip' + (sel === k ? ' on' : '')} onClick={() => setSel(k)}>{NOMES[k] || k}</button>)}</div>
    <Estado {...d} vazio={d.it && !arr.length && 'Lista vazia.'}>{arr.map((i, k) => <div key={i.id} className="row" style={{ opacity: i.ativo ? 1 : .5 }}><span style={{ flex: 1 }}>{i.valor}{!i.ativo && ' (oculto)'}</span>
      <Setas arr={arr} i={k} t="listas" rec={d.recarregar} /><button className="btn" onClick={() => setEd(i)}>Renomear</button>
      <button className="btn" onClick={() => q(sb().from('listas').update({ ativo: !i.ativo }).eq('id', i.id)).then(d.recarregar)}>{i.ativo ? 'Ocultar' : 'Mostrar'}</button>
      <Excluir onConfirm={async () => { await q(sb().from('listas').delete().eq('id', i.id)); d.recarregar(); }} /></div>)}</Estado>
    <form onSubmit={add} style={{ display: 'flex', gap: 8, marginTop: 10 }}><input className="inp" style={{ flex: 1 }} value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Novo item" /><button className="btn dark">Adicionar</button></form>
    {erro && <div className="err">{erro}</div>}
    <p className="mute">Renomear não altera leads antigos que já usam o nome anterior.</p>
    {ed && <Formulario titulo="Renomear item" inicial={ed} fechar={() => setEd(null)} campos={[{ k: 'valor', l: 'Nome *', req: true }]} salvar={(v) => q(sb().from('listas').update(v).eq('id', ed.id)).then(d.recarregar)} />}
  </div>);
}

function Alertas() {
  const d = useCarga((s) => tudo({ cs: q(s.from('config').select('*').order('chave')) }), []); const [v, setV] = useState({}); const [ok, setOk] = useState('');
  async function salvar() { try { for (const [chave, valor] of Object.entries(v)) await q(sb().from('config').update({ valor }).eq('chave', chave)); setV({}); limparConfig(); setOk('Salvo'); d.recarregar(); } catch (e) { setOk(e.message); } }
  return (<div className="card"><Estado {...d}>{d.cs?.map((c) => <div key={c.chave} className="row"><span style={{ flex: 1 }}>{c.descricao || c.chave}</span><input className="inp" style={{ width: 90 }} value={v[c.chave] ?? c.valor} onChange={(e) => setV({ ...v, [c.chave]: e.target.value })} /></div>)}</Estado>
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, alignItems: 'center', marginTop: 10 }}>{ok && <span className="mute">{ok}</span>}<button className="btn pri" disabled={!Object.keys(v).length} onClick={salvar}>Salvar limites</button></div></div>);
}

function Usuarios() {
  const d = useCarga((s) => tudo({ us: q(s.from('profiles').select('*').order('criado_em')), cls: q(s.from('clientes').select('id,nome').neq('status', 'Encerrado').order('nome')), m: q(s.from('cliente_membros').select('*')) }), []);
  const [ed, setEd] = useState(null); const [novo, setNovo] = useState(false);
  async function salvar(v) { const { clientes, ...p } = v; await q(sb().from('profiles').update(p).eq('id', ed.id)); await q(sb().from('cliente_membros').delete().eq('user_id', ed.id));
    if (clientes?.length) await q(sb().from('cliente_membros').insert(clientes.map((cliente_id) => ({ cliente_id, user_id: ed.id })))); limparEu(); d.recarregar(); }
  async function criar(v) { const { data, error } = await sb().functions.invoke('usuarios', { body: v }); if (error || data?.erro) throw new Error((data?.erro || error.message) + ' — alternativa: Supabase → Authentication → Add user, com Auto Confirm.'); d.recarregar(); }
  return (<div className="pilha"><div className="card"><div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn dark" onClick={() => setNovo(true)}>+ Usuário</button></div>
    <Estado {...d}>{d.us?.map((u) => <div key={u.id} className="row" style={{ cursor: 'pointer', opacity: u.ativo ? 1 : .5 }} onClick={() => setEd({ ...u, clientes: d.m.filter((x) => x.user_id === u.id).map((x) => x.cliente_id) })}>
      <div style={{ flex: 1 }}><b>{u.nome}</b> <span className="tag">{PERFIS.find((p) => p[0] === u.perfil)?.[1]}</span>{!u.ativo && <span className="tag">inativo</span>}<div className="mute">{u.email} · {u.perfil === 'admin' ? 'todos os clientes' : u.perfil === 'comercial' ? 'leads' : d.m.filter((x) => x.user_id === u.id).map((x) => d.cls.find((c) => c.id === x.cliente_id)?.nome).filter(Boolean).join(', ') || 'nenhum cliente atribuído'}</div></div></div>)}</Estado></div>
    <div className="card"><b>O que cada perfil vê</b>{[['Admin', 'Tudo, incluindo contratos, parcelas e acessos'], ['Comercial', 'Leads, funil, painel comercial e calls'], ['Tráfego', 'Clientes atribuídos que têm Tráfego: verba, desempenho, criativos, onboarding'], ['Operacional', 'Clientes atribuídos: conteúdo, pendências, blocos, onboarding']].map(([a, b]) => <div key={a} className="row"><b style={{ width: 110 }}>{a}</b><span className="mute">{b}</span></div>)}</div>
    {ed && <Formulario titulo="Editar usuário" sub={ed.email} inicial={ed} fechar={() => setEd(null)} salvar={salvar}
      campos={[{ k: 'nome', l: 'Nome *', req: true }, { k: 'perfil', l: 'Perfil *', tipo: 'select', req: true, op: PERFIS }, { k: 'ativo', l: 'Ativo (desmarque para bloquear o acesso)', tipo: 'check' }, { k: 'clientes', l: 'Clientes atribuídos (Tráfego e Operacional)', tipo: 'multi', op: (d.cls || []).map((c) => [c.id, c.nome]), se: (v) => ['trafego', 'operacional'].includes(v.perfil) }]} />}
    {novo && <Formulario titulo="Novo usuário" sub="A pessoa entra com este e-mail e senha." inicial={{ perfil: 'operacional' }} fechar={() => setNovo(false)} salvar={criar} textoSalvar="Criar usuário"
      campos={[{ k: 'nome', l: 'Nome *', req: true }, { k: 'email', l: 'E-mail *', req: true, tipo: 'email' }, { k: 'senha', l: 'Senha (mín. 6) *', req: true }, { k: 'perfil', l: 'Perfil *', tipo: 'select', req: true, op: PERFIS }]} />}
  </div>);
}

function Rotina() {
  const d = useCarga((s) => tudo({ it: q(s.from('rotina_itens').select('*').order('semana_ciclo', { nullsFirst: false }).order('ordem')) }), []); const [ed, setEd] = useState(null);
  const grupos = [1, 2, 3, 4, 5, null];
  return (<div className="pilha"><div className="card" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><span className="mute" style={{ flex: 1 }}>Checklist do bloco de entrega. A semana do mês (S1–S4) decide os itens; cada item só aparece para clientes com a frente marcada. “Toda semana” entra em todos os blocos.</span>
    <button className="btn dark" onClick={() => setEd({ semana_ciclo: 1, minutos: 15, ativo: true })}>+ Item</button></div>
    <Estado {...d}>{grupos.map((g) => { const arr = (d.it || []).filter((i) => i.semana_ciclo === g); return (<div key={String(g)} className="card"><b>{g ? CICLO_NOME[g] : 'Toda semana'}</b> <span className="mute">{arr.reduce((s, i) => s + (i.ativo ? i.minutos : 0), 0)} min</span>
      {!arr.length && <Vazio>Nenhum item.</Vazio>}
      {arr.map((i, k) => <div key={i.id} className="row" style={{ opacity: i.ativo ? 1 : .5 }}><span style={{ flex: 1 }}>{i.titulo} <span className="mute">· {frenteNome(i.frente)} · {i.minutos} min</span></span><Setas arr={arr} i={k} t="rotina_itens" rec={d.recarregar} /><button className="btn" onClick={() => setEd({ ...i, semana_ciclo: i.semana_ciclo ?? '' })}>Editar</button></div>)}</div>); })}</Estado>
    {ed && <Formulario titulo={ed.id ? 'Editar item' : 'Novo item'} inicial={ed} fechar={() => setEd(null)} excluir={ed.id && (async () => { await q(sb().from('rotina_itens').delete().eq('id', ed.id)); d.recarregar(); })}
      salvar={(v) => q(ed.id ? sb().from('rotina_itens').update(v).eq('id', ed.id) : sb().from('rotina_itens').insert({ ...v, ordem: 99 })).then(d.recarregar)}
      campos={[{ k: 'titulo', l: 'Item *', req: true, full: true }, { k: 'semana_ciclo', l: 'Semana', tipo: 'select', num: true, op: [[1, 'S1 · Criativo'], [2, 'S2 · Oferta + Cardápio'], [3, 'S3 · Recompra'], [4, 'S4 · GMN + Relatório'], [5, 'Semana de ajustes']], ajuda: 'Vazio = toda semana' },
        { k: 'frente', l: 'Frente', tipo: 'select', op: FRENTES, ajuda: 'Vazio = todos os clientes' }, { k: 'minutos', l: 'Minutos *', tipo: 'number', req: true }, { k: 'ativo', l: 'Ativo', tipo: 'check' }]} />}
  </div>);
}

function Modelo() {
  const d = useCarga((s) => tudo({ it: q(s.from('onboarding_modelo').select('*').order('fase_ordem').order('ordem')) }), []); const [ed, setEd] = useState(null); const [fase, setFase] = useState(null);
  const fases = [...new Map((d.it || []).map((i) => [i.fase_ordem + '|' + i.fase, { ordem: i.fase_ordem, nome: i.fase }])).values()];
  const moverFase = async (a, b) => { if (!a || !b) return; await q(sb().from('onboarding_modelo').update({ fase_ordem: -1 }).eq('fase', a.nome).eq('fase_ordem', a.ordem)); await q(sb().from('onboarding_modelo').update({ fase_ordem: a.ordem }).eq('fase', b.nome).eq('fase_ordem', b.ordem)); await q(sb().from('onboarding_modelo').update({ fase_ordem: b.ordem }).eq('fase_ordem', -1)); d.recarregar(); };
  const perfil = (p) => PERFIS.find((x) => x[0] === p)?.[1] || '—';
  return (<div className="pilha"><div className="card" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><span className="mute" style={{ flex: 1 }}>Copiado para cada cliente novo em Onboarding (D+0 = dia em que vira cliente). Mudanças aqui valem para os próximos clientes.</span>
    <button className="btn dark" onClick={() => setFase({ _novo: true, nome: '' })}>+ Fase</button></div>
    <Estado {...d} vazio={d.it && !d.it.length && 'Modelo vazio. Crie a primeira fase.'}>{fases.map((f, fi) => { const arr = d.it.filter((i) => i.fase === f.nome && i.fase_ordem === f.ordem), ds = arr.map((i) => i.prazo_dias);
      return (<div key={f.ordem + f.nome} className="card"><div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ flex: 1 }}>{fi + 1}. {f.nome} <span className="mute">D{Math.min(...ds)}{Math.max(...ds) > Math.min(...ds) ? '–D' + Math.max(...ds) : ''}</span></b>
        <button className="btn" disabled={!fi} onClick={() => moverFase(f, fases[fi - 1])}>↑</button><button className="btn" disabled={fi === fases.length - 1} onClick={() => moverFase(f, fases[fi + 1])}>↓</button>
        <button className="btn" onClick={() => setFase({ ...f, antigo: f.nome })}>Renomear</button><button className="btn" onClick={() => setEd({ fase: f.nome, fase_ordem: f.ordem, ordem: (arr.at(-1)?.ordem || 0) + 1, prazo_dias: Math.max(...ds), ativo: true })}>+ Passo</button>
        <Excluir texto="Excluir fase" onConfirm={async () => { await q(sb().from('onboarding_modelo').delete().eq('fase', f.nome).eq('fase_ordem', f.ordem)); d.recarregar(); }} /></div>
        {arr.map((i, k) => <div key={i.id} className="row" style={{ opacity: i.ativo ? 1 : .5 }}><span style={{ flex: 1 }}>{i.titulo} <span className="mute">· D+{i.prazo_dias} · {perfil(i.responsavel_perfil)}</span></span><Setas arr={arr} i={k} t="onboarding_modelo" rec={d.recarregar} /><button className="btn" onClick={() => setEd(i)}>Editar</button></div>)}</div>); })}</Estado>
    {ed && <Formulario titulo={ed.id ? 'Editar passo' : 'Novo passo'} sub={ed.fase} inicial={ed} fechar={() => setEd(null)} excluir={ed.id && (async () => { await q(sb().from('onboarding_modelo').delete().eq('id', ed.id)); d.recarregar(); })}
      salvar={(v) => q(ed.id ? sb().from('onboarding_modelo').update(v).eq('id', ed.id) : sb().from('onboarding_modelo').insert({ ...v, fase: ed.fase, fase_ordem: ed.fase_ordem, ordem: ed.ordem })).then(d.recarregar)}
      campos={[{ k: 'titulo', l: 'Passo *', req: true, full: true }, { k: 'prazo_dias', l: 'Prazo (D+)', tipo: 'number', req: true }, { k: 'responsavel_perfil', l: 'Responsável', tipo: 'select', op: PERFIS }, { k: 'ativo', l: 'Ativo', tipo: 'check' }]} />}
    {fase && <Formulario titulo={fase._novo ? 'Nova fase' : 'Renomear fase'} inicial={fase} fechar={() => setFase(null)} campos={[{ k: 'nome', l: 'Nome da fase *', req: true }, ...(fase._novo ? [{ k: 'primeiro', l: 'Primeiro passo *', req: true }, { k: 'prazo', l: 'Prazo (D+)', tipo: 'number' }] : [])]}
      salvar={async (v) => { if (fase._novo) await q(sb().from('onboarding_modelo').insert({ fase: v.nome, fase_ordem: (fases.at(-1)?.ordem || 0) + 1, ordem: 1, titulo: v.primeiro, prazo_dias: v.prazo || 0 }));
        else await q(sb().from('onboarding_modelo').update({ fase: v.nome }).eq('fase', fase.antigo).eq('fase_ordem', fase.ordem)); d.recarregar(); }} />}
  </div>);
}

function Dados() {
  const [imp, setImp] = useState(false); const [msg, setMsg] = useState('');
  async function exportar(t) { setMsg(''); try { baixarCSV(t, await q(sb().from(t).select('*').limit(20000))); } catch (e) { setMsg(e.message); } }
  async function backup() { setMsg('Gerando…'); try { const o = {}; for (const t of TABELAS) o[t] = await q(sb().from(t).select('*').limit(20000)); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' })); a.download = 'central-kurtz-' + hojeISO() + '.json'; a.click(); setMsg('Backup baixado.'); } catch (e) { setMsg(e.message); } }
  return (<div className="pilha"><div className="card" id="importar"><b>Importar leads</b><p className="mute">Planilha CSV ou Excel. A Central mostra uma prévia antes de gravar.</p><button className="btn dark" onClick={() => setImp(true)}>Importar planilha</button></div>
    <div className="card"><b>Exportar</b><p className="mute">CSV por tabela (abre no Excel) ou backup completo em JSON.</p>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{TABELAS.map((t) => <button key={t} className="chip" onClick={() => exportar(t)}>{t}</button>)}</div>
      <button className="btn pri" style={{ marginTop: 10 }} onClick={backup}>Baixar backup completo</button>{msg && <div className="aviso" style={{ marginTop: 8 }}>{msg}</div>}</div>
    {imp && <Importar fechar={() => setImp(false)} />}</div>);
}
