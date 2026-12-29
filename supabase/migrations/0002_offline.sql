-- Modo offline: IDs gerados no cliente + registrar_venda idempotente.
-- Execute no SQL Editor do Supabase depois do 0001_init.sql.

drop function if exists public.registrar_venda(uuid, numeric, text, text, text, text, timestamptz);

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
declare
  v_compra public.compras;
  v_lucro numeric(12,2);
  v_margem numeric(10,2);
  v_venda public.vendas;
begin
  -- Idempotência: reenvio da mesma venda (fila offline) devolve a existente.
  select * into v_venda from public.vendas where id = p_id and user_id = auth.uid();
  if found then
    return v_venda;
  end if;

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
    id, compra_id, valor_venda, comprador_nome, comprador_telefone,
    observacao_venda, detalhes_finais_produto, data_venda,
    lucro_reais, margem_lucro_porcentagem
  ) values (
    p_id, p_compra_id, p_valor_venda, coalesce(p_comprador_nome, ''), coalesce(p_comprador_telefone, ''),
    coalesce(p_observacao_venda, ''), coalesce(p_detalhes_finais, ''), p_data_venda,
    v_lucro, v_margem
  ) returning * into v_venda;

  update public.compras set status = 'vendido' where id = p_compra_id;

  return v_venda;
end;
$$;

-- estornar_venda idempotente: se a venda já não existe, não falha.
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
    return;
  end if;

  delete from public.vendas where id = p_venda_id;
  update public.compras set status = 'disponivel' where id = v_compra_id;
end;
$$;
