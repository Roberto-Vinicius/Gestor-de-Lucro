/**
 * @file utils/lote.ts
 * @description Funções puras para desmembramento de lotes (rateio de custo) e vendas em combo.
 */

import type { Compra, TipoItemEstoque, Venda } from '../types';

export interface ItemRateio {
  valorCompra: number;
}

export interface ResultadoConferenciaLote {
  somaItens: number;
  diferenca: number;
  fechado: boolean;
}

function arredondarCentavos(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Compara o valor total pago no lote com a soma dos custos alocados nos itens.
 * `diferenca > 0` significa que ainda falta alocar valor; `< 0` significa que excedeu.
 */
export function conferirSomaLote(
  valorTotalLote: number,
  itens: ItemRateio[]
): ResultadoConferenciaLote {
  const somaItens = arredondarCentavos(
    itens.reduce((acc, it) => acc + (Number.isFinite(it.valorCompra) ? it.valorCompra : 0), 0)
  );
  const total = arredondarCentavos(Number.isFinite(valorTotalLote) ? valorTotalLote : 0);
  const diferenca = arredondarCentavos(total - somaItens);
  return {
    somaItens,
    diferenca,
    fechado: Math.abs(diferenca) < 0.01,
  };
}

/**
 * Divide um valor total igualmente entre `quantidade` itens, absorvendo sobra de centavos no 1º item.
 */
export function dividirValorIgualmente(valorTotal: number, quantidade: number): number[] {
  if (quantidade <= 0 || !Number.isFinite(valorTotal) || valorTotal <= 0) {
    return Array.from({ length: Math.max(0, quantidade) }, () => 0);
  }
  const totalCentavos = Math.round(valorTotal * 100);
  const base = Math.floor(totalCentavos / quantidade);
  const resto = totalCentavos - base * quantidade;

  return Array.from({ length: quantidade }, (_, i) => (base + (i === 0 ? resto : 0)) / 100);
}

/**
 * Calcula o valor ajustado para o item principal (índice 0) de modo que a soma do lote feche exata.
 * Retorna `null` se os demais itens já ultrapassarem o valor total do lote.
 */
export function calcularRestanteParaPrincipal(
  valorTotalLote: number,
  valoresItens: number[]
): number | null {
  if (valoresItens.length === 0) return null;
  const somaOutros = valoresItens
    .slice(1)
    .reduce((acc, v) => acc + (Number.isFinite(v) ? v : 0), 0);
  const restante = arredondarCentavos(valorTotalLote - somaOutros);
  return restante >= 0 ? restante : null;
}

/** Retorna todos os `compraId` únicos de uma venda (compatível com vendas legadas e combos). */
export function obterCompraIdsDaVenda(venda: Pick<Venda, 'compraId' | 'compraIds'>): string[] {
  const lista = venda.compraIds && venda.compraIds.length > 0 ? venda.compraIds : [venda.compraId];
  return Array.from(new Set(lista.filter(Boolean)));
}

/** Retorna os objetos `Compra` pertencentes a uma venda, preservando a ordem da venda. */
export function obterComprasDaVenda(
  venda: Pick<Venda, 'compraId' | 'compraIds'>,
  compras: Compra[]
): Compra[] {
  const mapa = new Map(compras.map((c) => [c.id, c]));
  return obterCompraIdsDaVenda(venda)
    .map((id) => mapa.get(id))
    .filter((c): c is Compra => Boolean(c));
}

/** Soma o custo total de um conjunto de itens de compra. */
export function somarCustoCompras(compras: Pick<Compra, 'valorCompra'>[]): number {
  return arredondarCentavos(compras.reduce((acc, c) => acc + c.valorCompra, 0));
}

/** Título legível de uma venda (1 item ou combo). */
export function formatarTituloVenda(
  venda: Pick<Venda, 'compraId' | 'compraIds'>,
  compras: Compra[]
): string {
  const itens = obterComprasDaVenda(venda, compras);
  if (itens.length === 0) return 'Produto removido';
  if (itens.length === 1) return itens[0].nomeProduto;
  if (itens.length === 2) return `${itens[0].nomeProduto} + ${itens[1].nomeProduto}`;
  return `${itens[0].nomeProduto} + ${itens.length - 1} itens`;
}

/** Retorna o tipo normalizado do item (fallback 'produto' para itens antigos). */
export function tipoDoItem(compra: Pick<Compra, 'tipo'>): TipoItemEstoque {
  return compra.tipo === 'acessorio' ? 'acessorio' : 'produto';
}
