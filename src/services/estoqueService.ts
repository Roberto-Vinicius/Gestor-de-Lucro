/**
 * @file estoqueService.ts
 * @description Camada de serviço (Supabase). A store só chama estas funções.
 *
 * Operações críticas (registrar/estornar/editar venda) são RPCs Postgres,
 * executadas em transação no servidor, com lock contra venda dupla.
 */

import { supabase } from '../config/supabase';
import type { Compra, NovaCompra, NovaVenda, Venda } from '../types';

// ─── Mapeadores (linha do banco ⇄ domínio) ───────────────────────────────────

// Linhas do banco chegam sem tipo gerado (any).
export function mapCompra(r: any): Compra {
  return {
    id: r.id,
    nomeProduto: r.nome_produto,
    valorCompra: Number(r.valor_compra),
    detalhes: r.detalhes ?? '',
    observacao: r.observacao ?? '',
    dataCompra: new Date(r.data_compra),
    status: r.status === 'vendido' ? 'vendido' : 'disponível',
  };
}

export function mapVenda(r: any): Venda {
  return {
    id: r.id,
    compraId: r.compra_id,
    valorVenda: Number(r.valor_venda),
    compradorNome: r.comprador_nome ?? '',
    compradorTelefone: r.comprador_telefone ?? '',
    observacaoVenda: r.observacao_venda ?? '',
    detalhesFinaisProduto: r.detalhes_finais_produto ?? '',
    dataVenda: new Date(r.data_venda),
    lucroReais: Number(r.lucro_reais),
    margemLucroPorcentagem: Number(r.margem_lucro_porcentagem),
  };
}

function compraParaLinha(d: Partial<NovaCompra>) {
  const l: Record<string, unknown> = {};
  if (d.nomeProduto !== undefined) l.nome_produto = d.nomeProduto;
  if (d.valorCompra !== undefined) l.valor_compra = d.valorCompra;
  if (d.detalhes !== undefined) l.detalhes = d.detalhes;
  if (d.observacao !== undefined) l.observacao = d.observacao;
  if (d.dataCompra !== undefined) l.data_compra = d.dataCompra.toISOString();
  return l;
}

function lancar(error: { message: string; code?: string } | null): void {
  if (!error) return;
  if (error.code === '42501' || /permission denied/i.test(error.message)) {
    throw new Error(
      'Permissão negada no Supabase (403). Execute supabase/migrations/0003_grants.sql no SQL Editor do Supabase.'
    );
  }
  throw new Error(error.message);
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

// ─── Vendas ──────────────────────────────────────────────────────────────────

export async function buscarVendas(): Promise<Venda[]> {
  const { data, error } = await supabase
    .from('vendas')
    .select('*')
    .order('data_venda', { ascending: false });
  lancar(error);
  return (data ?? []).map(mapVenda);
}

export async function registrarVenda(dados: NovaVenda, id?: string): Promise<Venda> {
  const { data, error } = await supabase.rpc('registrar_venda', {
    ...(id ? { p_id: id } : {}),
    p_compra_id: dados.compraId,
    p_valor_venda: dados.valorVenda,
    p_comprador_nome: dados.compradorNome,
    p_comprador_telefone: dados.compradorTelefone,
    p_observacao_venda: dados.observacaoVenda,
    p_detalhes_finais: dados.detalhesFinaisProduto,
    p_data_venda: dados.dataVenda.toISOString(),
  });
  lancar(error);
  return mapVenda(data);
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
