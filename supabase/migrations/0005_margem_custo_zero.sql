-- Lucrando — Margem de 100% quando o custo do item/combo é R$ 0,00
-- Execute no SQL Editor do projeto Supabase.

-- 1. Atualiza RPC registrar_venda_combo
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
  v_qtd_esperada integer;
  v_qtd_encontrada integer;
  v_indisponivel integer;
  v_custo_total numeric(12,2);
  v_lucro numeric(12,2);
  v_margem numeric(10,2);
  v_venda public.vendas;
begin
  select * into v_venda from public.vendas where id = p_id and user_id = auth.uid();
  if found then
    return v_venda;
  end if;

  select array_agg(distinct x) into v_ids from unnest(p_compra_ids) as x;
  v_qtd_esperada := coalesce(array_length(v_ids, 1), 0);

  if v_qtd_esperada = 0 then
    raise exception 'Selecione ao menos um item para registrar a venda.';
  end if;

  perform 1 from public.compras
  where id = any(v_ids) and user_id = auth.uid()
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

-- 2. Atualiza RPC editar_venda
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
  where id = p_venda_id
  returning * into v_venda;

  return v_venda;
end;
$$;

-- 3. Atualiza vendas antigas cujo custo foi 0 e a margem ficou 0
update public.vendas
set margem_lucro_porcentagem = 100.00
where valor_venda > 0
  and abs(lucro_reais - valor_venda) < 0.01
  and margem_lucro_porcentagem = 0;

grant execute on function public.registrar_venda_combo(uuid[], numeric, text, text, text, text, timestamptz, uuid) to authenticated;
grant execute on function public.editar_venda(uuid, numeric, text, text, text, text) to authenticated;
