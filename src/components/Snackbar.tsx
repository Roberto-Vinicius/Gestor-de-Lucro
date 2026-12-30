/**
 * @file components/Snackbar.tsx
 * @description Toast flutuante de alto contraste no topo (nunca cobre botões inferiores, fecha no clique e desmonta ao sumir).
 */

import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ESPACAMENTO, FONTES, LARGURA_MAXIMA, RAIO, SOMBRA_CARD } from '../constants';
import { useTheme } from '../store/useThemeStore';
import { useUIStore } from '../store/useUIStore';

export function Snackbar() {
  const { snackbarVisivel, snackbarMensagem, snackbarTipo, esconderSnackbar } = useUIStore();
  const { cores } = useTheme();
  const insets = useSafeAreaInsets();
  const reduzirMovimento = useReducedMotion();

  const [montado, setMontado] = useState(snackbarVisivel);
  if (snackbarVisivel && !montado) {
    setMontado(true);
  }

  const opacity = useSharedValue(snackbarVisivel ? 1 : 0);
  const translateY = useSharedValue(snackbarVisivel ? 0 : -16);

  useEffect(() => {
    if (snackbarVisivel) {
      if (reduzirMovimento) {
        opacity.value = 1;
        translateY.value = 0;
        return;
      }
      opacity.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) });
      translateY.value = withTiming(0, { duration: 200, easing: Easing.out(Easing.cubic) });
    } else if (montado) {
      if (reduzirMovimento) {
        opacity.value = 0;
        translateY.value = -16;
        return;
      }
      opacity.value = withTiming(
        0,
        { duration: 150, easing: Easing.in(Easing.quad) },
        (finished) => {
          if (finished) runOnJS(setMontado)(false);
        }
      );
      translateY.value = withTiming(-14, { duration: 150, easing: Easing.in(Easing.quad) });
    }
  }, [snackbarVisivel, montado, reduzirMovimento, opacity, translateY]);

  const estiloAnimado = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const exibir = snackbarVisivel || (montado && !reduzirMovimento);
  if (!exibir || !snackbarMensagem) return null;

  const corAcento =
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
    <View style={[styles.wrapper, { top: Math.max(insets.top, 12) + 52 }]}>
      <Animated.View
        style={[
          styles.container,
          SOMBRA_CARD,
          {
            backgroundColor: cores.fundoCard,
            borderColor: corAcento,
          },
          estiloAnimado,
        ]}
      >
        <View style={[styles.faixa, { backgroundColor: corAcento }]} />
        <View style={styles.corpo}>
          <Ionicons name={icone} size={20} color={corAcento} />
          <Text style={[styles.texto, { color: cores.texto }]} numberOfLines={3}>
            {snackbarMensagem}
          </Text>
          <Pressable
            onPress={esconderSnackbar}
            hitSlop={10}
            style={styles.btnFechar}
            accessibilityRole="button"
            accessibilityLabel="Fechar aviso"
          >
            <Ionicons name="close" size={18} color={cores.textoSecundario} />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: ESPACAMENTO.md,
    right: ESPACAMENTO.md,
    alignItems: 'center',
    zIndex: 9999,
    pointerEvents: 'box-none',
  },
  container: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.formulario,
    flexDirection: 'row',
    borderRadius: RAIO.lg,
    borderWidth: 1,
    overflow: 'hidden',
    pointerEvents: 'auto',
  },
  faixa: {
    width: 4,
  },
  corpo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  texto: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: FONTES.sans,
    lineHeight: 18,
  },
  btnFechar: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
