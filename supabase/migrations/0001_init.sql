-- GestorLucro: schema inicial (Supabase / Postgres)
-- Execute no SQL Editor do Supabase ou via `supabase db push`.

create extension if not exists "pgcrypto";

-- ─── Tabelas ────────────────────────────────────────────────────────────────

create table public.compras (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome_produto  text not null check (length(trim(nome_produto)) > 0),
  valor_compra  numeric(12,2) not null check (valor_compra > 0),
  detalhes      text not null default '',
  observacao    text not null default '',
  data_compra   timestamptz not null,
  status        text not null default 'disponivel' check (status in ('disponivel', 'vendido')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.vendas (
  id                        uuid primary key default gen_random_uuid(),
  user_id                   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  compra_id                 uuid not null unique references public.compras(id) on delete restrict,
  valor_venda               numeric(12,2) not null check (valor_venda > 0),
  comprador_nome            text not null default '',
  comprador_telefone        text not null default '',
  observacao_venda          text not null default '',
  detalhes_finais_produto   text not null default '',
  data_venda                timestamptz not null default now(),
  lucro_reais               numeric(12,2) not null,
  margem_lucro_porcentagem  numeric(10,2) not null,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create index compras_user_data_idx on public.compras (user_id, data_compra desc);
create index compras_user_status_idx on public.compras (user_id, status);
create index vendas_user_data_idx on public.vendas (user_id, data_venda desc);

-- ─── updated_at automático ──────────────────────────────────────────────────

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger compras_updated_at before update on public.compras
  for each row execute function public.set_updated_at();
create trigger vendas_updated_at before update on public.vendas
  for each row execute function public.set_updated_at();

-- ─── Row Level Security: cada usuário só vê/edita os próprios dados ─────────

alter table public.compras enable row level security;
alter table public.vendas  enable row level security;

create policy "compras_select_own" on public.compras for select using (user_id = auth.uid());
create policy "compras_insert_own" on public.compras for insert with check (user_id = auth.uid());
create policy "compras_update_own" on public.compras for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "compras_delete_own" on public.compras for delete using (user_id = auth.uid());

create policy "vendas_select_own" on public.vendas for select using (user_id = auth.uid());
create policy "vendas_insert_own" on public.vendas for insert with check (user_id = auth.uid());
create policy "vendas_update_own" on public.vendas for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "vendas_delete_own" on public.vendas for delete using (user_id = auth.uid());

-- ─── RPC: registrar venda (atômico, com lock contra venda dupla) ────────────
-- SECURITY INVOKER (padrão): RLS continua valendo.

create or replace function public.registrar_venda(
  p_compra_id uuid,
  p_valor_venda numeric,
  p_comprador_nome text default '',
  p_comprador_telefone text default '',
  p_observacao_venda text default '',
  p_detalhes_finais text default '',
  p_data_venda timestamptz default now()
) returns public.vendas
language plpgsql as $$
declare
  v_compra public.compras;
  v_lucro numeric(12,2);
  v_margem numeric(10,2);
  v_venda public.vendas;
begin
  select * into v_compra from public.compras
    where id = p_compra_id and user_id = auth.uid()
    for update;

  if not found then
    raise exception 'Compra não encontrada.';
  end if;
  if v_compra.status <> 'disponivel' then
    raise exception 'Esta compra já foi vendida ou não está disponível.';
  end if;

  v_lucro  := p_valor_venda - v_compra.valor_compra;
  v_margem := round((v_lucro / v_compra.valor_compra) * 100, 2);

  insert into public.vendas (
    compra_id, valor_venda, comprador_nome, comprador_telefone,
    observacao_venda, detalhes_finais_produto, data_venda,
    lucro_reais, margem_lucro_porcentagem
  ) values (
    p_compra_id, p_valor_venda, coalesce(p_comprador_nome, ''), coalesce(p_comprador_telefone, ''),
    coalesce(p_observacao_venda, ''), coalesce(p_detalhes_finais, ''), p_data_venda,
    v_lucro, v_margem
  ) returning * into v_venda;

  update public.compras set status = 'vendido' where id = p_compra_id;

  return v_venda;
end;
$$;

-- ─── RPC: estornar venda (desfaz a venda e devolve o item ao estoque) ───────

create or replace function public.estornar_venda(p_venda_id uuid)
returns void
language plpgsql as $$
declare
  v_compra_id uuid;
begin
  select compra_id into v_compra_id from public.vendas
    where id = p_venda_id and user_id = auth.uid()
    for update;

  if not found then
    raise exception 'Venda não encontrada.';
  end if;

  delete from public.vendas where id = p_venda_id;
  update public.compras set status = 'disponivel' where id = v_compra_id;
end;
$$;

-- ─── RPC: editar venda (recalcula lucro/margem) ─────────────────────────────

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
begin
  select v.* into v_venda from public.vendas v
    where v.id = p_venda_id and v.user_id = auth.uid() for update;
  if not found then
    raise exception 'Venda não encontrada.';
  end if;

  select valor_compra into v_custo from public.compras where id = v_venda.compra_id;
  v_lucro := p_valor_venda - v_custo;

  update public.vendas set
    valor_venda = p_valor_venda,
    comprador_nome = coalesce(p_comprador_nome, ''),
    comprador_telefone = coalesce(p_comprador_telefone, ''),
    observacao_venda = coalesce(p_observacao_venda, ''),
    detalhes_finais_produto = coalesce(p_detalhes_finais, ''),
    lucro_reais = v_lucro,
    margem_lucro_porcentagem = round((v_lucro / v_custo) * 100, 2)
  where id = p_venda_id
  returning * into v_venda;

  return v_venda;
end;
$$;
