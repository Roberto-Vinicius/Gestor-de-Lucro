/**
 * @file index.ts
 * @description Interfaces TypeScript centrais do domínio de negócio (compras, lotes, vendas e combos).
 */

// ─── Compra (Estoque Atual) ──────────────────────────────────────────────────

/** Classificação do item no estoque (principal ou acessório desmembrado) */
export type TipoItemEstoque = 'produto' | 'acessorio';

/**
 * Representa a compra de um produto ou acessório no estoque.
 */
export interface Compra {
  /** ID único (UUID) */
  id: string;
  /** Nome do produto ou acessório comprado */
  nomeProduto: string;
  /** Valor pago/alocado na compra (custo — pode ser 0 em brindes/caixas desmembradas) */
  valorCompra: number;
  /** Detalhes do produto (texto livre) */
  detalhes: string;
  /** Observação interna */
  observacao: string;
  /** Data em que a compra foi realizada */
  dataCompra: Date;
  /** Status atual no estoque */
  status: 'disponível' | 'vendido';
  /** Produto principal ou acessório (padrão: 'produto') */
  tipo?: TipoItemEstoque;
  /** UUID compartilhado entre itens desmembrados do mesmo lote */
  loteId?: string | null;
  /** Nome amigável do lote de origem (ex.: "Lote PS4 Pro") */
  loteNome?: string;
}

/** Payload para criar uma compra (sem id — gerado automaticamente) */
export type NovaCompra = Omit<Compra, 'id'>;

// ─── Venda ───────────────────────────────────────────────────────────────────

/**
 * Representa a venda de 1 ou mais itens do estoque (venda simples ou combo).
 */
export interface Venda {
  /** ID único (UUID) */
  id: string;
  /** Referência ao ID do item principal vendido (compatibilidade) */
  compraId: string;
  /** Todos os IDs de compras incluídos nesta venda (1 item ou combo com N itens) */
  compraIds?: string[];
  /** Valor total cobrado na venda */
  valorVenda: number;
  /** Nome do comprador */
  compradorNome: string;
  /** Telefone do comprador */
  compradorTelefone: string;
  /** Observação da venda */
  observacaoVenda: string;
  /** Detalhes finais do(s) produto(s), editados na hora da venda */
  detalhesFinaisProduto: string;
  /** Data em que a venda foi realizada */
  dataVenda: Date;
  /** Lucro absoluto da venda em Reais (valorVenda - soma dos custos dos itens) */
  lucroReais: number;
  /** Margem de lucro em porcentagem (calculada sobre o custo total) */
  margemLucroPorcentagem: number;
}

/** Payload para criar uma venda (suporta compraId único ou compraIds múltiplos) */
export type NovaVenda = Omit<Venda, 'id' | 'lucroReais' | 'margemLucroPorcentagem'>;

// ─── Estado da Store ─────────────────────────────────────────────────────────

/** Estado de carregamento de operações assíncronas */
export type StatusCarregamento = 'idle' | 'carregando' | 'sucesso' | 'erro';

/** Resumo agregado do estoque/vendas para exibir no dashboard */
export interface ResumoEstoque {
  /** Soma do valorCompra dos itens com status 'disponível' */
  valorInvestido: number;
  /** Soma do lucroReais das vendas feitas no mês atual */
  lucroMes: number;
  /** Soma do lucroReais das vendas feitas no ano atual */
  lucroAno: number;
  /** Média da margemLucroPorcentagem de todas as vendas */
  mediaMargemLucro: number;
}
