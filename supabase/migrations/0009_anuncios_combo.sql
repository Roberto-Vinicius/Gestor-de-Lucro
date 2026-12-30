-- LootLedger — Anúncio em lote (combos de itens anunciados com preço único do combo, sem rateio).
-- Execute no SQL Editor do Supabase após 0008_storage_fotos.sql (idempotente).

-- ─── 1. Tabela de anúncios em lote (combos) ──────────────────────────────────

create table if not exists public.anuncios_combo (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo          text not null,
  preco_anunciado numeric(12,2) not null check (preco_anunciado > 0),
  observacao      text not null default '',
  criado_em       timestamptz not null default now()
);

create index if not exists anuncios_combo_user_criado_idx
  on public.anuncios_combo (user_id, criado_em desc);

alter table public.anuncios_combo enable row level security;

drop policy if exists "anuncios_combo_select_own" on public.anuncios_combo;
drop policy if exists "anuncios_combo_insert_own" on public.anuncios_combo;
drop policy if exists "anuncios_combo_update_own" on public.anuncios_combo;
drop policy if exists "anuncios_combo_delete_own" on public.anuncios_combo;

create policy "anuncios_combo_select_own"
  on public.anuncios_combo for select to authenticated
  using (user_id = auth.uid());

create policy "anuncios_combo_insert_own"
  on public.anuncios_combo for insert to authenticated
  with check (user_id = auth.uid());

create policy "anuncios_combo_update_own"
  on public.anuncios_combo for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "anuncios_combo_delete_own"
  on public.anuncios_combo for delete to authenticated
  using (user_id = auth.uid());

revoke all on table public.anuncios_combo from public, anon;
grant select, insert, update, delete on table public.anuncios_combo to authenticated;

-- ─── 2. Tabela pivô anuncio_combo_itens (1 anúncio em lote → N itens) ────────

