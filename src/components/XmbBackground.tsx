/**
 * @file components/XmbBackground.tsx
 * @description Versão nativa (Android/iOS) do fundo PS3 XMB azul em movimento suave com Reanimated:
 * base azul celeste → cobalto, faixas translúcidas de seda em arco diagonal e brilhos cintilantes.
 */

import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../store/useThemeStore';

interface PontoBrilhoNativo {
  xPct: number;
  yPct: number;
  tamanho: number;
  grupo: 1 | 2;
}

const BRILHOS_NATIVOS: PontoBrilhoNativo[] = [
  { xPct: 0.10, yPct: 0.56, tamanho: 3, grupo: 1 },
  { xPct: 0.18, yPct: 0.51, tamanho: 5, grupo: 2 },
  { xPct: 0.25, yPct: 0.47, tamanho: 2.5, grupo: 1 },
  { xPct: 0.33, yPct: 0.43, tamanho: 4.5, grupo: 2 },
  { xPct: 0.41, yPct: 0.39, tamanho: 3, grupo: 1 },
  { xPct: 0.48, yPct: 0.44, tamanho: 5.5, grupo: 2 },
  { xPct: 0.56, yPct: 0.36, tamanho: 2.5, grupo: 1 },
  { xPct: 0.63, yPct: 0.41, tamanho: 4, grupo: 2 },
  { xPct: 0.71, yPct: 0.38, tamanho: 3, grupo: 1 },
  { xPct: 0.79, yPct: 0.43, tamanho: 5, grupo: 2 },
  { xPct: 0.86, yPct: 0.46, tamanho: 2.5, grupo: 1 },
  { xPct: 0.92, yPct: 0.49, tamanho: 4, grupo: 2 },
  { xPct: 0.28, yPct: 0.53, tamanho: 3.5, grupo: 2 },
  { xPct: 0.52, yPct: 0.48, tamanho: 3, grupo: 1 },
  { xPct: 0.68, yPct: 0.46, tamanho: 3.5, grupo: 1 },
  { xPct: 0.82, yPct: 0.51, tamanho: 3, grupo: 2 },
];

