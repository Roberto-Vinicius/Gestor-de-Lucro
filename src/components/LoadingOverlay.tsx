/**
 * @file components/LoadingOverlay.tsx
 * @description Indicador de carregamento em tela cheia adaptado ao tema atual.
 */

import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../store/useThemeStore';

interface Props {
  mensagem?: string;
}

export function LoadingOverlay({ mensagem = 'Carregando...' }: Props) {
  const { cores } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: cores.fundo }]}>
      <ActivityIndicator size="large" color={cores.primaria} />
      <Text style={[styles.texto, { color: cores.textoSecundario }]}>{mensagem}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
  },
  texto: {
    fontSize: 14,
    fontWeight: '500',
  },
});
