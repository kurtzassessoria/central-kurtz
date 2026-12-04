-- Financeiro (Receitas e Despesas, importado do Notion em 04/12/2026). Só o Admin lê e grava.
create table if not exists fin_receitas (
  id uuid primary key default gen_random_uuid(), cliente text not null, valor numeric not null default 0,
  status text not null default 'Pendente' check (status in ('Pago','Pendente')), descricao text, data date,
  mes text not null, hist boolean not null default false, origem text, criado_em timestamptz not null default now());
create table if not exists fin_despesas (
  id uuid primary key default gen_random_uuid(), item text not null, valor numeric not null default 0,
  status text not null default 'Pago' check (status in ('Pago','Pendente')), tag text, data date,
  mes text not null, hist boolean not null default false, origem text, criado_em timestamptz not null default now());
create unique index if not exists fin_receitas_origem_idx on fin_receitas (origem) where origem is not null;
create unique index if not exists fin_despesas_origem_idx on fin_despesas (origem) where origem is not null;
create index if not exists fin_receitas_mes_idx on fin_receitas (mes);
create index if not exists fin_despesas_mes_idx on fin_despesas (mes);
alter table fin_receitas enable row level security;
alter table fin_despesas enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='fin_receitas') then
    create policy fin_receitas_admin on fin_receitas for all using (is_admin()) with check (is_admin()); end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='fin_despesas') then
    create policy fin_despesas_admin on fin_despesas for all using (is_admin()) with check (is_admin()); end if;
end $$;
