/**
 * @file estoqueService.ts
 * @description Camada de serviço (Supabase) do LootLedger: itens, lotes, fotos, status, vendas em combo, canal e custos.
 */

import { supabase } from '../config/supabase';
import type {
  AnuncioCombo,
  CanalVenda,
  Compra,
  NovaCompra,
  NovaVenda,
  NovoAnuncioCombo,
  StatusItemEstoque,
  TipoItemEstoque,
  Venda,
} from '../types';
import { obterCompraIdsDaVenda, tipoDoItem } from '../utils/lote';

// ─── Mapeadores (linha do banco ⇄ domínio) ───────────────────────────────────

function statusDoDb(s: unknown): StatusItemEstoque {
  if (s === 'vendido') return 'vendido';
  if (s === 'anunciado') return 'anunciado';
  if (s === 'reservado') return 'reservado';
  return 'disponível';
}

function statusParaDb(s: StatusItemEstoque): string {
  return s === 'disponível' ? 'disponivel' : s;
}

const CANAIS_VALIDOS = new Set<string>(['marketplace', 'olx', 'whatsapp', 'presencial', 'outro']);

function canalDoDb(c: unknown): CanalVenda | '' {
  return typeof c === 'string' && CANAIS_VALIDOS.has(c) ? (c as CanalVenda) : '';
}

// Linhas do banco chegam sem tipo gerado (any).
export function mapCompra(r: any): Compra {
  const tipo: TipoItemEstoque = tipoDoItem({ tipo: r.tipo });
  const precoNum =
    r.preco_anunciado !== null && r.preco_anunciado !== undefined && r.preco_anunciado !== ''
      ? Number(r.preco_anunciado)
      : null;

  return {
    id: r.id,
    nomeProduto: r.nome_produto,
    valorCompra: Number(r.valor_compra),
    detalhes: r.detalhes ?? '',
    observacao: r.observacao ?? '',
    dataCompra: new Date(r.data_compra),
    status: statusDoDb(r.status),
    tipo,
    categoria: r.categoria ?? '',
    precoAnunciado: precoNum !== null && Number.isFinite(precoNum) ? precoNum : null,
    fotoUrl: r.foto_url ?? '',
    loteId: r.lote_id ?? null,
    loteNome: r.lote_nome ?? '',
  };
}

export function mapVenda(r: any, compraIdsExtras?: string[]): Venda {
  const ids =
    compraIdsExtras && compraIdsExtras.length > 0
      ? Array.from(new Set(compraIdsExtras))
      : [r.compra_id];
  const valorVenda = Number(r.valor_venda);
  const custosVenda = Number(r.custos_venda ?? 0);
  const lucroReais = Number(r.lucro_reais);
  const margemBruta = Number(r.margem_lucro_porcentagem);
  const margemLucroPorcentagem =
    margemBruta === 0 &&
    valorVenda > 0 &&
    custosVenda === 0 &&
    Math.abs(lucroReais - valorVenda) < 0.01
      ? 100
      : margemBruta;

  return {
    id: r.id,
    compraId: r.compra_id,
    compraIds: ids,
    valorVenda,
    custosVenda: Number.isFinite(custosVenda) ? custosVenda : 0,
    canalVenda: canalDoDb(r.canal_venda),
    compradorNome: r.comprador_nome ?? '',
    compradorTelefone: r.comprador_telefone ?? '',
    observacaoVenda: r.observacao_venda ?? '',
    detalhesFinaisProduto: r.detalhes_finais_produto ?? '',
    dataVenda: new Date(r.data_venda),
    lucroReais,
    margemLucroPorcentagem,
  };
}

