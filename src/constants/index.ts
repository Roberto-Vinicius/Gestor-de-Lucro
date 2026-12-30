/**
 * @file constants/index.ts
 * @description Identidade visual LootLedger: paleta azul exata (#2563EB), fonte Sora,
 * ritmo de 4px (8/12/16/24), raios moderados (8px campos/botões, 12px cards) e modo claro/escuro.
 */

import { Platform, type ViewStyle } from 'react-native';

export interface TemaCores {
  // Superfícies sólidas (sem vidro fosco ou degradê)
  fundo: string;
  fundoSecundario: string;
  fundoCard: string;
  fundoSutil: string;
  fundoPressionado: string;
  fundoInput: string;
  overlay: string;

  // Marca (Azul #2563EB / #1E40AF / #60A5FA / #EFF6FF)
  primaria: string;
  primariaClara: string;
  primariaEscura: string;
  primariaSuave: string;
  primariaBorda: string;
  primariaTexto: string;
  textoSobrePrimaria: string;

  // Semânticas (verde e vermelho só para resultado financeiro / alerta)
  sucesso: string;
  sucessoSuave: string;
  sucessoBorda: string;
  aviso: string;
  avisoSuave: string;
  avisoBorda: string;
  erro: string;
  erroSuave: string;
  erroBorda: string;

  // Texto e divisores
  texto: string;
  textoSecundario: string;
  textoTerciario: string;
  borda: string;
  bordaForte: string;
  divisor: string;
}

/** Paleta Claro — Especificação oficial LootLedger */
export const CORES_CLARO: TemaCores = {
  fundo: '#F8FAFC',
  fundoSecundario: '#FFFFFF',
  fundoCard: '#FFFFFF',
  fundoSutil: '#F1F5F9',
  fundoPressionado: '#E2E8F0',
  fundoInput: '#FFFFFF',
  overlay: 'rgba(15, 23, 42, 0.54)',

  primaria: '#2563EB',
  primariaClara: '#60A5FA',
  primariaEscura: '#1E40AF',
  primariaSuave: '#EFF6FF',
  primariaBorda: '#BFDBFE',
  primariaTexto: '#1E40AF',
  textoSobrePrimaria: '#FFFFFF',

  sucesso: '#16A34A',
  sucessoSuave: '#F0FDF4',
  sucessoBorda: '#BBF7D0',
  aviso: '#D97706',
  avisoSuave: '#FFFBEB',
  avisoBorda: '#FDE68A',
  erro: '#DC2626',
  erroSuave: '#FEF2F2',
  erroBorda: '#FECACA',

  texto: '#0F172A',
  textoSecundario: '#64748B',
  textoTerciario: '#64748B',
  borda: '#E2E8F0',
  bordaForte: '#CBD5E1',
  divisor: '#E2E8F0',
};

/** Paleta Escuro — Slate fosco profundo coerente com LootLedger */
export const CORES_ESCURO: TemaCores = {
  fundo: '#0B0F17',
  fundoSecundario: '#111827',
  fundoCard: '#151D2C',
  fundoSutil: '#1C2638',
  fundoPressionado: '#243149',
  fundoInput: '#0F1521',
  overlay: 'rgba(2, 6, 14, 0.72)',

  primaria: '#2563EB',
  primariaClara: '#60A5FA',
  primariaEscura: '#1E40AF',
  primariaSuave: '#172540',
  primariaBorda: '#294375',
  primariaTexto: '#60A5FA',
  textoSobrePrimaria: '#FFFFFF',

  sucesso: '#22C55E',
  sucessoSuave: '#10291D',
  sucessoBorda: '#1E4D36',
  aviso: '#F59E0B',
  avisoSuave: '#2B200D',
  avisoBorda: '#543E18',
  erro: '#EF4444',
  erroSuave: '#2E1418',
  erroBorda: '#5C262E',

  texto: '#F8FAFC',
  textoSecundario: '#94A3B8',
  textoTerciario: '#64748B',
  borda: '#243044',
  bordaForte: '#334461',
  divisor: '#1F2A3D',
};

/** Fallback estático */
export const CORES = CORES_ESCURO;

/** Tipografia LootLedger: Sora (Google Fonts na Web) + tabular-nums nos valores */
export const FONTES = {
  sans: Platform.select({
    web: "'Sora', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    default: undefined,
  }),
  mono: Platform.select({
    web: "'Sora', -apple-system, BlinkMacSystemFont, sans-serif",
    default: undefined,
  }),
} as const;

/** Sombra leve exclusiva para cards (0 1px 2px rgba(15,23,42,.06)) */
export const SOMBRA_CARD: ViewStyle =
  Platform.select<ViewStyle>({
    web: {
      boxShadow: '0 1px 2px rgba(15, 23, 42, 0.06)',
    } as ViewStyle,
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 2,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }) ?? {};

/** Escala de espaçamento em múltiplos de 4px (8, 12, 16, 24) */
export const ESPACAMENTO = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Raios moderados: 8px em campos/botões, 12px em cards */
export const RAIO = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
} as const;

/** Larguras máximas responsivas */
export const LARGURA_MAXIMA = {
  conteudo: 880,
  formulario: 620,
  login: 420,
} as const;

/** Marca oficial */
export const MARCA = {
  nome: 'LootLedger',
  slogan: 'Comprou, registrou, lucrou.',
  monograma: 'LL',
  versao: '1.2.0',
} as const;

/** Feature flags — altere para true quando quiser reativar o Assistente de IA */
export const RECURSOS = {
  assistenteIA: false,
} as const;