export function XmbBackground() {
  const { isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const reduzirMovimento = useReducedMotion();

  const fase1 = useSharedValue(0);
  const fase2 = useSharedValue(0);
  const fase3 = useSharedValue(0);
  const pisca1 = useSharedValue(0.35);
  const pisca2 = useSharedValue(0.85);

  useEffect(() => {
    if (reduzirMovimento) return;

    fase1.value = withRepeat(
      withTiming(1, { duration: 9200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    fase2.value = withRepeat(
      withTiming(1, { duration: 11800, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    fase3.value = withRepeat(
      withTiming(1, { duration: 7600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    pisca1.value = withRepeat(
      withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    pisca2.value = withRepeat(
      withTiming(0.25, { duration: 3100, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );

    return () => {
      cancelAnimation(fase1);
      cancelAnimation(fase2);
      cancelAnimation(fase3);
      cancelAnimation(pisca1);
      cancelAnimation(pisca2);
    };
  }, [fase1, fase2, fase3, pisca1, pisca2, reduzirMovimento]);

  const onda1Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: -width * 0.12 + fase1.value * width * 0.1 },
      { translateY: -18 + fase1.value * 36 },
      { rotate: `${-11 + fase1.value * 4}deg` },
    ],
  }));

  const onda2Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: width * 0.06 - fase2.value * width * 0.12 },
      { translateY: 20 - fase2.value * 40 },
      { rotate: `${-4 - fase2.value * 5}deg` },
    ],
  }));

  const onda3Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: -width * 0.06 + fase3.value * width * 0.09 },
      { translateY: -12 + fase3.value * 24 },
      { rotate: `${-8 + fase3.value * 6}deg` },
    ],
  }));

  const brilhoGrupo1Style = useAnimatedStyle(() => ({
    opacity: pisca1.value * (isDark ? 0.72 : 0.88),
    transform: [{ translateX: -6 + fase1.value * 14 }],
  }));

  const brilhoGrupo2Style = useAnimatedStyle(() => ({
    opacity: pisca2.value * (isDark ? 0.65 : 0.82),
    transform: [{ translateX: 8 - fase2.value * 14 }],
  }));

  const larguraFaixa = Math.max(width * 1.75, 680);

  return (
    <View
      style={[
        styles.camada,
        {
          backgroundColor: isDark ? '#091B42' : '#1E54AD',
          pointerEvents: 'none',
        },
      ]}
    >
      {/* Topo celeste suave (simula gradiente vertical celeste → cobalto) */}
      <View
        style={[
          styles.topoCeu,
          {
            height: height * 0.52,
            backgroundColor: isDark ? '#133F7F' : '#3DA8E6',
            opacity: isDark ? 0.65 : 0.78,
          },
        ]}
      />
      <View
        style={[
          styles.baseEscura,
          {
            height: height * 0.38,
            backgroundColor: isDark ? '#051029' : '#123182',
            opacity: 0.78,
          },
        ]}
      />

      {/* Véu de seda XMB 1 */}
      <Animated.View
        style={[
          styles.faixa,
          {
            width: larguraFaixa,
            height: height * 0.22,
            borderRadius: height * 0.2,
            top: height * 0.28,
            backgroundColor: isDark
              ? 'rgba(130, 204, 255, 0.16)'
              : 'rgba(205, 240, 255, 0.22)',
            borderTopColor: isDark
              ? 'rgba(196, 234, 255, 0.42)'
              : 'rgba(240, 250, 255, 0.58)',
            borderBottomColor: isDark
              ? 'rgba(130, 204, 255, 0.18)'
              : 'rgba(215, 242, 255, 0.26)',
          },
          onda1Style,
        ]}
      />

      {/* Véu de seda XMB 2 */}
      <Animated.View
        style={[
          styles.faixa,
          {
            width: larguraFaixa,
            height: height * 0.18,
            borderRadius: height * 0.18,
            top: height * 0.38,
            backgroundColor: isDark
              ? 'rgba(165, 222, 255, 0.14)'
              : 'rgba(220, 245, 255, 0.20)',
            borderTopColor: isDark
              ? 'rgba(220, 244, 255, 0.48)'
              : 'rgba(255, 255, 255, 0.65)',
            borderBottomColor: isDark
              ? 'rgba(165, 222, 255, 0.16)'
              : 'rgba(220, 245, 255, 0.24)',
          },
          onda2Style,
        ]}
      />

      {/* Filamento de destaque XMB 3 */}
      <Animated.View
        style={[
          styles.faixa,
          {
            width: larguraFaixa,
            height: height * 0.12,
            borderRadius: height * 0.14,
            top: height * 0.44,
            backgroundColor: isDark
              ? 'rgba(196, 234, 255, 0.10)'
              : 'rgba(235, 249, 255, 0.16)',
            borderTopColor: isDark
              ? 'rgba(235, 249, 255, 0.45)'
              : 'rgba(255, 255, 255, 0.62)',
            borderBottomColor: 'transparent',
          },
          onda3Style,
        ]}
      />

      {/* Brilhos cintilantes PS3 acompanhando as ondas */}
      <Animated.View style={[styles.camadaBrilhos, brilhoGrupo1Style]}>
        {BRILHOS_NATIVOS.filter((b) => b.grupo === 1).map((b, idx) => (
          <View
            key={`g1-${idx}`}
            style={[
              styles.pontoBrilho,
              {
                left: width * b.xPct,
                top: height * b.yPct,
                width: b.tamanho,
                height: b.tamanho,
                borderRadius: b.tamanho / 2,
              },
            ]}
          />
        ))}
      </Animated.View>

      <Animated.View style={[styles.camadaBrilhos, brilhoGrupo2Style]}>
        {BRILHOS_NATIVOS.filter((b) => b.grupo === 2).map((b, idx) => (
          <View
            key={`g2-${idx}`}
            style={[
              styles.pontoBrilho,
              {
                left: width * b.xPct,
                top: height * b.yPct,
                width: b.tamanho,
                height: b.tamanho,
                borderRadius: b.tamanho / 2,
                backgroundColor: 'rgba(224, 244, 255, 0.72)',
              },
            ]}
          />
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  camada: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    alignItems: 'center',
  },
  topoCeu: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  baseEscura: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  faixa: {
    position: 'absolute',
    borderTopWidth: 1.5,
    borderBottomWidth: 1,
  },
  camadaBrilhos: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  pontoBrilho: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
  },
});