function compraParaLinha(d: Partial<NovaCompra>) {
  const l: Record<string, unknown> = {};
  if (d.nomeProduto !== undefined) l.nome_produto = d.nomeProduto;
  if (d.valorCompra !== undefined) l.valor_compra = d.valorCompra;
  if (d.detalhes !== undefined) l.detalhes = d.detalhes;
  if (d.observacao !== undefined) l.observacao = d.observacao;
  if (d.dataCompra !== undefined) l.data_compra = d.dataCompra.toISOString();
  if (d.status !== undefined) l.status = statusParaDb(d.status);
  if (d.tipo !== undefined) l.tipo = d.tipo;
  if (d.categoria !== undefined) l.categoria = d.categoria;
  if (d.precoAnunciado !== undefined) l.preco_anunciado = d.precoAnunciado;
  if (d.fotoUrl !== undefined) l.foto_url = d.fotoUrl;
  if (d.loteId !== undefined) l.lote_id = d.loteId;
  if (d.loteNome !== undefined) l.lote_nome = d.loteNome;
  return l;
}

function lancar(error: { message: string; code?: string } | null): void {
  if (!error) return;
  if (error.code === '42501' || /permission denied/i.test(error.message)) {
    throw new Error(
      'Permissão negada no Supabase (403). Verifique as permissões e políticas RLS da conta.'
    );
  }
  if (
    /anuncios_combo|anuncio_combo_itens|salvar_anuncio_combo|excluir_anuncio_combo/i.test(
      error.message
    )
  ) {
    throw new Error(
      'Banco de dados desatualizado. Execute supabase/migrations/0009_anuncios_combo.sql no SQL Editor do Supabase.'
    );
  }
  if (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    error.code === 'PGRST202' ||
    /registrar_venda_combo|venda_itens|lote_id|lote_nome|categoria|preco_anunciado|foto_url|canal_venda|custos_venda|column .*tipo/i.test(
      error.message
    )
  ) {
    throw new Error(
      'Banco de dados desatualizado. Execute supabase/migrations/0007_lootledger.sql no SQL Editor do Supabase.'
    );
  }
  if (
    error.code === 'P0001' ||
    /não encontrad|já foram vendid|já foi vendid|selecione pelo menos|valor de venda|valor de anúncio|título para o anúncio/i.test(
      error.message
    )
  ) {
    throw new Error(error.message);
  }
  if (error.code === '23505') {
    throw new Error('Registro duplicado: esta operação já foi registrada.');
  }
  if (error.code === '23514') {
    throw new Error(
      'Os dados informados não atendem às regras do banco. Se ainda não executou 0007_lootledger.sql, rode no Supabase.'
    );
  }
  throw new Error('Não foi possível concluir a operação no servidor. Tente novamente.');
}

// ─── Compras / Estoque ───────────────────────────────────────────────────────

export async function buscarCompras(): Promise<Compra[]> {
  const { data, error } = await supabase
    .from('compras')
    .select('*')
    .order('data_compra', { ascending: false });
  lancar(error);
  return (data ?? []).map(mapCompra);
}

export async function adicionarCompra(dados: NovaCompra, id?: string): Promise<Compra> {
  const { data, error } = await supabase
    .from('compras')
    .insert({ ...(id ? { id } : {}), ...compraParaLinha(dados) })
    .select()
    .single();
  lancar(error);
  return mapCompra(data);
}

export async function editarCompra(
  id: string,
  dados: Partial<NovaCompra>
): Promise<Compra> {
  const { data, error } = await supabase
    .from('compras')
    .update(compraParaLinha(dados))
    .eq('id', id)
    .select()
    .single();
  lancar(error);
  return mapCompra(data);
}

/** Só permite excluir itens ainda não vendidos (vendidos exigem estorno antes). */
export async function excluirCompra(id: string): Promise<void> {
  const { error } = await supabase
    .from('compras')
    .delete()
    .eq('id', id)
    .neq('status', 'vendido');
  lancar(error);
}

// ─── Vendas (simples e combos) ───────────────────────────────────────────────

