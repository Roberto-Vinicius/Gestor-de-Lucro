-- GestorLucro: corrige erro 403 (Forbidden / 42501 permission denied) no Supabase.
-- Execute no SQL Editor do Supabase. Seguro para rodar mais de uma vez (idempotente).

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.compras to authenticated;
grant select, insert, update, delete on table public.vendas  to authenticated;

-- Garante permissão de execução nas RPCs (compatível com 0001_init.sql e 0002_offline.sql)
do $$
begin
  if to_regprocedure('public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz, uuid)') is not null then
    grant execute on function public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz, uuid) to authenticated;
  end if;
  if to_regprocedure('public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz)') is not null then
    grant execute on function public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz) to authenticated;
  end if;
  if to_regprocedure('public.estornar_venda(uuid)') is not null then
    grant execute on function public.estornar_venda(uuid) to authenticated;
  end if;
  if to_regprocedure('public.editar_venda(uuid, numeric, text, text, text, text)') is not null then
    grant execute on function public.editar_venda(uuid, numeric, text, text, text, text) to authenticated;
  end if;
end $$;

-- Reafirma RLS e políticas explícitas para usuários autenticados
alter table public.compras enable row level security;
alter table public.vendas  enable row level security;

drop policy if exists "compras_select_own" on public.compras;
drop policy if exists "compras_insert_own" on public.compras;
drop policy if exists "compras_update_own" on public.compras;
drop policy if exists "compras_delete_own" on public.compras;

create policy "compras_select_own" on public.compras for select to authenticated using (user_id = auth.uid());
create policy "compras_insert_own" on public.compras for insert to authenticated with check (user_id = auth.uid());
create policy "compras_update_own" on public.compras for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "compras_delete_own" on public.compras for delete to authenticated using (user_id = auth.uid());

drop policy if exists "vendas_select_own" on public.vendas;
drop policy if exists "vendas_insert_own" on public.vendas;
drop policy if exists "vendas_update_own" on public.vendas;
drop policy if exists "vendas_delete_own" on public.vendas;

create policy "vendas_select_own" on public.vendas for select to authenticated using (user_id = auth.uid());
create policy "vendas_insert_own" on public.vendas for insert to authenticated with check (user_id = auth.uid());
create policy "vendas_update_own" on public.vendas for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "vendas_delete_own" on public.vendas for delete to authenticated using (user_id = auth.uid());
