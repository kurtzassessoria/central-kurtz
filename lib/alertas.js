import { ATIVOS, addDias, diff, dm, expandir, hojeISO, segunda, TIPO_ALINH, TIPO_RENOV } from '@/lib/regras';
/*
  Alertas de carteira (Hoje, Receita, Clientes, ficha):
  renovacao  contrato termina em até config.renovacao_dias sem reunião de renovação marcada
  alinhamento cliente ativo sem reunião de alinhamento marcada
  abandonado  zero tarefas abertas
  travado     tarefa aberta parada há mais de 3 dias (sem alteração e em andamento ou com prazo vencido)
  parcela     parcela atrasada
*/
export const consultasCarteira = (s, hoje = hojeISO()) => ({
  k_cls: s.from('clientes').select('id,nome,status,cor_hue,alinhamento_nth,alinhamento_dow,alinhamento_hora').in('status', ATIVOS).order('nome'),
  k_contr: s.from('contratacoes').select('id,cliente_id,fim,valor,status,produtos(tipo)').eq('status', 'Ativa'),
  k_evs: s.from('eventos').select('id,cliente_id,tipo,titulo,data,hora,cancelado,serie_id,data_original').not('cliente_id', 'is', null).gte('data', hoje).lte('data', addDias(hoje, 120)),
  k_ser: s.from('eventos_series').select('*').not('cliente_id', 'is', null).in('tipo', [TIPO_ALINH, TIPO_RENOV]),
  k_tar: s.from('tarefas').select('*').neq('status', 'Feita').not('cliente_id', 'is', null),
  k_parc: s.from('v_parcelas').select('id,cliente_id,vencimento,valor,dias_atraso').is('paga_em', null).lt('vencimento', hoje),
  k_vistos: s.from('alertas_vistos').select('chave'),
});
const ehRenov = (e) => e.tipo === TIPO_RENOV || /renova/i.test(e.titulo || '');
const ehAlinh = (e) => e.tipo === TIPO_ALINH && !/renova/i.test(e.titulo || '');
// r = resultado de tudo(consultasCarteira(...)); devolve { alertas, info: { [cliente_id]: { prox, proxRenov, fim, dias, sinal } } }
export function montarCarteira(r, cfg = {}, hoje = hojeISO()) {
  const N = Number(cfg.renovacao_dias) || 30, fimJ = addDias(hoje, 120), vistos = new Set((r.k_vistos || []).map((v) => v.chave));
  const evs = expandir(r.k_ser || [], r.k_evs || [], hoje, fimJ), info = {}, al = [];
  const porTipo = (cid, f) => evs.find((e) => e.cliente_id === cid && f(e));
  for (const c of r.k_cls || []) {
    const contr = (r.k_contr || []).filter((x) => x.cliente_id === c.id && (x.produtos?.tipo || 'Recorrente') === 'Recorrente');
    const fim = contr.map((x) => x.fim).sort()[0] || null, dias = fim ? diff(fim, hoje) : null;
    const prox = porTipo(c.id, ehAlinh) || null, proxRenov = porTipo(c.id, ehRenov) || null;
    const tar = (r.k_tar || []).filter((t) => t.cliente_id === c.id);
    const ficha = (aba) => '/clientes/ficha?id=' + c.id + (aba ? '&aba=' + encodeURIComponent(aba) : '');
    const add = (a) => al.push({ c: c.id, nome: c.nome, cor: c.cor_hue, ...a });
    if (fim && dias <= N && !proxRenov) add({ tipo: 'renovacao', k: 'renov:' + c.id + ':' + fim, t: dias < 0 ? 'Contrato venceu em ' + dm(fim) + ' sem reunião de renovação' : 'Contrato termina em ' + dm(fim) + ' (' + dias + ' dias) sem reunião de renovação', acao: 'Marcar', h: ficha('Agenda') + '&marcar=renovacao', p: 1 });
    if (c.status !== 'Onboarding' && !prox) add({ tipo: 'alinhamento', k: 'alinh:' + c.id + ':' + hoje.slice(0, 7), t: 'Sem reunião de alinhamento marcada', acao: 'Marcar', h: ficha('Agenda') + '&marcar=alinhamento', p: 3 });
    if (!tar.length) add({ tipo: 'abandonado', k: 'aband:' + c.id + ':' + segunda(hoje), t: 'Cliente abandonado: nenhuma tarefa aberta', acao: 'Abrir', h: ficha('Tarefas'), p: 4 });
    tar.filter((t) => { const ult = (t.atualizado_em || t.criado_em || '').slice(0, 10); return ult && diff(hoje, ult) > 3 && (t.status === 'Fazendo' || (t.prazo && diff(hoje, t.prazo) > 3)); })
      .forEach((t) => add({ tipo: 'travado', k: 'trav:' + t.id + ':' + (t.atualizado_em || t.criado_em || '').slice(0, 10), t: 'Travado: "' + t.titulo + '" parada há ' + diff(hoje, (t.atualizado_em || t.criado_em).slice(0, 10)) + ' dias', acao: 'Abrir', h: ficha('Tarefas'), p: 2 }));
    (r.k_parc || []).filter((p) => p.cliente_id === c.id).forEach((p) => add({ tipo: 'parcela', k: 'parc:' + p.id, t: 'Parcela de ' + dm(p.vencimento) + ' atrasada há ' + p.dias_atraso + ' dias', acao: 'Abrir', h: ficha('Contratos e parcelas'), p: 0, valor: p.valor }));
    info[c.id] = { prox, proxRenov, fim, dias };
  }
  const alertas = al.filter((a) => !vistos.has(a.k)).sort((a, b) => a.p - b.p);
  alertas.forEach((a) => { if (!info[a.c].sinal) info[a.c].sinal = a; });
  return { alertas, info };
}
export const SINAL_COR = { parcela: ['#FDE2E0', '#B42318'], renovacao: ['#FFE6D9', '#B33A06'], travado: ['#FFF0CC', '#8A5A00'], alinhamento: ['#FFF0CC', '#8A5A00'], abandonado: ['#ECEEF1', '#4B5563'] };
export const SINAL_NOME = { parcela: 'Parcela atrasada', renovacao: 'Renovação', travado: 'Travado', alinhamento: 'Sem reunião', abandonado: 'Abandonado' };
