/**
 * @file constants/index.ts
 * @description Identidade visual LootLedger: paleta azul exata (#2563EB), fonte Sora,
 * ritmo de 4px (8/12/16/24), raios moderados (8px campos/botões, 12px cards) e modo claro/escuro.
 */

import { Platform, type PressableStateCallbackType, type ViewStyle } from 'react-native';

/** Detecta interação (clique/toque ou hover na Web) em componentes Pressable. */
export function estaInteragindo(state: PressableStateCallbackType): {
  pressed: boolean;
  hovered: boolean;
  ativo: boolean;
} {
  const hovered = Boolean(
    (state as PressableStateCallbackType & { hovered?: boolean }).hovered
  );
  return { pressed: state.pressed, hovered, ativo: state.pressed || hovered };
}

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
  estoque: string;
  estoqueSuave: string;
  estoqueBorda: string;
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
  estoque: '#334155',
  estoqueSuave: '#E2E8F0',
  estoqueBorda: '#94A3B8',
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

/** Paleta Claro (Desktop >= 1024px) — maior contraste em texto secundário e alertas */
export const CORES_CLARO_DESKTOP: TemaCores = {
  ...CORES_CLARO,
  textoSecundario: '#475569',
  textoTerciario: '#475569',
  aviso: '#B45309',
};

/** Paleta Escuro — Slate fosco com bordas legíveis e alto contraste WCAG AA+ */
export const CORES_ESCURO: TemaCores = {
  fundo: '#0F172A',
  fundoSecundario: '#111C33',
  fundoCard: '#17233B',
  fundoSutil: '#1E2D4A',
  fundoPressionado: '#273A5E',
  fundoInput: '#111C33',
  overlay: 'rgba(2, 6, 14, 0.72)',

  primaria: '#2563EB',
  primariaClara: '#60A5FA',
  primariaEscura: '#1E40AF',
  primariaSuave: '#1A2D52',
  primariaBorda: '#35599C',
  primariaTexto: '#93C5FD',
  textoSobrePrimaria: '#FFFFFF',

  sucesso: '#4ADE80',
  sucessoSuave: '#122E21',
  sucessoBorda: '#23593E',
  aviso: '#FBBF24',
  avisoSuave: '#2F230E',
  avisoBorda: '#61481B',
  estoque: '#CBD5E1',
  estoqueSuave: '#2B3544',
  estoqueBorda: '#64748B',
  erro: '#F87171',
  erroSuave: '#33171C',
  erroBorda: '#692C36',

  texto: '#F8FAFC',
  textoSecundario: '#CBD5E1',
  textoTerciario: '#94A3B8',
  borda: '#2D3F61',
  bordaForte: '#3E557F',
  divisor: '#263654',
};

/** Fallback estático */
export const CORES = CORES_ESCURO;

/** Tipografia: Plus Jakarta Sans (peso reforçado 500–800) na Web + tabular-nums nos valores */
export const FONTES = {
  sans: Platform.select({
    web: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    default: undefined,
  }),
  mono: Platform.select({
    web: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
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

/** Larguras máximas responsivas (mobile/padrão preservados; desktop >= 1024px usa LARGURA_MAXIMA_DESKTOP) */
export const LARGURA_MAXIMA = {
  conteudo: 880,
  formulario: 620,
  login: 420,
} as const;

export const LARGURA_MAXIMA_DESKTOP = {
  conteudo: 1100,
  formulario: 720,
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
