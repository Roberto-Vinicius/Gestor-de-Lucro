-- GestorLucro: Lotes com desmembramento em itens + Vendas em combo (múltiplos itens).
-- Execute no SQL Editor do Supabase depois de 0001_init.sql, 0002_offline.sql e 0003_grants.sql.
-- Seguro para rodar mais de uma vez (idempotente).

-- ─── 1. Evolução da tabela compras (tipo, lote_id, lote_nome, custo >= 0) ───

alter table public.compras
  add column if not exists tipo text not null default 'produto';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'compras_tipo_check'
  ) then
    alter table public.compras
      add constraint compras_tipo_check check (tipo in ('produto', 'acessorio'));
  end if;
end $$;

alter table public.compras
  add column if not exists lote_id uuid null,
  add column if not exists lote_nome text not null default '';

-- Permite valor_compra >= 0 (para acessórios/caixas/brindes sem custo alocado no desmembramento)
alter table public.compras drop constraint if exists compras_valor_compra_check;
alter table public.compras add constraint compras_valor_compra_check check (valor_compra >= 0);

create index if not exists compras_user_lote_idx
  on public.compras (user_id, lote_id)
  where lote_id is not null;

-- ─── 2. Tabela pivô venda_itens (1 venda → N compras/acessórios) ────────────

create table if not exists public.venda_itens (
  venda_id  uuid not null references public.vendas(id) on delete cascade,
  compra_id uuid not null unique references public.compras(id) on delete restrict,
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (venda_id, compra_id)
);

create index if not exists venda_itens_user_venda_idx
  on public.venda_itens (user_id, venda_id);

alter table public.venda_itens enable row level security;

drop policy if exists "venda_itens_select_own" on public.venda_itens;
drop policy if exists "venda_itens_insert_own" on public.venda_itens;
drop policy if exists "venda_itens_update_own" on public.venda_itens;
drop policy if exists "venda_itens_delete_own" on public.venda_itens;

create policy "venda_itens_select_own" on public.venda_itens for select to authenticated using (user_id = auth.uid());
create policy "venda_itens_insert_own" on public.venda_itens for insert to authenticated with check (user_id = auth.uid());
create policy "venda_itens_update_own" on public.venda_itens for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "venda_itens_delete_own" on public.venda_itens for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on table public.venda_itens to authenticated;

-- Migra vendas existentes para a tabela venda_itens (idempotente)
insert into public.venda_itens (venda_id, compra_id, user_id)
select id, compra_id, user_id from public.vendas
on conflict (compra_id) do nothing;

-- ─── 3. RPC: registrar_venda_combo (atômico, idempotente, suporta 1 ou N itens) ─

create or replace function public.registrar_venda_combo(
  p_compra_ids uuid[],
  p_valor_venda numeric,
  p_comprador_nome text default '',
  p_comprador_telefone text default '',
  p_observacao_venda text default '',
  p_detalhes_finais text default '',
  p_data_venda timestamptz default now(),
  p_id uuid default gen_random_uuid()
) returns public.vendas
language plpgsql as $$
declare
  v_ids uuid[];
  v_qtd_esperada int;
  v_qtd_encontrada int;
  v_indisponivel int;
  v_custo_total numeric(12,2);
  v_lucro numeric(12,2);
  v_margem numeric(10,2);
  v_venda public.vendas;
begin
  -- Idempotência para fila offline
  select * into v_venda from public.vendas where id = p_id and user_id = auth.uid();
  if found then
    return v_venda;
  end if;

  -- Remove duplicatas preservando ordem
  select array_agg(x order by ord) into v_ids
  from (
    select distinct on (id) id as x, min(ord) as ord
    from unnest(p_compra_ids) with ordinality as t(id, ord)
    group by id
  ) sub;

  v_qtd_esperada := coalesce(array_length(v_ids, 1), 0);
  if v_qtd_esperada = 0 then
    raise exception 'Selecione pelo menos um item para vender.';
  end if;

  -- Lock determinístico em todos os itens envolvidos (evita venda dupla e deadlock)
  perform 1
  from public.compras
  where id = any(v_ids) and user_id = auth.uid()
  order by id
  for update;

  select
    count(*),
    count(*) filter (where status <> 'disponivel'),
    coalesce(sum(valor_compra), 0)
  into v_qtd_encontrada, v_indisponivel, v_custo_total
  from public.compras
  where id = any(v_ids) and user_id = auth.uid();

  if v_qtd_encontrada <> v_qtd_esperada then
    raise exception 'Um ou mais itens selecionados não foram encontrados.';
  end if;

  if v_indisponivel > 0 then
    raise exception 'Um ou mais itens selecionados já foram vendidos.';
  end if;

  v_lucro := p_valor_venda - v_custo_total;
  v_margem := case
    when v_custo_total > 0 then round((v_lucro / v_custo_total) * 100, 2)
    else 0
  end;

  insert into public.vendas (
    id, compra_id, valor_venda, comprador_nome, comprador_telefone,
    observacao_venda, detalhes_finais_produto, data_venda,
    lucro_reais, margem_lucro_porcentagem
  ) values (
    p_id, v_ids[1], p_valor_venda, coalesce(p_comprador_nome, ''), coalesce(p_comprador_telefone, ''),
    coalesce(p_observacao_venda, ''), coalesce(p_detalhes_finais, ''), p_data_venda,
    v_lucro, v_margem
  ) returning * into v_venda;

  insert into public.venda_itens (venda_id, compra_id)
  select p_id, unnest(v_ids);

  update public.compras
  set status = 'vendido'
  where id = any(v_ids) and user_id = auth.uid();

  return v_venda;
