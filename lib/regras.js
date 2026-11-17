export const ETAPAS = ['Novo','Conversando / qualificando','Call marcada','Diagnóstico feito','Proposta enviada','Produto de entrada','Fechado','Perdido'];
export const MAIN = ['Novo','Conversando / qualificando','Call marcada','Diagnóstico feito','Proposta enviada','Fechado'];
const mIdx = (e) => e === 'Produto de entrada' ? 4 : MAIN.indexOf(e);
export const diaRuim = () => [1,5].includes(new Date().getDay());
export const TODAS_ETAPAS = [...ETAPAS, 'Pausado'];
export const FAIXAS = ['Até 5 mil','5 a 10 mil','10 a 20 mil','20 a 40 mil','40 a 70 mil','70 a 100 mil','100 a 200 mil','Acima de 200 mil'];
export const rota = (f) => !f ? null : FAIXAS.indexOf(f) >= 3 ? 'Gestão' : 'Raio-X';
export const aberta = (l) => !['Fechado','Perdido','Pausado'].includes(l.etapa);
export const hojeISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
export const addDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
export const dm = (s) => s ? s.slice(8,10) + '/' + s.slice(5,7) : '—';
export const wa = (w) => 'https://wa.me/55' + String(w || '').replace(/\D/g, '').replace(/^55/, '');
export const brl = (n) => n == null ? '—' : 'R$ ' + Math.round(n).toLocaleString('pt-BR');
// Etapas que exigem dado antes de mover (o banco também valida)
export function exige(lead, etapa) {
  if (etapa === 'Call marcada' && !lead.faixa) return ['faixa'];
  if (etapa === 'Proposta enviada') return ['itens'];
  if (etapa === 'Produto de entrada') return ['produto_entrada_id'];
  if (etapa === 'Fechado') return ['itens','fechado_em'];
  if (etapa === 'Perdido') return ['motivo_perda'];
  if (etapa === 'Pausado') return ['retomar_em'];
  return [];
}
// taxa honesta: sem base -> "dados insuficientes"
export const taxa = (n, d) => !d ? 'dados insuf.' : Math.round(n / d * 100) + '%' + (d < 5 ? ' (n=' + d + ')' : '');
export function alcance(lead, historico) {
  const idx = historico.filter(h => h.lead_id === lead.id).map(h => mIdx(h.etapa)).filter(i => i >= 0);
  return Math.max(0, mIdx(lead.etapa), ...idx);
}
