import { desmaskMoeda, maskData, maskMoeda, maskTelefone, parseDataBr } from '../masks';

describe('masks', () => {
  it('maskMoeda formata estilo caixa registradora', () => {
    expect(maskMoeda('123')).toBe('1,23');
    expect(maskMoeda('123456789')).toBe('1.234.567,89');
    expect(maskMoeda('')).toBe('');
  });
  it('desmaskMoeda converte para número', () => {
    expect(desmaskMoeda('1.234,56')).toBe(1234.56);
    expect(desmaskMoeda('')).toBe(0);
  });
  it('maskTelefone', () => {
    expect(maskTelefone('84999998888')).toBe('(84) 99999-8888');
    expect(maskTelefone('84')).toBe('(84');
  });
  it('maskData e parseDataBr', () => {
    expect(maskData('15052026')).toBe('15/05/2026');
    expect(parseDataBr('15/05/2026')).toEqual(new Date(2026, 4, 15));
    expect(parseDataBr('32/13/2026')).toBeNull();
    expect(parseDataBr('29/02/2025')).toBeNull();
  });
});
