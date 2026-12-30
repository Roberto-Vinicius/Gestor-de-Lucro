/**
 * @file utils/lote.ts
 * @description Funções puras para desmembramento de lotes, combos, tipos, status e canais do LootLedger.
 */

import type {
  CanalVenda,
  Compra,
  StatusItemEstoque,
  TipoItemEstoque,
  Venda,
} from '../types';

export type TipoItemCanonico = Exclude<TipoItemEstoque, 'produto'>;

export interface InfoTipoItem {
  valor: TipoItemCanonico;
  label: string;
  monograma: string;
}

export const TIPOS_ITEM: InfoTipoItem[] = [
  { valor: 'console', label: 'Console', monograma: 'CO' },
  { valor: 'jogo', label: 'Jogo', monograma: 'JG' },
  { valor: 'acessorio', label: 'Acessório', monograma: 'AC' },
  { valor: 'eletronico', label: 'Eletrônico', monograma: 'EL' },
  { valor: 'veiculo', label: 'Veículo', monograma: 'VE' },
  { valor: 'outro', label: 'Outro', monograma: 'OU' },
];

export const STATUS_ESTOQUE_ATIVOS: {
  valor: Exclude<StatusItemEstoque, 'vendido'>;
  label: string;
}[] = [
  { valor: 'disponível', label: 'Em estoque' },
  { valor: 'anunciado', label: 'Anunciado' },
  { valor: 'reservado', label: 'Reservado' },
];

export const CANAIS_VENDA: { valor: CanalVenda; label: string }[] = [
  { valor: 'marketplace', label: 'Marketplace' },
  { valor: 'olx', label: 'OLX' },
  { valor: 'whatsapp', label: 'WhatsApp' },
  { valor: 'presencial', label: 'Presencial' },
  { valor: 'outro', label: 'Outro' },
];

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
  if (itens.length === 0) return 'Item removido';
  if (itens.length === 1) return itens[0].nomeProduto;
  if (itens.length === 2) return `${itens[0].nomeProduto} + ${itens[1].nomeProduto}`;
  return `${itens[0].nomeProduto} + ${itens.length - 1} itens`;
}

const TIPOS_VALIDOS = new Set<string>(TIPOS_ITEM.map((t) => t.valor));

/** Normaliza o tipo do item (legado 'produto' vira 'outro'). */
export function tipoCanonicoDoItem(compra: Pick<Compra, 'tipo'>): TipoItemCanonico {
  if (compra.tipo && TIPOS_VALIDOS.has(compra.tipo)) {
    return compra.tipo as TipoItemCanonico;
  }
  return 'outro';
}

/** Compatibilidade com código/testes anteriores que verificam tipoDoItem. */
export function tipoDoItem(compra: Pick<Compra, 'tipo'>): TipoItemEstoque {
  if (compra.tipo && TIPOS_VALIDOS.has(compra.tipo)) {
    return compra.tipo;
  }
  return 'produto';
}

/** Retorna metadados (rótulo + monograma) de um tipo de item. */
export function infoTipoItem(compra: Pick<Compra, 'tipo'>): InfoTipoItem {
  const canonico = tipoCanonicoDoItem(compra);
  return TIPOS_ITEM.find((t) => t.valor === canonico) ?? TIPOS_ITEM[TIPOS_ITEM.length - 1];
}

/** Rótulo amigável do status do item. */
export function labelStatusItem(status: StatusItemEstoque): string {
  switch (status) {
    case 'anunciado':
      return 'Anunciado';
    case 'reservado':
      return 'Reservado';
    case 'vendido':
      return 'Vendido';
    default:
      return 'Em estoque';
  }
}

/** Rótulo amigável do canal de venda. */
export function labelCanalVenda(canal?: CanalVenda | ''): string {
  if (!canal) return '';
  return CANAIS_VENDA.find((c) => c.valor === canal)?.label ?? '';
}

/** Indica se o item ainda faz parte do estoque ativo (não vendido). */
export function itemEmEstoque(compra: Pick<Compra, 'status'>): boolean {
  return compra.status !== 'vendido';
}
