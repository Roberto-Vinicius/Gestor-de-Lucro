/**
 * @file constants/index.ts
 * @description Sistema visual LootLedger (direção unslop): rampa Graphite neutra,
 * hairlines 8%, Geist + Geist Mono tabular, escala estrita de 4px e botão primário off-white/ink.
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
  // Superfícies neutras da rampa Graphite
  fundo: string;
  fundoSecundario: string;
  fundoCard: string;
  fundoSutil: string;
  fundoPressionado: string;
  fundoInput: string;
  overlay: string;

  // Ação primária silenciosa (off-white no escuro, ink no claro)
  acaoPrimaria: string;
  acaoPrimariaHover: string;
  textoSobreAcaoPrimaria: string;

  // Acento único da marca (usado com parcimônia: seleção, preço anunciado, mês ativo)
  primaria: string;
  primariaClara: string;
  primariaEscura: string;
  primariaSuave: string;
  primariaBorda: string;
  primariaTexto: string;
  textoSobrePrimaria: string;

  // Semânticas temperadas na rampa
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

  // 3 papéis de texto + hairlines a 8% / 14%
  texto: string;
  textoSecundario: string;
  textoTerciario: string;
  borda: string;
  bordaForte: string;
  divisor: string;
}

/** Rampa Graphite — Claro (papel neutro fosco, sombras suaves e hairlines 8%) */
export const CORES_CLARO: TemaCores = {
  fundo: '#FAFAFA',
  fundoSecundario: '#FFFFFF',
  fundoCard: '#FFFFFF',
  fundoSutil: '#F4F4F5',
  fundoPressionado: '#E4E4E7',
  fundoInput: '#FFFFFF',
  overlay: 'rgba(15, 15, 16, 0.48)',

  acaoPrimaria: '#171717',
  acaoPrimariaHover: '#2E2E30',
  textoSobreAcaoPrimaria: '#FFFFFF',

  primaria: '#2563EB',
  primariaClara: '#3B82F6',
  primariaEscura: '#1D4ED8',
  primariaSuave: 'rgba(37, 99, 235, 0.08)',
  primariaBorda: 'rgba(37, 99, 235, 0.24)',
  primariaTexto: '#1D4ED8',
  textoSobrePrimaria: '#FFFFFF',

  sucesso: '#16A34A',
  sucessoSuave: 'rgba(22, 163, 74, 0.08)',
  sucessoBorda: 'rgba(22, 163, 74, 0.24)',
  aviso: '#B45309',
  avisoSuave: 'rgba(217, 119, 6, 0.09)',
  avisoBorda: 'rgba(217, 119, 6, 0.26)',
  estoque: '#525252',
  estoqueSuave: '#F4F4F5',
  estoqueBorda: 'rgba(23, 23, 23, 0.12)',
  erro: '#DC2626',
  erroSuave: 'rgba(220, 38, 38, 0.08)',
  erroBorda: 'rgba(220, 38, 38, 0.24)',

  texto: '#171717',
  textoSecundario: '#525252',
  textoTerciario: '#737373',
  borda: 'rgba(23, 23, 23, 0.08)',
  bordaForte: 'rgba(23, 23, 23, 0.14)',
  divisor: 'rgba(23, 23, 23, 0.07)',
};

/** Rampa Graphite — Claro Desktop */
export const CORES_CLARO_DESKTOP: TemaCores = {
  ...CORES_CLARO,
};

/** Rampa Graphite — Escuro (profundidade por degraus de superfície + hairlines 8%) */
export const CORES_ESCURO: TemaCores = {
  fundo: '#141415',
  fundoSecundario: '#0F0F10',
  fundoCard: '#19191B',
  fundoSutil: '#232325',
  fundoPressionado: '#2C2C2F',
  fundoInput: '#161618',
  overlay: 'rgba(0, 0, 0, 0.68)',

  acaoPrimaria: '#EDEDED',
  acaoPrimariaHover: '#FFFFFF',
  textoSobreAcaoPrimaria: '#141415',

  primaria: '#3B82F6',
  primariaClara: '#60A5FA',
  primariaEscura: '#2563EB',
  primariaSuave: 'rgba(59, 130, 246, 0.12)',
  primariaBorda: 'rgba(59, 130, 246, 0.28)',
  primariaTexto: '#93C5FD',
  textoSobrePrimaria: '#FFFFFF',

  sucesso: '#4CC38A',
  sucessoSuave: 'rgba(76, 195, 138, 0.10)',
  sucessoBorda: 'rgba(76, 195, 138, 0.24)',
  aviso: '#E5A83B',
  avisoSuave: 'rgba(229, 168, 59, 0.10)',
  avisoBorda: 'rgba(229, 168, 59, 0.26)',
  estoque: '#A1A1A6',
  estoqueSuave: '#232325',
  estoqueBorda: 'rgba(237, 237, 237, 0.10)',
  erro: '#E5484D',
  erroSuave: 'rgba(229, 72, 77, 0.10)',
  erroBorda: 'rgba(229, 72, 77, 0.26)',

  texto: '#EDEDED',
  textoSecundario: '#A1A1A6',
  textoTerciario: '#85858B',
  borda: 'rgba(237, 237, 237, 0.08)',
  bordaForte: 'rgba(237, 237, 237, 0.14)',
  divisor: 'rgba(237, 237, 237, 0.06)',
};

/** Fallback estático */
export const CORES = CORES_ESCURO;

/** Tipografia: Geist (interface) + Geist Mono (números, datas e metadados tabulares) */
export const FONTES = {
  sans: Platform.select({
    web: "'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    default: undefined,
  }),
  mono: Platform.select({
    web: "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    default: undefined,
  }),
} as const;

/** Sombra neutra discreta (no escuro, profundidade vem de degrau de superfície + hairline) */
export const SOMBRA_CARD: ViewStyle =
  Platform.select<ViewStyle>({
    web: {
      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
    } as ViewStyle,
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }) ?? {};

/** Realce de borda superior sutil em controles ativos no modo escuro (sem brilho) */
export const REALCE_TOPO_ESCURO: ViewStyle =
  Platform.select<ViewStyle>({
    web: {
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
    } as ViewStyle,
    default: {},
  }) ?? {};

/** Atributos DOM leves (Web) para hover silencioso em cards e foco externo em inputs */
export const WEB_CARD_PROPS: Record<string, unknown> =
  Platform.OS === 'web' ? { dataSet: { card: 'true' } } : {};

export const WEB_INPUT_SHELL_PROPS: Record<string, unknown> =
  Platform.OS === 'web' ? { dataSet: { inputShell: 'true' } } : {};

/** Escala estrita de 4px */
export const ESPACAMENTO = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Raios aninhados: 4–6 tags, 8 controles/linhas, 12 cards, 16 painéis */
export const RAIO = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
} as const;

/** Proporções reais de app no desktop (até 1400px fluido) */
export const LARGURA_MAXIMA = {
  conteudo: 920,
  formulario: 640,
  login: 400,
} as const;

export const LARGURA_MAXIMA_DESKTOP = {
  conteudo: 1400,
  formulario: 760,
} as const;

/** Marca oficial */
export const MARCA = {
  nome: 'LootLedger',
  slogan: 'Comprou, registrou, lucrou',
  monograma: 'LL',
  versao: '1.2.0',
} as const;

/** Feature flags — altere para true quando quiser reativar o Assistente de IA */
export const RECURSOS = {
  assistenteIA: false,
} as const;
