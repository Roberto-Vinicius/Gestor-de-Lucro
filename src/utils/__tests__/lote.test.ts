import type { Compra } from '../../types';
import {
  calcularRestanteParaPrincipal,
  conferirSomaLote,
  dividirValorIgualmente,
  formatarTituloVenda,
  obterCompraIdsDaVenda,
  obterComprasDaVenda,
  somarCustoCompras,
} from '../lote';

const item = (id: string, nome: string, valor: number): Compra => ({
  id,
  nomeProduto: nome,
  valorCompra: valor,
  detalhes: '',
  observacao: '',
  dataCompra: new Date(2026, 5, 1),
  status: 'disponível',
  tipo: 'produto',
});

describe('lote e combo utils', () => {
  it('confere soma exata, faltante e excedente de um lote', () => {
    expect(conferirSomaLote(1800, [{ valorCompra: 1400 }, { valorCompra: 400 }])).toEqual({
      somaItens: 1800,
      diferenca: 0,
      fechado: true,
    });
    expect(conferirSomaLote(1800, [{ valorCompra: 1400 }, { valorCompra: 160 }])).toEqual({
      somaItens: 1560,
      diferenca: 240,
      fechado: false,
    });
    expect(conferirSomaLote(1000, [{ valorCompra: 700 }, { valorCompra: 400 }])).toEqual({
      somaItens: 1100,
      diferenca: -100,
      fechado: false,
    });
  });

  it('divide valor igualmente absorvendo sobra de centavos no primeiro item', () => {
    const partes = dividirValorIgualmente(100, 3);
    expect(partes).toEqual([33.34, 33.33, 33.33]);
    expect(conferirSomaLote(100, partes.map((v) => ({ valorCompra: v }))).fechado).toBe(true);
  });

  it('calcula valor restante para o item principal do lote', () => {
    expect(calcularRestanteParaPrincipal(1800, [0, 160, 160, 80])).toBe(1400);
    expect(calcularRestanteParaPrincipal(100, [0, 80, 50])).toBeNull();
  });

  it('resolve múltiplos itens e formata título da venda combo', () => {
    const compras = [
      item('c1', 'PS4 Pro', 1400),
      item('c2', 'Controle DualShock 4', 160),
      item('c3', 'Base de resfriamento', 80),
    ];

    expect(obterCompraIdsDaVenda({ compraId: 'c1' })).toEqual(['c1']);
    expect(obterCompraIdsDaVenda({ compraId: 'c1', compraIds: ['c1', 'c2', 'c1'] })).toEqual([
      'c1',
      'c2',
    ]);

    const combo2 = obterComprasDaVenda({ compraId: 'c1', compraIds: ['c1', 'c2'] }, compras);
    expect(somarCustoCompras(combo2)).toBe(1560);
    expect(formatarTituloVenda({ compraId: 'c1', compraIds: ['c1', 'c2'] }, compras)).toBe(
      'PS4 Pro + Controle DualShock 4'
    );
    expect(formatarTituloVenda({ compraId: 'c1', compraIds: ['c1', 'c2', 'c3'] }, compras)).toBe(
      'PS4 Pro + 2 itens'
    );
  });
});
