-- LootLedger — Suporte a foto de capa nos Anúncios em Lote (combos).
-- Execute no SQL Editor do Supabase após 0009_anuncios_combo.sql (idempotente).

alter table public.anuncios_combo
  add column if not exists foto_url text not null default '';

create or replace function public.salvar_anuncio_combo(
  p_id uuid,
  p_titulo text,
  p_preco_anunciado numeric,
  p_compra_ids uuid[],
  p_observacao text default '',
  p_foto_url text default ''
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

  insert into public.anuncios_combo (id, titulo, preco_anunciado, observacao, foto_url)
  values (
    coalesce(p_id, gen_random_uuid()),
    v_titulo,
    p_preco_anunciado,
    coalesce(p_observacao, ''),
    coalesce(p_foto_url, '')
  )
  on conflict (id) do update set
    titulo = excluded.titulo,
    preco_anunciado = excluded.preco_anunciado,
    observacao = excluded.observacao,
    foto_url = excluded.foto_url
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

-- Remove assinatura antiga de 5 parâmetros para evitar ambiguidade no PostgREST
drop function if exists public.salvar_anuncio_combo(uuid, text, numeric, uuid[], text);

revoke execute on function public.salvar_anuncio_combo(uuid, text, numeric, uuid[], text, text) from public, anon;
grant execute on function public.salvar_anuncio_combo(uuid, text, numeric, uuid[], text, text) to authenticated;