export async function buscarVendas(): Promise<Venda[]> {
  const [{ data, error }, itensRes] = await Promise.all([
    supabase.from('vendas').select('*').order('data_venda', { ascending: false }),
    supabase.from('venda_itens').select('venda_id, compra_id'),
  ]);
  lancar(error);

  const itensPorVenda = new Map<string, string[]>();
  if (!itensRes.error && Array.isArray(itensRes.data)) {
    for (const row of itensRes.data as { venda_id: string; compra_id: string }[]) {
      const atual = itensPorVenda.get(row.venda_id) ?? [];
      atual.push(row.compra_id);
      itensPorVenda.set(row.venda_id, atual);
    }
  }

  return (data ?? []).map((r: any) => {
    const ids = itensPorVenda.get(r.id);
    if (ids && ids.length > 0) {
      const ordenados = [r.compra_id, ...ids.filter((x) => x !== r.compra_id)];
      return mapVenda(r, ordenados);
    }
    return mapVenda(r);
  });
}

export async function registrarVenda(dados: NovaVenda, id?: string): Promise<Venda> {
  const compraIds = obterCompraIdsDaVenda(dados);
  const canal = dados.canalVenda ?? '';
  const custos = dados.custosVenda ?? 0;

  if (compraIds.length > 1) {
    const { data, error } = await supabase.rpc('registrar_venda_combo', {
      ...(id ? { p_id: id } : {}),
      p_compra_ids: compraIds,
      p_valor_venda: dados.valorVenda,
      p_comprador_nome: dados.compradorNome,
      p_comprador_telefone: dados.compradorTelefone,
      p_observacao_venda: dados.observacaoVenda,
      p_detalhes_finais: dados.detalhesFinaisProduto,
      p_data_venda: dados.dataVenda.toISOString(),
      p_canal_venda: canal,
      p_custos_venda: custos,
    });
    lancar(error);
    return mapVenda(data, compraIds);
  }

  const { data, error } = await supabase.rpc('registrar_venda', {
    ...(id ? { p_id: id } : {}),
    p_compra_id: compraIds[0],
    p_valor_venda: dados.valorVenda,
    p_comprador_nome: dados.compradorNome,
    p_comprador_telefone: dados.compradorTelefone,
    p_observacao_venda: dados.observacaoVenda,
    p_detalhes_finais: dados.detalhesFinaisProduto,
    p_data_venda: dados.dataVenda.toISOString(),
    p_canal_venda: canal,
    p_custos_venda: custos,
  });
  lancar(error);
  return mapVenda(data, compraIds);
}

export async function estornarVenda(vendaId: string): Promise<void> {
  const { error } = await supabase.rpc('estornar_venda', { p_venda_id: vendaId });
  lancar(error);
}

export async function editarVenda(
  vendaId: string,
  d: Pick<
    Venda,
    | 'valorVenda'
    | 'compradorNome'
    | 'compradorTelefone'
    | 'observacaoVenda'
    | 'detalhesFinaisProduto'
    | 'canalVenda'
    | 'custosVenda'
  > & { compraIds?: string[] }
): Promise<Venda> {
  const { data, error } = await supabase.rpc('editar_venda', {
    p_venda_id: vendaId,
    p_valor_venda: d.valorVenda,
    p_comprador_nome: d.compradorNome,
    p_comprador_telefone: d.compradorTelefone,
    p_observacao_venda: d.observacaoVenda,
    p_detalhes_finais: d.detalhesFinaisProduto,
    p_canal_venda: d.canalVenda ?? '',
    p_custos_venda: d.custosVenda ?? 0,
  });
  lancar(error);

  const idsOrdenados = d.compraIds?.filter(Boolean);
  if (idsOrdenados && idsOrdenados.length > 0 && data?.compra_id !== idsOrdenados[0]) {
    // Atualiza o item principal (compra_id) da venda no banco para refletir o 1º item do combo
    await supabase
      .from('vendas')
      .update({ compra_id: idsOrdenados[0] })
      .eq('id', vendaId);
    return mapVenda({ ...data, compra_id: idsOrdenados[0] }, idsOrdenados);
  }

  return mapVenda(data, idsOrdenados);
}

