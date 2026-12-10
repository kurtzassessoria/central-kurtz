// Controle de tempo da Central. Tipos de trabalho: [chave, nome, conta como foco, grupo da revisão]
export const TEMPO_TIPOS = [
  ['entrega', 'Entrega / bloco do cliente', true, 'Clientes'], ['relatorio', 'Relatório', true, 'Clientes'], ['trafego', 'Tráfego pago', true, 'Clientes'],
  ['conteudo', 'Conteúdo / captação', true, 'Clientes'], ['reuniao', 'Reunião / call', true, 'Clientes'], ['prospeccao', 'Prospecção / vendas', true, 'Prospecção'],
  ['estrutura', 'Estrutura (Central, processos)', false, 'Estrutura'], ['admin', 'Admin / financeiro', false, 'Estrutura'], ['estudo', 'Estudo', false, 'Estrutura'],
];
export const PROJETOS_PADRAO = ['Central Kurtz', 'Conteúdo marca pessoal', 'Conteúdo Kurtz', 'Balleinha', 'CT RedeAlta', 'KLINKS', 'Ecossistema Kurtz'];
export const tipoNome = (k) => (TEMPO_TIPOS.find((t) => t[0] === k) || [k, k])[1];
export const ehFoco = (k) => !!(TEMPO_TIPOS.find((t) => t[0] === k) || [])[2];
export const grupoDe = (s) => s.cliente_id ? 'Clientes' : s.lead_id || s.tipo === 'prospeccao' ? 'Prospecção' : (TEMPO_TIPOS.find((t) => t[0] === s.tipo) || [])[3] === 'Clientes' ? 'Clientes' : (TEMPO_TIPOS.find((t) => t[0] === s.tipo) || [])[3] || 'Estrutura';
const TZ = 'America/Sao_Paulo';
export const diaDe = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: TZ });
export const horaDe = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
export const hFrac = (iso) => { const [h, m] = horaDe(iso).split(':').map(Number); return h + m / 60; };
export const pausada = (s) => !!s && !s.fim && !!s.pausado_em;
// Tempo contado = (fim, ou o momento da pausa, ou agora) − início − pausas já retomadas.
export const seg = (s, agora = Date.now()) => { const f = s.fim ? new Date(s.fim).getTime() : s.pausado_em ? new Date(s.pausado_em).getTime() : agora; return Math.max(0, Math.round((f - new Date(s.inicio).getTime()) / 1000 - (s.pausa_seg || 0))); };
export const pausarPatch = (agora = Date.now()) => ({ pausado_em: new Date(agora).toISOString() });
export const retomarPatch = (s, agora = Date.now()) => ({ pausado_em: null, pausa_seg: (s.pausa_seg || 0) + Math.max(0, Math.round((agora - new Date(s.pausado_em).getTime()) / 1000)) });
// Finalizar uma sessão pausada encerra no momento da pausa, não agora.
export const finalizarPatch = (s, agora = Date.now()) => (pausada(s) ? { fim: s.pausado_em, pausado_em: null } : { fim: new Date(agora).toISOString() });
export const hm = (sec) => { const m = Math.round(sec / 60); return Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0'); };
export const hms = (sec) => [Math.floor(sec / 3600), Math.floor(sec % 3600 / 60), sec % 60].map((x) => String(x).padStart(2, '0')).join(':');
// <input type="datetime-local"> <-> ISO (Brasil sem horário de verão: -03:00)
export const paraLocal = (iso) => iso ? diaDe(iso) + 'T' + horaDe(iso) : '';
export const deLocal = (s) => new Date(s + ':00-03:00').toISOString();
export const soma = (arr, f = () => true) => arr.filter(f).reduce((t, s) => t + seg(s), 0);

// ---------- Timer regressivo (limite_seg) e vigia do relógio ----------
// O tempo é sempre calculado pelo horário de início gravado no banco (nunca por contagem de ticks),
// então não "atrasa" com aba em segundo plano, recarga da página ou computador dormindo.
export const restante = (s, agora = Date.now()) => (s?.limite_seg ? s.limite_seg - seg(s, agora) : null);
export const estourou = (s, agora = Date.now()) => { const r = restante(s, agora); return r != null && r <= 0; };
export const deveTocar = (s, agora = Date.now(), ack = false) => estourou(s, agora) && !ack;
// 00:43:53 normal; para estouro mostra +00:05:12
export const relogio = (sec) => (sec < 0 ? '+' : '') + hms(Math.abs(sec));
export const mmss = (sec) => { const a = Math.abs(sec), h = Math.floor(a / 3600), m = Math.floor(a % 3600 / 60), s = a % 60; return (sec < 0 ? '+' : '') + (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0'); };
export const variacao = (atual, anterior) => (anterior > 0 ? (atual - anterior) / anterior * 100 : null);
export const pctTxt = (v) => (v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1).replace('.', ',') + '%');
export const manchete = (atual, anterior) => { const v = variacao(atual, anterior); return v == null ? 'Semana registrada' : v >= 10 ? 'Semana forte' : v <= -10 ? 'Semana leve' : 'Semana estável'; };
// Vigia: chama aoTick a cada intervalo e aoZerar UMA vez quando o limite é atingido. Devolve a função que para o vigia.
export function vigiar(s, { agora = Date.now, intervalo = 1000, aoTick = () => {}, aoZerar = () => {}, jaZerou = false } = {}) {
  let zerou = jaZerou;
  const passo = () => { const t = agora(); aoTick(t); if (!zerou && estourou(s, t)) { zerou = true; aoZerar(t); } };
  passo(); const id = setInterval(passo, intervalo); return () => clearInterval(id);
}
