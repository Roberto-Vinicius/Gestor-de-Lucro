/**
 * @file useThemeStore.ts
 * @description Gerenciamento de tema (Claro, Escuro e Automático) com transição circular
 * originada exatamente no botão pressionado (View Transitions API na Web + Reanimated no Nativo).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AccessibilityInfo,
  Appearance,
  Dimensions,
  Platform,
  useColorScheme,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { create } from 'zustand';
import { CORES_CLARO, CORES_CLARO_DESKTOP, CORES_ESCURO, type TemaCores } from '../constants';
import { flushSyncCompat } from '../utils/flushSync';

export type ModoTema = 'sistema' | 'claro' | 'escuro';
export type TemaEfetivo = 'claro' | 'escuro';

export interface OrigemTransicao {
  x: number;
  y: number;
}

export interface TransicaoTemaAtiva {
  id: number;
  x: number;
  y: number;
  corAlvo: string;
}

interface ViewTransitionHandle {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

const CHAVE_TEMA = '@gestorlucro/tema';
let seqTransicao = 0;
let viewTransitionAtiva: ViewTransitionHandle | null = null;
let timerTrocaNativa: ReturnType<typeof setTimeout> | null = null;

function resolverTemaEfetivo(modo: ModoTema, sistema?: 'light' | 'dark' | null): TemaEfetivo {
  if (modo === 'claro' || modo === 'escuro') return modo;
  const atual = sistema ?? Appearance.getColorScheme();
  return atual === 'light' ? 'claro' : 'escuro';
}

function aplicarTemaNoDocumentoWeb(efetivo: TemaEfetivo) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const corFundo = efetivo === 'escuro' ? CORES_ESCURO.fundo : CORES_CLARO.fundo;
  document.documentElement.style.colorScheme = efetivo === 'escuro' ? 'dark' : 'light';
  document.documentElement.style.backgroundColor = corFundo;
  if (document.body) {
    document.body.style.backgroundColor = corFundo;
  }
}

/** Extrai as coordenadas (x, y) centrais do botão tocado/clicado na tela. */
export function extrairOrigemEvento(e?: GestureResponderEvent): OrigemTransicao | undefined {
  if (!e) return undefined;

  // Na Web, prioriza o centro exato do botão (funciona para clique, toque e teclado)
  if (Platform.OS === 'web') {
    const alvo = e.currentTarget as unknown as {
      getBoundingClientRect?: () => { left: number; top: number; width: number; height: number };
    } | null;
    if (alvo && typeof alvo.getBoundingClientRect === 'function') {
      const rect = alvo.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
      }
    }
  }

  if (!e.nativeEvent) return undefined;
  const ne = e.nativeEvent as GestureResponderEvent['nativeEvent'] & {
    clientX?: number;
    clientY?: number;
  };
  const x =
    typeof ne.clientX === 'number' && Number.isFinite(ne.clientX) && ne.clientX > 0
      ? ne.clientX
      : typeof ne.pageX === 'number' && Number.isFinite(ne.pageX)
        ? ne.pageX
        : null;
  const y =
    typeof ne.clientY === 'number' && Number.isFinite(ne.clientY) && ne.clientY > 0
      ? ne.clientY
      : typeof ne.pageY === 'number' && Number.isFinite(ne.pageY)
        ? ne.pageY
        : null;

  if (x === null || y === null) return undefined;
  return { x, y };
}

interface ThemeState {
  modo: ModoTema;
  carregado: boolean;
  /** Usado pelo ThemeTransitionOverlay (Nativo ou navegador sem View Transitions) */
  transicaoAtiva: TransicaoTemaAtiva | null;
  inicializar: () => Promise<void>;
  definirModo: (modo: ModoTema, origem?: OrigemTransicao) => Promise<void>;
  limparTransicao: (id: number) => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  modo: 'claro',
  carregado: false,
  transicaoAtiva: null,

  inicializar: async () => {
    try {
      const salvo = await AsyncStorage.getItem(CHAVE_TEMA);
      if (salvo === 'claro' || salvo === 'escuro' || salvo === 'sistema') {
        aplicarTemaNoDocumentoWeb(resolverTemaEfetivo(salvo));
        set({ modo: salvo, carregado: true });
        return;
      }
    } catch {
      // Fallback silencioso para 'claro' (identidade padrão LootLedger)
    }
    aplicarTemaNoDocumentoWeb('claro');
    set({ modo: 'claro', carregado: true });
  },

