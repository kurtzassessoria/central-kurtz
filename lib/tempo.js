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
export const seg = (s, agora = Date.now()) => Math.max(0, Math.round(((s.fim ? new Date(s.fim).getTime() : agora) - new Date(s.inicio).getTime()) / 1000));
export const hm = (sec) => { const m = Math.round(sec / 60); return Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0'); };
export const hms = (sec) => [Math.floor(sec / 3600), Math.floor(sec % 3600 / 60), sec % 60].map((x) => String(x).padStart(2, '0')).join(':');
// <input type="datetime-local"> <-> ISO (Brasil sem horário de verão: -03:00)
export const paraLocal = (iso) => iso ? diaDe(iso) + 'T' + horaDe(iso) : '';
export const deLocal = (s) => new Date(s + ':00-03:00').toISOString();
export const soma = (arr, f = () => true) => arr.filter(f).reduce((t, s) => t + seg(s), 0);
