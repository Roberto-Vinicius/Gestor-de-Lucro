-- Lucrando — Hardening de Segurança no Postgres/Supabase
-- Baseado na auditoria claude-code-security-review + Supabase Security Advisor.
-- Idempotente: seguro para executar múltiplas vezes no SQL Editor do Supabase.

-- ─── 1. Revoga acesso anônimo e público às tabelas ──────────────────────────

revoke all on table public.compras from anon, public;
revoke all on table public.vendas from anon, public;
revoke all on table public.venda_itens from anon, public;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.compras to authenticated;
grant select, insert, update, delete on table public.vendas to authenticated;
grant select, insert, update, delete on table public.venda_itens to authenticated;

-- ─── 2. Trava search_path em todas as funções e reforça checagens ───────────

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_ids uuid[];
  v_qtd_esperada integer;
  v_qtd_encontrada integer;
  v_indisponivel integer;
  v_custo_total numeric(12,2);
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
    when p_valor_venda > 0 then 100.00
    else 0.00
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
    p_id
  );
end;
$$;

create or replace function public.estornar_venda(p_venda_id uuid)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_compra_principal uuid;
  v_compra_ids uuid[];
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;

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

create or replace function public.editar_venda(
  p_venda_id uuid,
  p_valor_venda numeric,
  p_comprador_nome text,
  p_comprador_telefone text,
  p_observacao_venda text,
  p_detalhes_finais text
) returns public.vendas
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_venda public.vendas;
  v_custo numeric(12,2);
  v_lucro numeric(12,2);
  v_margem numeric(10,2);
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;

  if p_valor_venda is null or p_valor_venda <= 0 then
    raise exception 'Informe um valor de venda maior que zero.';
  end if;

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

  v_lucro := p_valor_venda - coalesce(v_custo, 0);
  v_margem := case
    when coalesce(v_custo, 0) > 0 then round((v_lucro / v_custo) * 100, 2)
    when p_valor_venda > 0 then 100.00
    else 0.00
  end;

  update public.vendas set
    valor_venda = p_valor_venda,
    comprador_nome = coalesce(p_comprador_nome, ''),
    comprador_telefone = coalesce(p_comprador_telefone, ''),
    observacao_venda = coalesce(p_observacao_venda, ''),
    detalhes_finais_produto = coalesce(p_detalhes_finais, ''),
    lucro_reais = v_lucro,
    margem_lucro_porcentagem = v_margem
  where id = p_venda_id and user_id = auth.uid()
  returning * into v_venda;

  return v_venda;
end;
$$;

-- ─── 3. Revoga execução pública/anônima nas RPCs e libera apenas authenticated ─

revoke execute on function public.registrar_venda_combo(uuid[], numeric, text, text, text, text, timestamptz, uuid) from public, anon;
revoke execute on function public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz, uuid) from public, anon;
revoke execute on function public.estornar_venda(uuid) from public, anon;
revoke execute on function public.editar_venda(uuid, numeric, text, text, text, text) from public, anon;

grant execute on function public.registrar_venda_combo(uuid[], numeric, text, text, text, text, timestamptz, uuid) to authenticated;
grant execute on function public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz, uuid) to authenticated;
grant execute on function public.estornar_venda(uuid) to authenticated;
grant execute on function public.editar_venda(uuid, numeric, text, text, text, text) to authenticated;

-- Atualiza também eventuais vendas antigas de custo 0 para margem 100%
update public.vendas
set margem_lucro_porcentagem = 100.00
where valor_venda > 0
  and abs(lucro_reais - valor_venda) < 0.01
  and margem_lucro_porcentagem = 0;
