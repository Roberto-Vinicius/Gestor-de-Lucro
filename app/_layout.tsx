/**
 * @file app/_layout.tsx
 * @description Layout raiz: inicializa a sessão Supabase e protege as rotas.
 */

import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { LoadingOverlay } from '../src/components/LoadingOverlay';
import { Snackbar } from '../src/components/Snackbar';
import { CORES } from '../src/constants';
import { useAuthStore } from '../src/store/useAuthStore';
import { TelaErro } from '../src/components/ErrorBoundary';

/** Error Boundary global do Expo Router. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return <TelaErro error={error} retry={retry} />;
}

export default function RootLayout() {
  const { session, inicializando, inicializar } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => inicializar(), [inicializar]);

  useEffect(() => {
    if (inicializando) return;
    const naTelaLogin = segments[0] === 'login';
    if (!session && !naTelaLogin) router.replace('/login');
    else if (session && naTelaLogin) router.replace('/');
  }, [session, inicializando, segments, router]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" backgroundColor={CORES.fundo} />
      {inicializando ? <LoadingOverlay mensagem="Carregando..." /> : <Slot />}
      <Snackbar />
    </GestureHandlerRootView>
  );
}
