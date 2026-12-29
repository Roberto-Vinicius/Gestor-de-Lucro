import { gerarCsv, lucroPorMes, topProdutos } from '../relatorios';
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
    expect(linhas[2].endsWith(';;;;;')).toBe(true);
  });
});
