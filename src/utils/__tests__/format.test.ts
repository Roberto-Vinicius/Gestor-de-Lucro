import {
  calcularDiasEntre,
  calcularPrecoPorMargem,
  formatarDataBr,
  formatarMoedaCompacta,
  formatarTempoEstoque,
  telefoneParaWhatsApp,
} from '../format';

describe('format utils', () => {
  it('formata valores compactos para gráficos', () => {
    expect(formatarMoedaCompacta(0)).toBe('');
    expect(formatarMoedaCompacta(450)).toBe('450');
    expect(formatarMoedaCompacta(1250)).toBe('1,3k');
    expect(formatarMoedaCompacta(-2500)).toBe('-2,5k');
    expect(formatarMoedaCompacta(1_500_000)).toBe('1,5M');
  });

  it('formata data no padrão brasileiro', () => {
    expect(formatarDataBr(new Date(2026, 4, 5))).toBe('05/05/2026');
  });

  it('calcula dias entre datas sem retornar negativo', () => {
    const inicio = new Date(2026, 5, 1);
    const fim = new Date(2026, 5, 11);
    expect(calcularDiasEntre(inicio, fim)).toBe(10);
    expect(calcularDiasEntre(fim, inicio)).toBe(0);
  });

  it('formata tempo em estoque de forma legível', () => {
    expect(formatarTempoEstoque(0)).toBe('Hoje');
    expect(formatarTempoEstoque(1)).toBe('há 1 dia');
    expect(formatarTempoEstoque(12)).toBe('há 12 dias');
    expect(formatarTempoEstoque(35)).toBe('há 1 mês');
    expect(formatarTempoEstoque(70)).toBe('há 2 meses');
  });

  it('normaliza telefone brasileiro para WhatsApp', () => {
    expect(telefoneParaWhatsApp('(84) 99999-8888')).toBe('5584999998888');
    expect(telefoneParaWhatsApp('+55 (11) 98888-7777')).toBe('5511988887777');
    expect(telefoneParaWhatsApp('12345')).toBeNull();
  });

  it('calcula preço sugerido por margem desejada', () => {
    expect(calcularPrecoPorMargem(1000, 30)).toBe(1300);
    expect(calcularPrecoPorMargem(250, 50)).toBe(375);
    expect(calcularPrecoPorMargem(0, 30)).toBe(0);
  });
});
