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
      opacidade.set(1);
      deslocamentoY.set(0);
      return;
    }

    opacidade.set(0);
    deslocamentoY.set(6);

    const curva = Easing.bezier(0.22, 1, 0.36, 1);
    opacidade.set(
      withTiming(1, {
        duration: 180,
        easing: curva,
      })
    );
    deslocamentoY.set(
      withTiming(0, {
        duration: 200,
        easing: curva,
      })
    );
  }, [focoSeq, reduzirMovimento, opacidade, deslocamentoY]);

  const animatedStyle = useAnimatedStyle(() => ({
    flex: 1,
    opacity: opacidade.value,
    transform: [{ translateY: deslocamentoY.value }],
  }));

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}
