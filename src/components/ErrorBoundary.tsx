/**
 * @file ErrorBoundary.tsx
 * @description Tela de fallback sólida para erros de renderização.
 */

import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ESPACAMENTO, LARGURA_MAXIMA, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';

export function TelaErro({ error, retry }: { error: Error; retry: () => void }) {
  const { cores } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: cores.fundo }]}>
      <View
        style={[
          styles.card,
          { backgroundColor: cores.fundoCard, borderColor: cores.borda },
        ]}
      >
        <View
          style={[
            styles.iconBox,
            { backgroundColor: cores.erroSuave, borderColor: cores.erroBorda },
          ]}
        >
          <Ionicons name="alert-circle-outline" size={28} color={cores.erro} />
        </View>
        <Text style={[styles.titulo, { color: cores.texto }]}>Algo deu errado</Text>
        <Text style={[styles.msg, { color: cores.textoSecundario }]}>
          {error.message || 'Ocorreu um erro inesperado ao carregar esta tela.'}
        </Text>
        <Pressable
          style={({ pressed }) => [
            styles.btn,
            { backgroundColor: pressed ? cores.primariaEscura : cores.primaria },
          ]}
          onPress={retry}
          accessibilityRole="button"
        >
          <Ionicons name="refresh" size={17} color={cores.textoSobrePrimaria} />
          <Text style={[styles.btnTexto, { color: cores.textoSobrePrimaria }]}>
            Tentar novamente
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ESPACAMENTO.lg,
  },
  card: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.login,
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.xl,
    alignItems: 'center',
    gap: ESPACAMENTO.md,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: { fontSize: 19, fontWeight: '700', textAlign: 'center' },
  msg: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: RAIO.md,
    paddingHorizontal: ESPACAMENTO.lg,
    marginTop: ESPACAMENTO.xs,
  },
  btnTexto: { fontWeight: '700', fontSize: 14 },
});
