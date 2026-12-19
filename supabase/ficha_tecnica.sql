-- Ficha técnica por cliente (somente acrescenta: nada existente é alterado)
create table if not exists public.fichas_tecnicas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null unique references public.clientes(id) on delete cascade,
  respostas jsonb not null default '{}'::jsonb,   -- { campo: { v, o[], r, e, n, h } }
  versao int not null default 1,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid()
);
create table if not exists public.fichas_tecnicas_versoes (
  id uuid primary key default gen_random_uuid(),
  ficha_id uuid not null references public.fichas_tecnicas(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  versao int not null,
  respostas jsonb not null,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index if not exists fichas_versoes_ficha on public.fichas_tecnicas_versoes (ficha_id, versao desc);

-- Detecta texto com cara de senha (usado no campo "Senhas" da seção 6)
create or replace function public.ficha_parece_senha(t text) returns boolean language sql immutable as $$
  select t is not null and (
    t ~* '(senha|password|pass|pwd)\s*[:=]\s*\S+'
    or (length(t) >= 6 and t !~ '\s' and t !~* '^(https?://|www\.)' and t ~ '[A-Za-z]' and (t ~ '[0-9]' or t ~ '[^A-Za-z0-9]'))
  ) $$;

create or replace function public.ficha_antes() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.ficha_parece_senha(new.respostas->'s6_senhas'->>'v') then
    raise exception 'A ficha não aceita senhas. No campo Senhas escreva só onde ela está guardada (ex.: No HUB (Central Kurtz)).';
  end if;
  new.atualizado_em := now(); new.atualizado_por := auth.uid();
  if new.respostas is distinct from old.respostas and old.respostas <> '{}'::jsonb and now() - old.atualizado_em > interval '30 minutes' then
    insert into public.fichas_tecnicas_versoes (ficha_id, cliente_id, versao, respostas) values (old.id, old.cliente_id, old.versao, old.respostas);
    new.versao := old.versao + 1;
  end if;
  return new;
end $$;
drop trigger if exists ficha_antes on public.fichas_tecnicas;
create trigger ficha_antes before update on public.fichas_tecnicas for each row execute function public.ficha_antes();

-- Salvamento por campo: mescla só as chaves enviadas (não sobrescreve o resto)
create or replace function public.ficha_salvar(p_cliente uuid, p_valores jsonb) returns void language plpgsql security invoker set search_path = public as $$
begin
  if jsonb_typeof(p_valores) <> 'object' then raise exception 'valores inválidos'; end if;
  insert into public.fichas_tecnicas (cliente_id, respostas) values (p_cliente, p_valores)
  on conflict (cliente_id) do update set respostas = public.fichas_tecnicas.respostas || excluded.respostas;
end $$;

-- Todo cliente novo ganha a ficha em branco
create or replace function public.clientes_ficha() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.fichas_tecnicas (cliente_id) values (new.id) on conflict (cliente_id) do nothing; return new; end $$;
drop trigger if exists clientes_ficha on public.clientes;
create trigger clientes_ficha after insert on public.clientes for each row execute function public.clientes_ficha();

-- Fichas em branco para os clientes que já existem (inclusive encerrados)
insert into public.fichas_tecnicas (cliente_id) select id from public.clientes on conflict (cliente_id) do nothing;

alter table public.fichas_tecnicas enable row level security;
alter table public.fichas_tecnicas_versoes enable row level security;
drop policy if exists ft_admin on public.fichas_tecnicas; drop policy if exists ft_cliente on public.fichas_tecnicas;
create policy ft_admin on public.fichas_tecnicas for all using (is_admin()) with check (is_admin());
create policy ft_cliente on public.fichas_tecnicas for all using (pode_ver_cliente(cliente_id)) with check (pode_ver_cliente(cliente_id));
drop policy if exists ftv_ver on public.fichas_tecnicas_versoes;
create policy ftv_ver on public.fichas_tecnicas_versoes for select using (is_admin() or pode_ver_cliente(cliente_id));
revoke all on public.fichas_tecnicas, public.fichas_tecnicas_versoes from anon;
revoke all on public.fichas_tecnicas_versoes from authenticated;
grant select on public.fichas_tecnicas_versoes to authenticated;
revoke all on public.fichas_tecnicas from authenticated;
grant select, insert, update, delete on public.fichas_tecnicas to authenticated;
revoke execute on function public.ficha_salvar(uuid, jsonb) from anon, public;
grant execute on function public.ficha_salvar(uuid, jsonb) to authenticated;
