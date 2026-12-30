/**
 * @file components/ScreenTransition.tsx
 * @description Transição suave de entrada ao abrir ou alternar funcionalidades/telas do Drawer.
 */

import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export function ScreenTransition({ children }: PropsWithChildren) {
  const reduzirMovimento = useReducedMotion();
  const [focoSeq, setFocoSeq] = useState(0);
  const opacidade = useSharedValue(1);
  const deslocamentoY = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      setFocoSeq((n) => n + 1);
    }, [])
  );

  useEffect(() => {
    if (focoSeq === 0) return;

    if (reduzirMovimento) {
      opacidade.value = 1;
      deslocamentoY.value = 0;
      return;
    }

    opacidade.value = 0;
    deslocamentoY.value = 10;

    opacidade.value = withTiming(1, {
      duration: 210,
      easing: Easing.out(Easing.cubic),
    });
    deslocamentoY.value = withTiming(0, {
      duration: 230,
      easing: Easing.out(Easing.cubic),
    });
  }, [focoSeq, reduzirMovimento, opacidade, deslocamentoY]);

  const animatedStyle = useAnimatedStyle(() => ({
    flex: 1,
    opacity: opacidade.value,
    transform: [{ translateY: deslocamentoY.value }],
  }));

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}