create table if not exists public.anuncio_combo_itens (
  anuncio_id uuid not null references public.anuncios_combo(id) on delete cascade,
  compra_id  uuid not null references public.compras(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ordem      integer not null default 0,
  primary key (anuncio_id, compra_id)
);

create index if not exists anuncio_combo_itens_user_anuncio_idx
  on public.anuncio_combo_itens (user_id, anuncio_id, ordem);

create index if not exists anuncio_combo_itens_user_compra_idx
  on public.anuncio_combo_itens (user_id, compra_id);

alter table public.anuncio_combo_itens enable row level security;

drop policy if exists "anuncio_combo_itens_select_own" on public.anuncio_combo_itens;
drop policy if exists "anuncio_combo_itens_insert_own" on public.anuncio_combo_itens;
drop policy if exists "anuncio_combo_itens_update_own" on public.anuncio_combo_itens;
drop policy if exists "anuncio_combo_itens_delete_own" on public.anuncio_combo_itens;

create policy "anuncio_combo_itens_select_own"
  on public.anuncio_combo_itens for select to authenticated
  using (user_id = auth.uid());

create policy "anuncio_combo_itens_insert_own"
  on public.anuncio_combo_itens for insert to authenticated
  with check (user_id = auth.uid());

create policy "anuncio_combo_itens_update_own"
  on public.anuncio_combo_itens for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "anuncio_combo_itens_delete_own"
  on public.anuncio_combo_itens for delete to authenticated
  using (user_id = auth.uid());

revoke all on table public.anuncio_combo_itens from public, anon;
grant select, insert, update, delete on table public.anuncio_combo_itens to authenticated;

-- ─── 3. RPC: salvar_anuncio_combo (cria ou atualiza combo sem ratear valor) ──

create or replace function public.salvar_anuncio_combo(
  p_id uuid,
  p_titulo text,
  p_preco_anunciado numeric,
  p_compra_ids uuid[],
  p_observacao text default ''
) returns public.anuncios_combo
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_ids uuid[];
  v_antigos uuid[];
  v_removidos uuid[];
  v_qtd_esperada integer;
  v_qtd_encontrada integer;
  v_vendidos integer;
  v_titulo text;
  v_anuncio public.anuncios_combo;
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;

  if p_preco_anunciado is null or p_preco_anunciado <= 0 then
    raise exception 'Informe um valor de anúncio maior que zero para o combo.';
  end if;

  v_titulo := trim(coalesce(p_titulo, ''));
  if v_titulo = '' then
    raise exception 'Informe um título para o anúncio em lote.';
  end if;

  select array_agg(x order by ord) into v_ids
  from (
    select distinct on (id) id as x, min(ord) as ord
    from unnest(p_compra_ids) with ordinality as t(id, ord)
    group by id
  ) sub;

  v_qtd_esperada := coalesce(array_length(v_ids, 1), 0);
  if v_qtd_esperada < 2 then
    raise exception 'Selecione pelo menos 2 itens para anunciar em lote.';
  end if;

  -- Lock determinístico nos itens selecionados
  perform 1
  from public.compras
  where id = any(v_ids) and user_id = auth.uid()
  order by id
  for update;

  select
    count(*),
    count(*) filter (where status = 'vendido')
  into v_qtd_encontrada, v_vendidos
  from public.compras
  where id = any(v_ids) and user_id = auth.uid();

  if v_qtd_encontrada <> v_qtd_esperada then
    raise exception 'Um ou mais itens selecionados não foram encontrados.';
  end if;

  if v_vendidos > 0 then
    raise exception 'Um ou mais itens selecionados já foram vendidos.';
  end if;

  -- Captura itens anteriores em caso de edição
  select coalesce(array_agg(compra_id), array[]::uuid[])
  into v_antigos
  from public.anuncio_combo_itens
  where anuncio_id = p_id and user_id = auth.uid();

  insert into public.anuncios_combo (id, titulo, preco_anunciado, observacao)
  values (coalesce(p_id, gen_random_uuid()), v_titulo, p_preco_anunciado, coalesce(p_observacao, ''))
  on conflict (id) do update set
    titulo = excluded.titulo,
    preco_anunciado = excluded.preco_anunciado,
    observacao = excluded.observacao
  where public.anuncios_combo.user_id = auth.uid()
  returning * into v_anuncio;

  if not found then
    raise exception 'Anúncio em lote não encontrado.';
  end if;

  delete from public.anuncio_combo_itens
  where anuncio_id = v_anuncio.id and user_id = auth.uid();

  insert into public.anuncio_combo_itens (anuncio_id, compra_id, ordem)
  select v_anuncio.id, t.id, (t.ord - 1)::integer
  from unnest(v_ids) with ordinality as t(id, ord);

  -- Marca itens do combo como anunciados sem alterar preco_anunciado individual
  update public.compras
  set status = 'anunciado'
  where id = any(v_ids)
    and user_id = auth.uid()
    and status <> 'vendido';

  -- Itens removidos na edição voltam para disponível se não tiverem preço individual nem outro combo
  select coalesce(array_agg(old_id), array[]::uuid[])
  into v_removidos
  from unnest(v_antigos) as old_id
  where not (old_id = any(v_ids));

  if array_length(v_removidos, 1) is not null then
    update public.compras c
    set status = 'disponivel'
    where c.id = any(v_removidos)
      and c.user_id = auth.uid()
      and c.status = 'anunciado'
      and (c.preco_anunciado is null or c.preco_anunciado <= 0)
      and not exists (
        select 1
        from public.anuncio_combo_itens aci
        where aci.compra_id = c.id and aci.user_id = auth.uid()
      );
  end if;

  return v_anuncio;
end;
$$;

-- ─── 4. RPC: excluir_anuncio_combo (remove combo e restaura status dos itens) ─

create or replace function public.excluir_anuncio_combo(p_anuncio_id uuid)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_compra_ids uuid[];
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;

  select coalesce(array_agg(compra_id), array[]::uuid[])
  into v_compra_ids
  from public.anuncio_combo_itens
  where anuncio_id = p_anuncio_id and user_id = auth.uid();

  delete from public.anuncios_combo
  where id = p_anuncio_id and user_id = auth.uid();

  if array_length(v_compra_ids, 1) is not null then
    update public.compras c
    set status = 'disponivel'
    where c.id = any(v_compra_ids)
      and c.user_id = auth.uid()
      and c.status = 'anunciado'
      and (c.preco_anunciado is null or c.preco_anunciado <= 0)
      and not exists (
        select 1
        from public.anuncio_combo_itens aci
        where aci.compra_id = c.id and aci.user_id = auth.uid()
      );
  end if;
end;
$$;

revoke execute on function public.salvar_anuncio_combo(uuid, text, numeric, uuid[], text) from public, anon;
revoke execute on function public.excluir_anuncio_combo(uuid) from public, anon;

grant execute on function public.salvar_anuncio_combo(uuid, text, numeric, uuid[], text) to authenticated;
grant execute on function public.excluir_anuncio_combo(uuid) to authenticated;
