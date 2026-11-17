'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
const STATUS = ['Onboarding', 'Ativo', 'Em risco', 'Pausado', 'Encerrado'];
const TIPOS_PEND = ['Acessos', 'Aprovação de oferta/preço', 'Aprovação de criativo', 'Material', 'Pagamento', 'Outro'];
const brl = (v) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dm = (d) => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(2, 4) : '—';
const hoje = () => new Date().toLocaleDateString('sv-SE');
const segunda = (d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toLocaleDateString('sv-SE'); };
export default function Pagina() { return <Suspense fallback={<p className="mute">Carregando…</p>}><Ficha /></Suspense>; }
function Ficha() {
  const id = useSearchParams().get('id'); const sb = supabase();
  const [d, setD] = useState(null); const [aba, setAba] = useState('Resumo'); const [f, setF] = useState({}); const [msg, setMsg] = useState('');
  async function carregar() {
    const { data: { user } } = await sb.auth.getUser();
    const q = (t, o = 'id') => sb.from(t).select('*').eq('cliente_id', id).order(o, { ascending: false });
    const [p, c, prod, contr, parc, pend, verba, des, ac] = await Promise.all([sb.from('profiles').select('perfil').eq('id', user.id).single(), sb.from('clientes').select('*').eq('id', id).single(), sb.from('produtos').select('*').eq('ativo', true).order('nome'),
      sb.from('contratacoes').select('*, produtos(nome,tipo)').eq('cliente_id', id).order('inicio', { ascending: false }), sb.from('v_parcelas').select('*').eq('cliente_id', id).order('vencimento'),
      q('pendencias', 'pedido_em'), q('verba_semanal', 'semana'), sb.from('v_desempenho_semanal').select('*').eq('cliente_id', id).order('semana', { ascending: false }), sb.from('clientes_acessos').select('*').eq('cliente_id', id).maybeSingle()]);
    setD({ admin: p.data?.perfil === 'admin', c: c.data, prod: prod.data || [], contr: contr.data || [], parc: parc.data || [], pend: pend.data || [], verba: verba.data || [], des: des.data || [], acessos: ac.data?.notas || '' });
  }
  useEffect(() => { carregar(); }, [id]);
  const ok = (r, limpar = true) => { if (r.error) { setMsg(r.error.message); return false; } setMsg(''); if (limpar) setF({}); carregar(); return true; };
  if (!d) return <p className="mute">Carregando…</p>;
  if (!d.c) return <p>Cliente não encontrado. <Link href="/clientes">Voltar</Link></p>;
  const { c, admin } = d; const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const abas = ['Resumo', 'Pendências', 'Verba', 'Desempenho', ...(admin ? ['Contratações', 'Parcelas', 'Acessos'] : [])];
  const salvarCliente = (campos) => sb.from('clientes').update(campos).eq('id', id).then(ok);
  return (<div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 900 }}>
    <Link href="/clientes" className="mute">← Clientes</Link>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h1 className="h1" style={{ margin: 0, flex: 1 }}>{c.nome}</h1>
      <select className="btn" value={c.status} onChange={(e) => { const s = e.target.value; const motivo = ['Em risco', 'Pausado', 'Encerrado'].includes(s) ? prompt('Motivo:') : null; salvarCliente({ status: s, status_motivo: motivo, encerrado_em: s === 'Encerrado' ? hoje() : null }); if (admin) sb.from('cliente_status_log').insert({ cliente_id: id, status: s, motivo }); }}>{STATUS.map((s) => <option key={s}>{s}</option>)}</select></div>
    {c.status_motivo && <span className="mute">Motivo: {c.status_motivo}</span>}
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{abas.map((a) => <button key={a} className={'chip' + (aba === a ? ' on' : '')} onClick={() => { setAba(a); setF({}); setMsg(''); }}>{a}</button>)}</div>
    {msg && <div className="err">{msg}</div>}

    {aba === 'Resumo' && <form className="card" style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }} onSubmit={(e) => { e.preventDefault(); salvarCliente(f); }}>
      {[['nome', 'Nome'], ['contato_nome', 'Contato'], ['contato_whatsapp', 'WhatsApp'], ['cidade', 'Cidade'], ['segmento', 'Segmento'], ['link_instagram', 'Instagram'], ['link_google', 'Google Meu Negócio'], ['link_cardapio', 'Cardápio online'], ['janela_captacao', 'Janela de captação']].map(([k, l]) =>
        <label key={k} className="field">{l}<input defaultValue={c[k] || ''} onChange={set(k)} /></label>)}
      <label className="field">Plataforma de pedido<select defaultValue={c.plataforma_pedido || ''} onChange={set('plataforma_pedido')}>{['CardápioWeb', 'SAIPOS', 'iFood'].map((x) => <option key={x}>{x}</option>)}</select></label>
      <div style={{ gridColumn: '1/-1', display: 'flex', justifyContent: 'flex-end' }}><button className="btn pri" disabled={!Object.keys(f).length}>Salvar</button></div></form>}

    {aba === 'Pendências' && <>
      <form className="card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); sb.from('pendencias').insert({ cliente_id: id, tipo: f.tipo || 'Outro', descricao: f.descricao, prazo: f.prazo || null }).then(ok); }}>
        <label className="field">Tipo<select value={f.tipo || 'Outro'} onChange={set('tipo')}>{TIPOS_PEND.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="field" style={{ flex: 1, minWidth: 200 }}>O que falta<input required value={f.descricao || ''} onChange={set('descricao')} /></label>
        <label className="field">Prazo<input type="date" value={f.prazo || ''} onChange={set('prazo')} /></label><button className="btn pri">Adicionar</button></form>
      <div className="card">{d.pend.length === 0 && <p className="mute">Nenhuma pendência.</p>}
        {d.pend.map((p) => <div key={p.id} className="row" style={{ opacity: p.resolvido_em ? .5 : 1 }}>
          <div style={{ flex: 1 }}><div className="b">{p.descricao}</div><div className="mute">{p.tipo} · pedido {dm(p.pedido_em)} · prazo {dm(p.prazo)}{p.cobrado_em ? ' · cobrado ' + dm(p.cobrado_em) : ''}{p.resolvido_em ? ' · resolvido ' + dm(p.resolvido_em) + (p.como ? ' (' + p.como + ')' : '') : ''}</div></div>
          {!p.resolvido_em && p.prazo && p.prazo < hoje() && <span className="late">Atrasada</span>}
          {!p.resolvido_em && <><button className="btn" onClick={() => sb.from('pendencias').update({ cobrado_em: hoje() }).eq('id', p.id).then(ok)}>Cobrei</button>
            <button className="btn dark" onClick={() => { const como = p.tipo === 'Aprovação de oferta/preço' ? 'OK no grupo ' + (prompt('Quem deu o OK no grupo?') || '') : prompt('Como foi resolvido? (opcional)') || null; sb.from('pendencias').update({ resolvido_em: hoje(), como }).eq('id', p.id).then(ok); }}>Resolvido</button></>}</div>)}</div></>}

    {aba === 'Verba' && <>
      <form className="card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); sb.from('verba_semanal').upsert({ cliente_id: id, semana: segunda(f.semana ? f.semana + 'T12:00' : undefined), valor: Number(f.valor), pago: !!f.pago, pago_em: f.pago ? hoje() : null }).then(ok); }}>
        <label className="field">Semana (qualquer dia)<input type="date" required value={f.semana || ''} onChange={set('semana')} /></label>
        <label className="field">Valor<input type="number" step="0.01" required value={f.valor || ''} onChange={set('valor')} /></label>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 700 }}><input type="checkbox" checked={!!f.pago} onChange={(e) => setF({ ...f, pago: e.target.checked })} />Já pago</label><button className="btn pri">Salvar</button></form>
      <div className="card">{d.verba.length === 0 && <p className="mute">Nenhuma verba lançada.</p>}
        {d.verba.map((v) => <div key={v.semana} className="row"><span style={{ flex: 1 }} className="b">Semana de {dm(v.semana)}</span><span>{brl(v.valor)}</span>
          {!v.qr_enviado && !v.pago && <button className="btn" onClick={() => sb.from('verba_semanal').update({ qr_enviado: true }).eq('cliente_id', id).eq('semana', v.semana).then(ok)}>QR enviado</button>}
          {v.pago ? <span className="tag g">Pago {dm(v.pago_em)}</span> : <button className="btn dark" onClick={() => sb.from('verba_semanal').update({ pago: true, pago_em: hoje() }).eq('cliente_id', id).eq('semana', v.semana).then(ok)}>Marcar pago</button>}</div>)}</div></>}

    {aba === 'Desempenho' && <>
      <form className="card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); sb.from('desempenho').upsert({ cliente_id: id, granularidade: 'semana', data: segunda(f.semana + 'T12:00'), faturamento_cardapio: Number(f.fat), pedidos: Number(f.ped), faturamento_anuncio: f.fad ? Number(f.fad) : null, origem: 'manual' }, { onConflict: 'cliente_id,granularidade,data,origem' }).then(ok); }}>
        <label className="field">Semana (qualquer dia)<input type="date" required value={f.semana || ''} onChange={set('semana')} /></label>
        <label className="field">Faturamento<input type="number" step="0.01" required value={f.fat || ''} onChange={set('fat')} /></label>
        <label className="field">Pedidos<input type="number" required value={f.ped || ''} onChange={set('ped')} /></label>
        <label className="field">Fat. de anúncio<input type="number" step="0.01" value={f.fad || ''} onChange={set('fad')} /></label><button className="btn pri">Lançar</button></form>
      <div className="card" style={{ overflowX: 'auto' }}>{d.des.length === 0 ? <p className="mute">Nenhuma semana lançada.</p> :
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}><thead><tr className="mute" style={{ textAlign: 'left' }}>{['Semana', 'Faturamento', 'Pedidos', 'Ticket', 'Investido', 'ROAS', 'Custo/pedido'].map((h) => <th key={h} style={{ padding: 6 }}>{h}</th>)}</tr></thead>
          <tbody>{d.des.map((x) => <tr key={x.semana} style={{ borderTop: '1px solid var(--line)' }}><td style={{ padding: 6 }}>{dm(x.semana)}</td><td>{brl(x.fat)}</td><td>{x.ped}</td><td>{brl(x.ticket_medio)}</td><td>{x.investido == null ? '—' : brl(x.investido)}</td><td>{x.roas ? Number(x.roas).toFixed(1) + 'x' : '—'}</td><td>{brl(x.custo_por_pedido)}</td></tr>)}</tbody></table>}</div></>}

    {aba === 'Contratações' && <>
      <form className="card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); const p = d.prod.find((x) => x.id === f.produto);
        if (p.tipo === 'Avulso') return sb.from('projetos').insert({ cliente_id: id, produto_id: p.id, inicio: f.inicio, prazo: f.prazo || f.inicio }).then(ok);
        sb.from('contratacoes').insert({ cliente_id: id, produto_id: p.id, valor: Number(f.valor), inicio: f.inicio, meses: Number(f.meses || 3), periodicidade: f.per || 'mensal' }).then(ok); }}>
        <label className="field">Produto<select required value={f.produto || ''} onChange={(e) => { const p = d.prod.find((x) => x.id === e.target.value); setF({ ...f, produto: e.target.value, valor: p?.preco || '' }); }}><option value="">Escolha…</option>{d.prod.filter((p) => p.tipo !== 'Produto digital').map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.tipo})</option>)}</select></label>
        <label className="field">Valor mensal<input type="number" step="0.01" required value={f.valor || ''} onChange={set('valor')} /></label>
        <label className="field">Início<input type="date" required value={f.inicio || ''} onChange={set('inicio')} /></label>
        <label className="field">Meses<select value={f.meses || '3'} onChange={set('meses')}>{[1, 3, 6, 12].map((m) => <option key={m}>{m}</option>)}</select></label>
        <label className="field">Cobrança<select value={f.per || 'mensal'} onChange={set('per')}>{['mensal', 'quinzenal', 'semanal'].map((m) => <option key={m}>{m}</option>)}</select></label>
        <button className="btn pri">Adicionar</button><p className="mute" style={{ width: '100%', margin: 0 }}>Recorrente gera as parcelas sozinho. Avulso vira projeto.</p></form>
      <div className="card">{d.contr.length === 0 && <p className="mute">Nenhuma contratação.</p>}
        {d.contr.map((x) => <div key={x.id} className="row"><div style={{ flex: 1 }}><div className="b">{x.produtos?.nome}</div><div className="mute">{dm(x.inicio)} a {dm(x.fim)} · {x.meses} meses · {x.periodicidade}</div></div><span>{brl(x.valor)}</span>
          <select className="btn" value={x.status} onChange={(e) => sb.from('contratacoes').update({ status: e.target.value, ate: e.target.value === 'Ativa' ? null : hoje() }).eq('id', x.id).then(ok)}>{['Ativa', 'Pausada', 'Encerrada'].map((s) => <option key={s}>{s}</option>)}</select></div>)}</div></>}

    {aba === 'Parcelas' && <div className="card">{d.parc.length === 0 && <p className="mute">Nenhuma parcela. Cadastre uma contratação recorrente.</p>}
      {d.parc.map((p) => <div key={p.id} className="row"><span style={{ flex: 1 }} className="b">{dm(p.vencimento)}</span><span>{brl(p.valor)}</span>
        <span className={'tag' + (p.status === 'Atrasada' ? ' r' : p.status === 'Paga' ? ' g' : '')}>{p.status}{p.dias_atraso ? ' ' + p.dias_atraso + 'd' : ''}</span>
        {p.paga_em ? <button className="btn" onClick={() => sb.from('parcelas').update({ paga_em: null }).eq('id', p.id).then(ok)}>Desfazer</button> : <button className="btn dark" onClick={() => sb.from('parcelas').update({ paga_em: hoje() }).eq('id', p.id).then(ok)}>Recebi</button>}</div>)}</div>}

    {aba === 'Acessos' && <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span className="mute">Só o Admin vê. Logins e senhas do cliente.</span>
      <textarea rows={12} defaultValue={d.acessos} onChange={set('notas')} style={{ padding: 10, border: '1px solid var(--line2)', borderRadius: 8, fontFamily: 'monospace' }} />
      <button className="btn pri" style={{ alignSelf: 'flex-end' }} onClick={() => sb.from('clientes_acessos').upsert({ cliente_id: id, notas: f.notas ?? d.acessos, atualizado_em: new Date().toISOString() }).then((r) => ok(r, false))}>Salvar</button></div>}
  </div>);
}
