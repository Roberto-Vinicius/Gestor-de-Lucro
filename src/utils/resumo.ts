/**
 * @file resumo.ts
 * @description Cálculo puro do resumo financeiro (testável).
 */

import type { Compra, ResumoEstoque, Venda } from '../types';

export function calcularResumo(
  compras: Compra[],
  vendas: Venda[],
  agora: Date = new Date()
): ResumoEstoque {
  const mesAtual = agora.getMonth();
  const anoAtual = agora.getFullYear();

  const valorInvestido = compras
    .filter((c) => c.status === 'disponível')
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
 * Lucro e margem (%) de uma venda, dado custo e preço.
 * Quando o custo é 0 e há valor de venda (> 0), o lucro é 100%.
 */
export function calcularLucro(custo: number, venda: number) {
  const lucro = venda - custo;
  const margem = custo > 0 ? (lucro / custo) * 100 : venda > 0 ? 100 : 0;
  return { lucro, margem };
}
