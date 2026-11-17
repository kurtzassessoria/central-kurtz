// FASE 4 · Edge Function "analisar": a chave da Anthropic fica só no servidor.
// supabase secrets set ANTHROPIC_API_KEY=...   ·   supabase functions deploy analisar
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization')! } } });
  const { contexto, resumo } = await req.json();          // resumo montado no front, SEM clientes_acessos
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-sonnet-4-5', max_tokens: 1500,
      system: 'Você é analista da Assessoria Kurtz (marketing para deliveries). Responda só com os dados recebidos. Quando faltar dado, diga "dados insuficientes". Entregue: diagnóstico em tópicos e próximas ações.',
      messages: [{ role: 'user', content: contexto + '\n\n' + JSON.stringify(resumo) }] }) });
  const j = await r.json(); const texto = j.content?.[0]?.text ?? 'Erro na análise';
  await sb.from('ia_analises').insert({ contexto, resposta: texto });
  return new Response(JSON.stringify({ texto }), { headers: { 'content-type': 'application/json' } });
});
