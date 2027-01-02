import {
  aplicarOrdemPersonalizada,
  atualizarOrdemComReordenacao,
  moverItem,
} from '../ordem';

describe('utils/ordem', () => {
  describe('moverItem', () => {
    it('move item para frente e para trás sem mutar o array original', () => {
      const original = ['a', 'b', 'c', 'd'];
      expect(moverItem(original, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
      expect(moverItem(original, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
      expect(original).toEqual(['a', 'b', 'c', 'd']);
    });

    it('retorna cópia intacta para índices iguais ou fora do intervalo', () => {
      const original = ['a', 'b', 'c'];
      expect(moverItem(original, 1, 1)).toEqual(['a', 'b', 'c']);
      expect(moverItem(original, -1, 2)).toEqual(['a', 'b', 'c']);
      expect(moverItem(original, 0, 10)).toEqual(['a', 'b', 'c']);
    });
  });

  describe('aplicarOrdemPersonalizada', () => {
    const itens = [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }];

    it('reordena de acordo com ordemIds ignorando IDs inexistentes', () => {
      const resultado = aplicarOrdemPersonalizada(itens, ['3', '999', '1', '4', '2']);
      expect(resultado.map((i) => i.id)).toEqual(['3', '1', '4', '2']);
    });

    it('posiciona itens novos no topo preservando a ordem personalizada dos demais', () => {
      const resultado = aplicarOrdemPersonalizada(
        [{ id: 'novo-a' }, ...itens, { id: 'novo-b' }],
        ['4', '2', '1', '3']
      );
      expect(resultado.map((i) => i.id)).toEqual(['novo-a', 'novo-b', '4', '2', '1', '3']);
    });

    it('mantém ordem original quando ordemIds está vazio', () => {
      const resultado = aplicarOrdemPersonalizada(itens, []);
      expect(resultado.map((i) => i.id)).toEqual(['1', '2', '3', '4']);
    });
  });

  describe('atualizarOrdemComReordenacao', () => {
    it('cria ordem inicial a partir da lista visível quando ordemSalva está vazia', () => {
      expect(atualizarOrdemComReordenacao([], ['x', 'y', 'z'], 2, 0)).toEqual([
        'z',
        'x',
        'y',
      ]);
    });

    it('preserva a posição de itens ocultos por filtro ao reordenar sublista visível', () => {
      const ordemAtual = ['a', 'b', 'c', 'd', 'e'];
      const visiveis = ['b', 'd', 'e'];
      // Arrasta 'e' (índice 2) para o topo dos visíveis (índice 0)
      expect(atualizarOrdemComReordenacao(ordemAtual, visiveis, 2, 0)).toEqual([
        'a',
        'e',
        'c',
        'b',
        'd',
      ]);
    });

    it('incorpora itens novos visíveis ao reordenar', () => {
      const ordemAtual = ['b', 'c'];
      const visiveis = ['novo', 'b', 'c'];
      // Arrasta 'novo' para o final
      expect(atualizarOrdemComReordenacao(ordemAtual, visiveis, 0, 2)).toEqual([
        'b',
        'c',
        'novo',
      ]);
    });
  });
});
