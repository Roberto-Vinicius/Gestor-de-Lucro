/**
 * @file index.ts
 * @description Interfaces TypeScript centrais do LootLedger (compras, estoque, lotes, vendas e combos).
 */

// ─── Compra / Item em Estoque ────────────────────────────────────────────────

/** Tipos de item oficiais do LootLedger (suporta também 'produto' legado via normalização) */
export type TipoItemEstoque =
  | 'console'
  | 'jogo'
  | 'acessorio'
  | 'eletronico'
  | 'veiculo'
  | 'outro'
  | 'produto';

/** Status de ciclo de vida do item */
export type StatusItemEstoque = 'disponível' | 'anunciado' | 'reservado' | 'vendido';

/** Canal por onde a venda foi fechada */
export type CanalVenda = 'marketplace' | 'olx' | 'whatsapp' | 'presencial' | 'outro';

/**
 * Representa um item comprado/em estoque no LootLedger.
 */
export interface Compra {
  /** ID único (UUID) */
  id: string;
  /** Nome do item comprado */
  nomeProduto: string;
  /** Valor pago/alocado na compra (custo — pode ser 0 em brindes/caixas desmembradas) */
  valorCompra: number;
  /** Detalhes / descrição do item */
  detalhes: string;
  /** Observação interna */
  observacao: string;
  /** Data em que a compra foi realizada */
  dataCompra: Date;
  /** Status atual: Em estoque ('disponível'), Anunciado, Reservado ou Vendido */
  status: StatusItemEstoque;
  /** Tipo de item (Console, Jogo, Acessório, Eletrônico, Veículo, Outro) */
  tipo?: TipoItemEstoque;
  /** Categoria opcional (ex.: PlayStation, Nintendo, Apple, Carros) */
  categoria?: string;
  /** Preço anunciado para venda (usado para projetar lucro/margem direto no card) */
  precoAnunciado?: number | null;
  /** Foto real do item (data URL otimizada ou HTTPS) */
  fotoUrl?: string;
  /** UUID compartilhado entre itens desmembrados do mesmo lote */
  loteId?: string | null;
  /** Nome amigável do lote de origem (ex.: "Lote PS4 Pro") */
  loteNome?: string;
}

/** Payload para criar um item/compra (sem id — gerado automaticamente) */
export type NovaCompra = Omit<Compra, 'id'>;

// ─── Anúncio em Lote (Combo) ────────────────────────────────────────────────

/**
 * Representa um anúncio em lote (combo) com vários itens do estoque e um único
 * preço anunciado para o conjunto — sem ratear o valor entre os itens.
 */
export interface AnuncioCombo {
  /** ID único (UUID) */
  id: string;
  /** Título exibido para o anúncio do combo */
  titulo: string;
  /** Preço total anunciado do combo (exclusivo do combo, não rateado nos itens) */
  precoAnunciado: number;
  /** IDs dos itens incluídos neste anúncio em lote */
  compraIds: string[];
  /** Observação ou detalhes extras do anúncio */
  observacao: string;
  /** Foto opcional do combo (URL no Storage ou data URL comprimida) */
  fotoUrl?: string;
  /** Data de criação do anúncio */
  criadoEm: Date;
}

/** Payload para criar ou editar um anúncio em lote */
export type NovoAnuncioCombo = Omit<AnuncioCombo, 'id' | 'criadoEm'>;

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
  /** Custos extras da venda (frete, taxa de anúncio, reparo, embalagem) */
  custosVenda?: number;
  /** Canal de venda (Marketplace, OLX, WhatsApp, Presencial, Outro) */
  canalVenda?: CanalVenda | '';
  /** Nome do comprador */
  compradorNome: string;
  /** Telefone do comprador */
  compradorTelefone: string;
  /** Forma de pagamento / observação da venda */
  observacaoVenda: string;
  /** Detalhes finais do(s) produto(s), editados na hora da venda */
  detalhesFinaisProduto: string;
  /** Data em que a venda foi realizada */
  dataVenda: Date;
  /** Lucro líquido da venda em Reais (valorVenda - soma dos custos dos itens - custosVenda) */
  lucroReais: number;
  /** Margem de lucro em porcentagem (calculada sobre custo + custosVenda) */
  margemLucroPorcentagem: number;
}

/** Payload para criar uma venda (suporta compraId único ou compraIds múltiplos) */
export type NovaVenda = Omit<Venda, 'id' | 'lucroReais' | 'margemLucroPorcentagem'>;

// ─── Estado da Store ─────────────────────────────────────────────────────────

/** Estado de carregamento de operações assíncronas */
export type StatusCarregamento = 'idle' | 'carregando' | 'sucesso' | 'erro';

/** Resumo agregado do estoque/vendas para exibir no Início */
export interface ResumoEstoque {
  /** Soma do valorCompra dos itens ainda não vendidos */
  valorInvestido: number;
  /** Soma do lucroReais das vendas feitas no mês atual */
  lucroMes: number;
  /** Soma do lucroReais das vendas feitas no ano atual */
  lucroAno: number;
  /** Média da margemLucroPorcentagem de todas as vendas */
  mediaMargemLucro: number;
}
