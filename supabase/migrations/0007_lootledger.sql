-- LootLedger — Evolução do schema (tipos de item, categoria, preço anunciado, foto,
-- status de estoque, canal de venda e custos extras da venda).
-- Execute no SQL Editor do Supabase após 0006_security_hardening.sql (idempotente).

-- ─── 1. Evolução da tabela public.compras ───────────────────────────────────

alter table public.compras
  add column if not exists categoria text not null default '',
  add column if not exists preco_anunciado numeric(12,2) null,
  add column if not exists foto_url text not null default '';

alter table public.compras drop constraint if exists compras_preco_anunciado_check;
alter table public.compras
  add constraint compras_preco_anunciado_check
  check (preco_anunciado is null or preco_anunciado >= 0);

alter table public.compras drop constraint if exists compras_tipo_check;
alter table public.compras
  add constraint compras_tipo_check
  check (tipo in ('produto', 'console', 'jogo', 'acessorio', 'eletronico', 'veiculo', 'outro'));

alter table public.compras drop constraint if exists compras_status_check;
alter table public.compras
  add constraint compras_status_check
  check (status in ('disponivel', 'anunciado', 'reservado', 'vendido'));

-- ─── 2. Evolução da tabela public.vendas ────────────────────────────────────

alter table public.vendas
  add column if not exists canal_venda text not null default '',
  add column if not exists custos_venda numeric(12,2) not null default 0;

alter table public.vendas drop constraint if exists vendas_custos_venda_check;
alter table public.vendas
  add constraint vendas_custos_venda_check
  check (custos_venda >= 0);

alter table public.vendas drop constraint if exists vendas_canal_venda_check;
alter table public.vendas
  add constraint vendas_canal_venda_check
  check (canal_venda in ('', 'marketplace', 'olx', 'whatsapp', 'presencial', 'outro'));

-- ─── 3. RPCs atualizadas (canal, custos extras e venda a partir de qualquer status ativo) ─

