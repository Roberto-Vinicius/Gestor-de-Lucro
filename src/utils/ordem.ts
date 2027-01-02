/**
 * @file utils/ordem.ts
 * @description Funções puras para reordenação manual (Drag-to-Reorder) com suporte a listas filtradas.
 */

export type OrdenacaoListaEstoque = 'recentes' | 'antigos' | 'maior_valor' | 'personalizada';

/**
 * Move um elemento da posição `de` para `para` sem mutar o array original.
 */
export function moverItem<T>(lista: readonly T[], de: number, para: number): T[] {
  const copia = [...lista];
  if (
    de === para ||
    de < 0 ||
    para < 0 ||
    de >= copia.length ||
    para >= copia.length
  ) {
    return copia;
  }
  const [item] = copia.splice(de, 1);
  copia.splice(para, 0, item);
  return copia;
}

/**
 * Aplica uma ordem salva de IDs a uma lista de entidades.
 * Itens novos (ainda não presentes em `ordemIds`) aparecem no topo mantendo sua ordem atual;
 * itens presentes em `ordemIds` aparecem na sequência personalizada.
 */
export function aplicarOrdemPersonalizada<T extends { id: string }>(
  itens: readonly T[],
  ordemIds: readonly string[]
): T[] {
  if (ordemIds.length === 0 || itens.length <= 1) {
    return [...itens];
  }

  const posicoes = new Map<string, number>();
  for (let i = 0; i < ordemIds.length; i++) {
    if (!posicoes.has(ordemIds[i])) {
      posicoes.set(ordemIds[i], i);
    }
  }

  const novos: T[] = [];
  const ordenados: { item: T; rank: number }[] = [];

  for (const item of itens) {
    const rank = posicoes.get(item.id);
    if (rank === undefined) {
      novos.push(item);
    } else {
      ordenados.push({ item, rank });
    }
  }

  ordenados.sort((a, b) => a.rank - b.rank);
  return [...novos, ...ordenados.map((x) => x.item)];
}

/**
 * Atualiza a ordem mestre preservando a posição relativa de itens ocultos por busca/filtros.
 */
export function atualizarOrdemComReordenacao(
  ordemSalva: readonly string[],
  idsVisiveis: readonly string[],
  de: number,
  para: number
): string[] {
  if (
    idsVisiveis.length <= 1 ||
    de === para ||
    de < 0 ||
    para < 0 ||
    de >= idsVisiveis.length ||
    para >= idsVisiveis.length
  ) {
    return [...ordemSalva];
  }

  const novosVisiveis = moverItem(idsVisiveis, de, para);
  const visiveisSet = new Set(idsVisiveis);

  // Constrói base única mantendo itens visíveis novos no topo + ordem salva existente
  const vistos = new Set<string>();
  const base: string[] = [];

  for (const id of idsVisiveis) {
    if (!ordemSalva.includes(id) && !vistos.has(id)) {
      vistos.add(id);
      base.push(id);
    }
  }
  for (const id of ordemSalva) {
    if (!vistos.has(id)) {
      vistos.add(id);
      base.push(id);
    }
  }

  // Substitui apenas os slots ocupados pelos itens visíveis pela nova sequência
  let cursor = 0;
  return base.map((id) => {
    if (visiveisSet.has(id) && cursor < novosVisiveis.length) {
      const proximo = novosVisiveis[cursor];
      cursor += 1;
      return proximo;
    }
    return id;
  });
}