end;
$$;

-- Atualiza registrar_venda legada para delegar à registrar_venda_combo (mantém venda_itens sincronizada)
create or replace function public.registrar_venda(
  p_compra_id uuid,
  p_valor_venda numeric,
  p_comprador_nome text default '',
  p_comprador_telefone text default '',
  p_observacao_venda text default '',
  p_detalhes_finais text default '',
  p_data_venda timestamptz default now(),
  p_id uuid default gen_random_uuid()
) returns public.vendas
language plpgsql as $$
begin
  return public.registrar_venda_combo(
    array[p_compra_id],
    p_valor_venda,
    p_comprador_nome,
    p_comprador_telefone,
    p_observacao_venda,
    p_detalhes_finais,
    p_data_venda,
    p_id
  );
end;
$$;

-- ─── 4. RPC: estornar_venda (devolve TODOS os itens do combo ao estoque) ────

create or replace function public.estornar_venda(p_venda_id uuid)
returns void
language plpgsql as $$
declare
  v_compra_principal uuid;
  v_compra_ids uuid[];
begin
  select compra_id into v_compra_principal from public.vendas
    where id = p_venda_id and user_id = auth.uid()
    for update;

  if not found then
    return;
  end if;

  select array_agg(compra_id) into v_compra_ids
  from public.venda_itens
  where venda_id = p_venda_id and user_id = auth.uid();

  if v_compra_ids is null or array_length(v_compra_ids, 1) = 0 then
    v_compra_ids := array[v_compra_principal];
  end if;

  delete from public.vendas where id = p_venda_id and user_id = auth.uid();

  update public.compras
  set status = 'disponivel'
  where id = any(v_compra_ids) and user_id = auth.uid();
end;
$$;

-- ─── 5. RPC: editar_venda (recalcula lucro/margem usando custo total do combo)

create or replace function public.editar_venda(
  p_venda_id uuid,
  p_valor_venda numeric,
  p_comprador_nome text,
  p_comprador_telefone text,
  p_observacao_venda text,
  p_detalhes_finais text
) returns public.vendas
language plpgsql as $$
declare
  v_venda public.vendas;
  v_custo numeric(12,2);
  v_lucro numeric(12,2);
  v_margem numeric(10,2);
begin
  select v.* into v_venda from public.vendas v
    where v.id = p_venda_id and v.user_id = auth.uid() for update;
  if not found then
    raise exception 'Venda não encontrada.';
  end if;

  select coalesce(sum(c.valor_compra), 0) into v_custo
  from public.venda_itens vi
  join public.compras c on c.id = vi.compra_id
  where vi.venda_id = p_venda_id and vi.user_id = auth.uid();

  if v_custo is null then
    select valor_compra into v_custo from public.compras where id = v_venda.compra_id;
  end if;

  v_lucro := p_valor_venda - coalesce(v_custo, 0);
  v_margem := case
    when coalesce(v_custo, 0) > 0 then round((v_lucro / v_custo) * 100, 2)
    else 0
  end;

  update public.vendas set
    valor_venda = p_valor_venda,
    comprador_nome = coalesce(p_comprador_nome, ''),
    comprador_telefone = coalesce(p_comprador_telefone, ''),
    observacao_venda = coalesce(p_observacao_venda, ''),
    detalhes_finais_produto = coalesce(p_detalhes_finais, ''),
    lucro_reais = v_lucro,
    margem_lucro_porcentagem = v_margem
  where id = p_venda_id
  returning * into v_venda;

  return v_venda;
end;
$$;

-- Permissões de execução
grant execute on function public.registrar_venda_combo(uuid[], numeric, text, text, text, text, timestamptz, uuid) to authenticated;
grant execute on function public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz, uuid) to authenticated;
grant execute on function public.estornar_venda(uuid) to authenticated;
grant execute on function public.editar_venda(uuid, numeric, text, text, text, text) to authenticated;
