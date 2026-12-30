import type { AnuncioCombo, Compra } from '../../types';
import {
  anuncioComboAtivo,
  calcularRestanteParaPrincipal,
  conferirSomaLote,
  dividirValorIgualmente,
  formatarTituloVenda,
  gerarTituloAnuncioCombo,
  itemDeveVoltarParaDisponivel,
  obterAnuncioComboDoItem,
  obterCompraIdsDaVenda,
  obterComprasAtivasDoAnuncioCombo,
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

  it('resolve itens ativos, título padrão e status de retorno em anúncios em lote', () => {
    const c1: Compra = { ...item('c1', 'PS4 Pro', 1400), status: 'anunciado' };
    const c2: Compra = { ...item('c2', 'Controle DualShock 4', 160), status: 'anunciado' };
    const c3: Compra = {
      ...item('c3', 'God of War', 50),
      status: 'anunciado',
      precoAnunciado: 120,
    };
    const c4: Compra = { ...item('c4', 'Cabo HDMI', 0), status: 'vendido' };
    const compras = [c1, c2, c3, c4];

    const combo: AnuncioCombo = {
      id: 'a1',
      titulo: 'Kit PS4 Pro',
      precoAnunciado: 2100,
      compraIds: ['c1', 'c2', 'c4'],
      observacao: '',
      criadoEm: new Date(2026, 5, 2),
    };

    const ativos = obterComprasAtivasDoAnuncioCombo(combo, compras);
    expect(ativos.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(anuncioComboAtivo(combo, compras)).toBe(true);
    expect(anuncioComboAtivo({ compraIds: ['c4'] }, compras)).toBe(false);
    expect(obterAnuncioComboDoItem('c2', [combo], compras)?.id).toBe('a1');
    expect(obterAnuncioComboDoItem('c3', [combo], compras)).toBeUndefined();

    expect(gerarTituloAnuncioCombo([c1, c2])).toBe('PS4 Pro + Controle DualShock 4');
    expect(gerarTituloAnuncioCombo([c1, c2, c3])).toBe('PS4 Pro + 2 itens');

    // Sem preço individual e sem outro combo -> volta para disponível
    expect(itemDeveVoltarParaDisponivel(c1, [])).toBe(true);
    // Com preço individual definido -> permanece anunciado
    expect(itemDeveVoltarParaDisponivel(c3, [])).toBe(false);
    // Ainda presente em outro combo -> permanece anunciado
    expect(itemDeveVoltarParaDisponivel(c1, [{ compraIds: ['c1', 'c2'] }])).toBe(false);
    // Vendido -> nunca volta para disponível
    expect(itemDeveVoltarParaDisponivel(c4, [])).toBe(false);
  });
});
