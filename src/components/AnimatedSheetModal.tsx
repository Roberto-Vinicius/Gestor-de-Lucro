/**
 * @file components/AnimatedSheetModal.tsx
 * @description Gaveta inferior (bottom sheet) com fade independente do fundo e deslizamento suave.
 */

import React, { useEffect, useState, type PropsWithChildren } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { LARGURA_MAXIMA, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';

interface Props extends PropsWithChildren {
  visible: boolean;
  onClose: () => void;
  sheetStyle?: StyleProp<ViewStyle>;
}

export function AnimatedSheetModal({ visible, onClose, sheetStyle, children }: Props) {
  const { cores } = useTheme();
  const reduzirMovimento = useReducedMotion();
  const [montado, setMontado] = useState(visible);

  if (visible && !montado) {
    setMontado(true);
  }

  const opacidadeFundo = useSharedValue(visible ? 1 : 0);
  const translateY = useSharedValue(visible ? 0 : 360);

  useEffect(() => {
    if (visible) {
      if (reduzirMovimento) {
        opacidadeFundo.value = 1;
        translateY.value = 0;
        return;
      }
      opacidadeFundo.value = withTiming(1, {
        duration: 200,
        easing: Easing.out(Easing.quad),
      });
      translateY.value = withTiming(0, {
        duration: 260,
        easing: Easing.out(Easing.cubic),
      });
    } else if (montado) {
      if (reduzirMovimento) {
        opacidadeFundo.value = 0;
        translateY.value = 360;
        return;
      }
      opacidadeFundo.value = withTiming(0, {
        duration: 160,
        easing: Easing.in(Easing.quad),
      });
      translateY.value = withTiming(
        360,
        {
          duration: 180,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          if (finished) {
            runOnJS(setMontado)(false);
          }
        }
      );
    }
  }, [visible, montado, reduzirMovimento, opacidadeFundo, translateY]);

  const estiloBackdrop = useAnimatedStyle(() => ({
    opacity: opacidadeFundo.value,
  }));

  const estiloSheet = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const exibir = visible || (montado && !reduzirMovimento);
  if (!exibir) return null;

  return (
    <Modal
      visible={exibir}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Animated.View
          style={[styles.backdrop, { backgroundColor: cores.overlay }, estiloBackdrop]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar painel"
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            { backgroundColor: cores.fundoSecundario, borderColor: cores.borda },
            sheetStyle,
            estiloSheet,
          ]}
        >
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: cores.bordaForte }]} />
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.formulario,
    alignSelf: 'center',
    borderTopLeftRadius: RAIO.xl,
    borderTopRightRadius: RAIO.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: '86%',
    overflow: 'hidden',
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: RAIO.full,
  },
});
