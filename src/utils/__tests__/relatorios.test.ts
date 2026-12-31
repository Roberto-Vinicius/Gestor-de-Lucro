import {
  calcularIndicadoresPeriodo,
  gerarCsv,
  gerarResumoTexto,
  itensEstoqueParado,
  lucroPorCategoria,
  lucroPorMes,
  topProdutos,
} from '../relatorios';
import type { Compra, Venda } from '../../types';

const compra = (id: string, nome: string, valor: number, status: Compra['status']): Compra => ({
  id,
  nomeProduto: nome,
  valorCompra: valor,
  detalhes: '',
  observacao: '',
  dataCompra: new Date(2026, 0, 5),
  status,
});

const venda = (compraId: string, data: Date, lucro: number, margem = 10): Venda => ({
  id: 'v' + compraId,
  compraId,
  valorVenda: 100 + lucro,
  compradorNome: 'Ana; "Silva"',
  compradorTelefone: '',
  observacaoVenda: '',
  detalhesFinaisProduto: '',
  dataVenda: data,
  lucroReais: lucro,
  margemLucroPorcentagem: margem,
});

describe('lucroPorMes', () => {
  const agora = new Date(2026, 5, 15);
  it('retorna n meses em ordem, incluindo vazios', () => {
    const r = lucroPorMes([], 3, agora);
    expect(r.map((m) => m.chave)).toEqual(['2026-04', '2026-05', '2026-06']);
    expect(r.every((m) => m.lucro === 0)).toBe(true);
  });
  it('agrega por mês e ignora fora da janela', () => {
    const r = lucroPorMes(
      [
        venda('a', new Date(2026, 5, 1), 50),
        venda('b', new Date(2026, 5, 20), 25),
        venda('c', new Date(2025, 0, 1), 999),
      ],
      3,
      agora
    );
    expect(r[2].lucro).toBe(75);
    expect(r[2].vendas).toBe(2);
  });
  it('cruza virada de ano', () => {
    const r = lucroPorMes([], 3, new Date(2026, 0, 10));
    expect(r.map((m) => m.chave)).toEqual(['2025-11', '2025-12', '2026-01']);
  });
});

describe('topProdutos', () => {
  it('ordena por lucro e limita', () => {
    const compras = [compra('a', 'A', 10, 'vendido'), compra('b', 'B', 10, 'vendido')];
    const r = topProdutos(
      compras,
      [venda('a', new Date(), 10), venda('b', new Date(), 30)],
      1
    );
    expect(r).toHaveLength(1);
    expect(r[0].nome).toBe('B');
  });
});

describe('gerarCsv', () => {
  it('gera cabeçalho, escapa aspas/ponto e vírgula e usa vírgula decimal', () => {
    const csv = gerarCsv(
      [compra('a', 'iPhone', 3000, 'vendido'), compra('b', 'Moto', 10, 'disponível')],
      [venda('a', new Date(2026, 1, 2), 500, 16.67)]
    );
    const linhas = csv.split('\r\n');
    expect(linhas).toHaveLength(3);
    expect(linhas[0].startsWith('Produto;')).toBe(true);
    expect(linhas[1]).toContain('3000,00');
    expect(linhas[1]).toContain('"Ana; ""Silva"""');
    expect(linhas[2].endsWith(';;;;;;;;')).toBe(true);
  });

  it('neutraliza injeção de fórmulas em campos de texto (CSV injection)', () => {
    const csv = gerarCsv(
      [compra('a', '=CMD|" /C calc"!A0', 100, 'vendido')],
      [
        {
          ...venda('a', new Date(2026, 1, 2), -20, -20),
          compradorNome: '+HYPERLINK("http://evil")',
          observacaoVenda: '@SUM(1,1)',
        },
      ]
    );
    const linhaDados = csv.split('\r\n')[1];
    expect(linhaDados).toContain("'=CMD|");
    expect(linhaDados).toContain("'+HYPERLINK");
    expect(linhaDados).toContain("'@SUM(1,1)");
    // Números negativos continuam numéricos sem aspa simples
    expect(linhaDados).toContain(';-20,00;');
  });
});

describe('calcularIndicadoresPeriodo', () => {
  const agora = new Date(2026, 5, 15);
  it('calcula faturamento, lucro, ticket médio e giro médio', () => {
    const compras = [
      { ...compra('a', 'Item A', 100, 'vendido'), dataCompra: new Date(2026, 4, 1) },
      { ...compra('b', 'Item B', 200, 'vendido'), dataCompra: new Date(2026, 4, 10) },
    ];
    const vendas = [
      venda('a', new Date(2026, 4, 11), 50, 50), // 10 dias de giro, valorVenda 150
      venda('b', new Date(2026, 4, 30), 100, 50), // 20 dias de giro, valorVenda 200
    ];
    const r = calcularIndicadoresPeriodo(compras, vendas, 3, agora);
    expect(r.totalVendas).toBe(2);
    expect(r.faturamento).toBe(350);
    expect(r.lucroLiquido).toBe(150);
    expect(r.ticketMedio).toBe(175);
    expect(r.margemMedia).toBeCloseTo((150 / 350) * 100, 2);
    expect(r.tempoMedioGiroDias).toBe(15);
  });
});

describe('itensEstoqueParado e gerarResumoTexto', () => {
  const agora = new Date(2026, 5, 15);
  it('ordena disponíveis do mais antigo para o mais recente', () => {
    const c1 = { ...compra('1', 'Novo', 100, 'disponível'), dataCompra: new Date(2026, 5, 10) };
    const c2 = { ...compra('2', 'Antigo', 100, 'disponível'), dataCompra: new Date(2026, 3, 1) };
    const c3 = { ...compra('3', 'Vendido', 100, 'vendido'), dataCompra: new Date(2026, 0, 1) };
    const r = itensEstoqueParado([c1, c2, c3], 5, agora);
    expect(r.map((x) => x.compra.id)).toEqual(['2', '1']);
  });

  it('gera resumo textual formatado', () => {
    const texto = gerarResumoTexto([compra('1', 'Produto', 100, 'disponível')], [], 6, agora);
    expect(texto).toContain('LootLedger');
    expect(texto).toContain('Estoque atual: 1 item');
  });

  it('agrupa lucro por categoria e tipo de item', () => {
    const compras: Compra[] = [
      { ...compra('1', 'PS5', 2500, 'vendido'), tipo: 'console', categoria: 'PlayStation' },
      { ...compra('2', 'DualSense', 200, 'vendido'), tipo: 'acessorio' },
    ];
    const vendas = [
      venda('1', new Date(2026, 4, 10), 600, 24),
      venda('2', new Date(2026, 4, 12), 100, 50),
    ];
    const cats = lucroPorCategoria(compras, vendas, 6, agora);
    expect(cats).toHaveLength(2);
    expect(cats[0].nome).toBe('PlayStation');
    expect(cats[0].lucro).toBe(600);
    expect(cats[0].margemMedia).toBeCloseTo((600 / 700) * 100, 2);
    expect(cats[1].nome).toBe('Acessório');
    expect(cats[1].margemMedia).toBeCloseTo((100 / 200) * 100, 2);
  });
});
