import Papa from 'papaparse';
// Converte o CSV da planilha antiga para a Central (colunas do guia).
const ETAPA = { 'Lista':'Novo','Novo':'Novo','Conversou':'Conversando / qualificando','Proposta':'Proposta enviada','Retomar':'Pausado','Fechado':'Fechado','Perdido':'Perdido' };
const ORIGEM = { 'iFood':['Outbound','Lista iFood'],'Presencial':['Outbound','Visita presencial'],'Indicação':['Inbound','Indicação'],'Formulário do site':['Inbound','Formulário do site'],'Anúncio':['Inbound','Anúncio Meta'],'Conteúdo':['Inbound','Instagram – comentário em post'],'Outro':['Outro','Outro'] };
const FAIXA = { '10 a 15 mil':'10 a 20 mil' };
// Aceita .csv ou planilha Excel (.xlsx/.xls). Converte tudo para linhas.
export async function lerArquivo(file) {
  if (/\.xlsx?$/i.test(file.name)) {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    const linhas = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false, dateNF: 'yyyy-mm-dd' });
    return converter(linhas.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.trim().toLowerCase(), String(v).trim()]))));
  }
  return lerCSV(await file.text());
}
const dataISO = (v) => { if (!v) return null; const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); return /^\d{4}-\d{2}-\d{2}/.test(v) ? String(v).slice(0, 10) : null; };
export function lerCSV(texto) {
  const t = texto.replace(/^\ufeff/, ''); const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const { data } = Papa.parse(t, { header: true, skipEmptyLines: true, delimiter: sep, transformHeader: (h) => h.trim().toLowerCase() });
  return converter(data);
}
function converter(data) {
  return data.filter((r) => r.contato || r.empresa).map((r0) => {
    const r = { ...r0, data_entrada: dataISO(r0.data_entrada), ultima_interacao: dataISO(r0.ultima_interacao), proximo_followup: dataISO(r0.proximo_followup) };
    const etapa = ETAPA[r.etapa] || r.etapa || 'Novo';
    const [tipo, canal] = r.tipo_origem && r.canal_origem ? [r.tipo_origem, r.canal_origem] : (ORIGEM[r.canal_origem] || ['Outro','Outro']);
    const obs = [r.observacoes, r.historico_follows ? 'Histórico importado: ' + r.historico_follows : ''].filter(Boolean).join('\n');
    return {
      lead: { contato: r.contato || '(sem nome)', delivery: r.empresa || '(sem nome)', whatsapp: String(r.whatsapp || '').replace(/\D/g, ''),
        segmento: r.segmento || null, cidade: r.cidade || null, faixa: FAIXA[r.faixa_faturamento] || r.faixa_faturamento || null,
        servico_interesse: r.servico_interesse || null, etapa, tipo_origem: tipo, canal_origem: canal,
        entrada: r.data_entrada || undefined, proximo_followup: etapa === 'Pausado' ? null : (r.proximo_followup || null),
        retomar_em: etapa === 'Pausado' ? (r.proximo_followup || '2099-01-01') : null,
        motivo_perda: etapa === 'Perdido' ? (r.motivo_perda === 'Fora do perfil – faturamento' ? 'Outro' : (r.motivo_perda || 'Outro')) : null, observacao: obs || null, },
      ultima: r.ultima_interacao || null,
      ultimoResultado: (r.historico_follows || '').split('>').pop().trim() || 'Contato',
    };
  });
}
// Importa em lote. Propostas importadas entram sem produtos: o Painel mostra dados insuficientes até você escolher os produtos.
export async function importar(sb, linhas, aoProgredir) {
  let ok = 0, erros = [];
  for (const l of linhas) {
    const { data, error } = await sb.from('leads').insert(l.lead).select('id').single();
    if (error) { erros.push(l.lead.delivery + ': ' + error.message); continue; }
    await sb.from('lead_etapas').update({ importado: true }).eq('lead_id', data.id);
    if (l.ultima) await sb.from('lead_contatos').insert({ lead_id: data.id, em: l.ultima + 'T12:00:00-03:00', tipo: 'Importado', resultado: l.ultimoResultado, importado: true });
    ok++; aoProgredir && aoProgredir(ok);
  }
  return { ok, erros };
}
