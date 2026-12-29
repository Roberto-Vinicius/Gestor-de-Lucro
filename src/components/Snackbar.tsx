/**
 * @file components/Snackbar.tsx
 * @description Notificação flutuante sólida com alto contraste e animação limpa.
 */

import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text } from 'react-native';
import { ESPACAMENTO, LARGURA_MAXIMA, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';
import { useUIStore } from '../store/useUIStore';

export function Snackbar() {
  const { snackbarVisivel, snackbarMensagem, snackbarTipo } = useUIStore();
  const { cores } = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: snackbarVisivel ? 1 : 0,
        duration: snackbarVisivel ? 200 : 150,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(translateY, {
        toValue: snackbarVisivel ? 0 : 20,
        duration: snackbarVisivel ? 200 : 150,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [snackbarVisivel, opacity, translateY]);

  const corFundo =
    snackbarTipo === 'erro'
      ? cores.erroSuave
      : snackbarTipo === 'aviso'
        ? cores.avisoSuave
        : cores.sucessoSuave;

  const corBorda =
    snackbarTipo === 'erro'
      ? cores.erroBorda
      : snackbarTipo === 'aviso'
        ? cores.avisoBorda
        : cores.sucessoBorda;

  const corConteudo =
    snackbarTipo === 'erro'
      ? cores.erro
      : snackbarTipo === 'aviso'
        ? cores.aviso
        : cores.sucesso;

  const icone =
    snackbarTipo === 'erro'
      ? 'alert-circle'
      : snackbarTipo === 'aviso'
        ? 'warning'
        : 'checkmark-circle';

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <Animated.View
        style={[
          styles.container,
          { backgroundColor: corFundo, borderColor: corBorda },
        ]}
      >
        <Ionicons name={icone} size={18} color={corConteudo} />
        <Text style={[styles.texto, { color: corConteudo }]}>{snackbarMensagem}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: ESPACAMENTO.xl,
    left: ESPACAMENTO.md,
    right: ESPACAMENTO.md,
    alignItems: 'center',
    zIndex: 9999,
    pointerEvents: 'none',
  },
  container: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.formulario,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: ESPACAMENTO.md,
    paddingVertical: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  texto: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
});
