/**
 * @file constants/index.ts
 * @description Tokens visuais Swiss Minimalist (paletas Claro e Escuro em azul sólido, sem gradientes, vidro ou neon).
 */

import { Platform } from 'react-native';

export interface TemaCores {
  // Superfícies sólidas (zero transparência decorativa)
  fundo: string;
  fundoSecundario: string;
  fundoCard: string;
  fundoSutil: string;
  fundoPressionado: string;
  fundoInput: string;
  overlay: string;

  // Marca (Azul sólido de alto contraste)
  primaria: string;
  primariaClara: string;
  primariaEscura: string;
  primariaSuave: string;
  primariaBorda: string;
  primariaTexto: string;
  textoSobrePrimaria: string;

  // Semânticas (todas sólidas, com pares de borda e texto WCAG >= 4.5:1)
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

/** Paleta Claro — Minimalismo suíço em papel branco/slate com azul royal sólido */
export const CORES_CLARO: TemaCores = {
  fundo: '#F8FAFC',
  fundoSecundario: '#FFFFFF',
  fundoCard: '#FFFFFF',
  fundoSutil: '#F1F5F9',
  fundoPressionado: '#E2E8F0',
  fundoInput: '#FFFFFF',
  overlay: 'rgba(15, 23, 42, 0.54)',

  primaria: '#1D4ED8',
  primariaClara: '#2563EB',
  primariaEscura: '#1E3A8A',
  primariaSuave: '#EFF6FF',
  primariaBorda: '#BFDBFE',
  primariaTexto: '#1E40AF',
  textoSobrePrimaria: '#FFFFFF',

  sucesso: '#15803D',
  sucessoSuave: '#F0FDF4',
  sucessoBorda: '#BBF7D0',
  aviso: '#B45309',
  avisoSuave: '#FFFBEB',
  avisoBorda: '#FDE68A',
  erro: '#B91C1C',
  erroSuave: '#FEF2F2',
  erroBorda: '#FECACA',

  texto: '#0F172A',
  textoSecundario: '#475569',
  textoTerciario: '#64748B',
  borda: '#E2E8F0',
  bordaForte: '#CBD5E1',
  divisor: '#E2E8F0',
};

/** Paleta Escuro — Slate fosco profundo com azul sóbrio (sem brilho neon ou transparência) */
export const CORES_ESCURO: TemaCores = {
  fundo: '#0B0F17',
  fundoSecundario: '#111827',
  fundoCard: '#151D2C',
  fundoSutil: '#1C2638',
  fundoPressionado: '#243149',
  fundoInput: '#0F1521',
  overlay: 'rgba(2, 6, 14, 0.72)',

  primaria: '#2563EB',
  primariaClara: '#3B82F6',
  primariaEscura: '#1D4ED8',
  primariaSuave: '#172540',
  primariaBorda: '#294375',
  primariaTexto: '#93C5FD',
  textoSobrePrimaria: '#FFFFFF',

  sucesso: '#4ADE80',
  sucessoSuave: '#10291D',
  sucessoBorda: '#1E4D36',
  aviso: '#FBBF24',
  avisoSuave: '#2B200D',
  avisoBorda: '#543E18',
  erro: '#F87171',
  erroSuave: '#2E1418',
  erroBorda: '#5C262E',

  texto: '#F8FAFC',
  textoSecundario: '#A3B1C6',
  textoTerciario: '#8494AC',
  borda: '#243044',
  bordaForte: '#334461',
  divisor: '#1F2A3D',
};

/** Fallback estático */
export const CORES = CORES_ESCURO;

/** Tipografia: Fira Sans / Fira Code na Web + sistema nativo com tabular-nums */
export const FONTES = {
  sans: Platform.select({ web: "'Fira Sans', -apple-system, BlinkMacSystemFont, sans-serif", default: undefined }),
  mono: Platform.select({ web: "'Fira Code', monospace", ios: 'Menlo', android: 'monospace' }),
} as const;

/** Escala de espaçamento (ritmo 4/8dp) */
export const ESPACAMENTO = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Raios geométricos limpos (estilo suíço) */
export const RAIO = {
  xs: 4,
  sm: 6,
  md: 10,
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

/** Feature flags — altere para true quando quiser reativar o Assistente de IA */
export const RECURSOS = {
  assistenteIA: false,
} as const;
