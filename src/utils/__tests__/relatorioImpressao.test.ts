import type { Compra, Venda } from '../../types';
import {
  filtrarItensEstoque,
  montarDadosRelatorioMensal,
  montarHtmlRelatorioMensal,
  montarTextoRelatorioMensal,
} from '../relatorioImpressao';

function criarCompra(overrides: Partial<Compra> = {}): Compra {
  return {
    id: 'c1',
    nomeProduto: 'PS4 Slim 1TB',
    valorCompra: 900,
    detalhes: '',
    observacao: '',
    dataCompra: new Date(2026, 11, 10, 12, 0, 0), // Dez/2026
    status: 'anunciado',
    tipo: 'console',
    categoria: 'PS4',
    precoAnunciado: 1350,
    fotoUrl: '',
    ...overrides,
  };
}

function criarVenda(overrides: Partial<Venda> = {}): Venda {
  return {
    id: 'v1',
    compraId: 'c2',
    compraIds: ['c2'],
    valorVenda: 250,
    custosVenda: 10,
    canalVenda: 'olx',
    compradorNome: 'João',
    compradorTelefone: '',
    observacaoVenda: 'PIX',
    detalhesFinaisProduto: '',
    dataVenda: new Date(2026, 11, 18, 15, 0, 0), // Dez/2026
    lucroReais: 140,
    margemLucroPorcentagem: 127.27,
    ...overrides,
  };
}

describe('relatorioImpressao', () => {
  const compras: Compra[] = [
    criarCompra({ id: 'c1', nomeProduto: 'PS4 Slim', status: 'anunciado', tipo: 'console', categoria: 'PS4', valorCompra: 900, precoAnunciado: 1350, dataCompra: new Date(2026, 11, 10) }),
    criarCompra({ id: 'c2', nomeProduto: 'Controle DualSense', status: 'vendido', tipo: 'acessorio', categoria: 'PS5', valorCompra: 100, precoAnunciado: 250, dataCompra: new Date(2026, 11, 5) }),
    criarCompra({ id: 'c3', nomeProduto: 'God of War', status: 'disponível', tipo: 'jogo', categoria: 'PS4', valorCompra: 0, precoAnunciado: 90, dataCompra: new Date(2026, 10, 20) }),
  ];

  const vendas: Venda[] = [
    criarVenda({ id: 'v1', compraId: 'c2', compraIds: ['c2'], valorVenda: 250, custosVenda: 10, lucroReais: 140, dataVenda: new Date(2026, 11, 18) }),
    criarVenda({ id: 'v2', compraId: 'c9', compraIds: ['c9'], valorVenda: 500, custosVenda: 0, lucroReais: 200, dataVenda: new Date(2026, 10, 15) }),
  ];

  test('filtrarItensEstoque aplica filtros de status, tipo e categoria', () => {
    const todos = filtrarItensEstoque(compras, { status: 'todos', tipo: 'todos', categoria: '' });
    expect(todos.map((c) => c.id)).toEqual(['c1', 'c3']); // exclui vendido (c2)

    const soAnunciados = filtrarItensEstoque(compras, { status: 'anunciado', tipo: 'todos', categoria: '' });
    expect(soAnunciados.map((c) => c.id)).toEqual(['c1']);

    const soJogosPs4 = filtrarItensEstoque(compras, { status: 'todos', tipo: 'jogo', categoria: 'ps4' });
    expect(soJogosPs4.map((c) => c.id)).toEqual(['c3']);
  });

  test('montarDadosRelatorioMensal separa compras/vendas do mês, lucro, faturamento e estoque filtrado', () => {
    const dados = montarDadosRelatorioMensal({
      compras,
      vendas,
      ano: 2026,
      mes: 11, // Dezembro
      filtrosEstoque: { status: 'disponível', tipo: 'todos', categoria: '' },
    });

    expect(dados.labelMesAno).toBe('Dezembro de 2026');
    expect(dados.faturamentoMes).toBe(250);
    expect(dados.lucroMes).toBe(140);
    expect(dados.comprasMes.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(dados.totalComprasMes).toBe(1000);
    expect(dados.vendasMes.map((v) => v.id)).toEqual(['v1']);
    expect(dados.estoqueFiltrado.map((c) => c.id)).toEqual(['c3']);
  });

  test('montarHtmlRelatorioMensal escapa HTML contra XSS e inclui CSP + todas as seções', () => {
    const comprasXss = [
      criarCompra({ id: 'x1', nomeProduto: '<script>alert(1)</script>PS4', status: 'anunciado', dataCompra: new Date(2026, 11, 10) }),
    ];
    const dados = montarDadosRelatorioMensal({
      compras: comprasXss,
      vendas: [],
      ano: 2026,
      mes: 11,
      filtrosEstoque: { status: 'anunciado', tipo: 'todos', categoria: '' },
    });
    const html = montarHtmlRelatorioMensal(dados, comprasXss, new Date(2026, 11, 31));

    expect(html).toContain('Content-Security-Policy');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;PS4');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('Faturamento do mês');
    expect(html).toContain('Lucro líquido do mês');
    expect(html).toContain('Compras de Dezembro de 2026');
    expect(html).toContain('Vendas de Dezembro de 2026');
    expect(html).toContain('Status: Anunciado');
  });

  test('montarTextoRelatorioMensal gera texto completo para compartilhamento mobile', () => {
    const dados = montarDadosRelatorioMensal({
      compras,
      vendas,
      ano: 2026,
      mes: 11,
      filtrosEstoque: { status: 'todos', tipo: 'todos', categoria: '' },
    });
    const texto = montarTextoRelatorioMensal(dados, compras, new Date(2026, 11, 31));
    expect(texto).toContain('DEZEMBRO DE 2026');
    expect(texto).toContain('Faturamento:');
    expect(texto).toContain('Lucro líquido:');
    expect(texto).toContain('COMPRAS DO MÊS (2)');
    expect(texto).toContain('VENDAS DO MÊS (1)');
    expect(texto).toContain('ITENS NO ESTOQUE (2)');
  });
});
