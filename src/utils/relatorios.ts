/**
 * @file relatorios.ts
 * @description Agregações puras para a tela de relatórios + geração de CSV e resumo textual (compatível com combos).
 */

import type { Compra, Venda } from '../types';
import { calcularDiasEntre, formatarMoeda } from './format';
import { formatarTituloVenda, obterCompraIdsDaVenda } from './lote';

export interface LucroMensal {
  chave: string; // YYYY-MM
  label: string; // mm/aa
  lucro: number;
  faturamento: number;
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
      faturamento: 0,
      vendas: 0,
    });
  }
  for (const v of vendas) {
    const chave = `${v.dataVenda.getFullYear()}-${String(v.dataVenda.getMonth() + 1).padStart(2, '0')}`;
    const m = meses.find((x) => x.chave === chave);
    if (m) {
      m.lucro += v.lucroReais;
      m.faturamento += v.valorVenda;
      m.vendas += 1;
    }
  }
  return meses;
}

export interface ProdutoRanking {
  id: string;
  nome: string;
  valorVenda: number;
  lucro: number;
  margem: number;
}

/** Vendas com maior lucro. */
export function topProdutos(compras: Compra[], vendas: Venda[], n = 5): ProdutoRanking[] {
  return vendas
    .map((v) => ({
      id: v.id,
      nome: formatarTituloVenda(v, compras),
      valorVenda: v.valorVenda,
      lucro: v.lucroReais,
      margem: v.margemLucroPorcentagem,
    }))
    .sort((a, b) => b.lucro - a.lucro)
    .slice(0, n);
}

export interface IndicadoresPeriodo {
  faturamento: number;
  lucroLiquido: number;
  totalVendas: number;
  ticketMedio: number;
  margemMedia: number;
  tempoMedioGiroDias: number | null;
}

/** Calcula KPIs consolidados para os últimos `meses` meses (ou todas as vendas se `meses <= 0`). */
export function calcularIndicadoresPeriodo(
  compras: Compra[],
  vendas: Venda[],
  meses = 6,
  agora: Date = new Date()
): IndicadoresPeriodo {
  const limite =
    meses > 0 ? new Date(agora.getFullYear(), agora.getMonth() - (meses - 1), 1) : null;

  const filtradas = limite ? vendas.filter((v) => v.dataVenda >= limite) : vendas;
  const totalVendas = filtradas.length;

  if (totalVendas === 0) {
    return {
      faturamento: 0,
      lucroLiquido: 0,
      totalVendas: 0,
      ticketMedio: 0,
      margemMedia: 0,
      tempoMedioGiroDias: null,
    };
  }

  let faturamento = 0;
  let lucroLiquido = 0;
  let somaMargem = 0;
  let somaDiasGiro = 0;
  let qtdComGiro = 0;

  for (const v of filtradas) {
    faturamento += v.valorVenda;
    lucroLiquido += v.lucroReais;
    somaMargem += v.margemLucroPorcentagem;

    const compraOrigem = compras.find((c) => c.id === v.compraId);
    if (compraOrigem) {
      somaDiasGiro += calcularDiasEntre(compraOrigem.dataCompra, v.dataVenda);
      qtdComGiro += 1;
    }
  }

  return {
    faturamento,
    lucroLiquido,
    totalVendas,
    ticketMedio: faturamento / totalVendas,
    margemMedia: somaMargem / totalVendas,
    tempoMedioGiroDias: qtdComGiro > 0 ? Math.round(somaDiasGiro / qtdComGiro) : null,
  };
}

export interface ItemEstoqueParado {
  compra: Compra;
  diasEmEstoque: number;
}

/** Retorna itens disponíveis ordenados pelos mais antigos em estoque. */
export function itensEstoqueParado(
  compras: Compra[],
  n = 5,
  agora: Date = new Date()
): ItemEstoqueParado[] {
  return compras
    .filter((c) => c.status === 'disponível')
    .map((compra) => ({
      compra,
      diasEmEstoque: calcularDiasEntre(compra.dataCompra, agora),
    }))
    .sort((a, b) => b.diasEmEstoque - a.diasEmEstoque)
    .slice(0, n);
}

/** Gera resumo textual pronto para compartilhar no WhatsApp ou email. */
export function gerarResumoTexto(
  compras: Compra[],
  vendas: Venda[],
  meses = 6,
  agora: Date = new Date()
): string {
  const kpis = calcularIndicadoresPeriodo(compras, vendas, meses, agora);
  const disponiveis = compras.filter((c) => c.status === 'disponível');
  const capitalEstoque = disponiveis.reduce((acc, c) => acc + c.valorCompra, 0);

  const linhas = [
    `Lucrando — Resumo dos últimos ${meses} meses`,
    `Gerado em: ${agora.toLocaleDateString('pt-BR')}`,
    '',
    `Faturamento: ${formatarMoeda(kpis.faturamento)}`,
    `Lucro líquido: ${formatarMoeda(kpis.lucroLiquido)}`,
    `Vendas realizadas: ${kpis.totalVendas}`,
    `Ticket médio: ${formatarMoeda(kpis.ticketMedio)}`,
    `Margem média: ${kpis.margemMedia.toFixed(1)}%`,
    ...(kpis.tempoMedioGiroDias !== null
      ? [`Giro médio de estoque: ${kpis.tempoMedioGiroDias} dias`]
      : []),
    '',
    `Estoque atual: ${disponiveis.length} ${disponiveis.length === 1 ? 'item' : 'itens'} (${formatarMoeda(capitalEstoque)})`,
  ];

  return linhas.join('\n');
}

// ─── CSV (com proteção contra Formula Injection em Excel/LibreOffice) ────────

const PREFIXO_FORMULA = /^[=+\-@\t\r]/;

function celula(v: string | number, ehNumerico = false): string {
  let s = String(v);
  // Neutraliza injeção de fórmulas (=CMD, +..., @..., -...) em campos textuais
  if (!ehNumerico && PREFIXO_FORMULA.test(s)) {
    s = `'${s}`;
  }
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const num = (n: number) => n.toFixed(2).replace('.', ',');
const data = (d: Date) => d.toLocaleDateString('pt-BR');

/** CSV com separador ";" (padrão do Excel em pt-BR) e proteção contra formula injection. */
export function gerarCsv(compras: Compra[], vendas: Venda[]): string {
  const cabecalho = [
    'Produto',
    'Data compra',
    'Custo',
    'Status',
    'Data venda',
    'Valor venda',
    'Lucro',
    'Margem %',
    'Comprador',
    'Forma pagamento',
  ];
  const linhas: string[] = [cabecalho.map((h) => celula(h)).join(';')];

  for (const c of compras) {
    const v = vendas.find((x) => obterCompraIdsDaVenda(x).includes(c.id));
    const linha = [
      celula(c.nomeProduto),
      celula(data(c.dataCompra)),
      celula(num(c.valorCompra), true),
      celula(c.status),
      celula(v ? data(v.dataVenda) : ''),
      celula(v ? num(v.valorVenda) : '', true),
      celula(v ? num(v.lucroReais) : '', true),
      celula(v ? num(v.margemLucroPorcentagem) : '', true),
      celula(v?.compradorNome ?? ''),
      celula(v?.observacaoVenda ?? ''),
    ];
    linhas.push(linha.join(';'));
  }
  return linhas.join('\r\n');
}