  limparTransicao: (id) => {
    set((s) => (s.transicaoAtiva?.id === id ? { transicaoAtiva: null } : s));
  },

  definirModo: async (novoModo, origem) => {
    const modoAnterior = get().modo;
    const efetivoAtual = resolverTemaEfetivo(modoAnterior);
    const efetivoNovo = resolverTemaEfetivo(novoModo);

    const salvar = () => {
      AsyncStorage.setItem(CHAVE_TEMA, novoModo).catch(() => undefined);
    };

    // Sem mudança visual real (ex.: sistema já é escuro e clicou escuro)
    if (efetivoAtual === efetivoNovo) {
      set({ modo: novoModo });
      salvar();
      return;
    }

    // ─── Web: View Transitions API síncrona com flushSync (zero travamento) ──
    if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof window !== 'undefined') {
      const prefereReduzidoWeb =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefereReduzidoWeb) {
        aplicarTemaNoDocumentoWeb(efetivoNovo);
        set({ modo: novoModo });
        salvar();
        return;
      }

      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => ViewTransitionHandle;
      };

      const x = origem?.x ?? window.innerWidth - 36;
      const y = origem?.y ?? 28;

      if (typeof doc.startViewTransition === 'function') {
        // Cancela transição anterior se o usuário clicou rapidamente
        try {
          viewTransitionAtiva?.skipTransition?.();
        } catch {
          // Ignora erro ao pular transição já encerrada
        }

        let modoAplicado = false;
        try {
          const maxRadius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
          );

          const transition = doc.startViewTransition(() => {
            modoAplicado = true;
            aplicarTemaNoDocumentoWeb(efetivoNovo);
            flushSyncCompat(() => {
              set({ modo: novoModo });
            });
          });

          viewTransitionAtiva = transition;
          salvar();

          await transition.ready;

          const anim = document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${Math.ceil(maxRadius)}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 420,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );

          transition.finished
            .catch(() => undefined)
            .finally(() => {
              if (viewTransitionAtiva === transition) {
                viewTransitionAtiva = null;
              }
            });

          void anim;
          return;
        } catch {
          viewTransitionAtiva = null;
          // Se o tema já foi aplicado (ex.: clique rápido abortou a transição), não aciona fallback
          if (modoAplicado) return;
        }
      }
    }

    // ─── Nativo (Android/iOS) e fallback Web sem View Transitions ────────────
    const movimentoReduzido = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
    if (movimentoReduzido) {
      aplicarTemaNoDocumentoWeb(efetivoNovo);
      set({ modo: novoModo });
      salvar();
      return;
    }

    const { width } = Dimensions.get('window');
    const x = origem?.x ?? width - 36;
    const y = origem?.y ?? 28;

    if (timerTrocaNativa) {
      clearTimeout(timerTrocaNativa);
      timerTrocaNativa = null;
    }

    seqTransicao += 1;
    const id = seqTransicao;
    const corAlvo = efetivoNovo === 'escuro' ? CORES_ESCURO.fundo : CORES_CLARO.fundo;

    set({ transicaoAtiva: { id, x, y, corAlvo } });
    salvar();

    timerTrocaNativa = setTimeout(() => {
      timerTrocaNativa = null;
      aplicarTemaNoDocumentoWeb(efetivoNovo);
      set({ modo: novoModo });
    }, 175);
  },
}));

export interface ThemeContextValue {
  modo: ModoTema;
  temaEfetivo: TemaEfetivo;
  isDark: boolean;
  cores: TemaCores;
  definirModo: (modo: ModoTema, origem?: OrigemTransicao) => Promise<void>;
  alternarTema: (origem?: OrigemTransicao) => Promise<void>;
}

/** Hook principal de tema para telas e componentes. */
export function useTheme(): ThemeContextValue {
  const esquemaSistema = useColorScheme();
  const { width } = useWindowDimensions();
  const modo = useThemeStore((s) => s.modo);
  const definirModo = useThemeStore((s) => s.definirModo);

  const temaEfetivo: TemaEfetivo = resolverTemaEfetivo(modo, esquemaSistema);
  const isDark = temaEfetivo === 'escuro';
  const isDesktop = Platform.OS === 'web' && width >= 1024;
  const cores = isDark
    ? CORES_ESCURO
    : isDesktop
      ? CORES_CLARO_DESKTOP
      : CORES_CLARO;

  const alternarTema = (origem?: OrigemTransicao) =>
    definirModo(isDark ? 'claro' : 'escuro', origem);

  return { modo, temaEfetivo, isDark, cores, definirModo, alternarTema };
}
