-- ============================================================
-- CENTRAL KURTZ · rodada 4 (receita, reuniões, campanhas, velocidade) · IDEMPOTENTE
-- Rode uma vez no SQL Editor do Supabase. Não apaga dados. Pode rodar de novo sem problema.
-- ============================================================

-- ---------- Tabelas (já criadas por você; aqui só garante o que a tela usa) ----------
create table if not exists metas_mrr (mes date primary key, meta numeric not null);
create table if not exists campanhas_semanais (id bigserial primary key, cliente_id uuid not null references clientes on delete cascade, semana date not null,
  periodo text, objetivo text, verba_planejada numeric, investimento numeric, alcance numeric, impressoes numeric, frequencia numeric, cpm numeric, cliques numeric, ctr numeric, cpc numeric,
  resultados numeric, cpr numeric, receita_atribuida numeric, roas numeric, fat_cardapio numeric, pedidos numeric, ticket_medio numeric, saude text, criativo_ativo text, decisao text, observacoes text,
  criado_em timestamptz not null default now());
alter table campanhas_semanais add column if not exists id bigserial;   -- a tela edita/exclui a linha pelo id
create table if not exists desempenho_mensal (cliente_id uuid not null references clientes on delete cascade, mes date not null, investido numeric, receita_atribuida numeric, roas numeric,
  fat_cardapio numeric, pedidos numeric, ticket_medio numeric, conversas numeric, custo_resultado numeric, observacoes text, unique (cliente_id, mes));

-- ---------- Tarefas: data da última alteração (alerta "cliente travado") ----------
alter table tarefas add column if not exists atualizado_em timestamptz default now();
create or replace function tarefas_atualizado() returns trigger language plpgsql as $$ begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists tarefas_atualizado on tarefas;
create trigger tarefas_atualizado before update on tarefas for each row execute function tarefas_atualizado();

-- ---------- Tipo de evento para renovação ----------
insert into listas (tipo, valor, ordem) values ('tipo_evento', 'Reunião de renovação', 2) on conflict do nothing;

-- ---------- Índices (deixam Hoje, Leads, Clientes e Receita mais rápidos) ----------
create index if not exists eventos_cli_data_idx on eventos (cliente_id, data);
create index if not exists eventos_serie_idx on eventos (serie_id, data_original);
create index if not exists tarefas_cli_status_idx on tarefas (cliente_id, status);
create index if not exists lead_contatos_lead_idx on lead_contatos (lead_id);
create index if not exists lead_etapas_lead_idx on lead_etapas (lead_id);
create index if not exists parcelas_cli_idx on parcelas (cliente_id, vencimento);
create index if not exists contratacoes_cli_idx on contratacoes (cliente_id, status);
create index if not exists campanhas_sem_idx on campanhas_semanais (cliente_id, semana);

-- ---------- RLS (só cria se a tabela ainda não tiver políticas) ----------
alter table metas_mrr enable row level security;
alter table campanhas_semanais enable row level security;
alter table desempenho_mensal enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'metas_mrr') then
    create policy metas_mrr_admin on metas_mrr for all using (is_admin()) with check (is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'campanhas_semanais') then
    create policy camp_sem_ler on campanhas_semanais for select using (pode_ver_cliente(cliente_id));
    create policy camp_sem_ins on campanhas_semanais for insert with check (is_admin() or (meu_perfil() = 'trafego' and pode_ver_cliente(cliente_id)));
    create policy camp_sem_upd on campanhas_semanais for update using (is_admin() or (meu_perfil() = 'trafego' and pode_ver_cliente(cliente_id)));
    create policy camp_sem_del on campanhas_semanais for delete using (is_admin() or (meu_perfil() = 'trafego' and pode_ver_cliente(cliente_id)));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'desempenho_mensal') then
    create policy des_mes_ler on desempenho_mensal for select using (pode_ver_cliente(cliente_id));
    create policy des_mes_ins on desempenho_mensal for insert with check (is_admin() or (meu_perfil() = 'trafego' and pode_ver_cliente(cliente_id)));
    create policy des_mes_upd on desempenho_mensal for update using (is_admin() or (meu_perfil() = 'trafego' and pode_ver_cliente(cliente_id)));
    create policy des_mes_del on desempenho_mensal for delete using (is_admin() or (meu_perfil() = 'trafego' and pode_ver_cliente(cliente_id)));
  end if;
end $$;

-- ---------- Histórico de atividade nas tabelas novas ----------
do $$ declare t text; begin foreach t in array array['metas_mrr','campanhas_semanais','desempenho_mensal'] loop
  execute format('drop trigger if exists log_atividade on %I', t);
  execute format('create trigger log_atividade after insert or update or delete on %I for each row execute function log_atividade()', t); end loop; end $$;
