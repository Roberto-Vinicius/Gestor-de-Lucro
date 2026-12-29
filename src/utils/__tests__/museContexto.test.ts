import type { Compra, ResumoEstoque, Venda } from '../../types';
import {
  montarContextoFinanceiro,
  normalizarCompraExtraida,
  normalizarListaComprasExtraidas,
  normalizarSugestaoPreco,
} from '../museContexto';

describe('museContexto', () => {
  const agora = new Date(2026, 5, 15);

  it('monta contexto financeiro sem dados pessoais sensíveis de compradores', () => {
    const compras: Compra[] = [
      {
        id: 'c1',
        nomeProduto: 'iPhone 13',
        valorCompra: 2400,
        detalhes: '128GB azul',
        observacao: '',
        dataCompra: new Date(2026, 4, 15),
        status: 'disponível',
      },
      {
        id: 'c2',
        nomeProduto: 'Apple Watch',
        valorCompra: 900,
        detalhes: '',
        observacao: '',
        dataCompra: new Date(2026, 5, 1),
        status: 'vendido',
      },
    ];
    const vendas: Venda[] = [
      {
        id: 'v1',
        compraId: 'c2',
        valorVenda: 1350,
        compradorNome: 'João Secreto',
        compradorTelefone: '(11) 99999-9999',
        observacaoVenda: '',
        detalhesFinaisProduto: '',
        dataVenda: new Date(2026, 5, 10),
        lucroReais: 450,
        margemLucroPorcentagem: 50,
      },
    ];
    const resumo: ResumoEstoque = {
      valorInvestido: 2400,
      lucroMes: 450,
      lucroAno: 450,
      mediaMargemLucro: 50,
    };

    const ctx = montarContextoFinanceiro(
      compras,
      vendas,
      resumo,
      { metaMensalLucro: 3000, alertaDiasEstoque: 30 },
      agora
    );

    expect(ctx.resumo.itensDisponiveis).toBe(1);
    expect(ctx.resumo.capitalEmEstoque).toBe(2400);
    expect(ctx.estoqueMaisAntigo[0]).toEqual({
      produto: 'iPhone 13',
      custo: 2400,
      diasEmEstoque: 31,
    });
    expect(ctx.vendasRecentes[0].produto).toBe('Apple Watch');
    expect(JSON.stringify(ctx)).not.toContain('99999-9999');
    expect(JSON.stringify(ctx)).not.toContain('João Secreto');
  });

  it('normaliza compra extraída pelo Muse com validação de data e valor', () => {
    const r = normalizarCompraExtraida(
      {
        nomeProduto: '  iPhone 13 128GB ',
        valorCompra: 'R$ 2.350,50',
        dataCompra: '10/06/2026',
        detalhes: 'Bateria 94%',
        observacao: 'Fornecedor Carlos',
      },
      agora
    );

    expect(r).toEqual({
      nomeProduto: 'iPhone 13 128GB',
      valorCompra: 2350.5,
      dataCompra: '10/06/2026',
      detalhes: 'Bateria 94%',
      observacao: 'Fornecedor Carlos',
    });
  });

  it('faz fallback para hoje quando data extraída é futura ou inválida', () => {
    const r = normalizarCompraExtraida(
      { nomeProduto: 'Item', valorCompra: 100, dataCompra: '25/12/2099' },
      agora
    );
    expect(r.dataCompra).toBe('15/06/2026');
  });

  it('normaliza sugestão de preço com fallback baseado no custo', () => {
    const r = normalizarSugestaoPreco(
      {
        rapido: { preco: 1200, rotulo: 'Giro rápido' },
        recomendado: { preco: -10, rotulo: '' },
        justificativa: 'Boa procura no mercado.',
      },
      1000
    );
    expect(r.rapido).toEqual({ preco: 1200, rotulo: 'Giro rápido' });
    expect(r.recomendado).toEqual({ preco: 1350, rotulo: 'Recomendado' });
    expect(r.margemAlta).toEqual({ preco: 1550, rotulo: 'Margem alta' });
    expect(r.justificativa).toBe('Boa procura no mercado.');
  });

  it('normaliza lista de itens extraídos de foto filtrando entradas vazias', () => {
    const lista = normalizarListaComprasExtraidas(
      [
        { nomeProduto: 'PS4 Slim 1TB', valorCompra: 1450, dataCompra: '15/06/2026' },
        { nomeProduto: '   ', valorCompra: 500 },
        { nomeProduto: 'Controle DualShock 4', valorCompra: '180,00', detalhes: 'Preto' },
      ],
      agora
    );
    expect(lista).toHaveLength(2);
    expect(lista[0].nomeProduto).toBe('PS4 Slim 1TB');
    expect(lista[0].valorCompra).toBe(1450);
    expect(lista[1].nomeProduto).toBe('Controle DualShock 4');
    expect(lista[1].valorCompra).toBe(180);
  });
});
