/**
 * @file app/_layout.tsx
 * @description Layout raiz: inicializa tema, preferências, sessão Supabase, rede offline e protege rotas.
 */

import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ConfirmDialog } from '../src/components/ConfirmDialog';
import { TelaErro } from '../src/components/ErrorBoundary';
import { LoadingOverlay } from '../src/components/LoadingOverlay';
import { Snackbar } from '../src/components/Snackbar';
import { ThemeTransitionOverlay } from '../src/components/ThemeTransitionOverlay';
import { useAuthStore } from '../src/store/useAuthStore';
import { useEstoqueStore } from '../src/store/useEstoqueStore';
import { usePreferenciasStore } from '../src/store/usePreferenciasStore';
import { useTheme, useThemeStore } from '../src/store/useThemeStore';

/** Error Boundary global do Expo Router. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return <TelaErro error={error} retry={retry} />;
}

export default function RootLayout() {
  const { session, inicializando, recuperandoSenha, inicializar } = useAuthStore();
  const inicializarTema = useThemeStore((s) => s.inicializar);
  const inicializarPreferencias = usePreferenciasStore((s) => s.inicializar);
  const iniciarMonitoramentoRede = useEstoqueStore((s) => s.iniciarMonitoramentoRede);
  const { cores, isDark } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    void inicializarTema();
    void inicializarPreferencias();
    const unsubAuth = inicializar();
    const unsubNet = iniciarMonitoramentoRede();
    return () => {
      unsubAuth();
      unsubNet();
    };
  }, [inicializar, inicializarTema, inicializarPreferencias, iniciarMonitoramentoRede]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.title = 'LootLedger — Comprou, registrou, lucrou.';

    if (!document.getElementById('gestorlucro-favicon-svg')) {
      const icon = document.createElement('link');
      icon.id = 'gestorlucro-favicon-svg';
      icon.rel = 'icon';
      icon.type = 'image/svg+xml';
      icon.href = '/favicon.svg';
      document.head.appendChild(icon);
    }

    if (!document.getElementById('lootledger-fonts')) {
      const font = document.createElement('link');
      font.id = 'lootledger-fonts';
      font.rel = 'stylesheet';
      font.href =
        'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700&display=swap';
      document.head.appendChild(font);
    }

    if (!document.getElementById('lootledger-base-css')) {
      const baseStyle = document.createElement('style');
      baseStyle.id = 'lootledger-base-css';
      baseStyle.textContent = `
        html, body, #root, input, textarea, button {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          font-weight: 500;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
        }
        input:focus,
        input:focus-visible,
        textarea:focus,
        textarea:focus-visible,
        select:focus,
        select:focus-visible {
          outline: none !important;
          outline-width: 0 !important;
          box-shadow: none !important;
        }
        [dir="auto"]:not([style*="font-family"]) {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        [role="button"], [role="radio"], [role="checkbox"], [role="menuitem"], button, a {
          cursor: pointer;
          transition: background-color 160ms cubic-bezier(0.22, 1, 0.36, 1),
            border-color 160ms cubic-bezier(0.22, 1, 0.36, 1),
            color 160ms cubic-bezier(0.22, 1, 0.36, 1),
            opacity 160ms cubic-bezier(0.22, 1, 0.36, 1),
            transform 120ms cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 180ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        @media (hover: hover) {
          [role="button"]:hover:not([aria-disabled="true"]),
          button:hover:not(:disabled) {
            filter: brightness(1.04);
          }
        }
        [role="button"]:active:not([aria-disabled="true"]),
        button:active:not(:disabled) {
          transform: scale(0.985);
        }
        [data-card="true"] {
          transition: border-color 180ms cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 180ms cubic-bezier(0.22, 1, 0.36, 1),
            transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        @media (hover: hover) {
          [data-card="true"]:hover {
            transform: translateY(-1px);
            border-color: rgba(59, 130, 246, 0.42) !important;
            box-shadow: 0 8px 22px rgba(9, 11, 16, 0.10), 0 2px 6px rgba(9, 11, 16, 0.05) !important;
          }
        }
        [data-input-shell="true"] {
          transition: border-color 150ms cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 150ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        [data-input-shell="true"]:focus-within {
          border-color: #3B82F6 !important;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.14) !important;
        }
        @media (prefers-reduced-motion: reduce) {
          [data-card="true"]:hover {
            transform: none !important;
          }
        }
        ::-webkit-scrollbar {
          width: 7px;
          height: 7px;
        }
        ::-webkit-scrollbar-track {
          background: transparent;
        }
        ::-webkit-scrollbar-thumb {
          background: rgba(148, 163, 184, 0.28);
          border-radius: 9999px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: rgba(148, 163, 184, 0.48);
        }
        @media (prefers-reduced-motion: reduce) {
          [role="button"]:active:not([aria-disabled="true"]),
          button:active:not(:disabled) {
            transform: none !important;
          }
        }
        @media (min-width: 1024px) {
          :root {
            --fs-hero: 2rem;
            --fs-title: 1.5rem;
            --fs-section: 1.125rem;
            --fs-body: 0.9375rem;
            --fs-small: 0.875rem;
            --fs-badge: 0.8125rem;
          }
          .valor {
            font-variant-numeric: tabular-nums;
          }
        }
      `;
      document.head.appendChild(baseStyle);
    }

    if (!document.getElementById('gestorlucro-view-transition-css')) {
      const style = document.createElement('style');
      style.id = 'gestorlucro-view-transition-css';
      style.textContent = `
        ::view-transition-group(root) {
          animation-duration: 0s;
        }
        ::view-transition-image-pair(root) {
          isolation: auto;
        }
        ::view-transition-old(root),
        ::view-transition-new(root) {
          animation: none;
          mix-blend-mode: normal;
        }
        ::view-transition-old(root) {
          z-index: 1;
        }
        ::view-transition-new(root) {
          z-index: 9999;
        }
      `;
      document.head.appendChild(style);
    }
  }, []);

  useEffect(() => {
    if (inicializando) return;
    const naTelaLogin = segments[0] === 'login';
    if (recuperandoSenha) {
      if (!naTelaLogin) router.replace('/login');
      return;
    }
    if (!session && !naTelaLogin) router.replace('/login');
    else if (session && naTelaLogin) router.replace('/');
  }, [session, inicializando, recuperandoSenha, segments, router]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {inicializando ? <LoadingOverlay mensagem="Carregando..." /> : <Slot />}
      <ThemeTransitionOverlay />
      <ConfirmDialog />
      <Snackbar />
    </GestureHandlerRootView>
  );
}
