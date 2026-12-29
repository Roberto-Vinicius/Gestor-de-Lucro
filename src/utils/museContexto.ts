/**
 * @file utils/museContexto.ts
 * @description Funções puras para montar o contexto financeiro enviado ao Meta Muse
 * e validar/normalizar respostas estruturadas (extração de compra e sugestão de preço).
 */

import type { Compra, ResumoEstoque, Venda } from '../types';
import { calcularDiasEntre, formatarDataBr } from './format';
import { parseDataBr } from './masks';

export interface ContextoFinanceiroMuse {
  dataReferencia: string;
  resumo: {
    capitalEmEstoque: number;
    itensDisponiveis: number;
    lucroMes: number;
    lucroAno: number;
    margemMediaPct: number;
    metaMensalLucro: number;
    alertaDiasEstoque: number;
  };
  estoqueMaisAntigo: {
    produto: string;
    custo: number;
    diasEmEstoque: number;
  }[];
  vendasRecentes: {
    produto: string;
    valorVenda: number;
    lucro: number;
    margemPct: number;
    data: string;
  }[];
}

/**
 * Monta um resumo compacto e sem dados sensíveis de terceiros (sem telefones/emails)
 * para enviar como contexto ao Meta Muse.
 */
export function montarContextoFinanceiro(
  compras: Compra[],
  vendas: Venda[],
  resumo: ResumoEstoque,
  preferencias: { metaMensalLucro: number; alertaDiasEstoque: number },
  agora: Date = new Date()
): ContextoFinanceiroMuse {
  const disponiveis = compras.filter((c) => c.status === 'disponível');

  const estoqueMaisAntigo = disponiveis
    .map((c) => ({
      produto: c.nomeProduto,
      custo: c.valorCompra,
      diasEmEstoque: calcularDiasEntre(c.dataCompra, agora),
    }))
    .sort((a, b) => b.diasEmEstoque - a.diasEmEstoque)
    .slice(0, 12);

  const vendasRecentes = [...vendas]
    .sort((a, b) => b.dataVenda.getTime() - a.dataVenda.getTime())
    .slice(0, 12)
    .map((v) => ({
      produto: compras.find((c) => c.id === v.compraId)?.nomeProduto ?? 'Produto',
      valorVenda: v.valorVenda,
      lucro: v.lucroReais,
      margemPct: Number(v.margemLucroPorcentagem.toFixed(1)),
      data: formatarDataBr(v.dataVenda),
    }));

  return {
    dataReferencia: formatarDataBr(agora),
    resumo: {
      capitalEmEstoque: Number(resumo.valorInvestido.toFixed(2)),
      itensDisponiveis: disponiveis.length,
      lucroMes: Number(resumo.lucroMes.toFixed(2)),
      lucroAno: Number(resumo.lucroAno.toFixed(2)),
      margemMediaPct: Number(resumo.mediaMargemLucro.toFixed(1)),
      metaMensalLucro: preferencias.metaMensalLucro,
      alertaDiasEstoque: preferencias.alertaDiasEstoque,
    },
    estoqueMaisAntigo,
    vendasRecentes,
  };
}

export interface CompraExtraidaMuse {
  nomeProduto: string;
  valorCompra: number;
  dataCompra: string; // DD/MM/AAAA
  detalhes: string;
  observacao: string;
}

/** Normaliza e valida defensivamente o JSON de compra retornado pelo Muse. */
export function normalizarCompraExtraida(
  raw: unknown,
  agora: Date = new Date()
): CompraExtraidaMuse {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const nomeProduto = typeof obj.nomeProduto === 'string' ? obj.nomeProduto.trim() : '';

  let valorCompra = 0;
  if (typeof obj.valorCompra === 'number' && Number.isFinite(obj.valorCompra)) {
    valorCompra = Math.max(0, Math.round(obj.valorCompra * 100) / 100);
  } else if (typeof obj.valorCompra === 'string') {
    const limpo = obj.valorCompra.replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.');
    const parsed = parseFloat(limpo);
    if (Number.isFinite(parsed) && parsed > 0) {
      valorCompra = Math.round(parsed * 100) / 100;
    }
  }

  let dataCompra = formatarDataBr(agora);
  if (typeof obj.dataCompra === 'string') {
    const candidata = obj.dataCompra.trim();
    const parsed = parseDataBr(candidata);
    const fimHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59, 59, 999);
    if (parsed && parsed <= fimHoje) {
      dataCompra = formatarDataBr(parsed);
    }
  }

  const detalhes = typeof obj.detalhes === 'string' ? obj.detalhes.trim() : '';
  const observacao = typeof obj.observacao === 'string' ? obj.observacao.trim() : '';

  return { nomeProduto, valorCompra, dataCompra, detalhes, observacao };
}

/** Normaliza uma lista de itens extraídos de foto ou texto, filtrando entradas vazias. */
export function normalizarListaComprasExtraidas(
  raw: unknown,
  agora: Date = new Date()
): CompraExtraidaMuse[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => normalizarCompraExtraida(item, agora))
    .filter((item) => item.nomeProduto.length > 0);
}

export interface FaixaPrecoMuse {
  preco: number;
  rotulo: string;
}

export interface SugestaoPrecoMuse {
  rapido: FaixaPrecoMuse;
  recomendado: FaixaPrecoMuse;
  margemAlta: FaixaPrecoMuse;
  justificativa: string;
}

function extrairFaixa(raw: unknown, fallbackPreco: number, fallbackRotulo: string): FaixaPrecoMuse {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const preco =
    typeof obj.preco === 'number' && Number.isFinite(obj.preco) && obj.preco > 0
      ? Math.round(obj.preco * 100) / 100
      : Math.round(fallbackPreco * 100) / 100;
  const rotulo =
    typeof obj.rotulo === 'string' && obj.rotulo.trim() ? obj.rotulo.trim() : fallbackRotulo;
  return { preco, rotulo };
}

/** Normaliza a sugestão de preços retornada pelo Muse com fallback seguro baseado no custo. */
export function normalizarSugestaoPreco(raw: unknown, custo: number): SugestaoPrecoMuse {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    rapido: extrairFaixa(obj.rapido, custo * 1.18, 'Giro rápido'),
    recomendado: extrairFaixa(obj.recomendado, custo * 1.35, 'Recomendado'),
    margemAlta: extrairFaixa(obj.margemAlta, custo * 1.55, 'Margem alta'),
    justificativa:
      typeof obj.justificativa === 'string' && obj.justificativa.trim()
        ? obj.justificativa.trim()
        : 'Sugestão calculada considerando seu custo e o tempo em estoque.',
  };
}
