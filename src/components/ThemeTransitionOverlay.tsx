/**
 * @file components/ThemeTransitionOverlay.tsx
 * @description Onda circular leve (base compacta escalada na GPU) originada no botão de tema.
 * Usada no Android/iOS e como fallback em navegadores sem View Transitions API.
 */

import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useThemeStore } from '../store/useThemeStore';

const DIAMETRO_BASE = 240;
const RAIO_BASE = DIAMETRO_BASE / 2;

export function ThemeTransitionOverlay() {
  const transicao = useThemeStore((s) => s.transicaoAtiva);
  const limparTransicao = useThemeStore((s) => s.limparTransicao);
  const { width, height } = useWindowDimensions();

  const escala = useSharedValue(0);
  const opacidade = useSharedValue(0);

  useEffect(() => {
    if (!transicao) return;

    const raioMax = Math.ceil(
      Math.hypot(
        Math.max(transicao.x, width - transicao.x),
        Math.max(transicao.y, height - transicao.y)
      )
    );
    const escalaAlvo = Math.max(1, (raioMax * 2) / DIAMETRO_BASE);

    escala.value = 0;
    opacidade.value = 0.96;

    escala.value = withTiming(escalaAlvo, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    });

    const idAtual = transicao.id;
    opacidade.value = withDelay(
      195,
      withTiming(
        0,
        {
          duration: 190,
          easing: Easing.out(Easing.quad),
        },
        (finished) => {
          if (finished) {
            runOnJS(limparTransicao)(idAtual);
          }
        }
      )
    );
  }, [transicao, width, height, escala, opacidade, limparTransicao]);

  const estiloCirculo = useAnimatedStyle(() => ({
    opacity: opacidade.value,
    transform: [{ scale: escala.value }],
  }));

  if (!transicao) return null;

  return (
    <View style={styles.overlay}>
      <Animated.View
        style={[
          styles.circulo,
          {
            left: transicao.x - RAIO_BASE,
            top: transicao.y - RAIO_BASE,
            backgroundColor: transicao.corAlvo,
          },
          estiloCirculo,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    zIndex: 9998,
    pointerEvents: 'none',
  },
  circulo: {
    position: 'absolute',
    width: DIAMETRO_BASE,
    height: DIAMETRO_BASE,
    borderRadius: RAIO_BASE,
  },
});
