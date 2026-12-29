/**
 * @file ErrorBoundary.tsx
 * @description Tela de fallback para erros de renderização (usada pelo Expo Router).
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CORES, ESPACAMENTO, RAIO } from '../constants';

export function TelaErro({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>⚠️</Text>
      <Text style={styles.titulo}>Algo deu errado</Text>
      <Text style={styles.msg}>{error.message}</Text>
      <TouchableOpacity style={styles.btn} onPress={retry} accessibilityRole="button">
        <Text style={styles.btnTexto}>Tentar novamente</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CORES.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ESPACAMENTO.lg,
    gap: ESPACAMENTO.md,
  },
  emoji: { fontSize: 48 },
  titulo: { color: CORES.texto, fontSize: 20, fontWeight: '700' },
  msg: { color: CORES.textoSecundario, textAlign: 'center' },
  btn: {
    backgroundColor: CORES.primaria,
    borderRadius: RAIO.md,
    paddingVertical: ESPACAMENTO.md,
    paddingHorizontal: ESPACAMENTO.lg,
  },
  btnTexto: { color: CORES.texto, fontWeight: '700' },
});
