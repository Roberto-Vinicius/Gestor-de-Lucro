/**
 * @file services/museService.ts
 * @description Cliente do app para a Supabase Edge Function `muse-assistant` (Meta Model API / Muse).
 */

import { supabase } from '../config/supabase';
import type { Compra } from '../types';
import { calcularDiasEntre } from '../utils/format';
import {
  normalizarCompraExtraida,
  normalizarListaComprasExtraidas,
  normalizarSugestaoPreco,
  type CompraExtraidaMuse,
  type ContextoFinanceiroMuse,
  type SugestaoPrecoMuse,
} from '../utils/museContexto';

export interface MensagemMuse {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  modelo?: string;
  imagemUri?: string;
  itensSugeridos?: CompraExtraidaMuse[];
  itensConfirmados?: boolean;
}

export class MuseConfigError extends Error {
  readonly naoConfigurado = true;
  constructor(message: string) {
    super(message);
    this.name = 'MuseConfigError';
  }
}

async function invocarMuse<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('muse-assistant', { body });

  if (error) {
    let msg = error.message || '';
    let code = '';
    let status = 0;

    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) {
        status = ctx.status ?? 0;
        const texto = await ctx.text();
        if (texto) {
          try {
            const corpo = JSON.parse(texto) as { error?: string; message?: string; code?: string };
            if (corpo.error) msg = corpo.error;
            else if (corpo.message) msg = corpo.message;
            if (corpo.code) code = corpo.code;
          } catch {
            msg = texto.slice(0, 300);
          }
        }
      }
    } catch {
      // mantém error.message padrão
    }

    if (__DEV__) {
      console.error('[Muse]', { status, code, msg });
    }

    if (status === 404 || /not found|failed to send a request/i.test(msg)) {
      throw new MuseConfigError(
        'Edge Function "muse-assistant" ainda não foi publicada no seu projeto Supabase.'
      );
    }
    if (status === 503 || code === 'MUSE_NOT_CONFIGURED' || /MODEL_API_KEY/i.test(msg)) {
      throw new MuseConfigError(
        'Configure a chave MODEL_API_KEY nos secrets do Supabase para ativar o Meta Muse.'
      );
    }
    if (status === 401) {
      throw new Error(
        `Autenticação recusada (401): ${msg}. Em Edge Functions → muse-assistant → Settings, desative "Verify JWT".`
      );
    }
    throw new Error(msg || 'Não foi possível comunicar com o Assistente Muse.');
  }

  if (data && typeof data === 'object' && 'error' in data) {
    const erroObj = data as { error?: string; code?: string };
    if (erroObj.code === 'MUSE_NOT_CONFIGURED') {
      throw new MuseConfigError(erroObj.error || 'Chave MODEL_API_KEY não configurada.');
    }
    throw new Error(erroObj.error || 'Erro ao processar resposta do Meta Muse.');
  }

  return data as T;
}

/** Extrai campos estruturados de uma compra a partir de texto livre (usa Muse Ember). */
export async function extrairCompraComMuse(
  texto: string
): Promise<{ dados: CompraExtraidaMuse; modelo: string }> {
  const res = await invocarMuse<{ dados: unknown; modelo?: string }>({
    acao: 'extrair_compra',
    texto,
  });
  return {
    dados: normalizarCompraExtraida(res.dados),
    modelo: res.modelo ?? 'muse-ember-1.1',
  };
}

/** Extrai 1 ou mais itens a partir de uma foto (anúncio, nota, recibo ou lista) via Muse Spark multimodal. */
export async function extrairItensPorFotoComMuse(
  imagemDataUrl: string,
  texto?: string
): Promise<{ resumo: string; itens: CompraExtraidaMuse[]; modelo: string }> {
  const res = await invocarMuse<{
    dados?: { resumo?: unknown; itens?: unknown };
    modelo?: string;
  }>({
    acao: 'extrair_itens_foto',
    imagemDataUrl,
    texto: texto?.trim() || undefined,
  });

  const dados = res.dados ?? {};
  const itens = normalizarListaComprasExtraidas(dados.itens);
  const resumo =
    typeof dados.resumo === 'string' && dados.resumo.trim()
      ? dados.resumo.trim()
      : itens.length > 0
        ? `Identifiquei ${itens.length} ${itens.length === 1 ? 'item' : 'itens'} na imagem.`
        : 'Não consegui identificar itens compráveis nesta imagem. Tente uma foto mais nítida ou informe o valor na legenda.';

  return {
    resumo,
    itens,
    modelo: res.modelo ?? 'muse-spark-1.3',
  };
}

/** Sugere 3 faixas de preço para um item específico do estoque (usa Muse Spark). */
export async function sugerirPrecoComMuse(
  compra: Compra,
  contexto: ContextoFinanceiroMuse
): Promise<{ sugestao: SugestaoPrecoMuse; modelo: string }> {
  const res = await invocarMuse<{ dados: unknown; modelo?: string }>({
    acao: 'sugerir_preco',
    produto: {
      nomeProduto: compra.nomeProduto,
      valorCompra: compra.valorCompra,
      diasEmEstoque: calcularDiasEntre(compra.dataCompra),
      detalhes: compra.detalhes,
    },
    contexto,
  });

  return {
    sugestao: normalizarSugestaoPreco(res.dados, compra.valorCompra),
    modelo: res.modelo ?? 'muse-spark-1.3',
  };
}

/** Envia uma pergunta ao consultor financeiro Meta Muse (também detecta pedidos de cadastro). */
export async function consultarMuse(
  mensagem: string,
  historico: Pick<MensagemMuse, 'role' | 'content'>[],
  contexto: ContextoFinanceiroMuse
): Promise<{ resposta: string; itensSugeridos: CompraExtraidaMuse[]; modelo: string }> {
  const res = await invocarMuse<{
    resposta?: string;
    itensSugeridos?: unknown;
    modelo?: string;
  }>({
    acao: 'consultar',
    mensagem,
    historico,
    contexto,
  });

  if (!res.resposta) {
    throw new Error('O Assistente Muse não retornou texto.');
  }

  return {
    resposta: res.resposta,
    itensSugeridos: normalizarListaComprasExtraidas(res.itensSugeridos),
    modelo: res.modelo ?? 'muse-spark-1.3',
  };
}
