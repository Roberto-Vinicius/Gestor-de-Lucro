import type { Compra, Venda } from '../../types';
import {
  escaparHtml,
  montarHtmlNotaVenda,
  montarTextoNotaVenda,
  numeroNotaVenda,
} from '../notaVenda';

const itensBase: Compra[] = [
  {
    id: 'c1',
    nomeProduto: 'PS4 Pro 1TB',
    valorCompra: 1200,
    detalhes: 'Com caixa',
    observacao: 'Custo secreto do vendedor',
    dataCompra: new Date(2026, 4, 1),
    status: 'vendido',
  },
  {
    id: 'c2',
    nomeProduto: 'Controle DualShock 4',
    valorCompra: 150,
    detalhes: 'Preto original',
    observacao: '',
    dataCompra: new Date(2026, 4, 1),
    status: 'vendido',
  },
];

const vendaBase: Venda = {
  id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  compraId: 'c1',
  compraIds: ['c1', 'c2'],
  valorVenda: 1950,
  compradorNome: 'João Silva',
  compradorTelefone: '(11) 99999-8888',
  observacaoVenda: 'PIX',
  detalhesFinaisProduto: 'Console + 1 controle testados na hora',
  dataVenda: new Date(2026, 4, 10),
  lucroReais: 600,
  margemLucroPorcentagem: 44.44,
};

describe('notaVenda', () => {
  it('gera código curto determinístico', () => {
    expect(numeroNotaVenda(vendaBase.id)).toBe('LL-A1B2C3');
  });

  it('monta comprovante em texto com itens, data, pagamento e comprador sem vazar custo ou lucro', () => {
    const texto = montarTextoNotaVenda({
      venda: vendaBase,
      itens: itensBase,
      emitidoEm: new Date(2026, 4, 10, 14, 30),
    });

    expect(texto).toContain('LOOTLEDGER — COMPROVANTE DE VENDA');
    expect(texto).toContain('LL-A1B2C3');
    expect(texto).toContain('10/05/2026');
    expect(texto).toContain('João Silva');
    expect(texto).toContain('PS4 Pro 1TB');
    expect(texto).toContain('Controle DualShock 4');
    expect(texto).toContain('PIX');
    expect(texto).toContain('1.950,00');
    expect(texto).toContain('Sem valor fiscal');
    // Garante que custo/lucro/observação interna do vendedor não vazam para o cliente
    expect(texto).not.toContain('1.200,00');
    expect(texto).not.toContain('600,00');
    expect(texto).not.toContain('44.44');
    expect(texto).not.toContain('Custo secreto');
  });

  it('escapa HTML malicioso para impedir XSS no comprovante imprimível', () => {
    expect(escaparHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );

    const html = montarHtmlNotaVenda({
      venda: {
        ...vendaBase,
        compradorNome: '<img src=x onerror=alert(1)>',
        detalhesFinaisProduto: '<script>steal()</script>',
      },
      itens: [{ ...itensBase[0], nomeProduto: '<b>Console</b>' }],
      emitidoEm: new Date(2026, 4, 10, 14, 30),
    });

    expect(html).toContain("Content-Security-Policy");
    expect(html).not.toContain('<script>steal()</script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('&lt;b&gt;Console&lt;/b&gt;');
  });
});