create or replace function public.registrar_venda_combo(
  p_compra_ids uuid[],
  p_valor_venda numeric,
  p_comprador_nome text default '',
  p_comprador_telefone text default '',
  p_observacao_venda text default '',
  p_detalhes_finais text default '',
  p_data_venda timestamptz default now(),
  p_id uuid default gen_random_uuid(),
  p_canal_venda text default '',
  p_custos_venda numeric default 0
) returns public.vendas
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_ids uuid[];
  v_qtd_esperada integer;
  v_qtd_encontrada integer;
  v_indisponivel integer;
  v_custo_total numeric(12,2);
  v_custos_extras numeric(12,2);
  v_base_custo numeric(12,2);
  v_lucro numeric(12,2);
  v_margem numeric(10,2);
  v_venda public.vendas;
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;

  if p_valor_venda is null or p_valor_venda <= 0 then
    raise exception 'Informe um valor de venda maior que zero.';
  end if;

  v_custos_extras := greatest(coalesce(p_custos_venda, 0), 0);

  select * into v_venda from public.vendas where id = p_id and user_id = auth.uid();
  if found then
    return v_venda;
  end if;

  select array_agg(x order by ord) into v_ids
  from (
    select distinct on (id) id as x, min(ord) as ord
    from unnest(p_compra_ids) with ordinality as t(id, ord)
    group by id
  ) sub;

  v_qtd_esperada := coalesce(array_length(v_ids, 1), 0);
  if v_qtd_esperada = 0 then
    raise exception 'Selecione pelo menos um item para registrar a venda.';
  end if;

  perform 1 from public.compras
  where id = any(v_ids) and user_id = auth.uid()
  order by id
  for update;

  select
    count(*),
    count(*) filter (where status = 'vendido'),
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

  v_base_custo := v_custo_total + v_custos_extras;
  v_lucro := p_valor_venda - v_base_custo;
  v_margem := case
    when v_base_custo > 0 then round((v_lucro / v_base_custo) * 100, 2)
    when p_valor_venda > 0 then 100.00
    else 0.00
  end;

  insert into public.vendas (
    id, compra_id, valor_venda, comprador_nome, comprador_telefone,
    observacao_venda, detalhes_finais_produto, data_venda,
    canal_venda, custos_venda,
    lucro_reais, margem_lucro_porcentagem
  ) values (
    p_id, v_ids[1], p_valor_venda, coalesce(p_comprador_nome, ''), coalesce(p_comprador_telefone, ''),
    coalesce(p_observacao_venda, ''), coalesce(p_detalhes_finais, ''), p_data_venda,
    coalesce(p_canal_venda, ''), v_custos_extras,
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

create or replace function public.registrar_venda(
  p_compra_id uuid,
  p_valor_venda numeric,
  p_comprador_nome text default '',
  p_comprador_telefone text default '',
  p_observacao_venda text default '',
  p_detalhes_finais text default '',
  p_data_venda timestamptz default now(),
  p_id uuid default gen_random_uuid(),
  p_canal_venda text default '',
  p_custos_venda numeric default 0
) returns public.vendas
language plpgsql
set search_path = public, pg_temp
as $$
begin
  return public.registrar_venda_combo(
    array[p_compra_id],
    p_valor_venda,
    p_comprador_nome,
    p_comprador_telefone,
    p_observacao_venda,
    p_detalhes_finais,
    p_data_venda,
    p_id,
    p_canal_venda,
    p_custos_venda
  );
end;
$$;

create or replace function public.editar_venda(
  p_venda_id uuid,
  p_valor_venda numeric,
  p_comprador_nome text,
  p_comprador_telefone text,
  p_observacao_venda text,
  p_detalhes_finais text,
  p_canal_venda text default '',
  p_custos_venda numeric default 0
) returns public.vendas
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_venda public.vendas;
  v_custo numeric(12,2);
  v_custos_extras numeric(12,2);
  v_base_custo numeric(12,2);
  v_lucro numeric(12,2);
  v_margem numeric(10,2);
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;

  if p_valor_venda is null or p_valor_venda <= 0 then
    raise exception 'Informe um valor de venda maior que zero.';
  end if;

  v_custos_extras := greatest(coalesce(p_custos_venda, 0), 0);

  select v.* into v_venda from public.vendas v
    where v.id = p_venda_id and v.user_id = auth.uid() for update;
  if not found then
    raise exception 'Venda não encontrada.';
  end if;

  select coalesce(sum(c.valor_compra), 0) into v_custo
  from public.venda_itens vi
  join public.compras c on c.id = vi.compra_id and c.user_id = auth.uid()
  where vi.venda_id = p_venda_id and vi.user_id = auth.uid();

  if v_custo is null then
    select valor_compra into v_custo from public.compras
      where id = v_venda.compra_id and user_id = auth.uid();
  end if;

  v_base_custo := coalesce(v_custo, 0) + v_custos_extras;
  v_lucro := p_valor_venda - v_base_custo;
  v_margem := case
    when v_base_custo > 0 then round((v_lucro / v_base_custo) * 100, 2)
    when p_valor_venda > 0 then 100.00
    else 0.00
  end;

  update public.vendas set
    valor_venda = p_valor_venda,
    comprador_nome = coalesce(p_comprador_nome, ''),
    comprador_telefone = coalesce(p_comprador_telefone, ''),
    observacao_venda = coalesce(p_observacao_venda, ''),
    detalhes_finais_produto = coalesce(p_detalhes_finais, ''),
    canal_venda = coalesce(p_canal_venda, ''),
    custos_venda = v_custos_extras,
    lucro_reais = v_lucro,
    margem_lucro_porcentagem = v_margem
  where id = p_venda_id and user_id = auth.uid()
  returning * into v_venda;

  return v_venda;
end;
$$;

-- Permissões (apenas authenticated)
revoke execute on function public.registrar_venda_combo(uuid[], numeric, text, text, text, text, timestamptz, uuid, text, numeric) from public, anon;
revoke execute on function public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz, uuid, text, numeric) from public, anon;
revoke execute on function public.editar_venda(uuid, numeric, text, text, text, text, text, numeric) from public, anon;

grant execute on function public.registrar_venda_combo(uuid[], numeric, text, text, text, text, timestamptz, uuid, text, numeric) to authenticated;
grant execute on function public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz, uuid, text, numeric) to authenticated;
grant execute on function public.editar_venda(uuid, numeric, text, text, text, text, text, numeric) to authenticated;