// ─── Anúncios em Lote (Combos) ───────────────────────────────────────────────

export function mapAnuncioCombo(r: any, compraIds: string[] = []): AnuncioCombo {
  return {
    id: r.id,
    titulo: r.titulo ?? '',
    precoAnunciado: Number(r.preco_anunciado),
    compraIds: Array.from(new Set(compraIds.filter(Boolean))),
    observacao: r.observacao ?? '',
    fotoUrl: r.foto_url ?? '',
    criadoEm: new Date(r.criado_em),
  };
}

function tabelaAnunciosAusente(error: { message: string; code?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /anuncios_combo|anuncio_combo_itens/i.test(error.message)
  );
}

let tabelaAnunciosIndisponivel = false;

export async function buscarAnunciosCombo(): Promise<AnuncioCombo[]> {
  if (tabelaAnunciosIndisponivel) {
    return [];
  }

  const { data, error } = await supabase
    .from('anuncios_combo')
    .select('*')
    .order('criado_em', { ascending: false });

  // Tolerante caso o usuário ainda não tenha executado 0009_anuncios_combo.sql no Supabase
  if (tabelaAnunciosAusente(error)) {
    tabelaAnunciosIndisponivel = true;
    return [];
  }
  lancar(error);

  if (!data || data.length === 0) {
    return [];
  }

  const itensRes = await supabase
    .from('anuncio_combo_itens')
    .select('anuncio_id, compra_id, ordem')
    .order('ordem', { ascending: true });

  const itensPorAnuncio = new Map<string, string[]>();
  if (!itensRes.error && Array.isArray(itensRes.data)) {
    for (const row of itensRes.data as { anuncio_id: string; compra_id: string }[]) {
      const atual = itensPorAnuncio.get(row.anuncio_id) ?? [];
      atual.push(row.compra_id);
      itensPorAnuncio.set(row.anuncio_id, atual);
    }
  }

  return data.map((r: any) => mapAnuncioCombo(r, itensPorAnuncio.get(r.id) ?? []));
}

export async function salvarAnuncioCombo(
  dados: NovoAnuncioCombo,
  id: string
): Promise<AnuncioCombo> {
  const compraIds = Array.from(new Set(dados.compraIds.filter(Boolean)));
  const fotoUrl = (dados.fotoUrl ?? '').trim();

  const { data, error } = await supabase.rpc('salvar_anuncio_combo', {
    p_id: id,
    p_titulo: dados.titulo,
    p_preco_anunciado: dados.precoAnunciado,
    p_compra_ids: compraIds,
    p_observacao: dados.observacao ?? '',
    p_foto_url: fotoUrl,
  });

  // Fallback transparente caso o banco ainda esteja na 0009 (sem p_foto_url)
  if (
    error &&
    (error.code === 'PGRST202' || /salvar_anuncio_combo|p_foto_url/i.test(error.message))
  ) {
    if (fotoUrl) {
      throw new Error(
        'Para salvar foto no anúncio em lote, execute supabase/migrations/0010_anuncio_combo_foto.sql no SQL Editor do Supabase.'
      );
    }
    const fallback = await supabase.rpc('salvar_anuncio_combo', {
      p_id: id,
      p_titulo: dados.titulo,
      p_preco_anunciado: dados.precoAnunciado,
      p_compra_ids: compraIds,
      p_observacao: dados.observacao ?? '',
    });
    lancar(fallback.error);
    tabelaAnunciosIndisponivel = false;
    return mapAnuncioCombo(fallback.data, compraIds);
  }

  lancar(error);
  tabelaAnunciosIndisponivel = false;
  return mapAnuncioCombo(data, compraIds);
}

export async function excluirAnuncioCombo(anuncioId: string): Promise<void> {
  const { error } = await supabase.rpc('excluir_anuncio_combo', {
    p_anuncio_id: anuncioId,
  });
  lancar(error);
}
