-- Central Kurtz · 04/12/2026 · já aplicado no projeto hvoxgccpvltxxmntljwz (guardado aqui só como registro)
-- Perfil novo para colaboradores de redes sociais: só enxerga a seção "Conteúdo Kurtz".
alter type perfil_t add value if not exists 'conteudo';
alter table conteudo_kurtz
  add column if not exists marca text not null default 'Kurtz',
  add column if not exists legenda text,
  add column if not exists roteiro text,
  add column if not exists responsavel uuid references profiles(id) on delete set null,
  add column if not exists arquivado boolean not null default false,
  add column if not exists criado_em timestamptz not null default now();
alter table conteudo_kurtz alter column id set default gen_random_uuid();
alter table conteudo_kurtz alter column atualizado_em set default now();
alter table conteudo_kurtz drop constraint if exists conteudo_kurtz_marca_chk;
alter table conteudo_kurtz add constraint conteudo_kurtz_marca_chk check (marca in ('Kurtz','Pessoal'));
drop policy if exists equipe on conteudo_kurtz;
create policy equipe on conteudo_kurtz for all using (meu_perfil() in ('operacional','conteudo')) with check (meu_perfil() in ('operacional','conteudo'));
-- Zera follow-ups atrasados de leads abertos (pedido do dono)
update leads set proximo_followup = null where etapa not in ('Fechado','Perdido') and proximo_followup is not null and proximo_followup <= current_date;
