/**
 * @file estoqueService.ts
 * @description Camada de serviço (Supabase) com suporte a lotes desmembrados e vendas em combo.
 *
 * Operações críticas (registrar/estornar/editar venda) são RPCs Postgres,
 * executadas em transação no servidor, com lock contra venda dupla.
 */

import { supabase } from '../config/supabase';
import type { Compra, NovaCompra, NovaVenda, TipoItemEstoque, Venda } from '../types';
import { obterCompraIdsDaVenda } from '../utils/lote';

// ─── Mapeadores (linha do banco ⇄ domínio) ───────────────────────────────────

// Linhas do banco chegam sem tipo gerado (any).
export function mapCompra(r: any): Compra {
  const tipo: TipoItemEstoque = r.tipo === 'acessorio' ? 'acessorio' : 'produto';
  return {
    id: r.id,
    nomeProduto: r.nome_produto,
    valorCompra: Number(r.valor_compra),
    detalhes: r.detalhes ?? '',
    observacao: r.observacao ?? '',
    dataCompra: new Date(r.data_compra),
    status: r.status === 'vendido' ? 'vendido' : 'disponível',
    tipo,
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
  const lucroReais = Number(r.lucro_reais);
  const margemBruta = Number(r.margem_lucro_porcentagem);
  const margemLucroPorcentagem =
    margemBruta === 0 && valorVenda > 0 && Math.abs(lucroReais - valorVenda) < 0.01
      ? 100
      : margemBruta;

  return {
    id: r.id,
    compraId: r.compra_id,
    compraIds: ids,
    valorVenda,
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
  if (d.tipo !== undefined) l.tipo = d.tipo;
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
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /registrar_venda_combo|venda_itens|lote_id|lote_nome|column .*tipo/i.test(error.message)
  ) {
    throw new Error(
      'Banco de dados desatualizado. Execute as migrations pendentes no SQL Editor do Supabase.'
    );
  }
  // Preserva mensagens de negócio amigáveis das RPCs e oculta erros internos de SQL/schema
  if (
    error.code === 'P0001' ||
    /não encontrad|já foram vendid|já foi vendid|selecione pelo menos|valor de venda/i.test(
      error.message
    )
  ) {
    throw new Error(error.message);
  }
  if (error.code === '23505') {
    throw new Error('Registro duplicado: esta operação já foi registrada.');
  }
  if (error.code === '23514') {
    throw new Error('Os dados informados não atendem às regras de validação.');
  }
  throw new Error('Não foi possível concluir a operação no servidor. Tente novamente.');
}

// ─── Compras ─────────────────────────────────────────────────────────────────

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
  dados: Partial<Omit<NovaCompra, 'status'>>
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

/** Só permite excluir compras disponíveis (vendidas exigem estorno antes). */
export async function excluirCompra(id: string): Promise<void> {
  const { error } = await supabase
    .from('compras')
    .delete()
    .eq('id', id)
    .eq('status', 'disponivel');
  lancar(error);
}

// ─── Vendas (simples e combos) ───────────────────────────────────────────────

export async function buscarVendas(): Promise<Venda[]> {
  const [{ data, error }, itensRes] = await Promise.all([
    supabase.from('vendas').select('*').order('data_venda', { ascending: false }),
    supabase.from('venda_itens').select('venda_id, compra_id'),
  ]);
  lancar(error);

  // Agrupa itens por venda_id (se venda_itens ainda não existir no banco, faz fallback suave)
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
      // Garante que o compra_id principal fique em primeiro lugar
      const ordenados = [r.compra_id, ...ids.filter((x) => x !== r.compra_id)];
      return mapVenda(r, ordenados);
    }
    return mapVenda(r);
  });
}

export async function registrarVenda(dados: NovaVenda, id?: string): Promise<Venda> {
  const compraIds = obterCompraIdsDaVenda(dados);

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
    'valorVenda' | 'compradorNome' | 'compradorTelefone' | 'observacaoVenda' | 'detalhesFinaisProduto'
  >
): Promise<Venda> {
  const { data, error } = await supabase.rpc('editar_venda', {
    p_venda_id: vendaId,
    p_valor_venda: d.valorVenda,
    p_comprador_nome: d.compradorNome,
    p_comprador_telefone: d.compradorTelefone,
    p_observacao_venda: d.observacaoVenda,
    p_detalhes_finais: d.detalhesFinaisProduto,
  });
  lancar(error);
  return mapVenda(data);
}
