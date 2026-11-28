// Edge Function "usuarios": o Admin cria usuários com senha direto na Central.
// supabase functions deploy usuarios   (usa a SUPABASE_SERVICE_ROLE_KEY que o Supabase já injeta)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const resp = (o: unknown) => new Response(JSON.stringify(o), { headers: { ...cors, 'content-type': 'application/json' } });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const eu = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization')! } } });
  const { data: adm } = await eu.rpc('is_admin');
  if (!adm) return resp({ erro: 'Só o Admin pode criar usuários' });
  const { email, senha, nome, perfil } = await req.json();
  const root = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await root.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome, perfil } });
  if (error) return resp({ erro: error.message });
  return resp({ id: data.user?.id });
});
