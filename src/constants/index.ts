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

/** Paleta Claro — Editorial Alabaster Paper com alto contraste WCAG AA+ */
export const CORES_CLARO: TemaCores = {
  fundo: '#F6F7F9',
  fundoSecundario: '#FFFFFF',
  fundoCard: '#FFFFFF',
  fundoSutil: '#F0F2F5',
  fundoPressionado: '#E5E8EE',
  fundoInput: '#FFFFFF',
  overlay: 'rgba(9, 11, 16, 0.56)',

  primaria: '#2563EB',
  primariaClara: '#60A5FA',
  primariaEscura: '#1D4ED8',
  primariaSuave: '#EFF6FF',
  primariaBorda: '#BFDBFE',
  primariaTexto: '#1D4ED8',
  textoSobrePrimaria: '#FFFFFF',

  sucesso: '#15803D',
  sucessoSuave: '#F0FDF4',
  sucessoBorda: '#BBF7D0',
  aviso: '#B45309',
  avisoSuave: '#FFFBEB',
  avisoBorda: '#FDE68A',
  estoque: '#334155',
  estoqueSuave: '#ECEFF4',
  estoqueBorda: '#CBD5E1',
  erro: '#DC2626',
  erroSuave: '#FEF2F2',
  erroBorda: '#FECACA',

  texto: '#0B0F19',
  textoSecundario: '#526071',
  textoTerciario: '#6B7280',
  borda: '#E5E7EB',
  bordaForte: '#D1D5DB',
  divisor: '#EDF0F3',
};

/** Paleta Claro (Desktop >= 1024px) — leitura editorial nítida em telas largas */
export const CORES_CLARO_DESKTOP: TemaCores = {
  ...CORES_CLARO,
  textoSecundario: '#475569',
  textoTerciario: '#64748B',
};

/** Paleta Escuro — Obsidian Carbon (OLED-grade) com bordas hairline precisas */
export const CORES_ESCURO: TemaCores = {
  fundo: '#090B10',
  fundoSecundario: '#0D1017',
  fundoCard: '#121620',
  fundoSutil: '#181D2A',
  fundoPressionado: '#22293A',
  fundoInput: '#0E121B',
  overlay: 'rgba(2, 4, 9, 0.78)',

  primaria: '#3B82F6',
  primariaClara: '#60A5FA',
  primariaEscura: '#2563EB',
  primariaSuave: '#13203B',
  primariaBorda: '#294885',
  primariaTexto: '#93C5FD',
  textoSobrePrimaria: '#FFFFFF',

  sucesso: '#34D399',
  sucessoSuave: '#0D261E',
  sucessoBorda: '#1E5442',
  aviso: '#FBBF24',
  avisoSuave: '#291F0B',
  avisoBorda: '#594216',
  estoque: '#CBD5E1',
  estoqueSuave: '#1E2430',
  estoqueBorda: '#3B4559',
  erro: '#F87171',
  erroSuave: '#2C1317',
  erroBorda: '#5F252E',

  texto: '#F3F4F6',
  textoSecundario: '#9CA3AF',
  textoTerciario: '#717A8C',
  borda: '#1F2636',
  bordaForte: '#2F3950',
  divisor: '#191F2D',
};

/** Fallback estático */
export const CORES = CORES_ESCURO;

/** Tipografia: Inter (UI e títulos editoriais) + JetBrains Mono (valores financeiros tabulares) */
export const FONTES = {
  sans: Platform.select({
    web: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    default: undefined,
  }),
  mono: Platform.select({
    web: "'JetBrains Mono', 'Inter', ui-monospace, SFMono-Regular, Menlo, monospace",
    default: undefined,
  }),
} as const;

/** Sombra suave em camadas para superfícies de card */
export const SOMBRA_CARD: ViewStyle =
  Platform.select<ViewStyle>({
    web: {
      boxShadow: '0 1px 2px rgba(9, 11, 16, 0.05), 0 4px 12px rgba(9, 11, 16, 0.03)',
    } as ViewStyle,
    ios: {
      shadowColor: '#090B10',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 3,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }) ?? {};

/** Sombra sutil de elevação no hover (Web) */
export const SOMBRA_CARD_HOVER: ViewStyle =
  Platform.select<ViewStyle>({
    web: {
      boxShadow: '0 4px 16px rgba(9, 11, 16, 0.10), 0 1px 3px rgba(9, 11, 16, 0.06)',
    } as ViewStyle,
    default: {},
  }) ?? {};

/** Atributos DOM leves (Web) para hover elevado em cards e foco externo em inputs sem re-render */
export const WEB_CARD_PROPS: Record<string, unknown> =
  Platform.OS === 'web' ? { dataSet: { card: 'true' } } : {};

export const WEB_INPUT_SHELL_PROPS: Record<string, unknown> =
  Platform.OS === 'web' ? { dataSet: { inputShell: 'true' } } : {};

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
  conteudo: 1180,
  formulario: 740,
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
