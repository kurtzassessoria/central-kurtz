export const ETAPAS = ['Novo','Conversando / qualificando','Call marcada','Diagnóstico feito','Proposta enviada','Produto de entrada','Fechado','Perdido'];
export const MAIN = ['Novo','Conversando / qualificando','Call marcada','Diagnóstico feito','Proposta enviada','Fechado'];
const mIdx = (e) => e === 'Produto de entrada' ? 4 : MAIN.indexOf(e);
export const diaRuim = () => [1,5].includes(new Date().getDay());
export const TODAS_ETAPAS = [...ETAPAS, 'Pausado'];
export const FAIXAS = ['Até 5 mil','5 a 10 mil','10 a 20 mil','20 a 40 mil','40 a 70 mil','70 a 100 mil','100 a 200 mil','Acima de 200 mil'];
export const STATUS_CLIENTE = ['Onboarding','Ativo','Em renovação','Em risco','Pausado','Encerrado'];
export const ATIVOS = ['Onboarding','Ativo','Em renovação','Em risco'];
export const PLATAFORMAS = ['CardápioWeb','SAIPOS','Anota AI','iFood'];
export const FRENTES = [['cardapio','Gestão de Cardápio'],['ofertas','Ofertas'],['trafego','Tráfego'],['captacao','Captação'],['gmn','GMN'],['instagram','Instagram'],['recompra','Recompra']];
export const frenteNome = (f) => (FRENTES.find((x) => x[0] === f) || [f, f || 'Todos'])[1];
export const DIAS = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
export const DIAS_OP = DIAS.map((d, i) => [i, d]);
export const PERFIS = [['admin','Admin'],['comercial','Comercial'],['trafego','Tráfego'],['operacional','Operacional'],['conteudo','Conteúdo (só Conteúdo Kurtz)']];
export const TIPOS_PEND = ['Acessos','Aprovação de oferta/preço','Aprovação de criativo','Material','Pagamento','Outro'];
export const ETAPAS_POST = ['Pauta','Arte/edição','Aguardando aprovação','Programado','Publicado'];
export const ETAPAS_CRIATIVO = ['Material recebido','Em edição','Aguardando aprovação','Aprovado','No ar','Pausado/Trocado'];
export const STATUS_TAREFA = ['A fazer','Fazendo','Feita'];
export const rota = (f) => !f ? null : FAIXAS.indexOf(f) >= 3 ? 'Gestão' : 'Raio-X';
export const aberta = (l) => !['Fechado','Perdido','Pausado'].includes(l.etapa);
export const hojeISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
export const addDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
export const addMeses = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + n); return d.toLocaleDateString('sv-SE'); };
export const segunda = (iso = hojeISO()) => { const d = new Date(iso + 'T12:00:00'); return addDias(iso, -((d.getDay() + 6) % 7)); };
export const dow = (iso) => new Date(iso + 'T12:00:00').getDay();
export const diff = (a, b) => Math.round((new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 864e5);
export const dm = (s) => s ? s.slice(8,10) + '/' + s.slice(5,7) : '—';
export const dmy = (s) => s ? s.slice(8,10) + '/' + s.slice(5,7) + '/' + s.slice(0,4) : '—';
export const wa = (w) => 'https://wa.me/55' + String(w || '').replace(/\D/g, '').replace(/^55/, '');
export const brl = (n) => n == null || n === '' ? '—' : 'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
export const ciclo = (iso) => Math.min(5, Math.ceil(Number(iso.slice(8, 10)) / 7));
export const CICLO_NOME = { 1: 'S1 · Criativo', 2: 'S2 · Oferta + Cardápio', 3: 'S3 · Recompra', 4: 'S4 · GMN + Relatório', 5: 'Semana de ajustes' };
export function exige(lead, etapa) {
  if (etapa === 'Call marcada' && !lead.faixa) return ['faixa'];
  if (etapa === 'Proposta enviada') return ['itens'];
  if (etapa === 'Produto de entrada') return ['produto_entrada_id'];
  if (etapa === 'Fechado') return ['itens','fechado_em'];
  if (etapa === 'Perdido') return ['motivo_perda'];
  if (etapa === 'Pausado') return ['retomar_em'];
  return [];
}
export const taxa = (n, d) => !d ? 'dados insuf.' : Math.round(n / d * 100) + '%' + (d < 5 ? ' (n=' + d + ')' : '');
export function alcance(lead, historico) {
  const idx = historico.filter(h => h.lead_id === lead.id).map(h => mIdx(h.etapa)).filter(i => i >= 0);
  return Math.max(0, mIdx(lead.etapa), ...idx);
}
// Datas em que uma série recorrente acontece entre ini e fim
export function ocorrencias(s, ini, fim) {
  const out = []; const a = s.desde > ini ? s.desde : ini, b = s.ate && s.ate < fim ? s.ate : fim;
  for (let x = a; x <= b; x = addDias(x, 1)) {
    const d = new Date(x + 'T12:00'), w = d.getDay(), dia = d.getDate();
    if (s.regra === 'semanal' && w === s.dia_semana) out.push(x);
    else if (s.regra === 'mensal_nth' && w === s.dia_semana && Math.ceil(dia / 7) === s.nth) out.push(x);
    else if (s.regra === 'dia_mes' && dia === s.dia_mes) out.push(x);
    else if (s.regra === 'a_cada_n_meses' && dia === (s.dia_mes || Number(s.desde.slice(8)))) {
      const m = (Number(x.slice(0, 4)) - Number(s.desde.slice(0, 4))) * 12 + Number(x.slice(5, 7)) - Number(s.desde.slice(5, 7));
      if (m % (s.n_meses || 1) === 0) out.push(x);
    }
  }
  return out;
}
// Junta eventos avulsos + ocorrências das séries (com exceções editadas/canceladas)
export function expandir(series, eventos, ini, fim) {
  const exc = {}; eventos.filter((e) => e.serie_id).forEach((e) => (exc[e.serie_id + '@' + e.data_original] = e));
  const out = eventos.filter((e) => !e.cancelado && e.data >= ini && e.data <= fim && (!e.serie_id || exc[e.serie_id + '@' + e.data_original] === e));
  series.forEach((s) => ocorrencias(s, ini, fim).forEach((d) => { if (!exc[s.id + '@' + d]) out.push({ ...s, id: s.id + '@' + d, serie: s, serie_id: s.id, data: d, data_original: d, ocorrencia: true }); }));
  return out.sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
}
export const regraTxt = (s) => s.regra === 'semanal' ? 'Toda ' + DIAS[s.dia_semana] : s.regra === 'mensal_nth' ? 'Toda ' + s.nth + 'ª ' + DIAS[s.dia_semana] + ' do mês' : s.regra === 'dia_mes' ? 'Todo dia ' + s.dia_mes : 'A cada ' + s.n_meses + ' meses, dia ' + (s.dia_mes || s.desde?.slice(8));
export function baixarCSV(nome, linhas) {
  import('papaparse').then(({ default: Papa }) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + Papa.unparse(linhas)], { type: 'text/csv' })); a.download = nome + '-' + hojeISO() + '.csv'; a.click();
  });
}
export const STATUS_COR = { Onboarding: ['#DCE8FF', '#1D4ED8'], Ativo: ['#DDF3E6', '#11643A'], 'Em renovação': ['#EFE3FF', '#6D28D9'], 'Em risco': ['#FDE2E0', '#B42318'], Pausado: ['#FFF0CC', '#8A5A00'], Encerrado: ['#ECEEF1', '#4B5563'] };
export const ETAPA_COR = { Novo: '#2F6FEB', 'Conversando / qualificando': '#0E8A9A', 'Call marcada': '#7C3AED', 'Diagnóstico feito': '#C0267A', 'Proposta enviada': '#E8450A', 'Produto de entrada': '#B86E00', Fechado: '#16884A', Perdido: '#B42318', Pausado: '#6B7280' };
export const FRENTE_COR = { cardapio: ['#FFF0CC', '#8A5A00'], ofertas: ['#FCE4F1', '#A3195B'], trafego: ['#DCE8FF', '#1D4ED8'], captacao: ['#EFE3FF', '#6D28D9'], gmn: ['#DDF3E6', '#11643A'], instagram: ['#FDE2E0', '#B42318'], recompra: ['#D9F4F7', '#0E6F7A'] };
export const corCliente = (h) => `hsl(${h ?? 220} 70% 45%)`;
// Data da n-ésima ocorrência do dia da semana no mês (nth 5 = última)
export function nthDow(ano, mes, nth, dw) {
  const p = new Date(ano, mes, 1, 12), off = (dw - p.getDay() + 7) % 7; let d = 1 + off + 7 * ((nth || 1) - 1);
  const ult = new Date(ano, mes + 1, 0).getDate(); while (d > ult) d -= 7; return new Date(ano, mes, d, 12).toLocaleDateString('sv-SE');
}
// Próxima reunião pela regra do cliente (alinhamento_nth / alinhamento_dow) a partir de hoje
export function proxPelaRegra(c, desde = hojeISO()) {
  const d = new Date(desde + 'T12:00');
  for (let i = 0; i < 3; i++) { const x = nthDow(d.getFullYear(), d.getMonth() + i, c.alinhamento_nth || 1, c.alinhamento_dow ?? 3); if (x >= desde) return x; }
  return desde;
}
export const mesISO = (iso = hojeISO()) => iso.slice(0, 8) + '01';
export const fimMes = (iso) => { const d = new Date(iso.slice(0, 4), Number(iso.slice(5, 7)), 0, 12); return d.toLocaleDateString('sv-SE'); };
export const MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
export const mesNome = (iso) => MESES[Number(iso.slice(5, 7)) - 1] + '/' + iso.slice(2, 4);
export const brlK = (n) => n == null ? '—' : Math.abs(n) >= 1000 ? 'R$ ' + (n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k' : brl(Math.round(n));
export const TIPO_ALINH = 'Reunião de alinhamento', TIPO_RENOV = 'Reunião de renovação';
