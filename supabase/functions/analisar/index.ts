// Edge Function "analisar": a chave da Anthropic fica só no servidor.
// supabase secrets set ANTHROPIC_API_KEY=...   ·   supabase functions deploy analisar
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const resp = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const chave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!chave) return resp({ erro: 'ANTHROPIC_API_KEY não configurada' }, 200);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization')! } } });
  const { contexto, resumo, cliente_id } = await req.json();   // resumo montado no front, sem acessos
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-sonnet-4-5', max_tokens: 1500,
      system: 'Você é analista da Assessoria Kurtz (marketing para deliveries). Responda só com os dados recebidos. Quando faltar dado, diga "dados insuficientes". Entregue: diagnóstico em tópicos e próximas ações.',
      messages: [{ role: 'user', content: contexto + '\n\n' + JSON.stringify(resumo) }] }) });
  const j = await r.json(); const texto = j.content?.[0]?.text;
  if (!texto) return resp({ erro: j.error?.message || 'Erro na análise' });
  await sb.from('ia_analises').insert({ contexto, resposta: texto, cliente_id: cliente_id || null });
  return resp({ texto });
});
