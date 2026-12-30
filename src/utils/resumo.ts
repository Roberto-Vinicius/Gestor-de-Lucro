/**
 * @file resumo.ts
 * @description Cálculo puro do resumo financeiro e lucro/margem (venda - compra - custos).
 */

import type { Compra, ResumoEstoque, Venda } from '../types';
import { itemEmEstoque } from './lote';

export function calcularResumo(
  compras: Compra[],
  vendas: Venda[],
  agora: Date = new Date()
): ResumoEstoque {
  const mesAtual = agora.getMonth();
  const anoAtual = agora.getFullYear();

  const valorInvestido = compras
    .filter(itemEmEstoque)
    .reduce((acc, c) => acc + c.valorCompra, 0);

  let lucroMes = 0;
  let lucroAno = 0;
  let somaMargem = 0;

  for (const v of vendas) {
    if (v.dataVenda.getFullYear() === anoAtual) {
      lucroAno += v.lucroReais;
      if (v.dataVenda.getMonth() === mesAtual) lucroMes += v.lucroReais;
    }
    somaMargem += v.margemLucroPorcentagem;
  }

  return {
    valorInvestido,
    lucroMes,
    lucroAno,
    mediaMargemLucro: vendas.length > 0 ? somaMargem / vendas.length : 0,
  };
}

/**
 * Lucro e margem (%) de uma venda, dado custo do(s) item(ns), preço de venda e custos extras.
 * Fórmula: lucro = venda - custo - custosExtras.
 * Quando o custo total (custo + custosExtras) é 0 e há venda > 0, o lucro é 100%.
 */
export function calcularLucro(custo: number, venda: number, custosExtras = 0) {
  const baseCusto = Math.max(0, custo) + Math.max(0, custosExtras);
  const lucro = venda - baseCusto;
  const margem = baseCusto > 0 ? (lucro / baseCusto) * 100 : venda > 0 ? 100 : 0;
  return { lucro, margem };
}
