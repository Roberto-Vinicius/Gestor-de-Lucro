/**
 * @file relatorios.ts
 * @description Agregações puras para a tela de relatórios + geração de CSV.
 */

import type { Compra, Venda } from '../types';

export interface LucroMensal {
  chave: string; // YYYY-MM
  label: string; // mm/aa
  lucro: number;
  vendas: number;
}

/** Lucro dos últimos `n` meses (inclui meses sem vendas), do mais antigo ao atual. */
export function lucroPorMes(vendas: Venda[], n = 6, agora: Date = new Date()): LucroMensal[] {
  const meses: LucroMensal[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    meses.push({
      chave: `${d.getFullYear()}-${mm}`,
      label: `${mm}/${String(d.getFullYear()).slice(2)}`,
      lucro: 0,
      vendas: 0,
    });
  }
  for (const v of vendas) {
    const chave = `${v.dataVenda.getFullYear()}-${String(v.dataVenda.getMonth() + 1).padStart(2, '0')}`;
    const m = meses.find((x) => x.chave === chave);
    if (m) {
      m.lucro += v.lucroReais;
      m.vendas += 1;
    }
  }
  return meses;
}

export interface ProdutoRanking {
  nome: string;
  lucro: number;
  margem: number;
}

/** Vendas com maior lucro. */
export function topProdutos(compras: Compra[], vendas: Venda[], n = 5): ProdutoRanking[] {
  return vendas
    .map((v) => ({
      nome: compras.find((c) => c.id === v.compraId)?.nomeProduto ?? 'Produto removido',
      lucro: v.lucroReais,
      margem: v.margemLucroPorcentagem,
    }))
    .sort((a, b) => b.lucro - a.lucro)
    .slice(0, n);
}

// ─── CSV ─────────────────────────────────────────────────────────────────────

function celula(v: string | number): string {
  const s = String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const num = (n: number) => n.toFixed(2).replace('.', ',');
const data = (d: Date) => d.toLocaleDateString('pt-BR');

/** CSV com separador ";" (padrão do Excel em pt-BR). */
export function gerarCsv(compras: Compra[], vendas: Venda[]): string {
  const linhas: (string | number)[][] = [
    [
      'Produto',
      'Data compra',
      'Custo',
      'Status',
      'Data venda',
      'Valor venda',
      'Lucro',
      'Margem %',
      'Comprador',
    ],
  ];
  for (const c of compras) {
    const v = vendas.find((x) => x.compraId === c.id);
    linhas.push([
      c.nomeProduto,
      data(c.dataCompra),
      num(c.valorCompra),
      c.status,
      v ? data(v.dataVenda) : '',
      v ? num(v.valorVenda) : '',
      v ? num(v.lucroReais) : '',
      v ? num(v.margemLucroPorcentagem) : '',
      v?.compradorNome ?? '',
    ]);
  }
  return linhas.map((l) => l.map(celula).join(';')).join('\r\n');
}
