import { calcularLucro, calcularResumo } from '../resumo';
import type { Compra, Venda } from '../../types';

const compra = (valor: number, status: Compra['status']): Compra => ({
  id: String(Math.random()),
  nomeProduto: 'x',
  valorCompra: valor,
  detalhes: '',
  observacao: '',
  dataCompra: new Date(2026, 0, 1),
  status,
});

const venda = (data: Date, lucro: number, valorVenda: number, margem = 0): Venda => ({
  id: String(Math.random()),
  compraId: 'c',
  valorVenda,
  compradorNome: '',
  compradorTelefone: '',
  observacaoVenda: '',
  detalhesFinaisProduto: '',
  dataVenda: data,
  lucroReais: lucro,
  margemLucroPorcentagem: margem,
});

describe('calcularResumo', () => {
  const agora = new Date(2026, 5, 15);

  it('soma apenas o investimento disponível', () => {
    const r = calcularResumo([compra(100, 'disponível'), compra(50, 'vendido')], [], agora);
    expect(r.valorInvestido).toBe(100);
  });

  it('separa lucro do mês e do ano e calcula margem pelos totais sobre faturamento', () => {
    const vendas = [
      venda(new Date(2026, 5, 1), 279, 1000, 38.7),
      venda(new Date(2026, 1, 1), 100, 380, 35.7),
    ];
    const r = calcularResumo([], vendas, agora);
    expect(r.lucroMes).toBe(279);
    expect(r.lucroAno).toBe(379);
    // 379 / 1380 = 27.4637...%
    expect(r.mediaMargemLucro).toBeCloseTo((379 / 1380) * 100, 2);
  });

  it('ignora anos anteriores no lucro do mês e do ano', () => {
    const vendas = [
      venda(new Date(2026, 5, 1), 100, 400),
      venda(new Date(2025, 5, 1), 999, 2000),
    ];
    const r = calcularResumo([], vendas, agora);
    expect(r.lucroMes).toBe(100);
    expect(r.lucroAno).toBe(100);
  });

  it('retorna zeros sem dados', () => {
    expect(calcularResumo([], [], agora)).toEqual({
      valorInvestido: 0,
      lucroMes: 0,
      lucroAno: 0,
      mediaMargemLucro: 0,
    });
  });
});

describe('calcularLucro', () => {
  it('calcula lucro e margem', () => {
    expect(calcularLucro(100, 150)).toEqual({ lucro: 50, margem: 50 });
  });
  it('suporta prejuízo', () => {
    expect(calcularLucro(100, 80).lucro).toBe(-20);
  });
  it('desconta custos extras da venda (lucro = venda - compra - custos)', () => {
    expect(calcularLucro(100, 180, 20)).toEqual({ lucro: 60, margem: 50 });
  });
  it('considera 100% de lucro quando o custo é zero e há venda', () => {
    expect(calcularLucro(0, 10)).toEqual({ lucro: 10, margem: 100 });
    expect(calcularLucro(0, 0)).toEqual({ lucro: 0, margem: 0 });
  });
});
