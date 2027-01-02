/**
 * @file components/ScreenTransition.tsx
 * @description Transição única e contida de entrada (curva unslop cubic-bezier(0.22, 1, 0.36, 1)).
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

const CURVA = Easing.bezier(0.22, 1, 0.36, 1);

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

    opacidade.set(withTiming(1, { duration: 180, easing: CURVA }));
    deslocamentoY.set(withTiming(0, { duration: 220, easing: CURVA }));
  }, [focoSeq, reduzirMovimento, opacidade, deslocamentoY]);

  const animatedStyle = useAnimatedStyle(() => ({
    flex: 1,
    opacity: opacidade.value,
    transform: [{ translateY: deslocamentoY.value }],
  }));

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}
