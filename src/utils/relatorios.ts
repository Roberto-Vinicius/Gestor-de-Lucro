/**
 * @file relatorios.ts
 * @description Agregações puras para relatórios (por período, por categoria/tipo, giro, CSV seguro).
 */

import type { Compra, Venda } from '../types';
import { calcularDiasEntre, formatarMoeda } from './format';
import {
  formatarTituloVenda,
  infoTipoItem,
  itemEmEstoque,
  labelCanalVenda,
  labelStatusItem,
  obterCompraIdsDaVenda,
  obterComprasDaVenda,
} from './lote';

export interface PontoMensal {
  /** YYYY-MM */
  chave: string;
  /** Ex.: "mar" */
  label: string;
  lucro: number;
  vendas: number;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Lucro e quantidade de vendas agrupados pelos últimos `n` meses (inclui meses zerados). */
export function lucroPorMes(
  vendas: Venda[],
  n = 6,
  agora: Date = new Date()
): PontoMensal[] {
  const mapa = new Map<string, PontoMensal>();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    mapa.set(chave, { chave, label: MESES[d.getMonth()], lucro: 0, vendas: 0 });
  }
  for (const v of vendas) {
    const chave = `${v.dataVenda.getFullYear()}-${String(v.dataVenda.getMonth() + 1).padStart(2, '0')}`;
    const ponto = mapa.get(chave);
    if (ponto) {
      ponto.lucro += v.lucroReais;
      ponto.vendas += 1;
    }
  }
  return Array.from(mapa.values());
}

export interface ItemRanking {
  id: string;
  nome: string;
  lucro: number;
  margem: number;
  valorVenda: number;
}

/** Top N vendas por lucro líquido. */
export function topProdutos(compras: Compra[], vendas: Venda[], n = 5): ItemRanking[] {
  return [...vendas]
    .sort((a, b) => b.lucroReais - a.lucroReais)
    .slice(0, n)
    .map((v) => ({
      id: v.id,
      nome: formatarTituloVenda(v, compras),
      lucro: v.lucroReais,
      margem: v.margemLucroPorcentagem,
      valorVenda: v.valorVenda,
    }));
}

export interface CategoriaResumo {
  nome: string;
  vendas: number;
  faturamento: number;
  lucro: number;
  margemMedia: number;
}

/** Agrupa lucro, faturamento e margem média por categoria (ou tipo do item se sem categoria). */
export function lucroPorCategoria(
  compras: Compra[],
  vendas: Venda[],
  meses = 6,
  agora: Date = new Date()
): CategoriaResumo[] {
  const inicio = new Date(agora.getFullYear(), agora.getMonth() - (meses - 1), 1, 0, 0, 0, 0);
  const mapa = new Map<string, { vendas: number; faturamento: number; lucro: number; somaMargem: number }>();

  for (const v of vendas) {
    if (v.dataVenda < inicio) continue;
    const itens = obterComprasDaVenda(v, compras);
    const principal = itens[0];
    const chave =
      principal?.categoria?.trim() || (principal ? infoTipoItem(principal).label : 'Outro');

    const atual = mapa.get(chave) ?? { vendas: 0, faturamento: 0, lucro: 0, somaMargem: 0 };
    atual.vendas += 1;
    atual.faturamento += v.valorVenda;
    atual.lucro += v.lucroReais;
    atual.somaMargem += v.margemLucroPorcentagem;
    mapa.set(chave, atual);
  }

  return Array.from(mapa.entries())
    .map(([nome, d]) => ({
      nome,
      vendas: d.vendas,
      faturamento: d.faturamento,
      lucro: d.lucro,
      margemMedia: d.vendas > 0 ? d.somaMargem / d.vendas : 0,
    }))
    .sort((a, b) => b.lucro - a.lucro);
}

export interface IndicadoresPeriodo {
  faturamento: number;
  lucroLiquido: number;
  totalVendas: number;
  ticketMedio: number;
  margemMedia: number;
  tempoMedioGiroDias: number | null;
}

/** Indicadores financeiros consolidados dentro da janela de `meses`. */
export function calcularIndicadoresPeriodo(
  compras: Compra[],
  vendas: Venda[],
  meses = 6,
  agora: Date = new Date()
): IndicadoresPeriodo {
  const inicio = new Date(agora.getFullYear(), agora.getMonth() - (meses - 1), 1, 0, 0, 0, 0);
  const vendasPeriodo = vendas.filter((v) => v.dataVenda >= inicio);
  const totalVendas = vendasPeriodo.length;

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

  const mapaCompras = new Map(compras.map((c) => [c.id, c]));
  let faturamento = 0;
  let lucroLiquido = 0;
  let somaMargem = 0;
  let somaDiasGiro = 0;
  let qtdComGiro = 0;

  for (const v of vendasPeriodo) {
    faturamento += v.valorVenda;
    lucroLiquido += v.lucroReais;
    somaMargem += v.margemLucroPorcentagem;
    const compra = mapaCompras.get(v.compraId);
    if (compra) {
      somaDiasGiro += calcularDiasEntre(compra.dataCompra, v.dataVenda);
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

/** Retorna itens ativos em estoque ordenados pelos mais antigos. */
export function itensEstoqueParado(
  compras: Compra[],
  n = 5,
  agora: Date = new Date()
): ItemEstoqueParado[] {
  return compras
    .filter(itemEmEstoque)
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
  const emEstoque = compras.filter(itemEmEstoque);
  const capitalEstoque = emEstoque.reduce((acc, c) => acc + c.valorCompra, 0);

  const linhas = [
    `LootLedger — Resumo dos últimos ${meses} meses`,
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
    `Estoque atual: ${emEstoque.length} ${emEstoque.length === 1 ? 'item' : 'itens'} (${formatarMoeda(capitalEstoque)})`,
  ];

  return linhas.join('\n');
}

// ─── CSV (com proteção contra Formula Injection em Excel/LibreOffice) ────────

const PREFIXO_FORMULA = /^[=+\-@\t\r]/;

function celula(v: string | number, ehNumerico = false): string {
  let s = String(v);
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
    'Tipo',
    'Categoria',
    'Data compra',
    'Custo',
    'Preço anunciado',
    'Status',
    'Data venda',
    'Valor venda',
    'Custos venda',
    'Lucro',
    'Margem %',
    'Canal',
    'Comprador',
    'Forma pagamento',
  ];
  const linhas: string[] = [cabecalho.map((h) => celula(h)).join(';')];

  for (const c of compras) {
    const v = vendas.find((x) => obterCompraIdsDaVenda(x).includes(c.id));
    const linha = [
      celula(c.nomeProduto),
      celula(infoTipoItem(c).label),
      celula(c.categoria ?? ''),
      celula(data(c.dataCompra)),
      celula(num(c.valorCompra), true),
      celula(c.precoAnunciado != null ? num(c.precoAnunciado) : '', true),
      celula(labelStatusItem(c.status)),
      celula(v ? data(v.dataVenda) : ''),
      celula(v ? num(v.valorVenda) : '', true),
      celula(v && v.custosVenda ? num(v.custosVenda) : '', true),
      celula(v ? num(v.lucroReais) : '', true),
      celula(v ? num(v.margemLucroPorcentagem) : '', true),
      celula(v ? labelCanalVenda(v.canalVenda) : ''),
      celula(v?.compradorNome ?? ''),
      celula(v?.observacaoVenda ?? ''),
    ];
    linhas.push(linha.join(';'));
  }
  return linhas.join('\r\n');
}
