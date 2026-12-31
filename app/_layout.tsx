/**
 * @file app/_layout.tsx
 * @description Layout raiz: inicializa tema, preferências, sessão Supabase, rede offline e protege rotas.
 */

import * as Font from 'expo-font';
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

// Na Web (Cloudflare Pages ignora pastas `node_modules/` em dist/assets), carrega Ionicons de /fonts/Ionicons.ttf
// sincronamente no topo do módulo antes de qualquer <Ionicons /> disparar o asset dentro de node_modules.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  void Font.loadAsync({ ionicons: '/fonts/Ionicons.ttf' }).catch(() => {});
}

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
        'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
      document.head.appendChild(font);
    }

    if (!document.getElementById('lootledger-base-css')) {
      const baseStyle = document.createElement('style');
      baseStyle.id = 'lootledger-base-css';
      baseStyle.textContent = `
        html, body, #root, input, textarea, button {
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        [dir="auto"]:not([style*="font-family"]) {
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        [role="button"], button, a {
          cursor: pointer;
          transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease, opacity 150ms ease, transform 150ms ease;
        }
        @media (hover: hover) {
          [role="button"]:hover, button:hover {
            filter: brightness(0.97);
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
