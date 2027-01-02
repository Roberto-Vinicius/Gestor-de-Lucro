/**
 * @file components/ReorderableList.tsx
 * @description Lista reordenável (Drag-to-Reorder) multiplataforma (Android, iOS e Web)
 * com suporte a 1 coluna (mobile) e 2 colunas (desktop), deslocamento em tempo real com mola
 * (Reanimated 4) e alça dedicada de arraste sem conflito com scroll ou clique nos cards.
 */

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';
import { AppIcon } from './AppIcon';

export interface SlotRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ReorderableItemRenderParams<T> {
  item: T;
  index: number;
  dragHandle: React.ReactNode;
}

export interface ReorderableListProps<T> {
  data: T[];
  keyExtractor: (item: T) => string;
  renderItem: (params: ReorderableItemRenderParams<T>) => React.ReactNode;
  onReorder: (fromIndex: number, toIndex: number) => void;
  /** Número de colunas: 1 no mobile, 2 no desktop */
  numColumns?: number;
  /** Espaço entre itens */
  gap?: number;
  /** Notifica o início/fim do arraste (útil para pausar o ScrollView pai no mobile) */
  onDragStateChange?: (dragging: boolean) => void;
  /** Desativa a alça quando houver menos de 2 itens ou quando desejado */
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SPRING_CONFIG = {
  damping: 22,
  stiffness: 260,
  mass: 0.7,
};

function calcularIndiceAlvo(
  rects: SlotRect[],
  from: number,
  dx: number,
  dy: number,
  numColumns: number
): number {
  'worklet';
  const n = rects.length;
  if (n <= 1 || from < 0 || from >= n) return from;
  const orig = rects[from];
  if (!orig || orig.height <= 0) return from;

  const cx = orig.x + orig.width / 2 + dx;
  const cy = orig.y + orig.height / 2 + dy;

  if (numColumns <= 1) {
    const primeiro = rects[0];
    const ultimo = rects[n - 1];
    if (primeiro && cy <= primeiro.y + primeiro.height / 2) return 0;
    if (ultimo && cy >= ultimo.y + ultimo.height / 2) return n - 1;

    let melhorIdx = from;
    let melhorDist = Number.POSITIVE_INFINITY;
    for (let k = 0; k < n; k++) {
      const r = rects[k];
      if (!r || r.height <= 0) continue;
      const dist = Math.abs(cy - (r.y + r.height / 2));
      if (dist < melhorDist) {
        melhorDist = dist;
        melhorIdx = k;
      }
    }
    return melhorIdx;
  }

  let melhorIdx = from;
  let melhorDistSq = Number.POSITIVE_INFINITY;
  for (let k = 0; k < n; k++) {
    const r = rects[k];
    if (!r || r.height <= 0) continue;
    const rx = r.x + r.width / 2;
    const ry = r.y + r.height / 2;
    const distSq = (cx - rx) * (cx - rx) + (cy - ry) * (cy - ry);
    if (distSq < melhorDistSq) {
      melhorDistSq = distSq;
      melhorIdx = k;
    }
  }
  return melhorIdx;
}

interface HandleProps {
  index: number;
  numColumns: number;
  disabled: boolean;
  reduzirMovimento: boolean;
  activeIndex: SharedValue<number>;
  hoverIndex: SharedValue<number>;
  dragX: SharedValue<number>;
  dragY: SharedValue<number>;
  isSettling: SharedValue<boolean>;
  layouts: SharedValue<SlotRect[]>;
  onDragStart: () => void;
  onDragCommit: (from: number, to: number) => void;
}

function DragHandle({
  index,
  numColumns,
  disabled,
  reduzirMovimento,
  activeIndex,
  hoverIndex,
  dragX,
  dragY,
  isSettling,
  layouts,
  onDragStart,
  onDragCommit,
}: HandleProps) {
  const { cores } = useTheme();
  const webNodeRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const cleanupWebRef = useRef<(() => void) | null>(null);

  // Limpa listeners de drag na Web caso o componente desmonte durante um arraste
  useEffect(() => {
    return () => {
      cleanupWebRef.current?.();
      cleanupWebRef.current = null;
    };
  }, []);

  // Drag via Pointer Events na Web (mouse + touch sem seleção de texto)
  useEffect(() => {
    if (Platform.OS !== 'web' || disabled) return;
    const node = webNodeRef.current as unknown as HTMLElement | null;
    if (!node || typeof node.addEventListener !== 'function') return;

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      if (activeIndex.value !== -1) return;

      ev.preventDefault();
      ev.stopPropagation();

      const startX = ev.clientX;
      const startY = ev.clientY;

      activeIndex.set(index);
      hoverIndex.set(index);
      dragX.set(0);
      dragY.set(0);
      isSettling.set(false);
      onDragStart();

      const prevCursor = document.body.style.cursor;
      const prevUserSelect = document.body.style.userSelect;
      document.body.style.cursor = 'grabbing';
      document.body.style.userSelect = 'none';

      let finalizado = false;

      const onPointerMove = (moveEv: PointerEvent) => {
        if (finalizado) return;
        moveEv.preventDefault();
        const dx = numColumns > 1 ? moveEv.clientX - startX : 0;
        const dy = moveEv.clientY - startY;
        dragX.set(dx);
        dragY.set(dy);
        const next = calcularIndiceAlvo(layouts.value, index, dx, dy, numColumns);
        if (next !== hoverIndex.value) {
          hoverIndex.set(next);
        }
      };

      const encerrar = () => {
        if (finalizado) return;
        finalizado = true;
        cleanup();

        const from = activeIndex.value;
        const to = hoverIndex.value;
        if (from === -1) {
          onDragCommit(-1, -1);
          return;
        }

        const rects = layouts.value;
        const orig = rects[from];
        const dest = rects[to];
        const targetX = orig && dest && numColumns > 1 ? dest.x - orig.x : 0;
        const targetY = orig && dest ? dest.y - orig.y : 0;

        isSettling.set(true);
        if (reduzirMovimento) {
          dragX.set(targetX);
          dragY.set(targetY);
          onDragCommit(from, to);
          return;
        }

        const dur = 140;
        dragX.set(
          withTiming(targetX, {
            duration: dur,
            easing: Easing.bezier(0.33, 1, 0.68, 1),
          })
        );
        dragY.set(
          withTiming(
            targetY,
            {
              duration: dur,
              easing: Easing.bezier(0.33, 1, 0.68, 1),
            },
            () => {
              runOnJS(onDragCommit)(from, to);
            }
          )
        );
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', encerrar);
        window.removeEventListener('pointercancel', encerrar);
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
        cleanupWebRef.current = null;
      };

      cleanupWebRef.current = cleanup;
      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', encerrar);
      window.addEventListener('pointercancel', encerrar);
    };

    node.addEventListener('pointerdown', onPointerDown);
    return () => {
      node.removeEventListener('pointerdown', onPointerDown);
    };
  }, [
    index,
    numColumns,
    disabled,
    reduzirMovimento,
    activeIndex,
    hoverIndex,
    dragX,
    dragY,
    isSettling,
    layouts,
    onDragStart,
    onDragCommit,
  ]);

  // Drag via Gesture Handler no Android / iOS (executa no UI thread)
  const panGesture = useMemo(() => {
    return Gesture.Pan()
      .enabled(Platform.OS !== 'web' && !disabled)
      .minDistance(2)
      .onStart(() => {
        'worklet';
        if (activeIndex.value !== -1) return;
        activeIndex.set(index);
        hoverIndex.set(index);
        dragX.set(0);
        dragY.set(0);
        isSettling.set(false);
        runOnJS(onDragStart)();
      })
      .onUpdate((e) => {
        'worklet';
        if (activeIndex.value !== index) return;
        const dx = numColumns > 1 ? e.translationX : 0;
        const dy = e.translationY;
        dragX.set(dx);
        dragY.set(dy);
        const next = calcularIndiceAlvo(layouts.value, index, dx, dy, numColumns);
        if (next !== hoverIndex.value) {
          hoverIndex.set(next);
        }
      })
      .onFinalize(() => {
        'worklet';
        if (activeIndex.value !== index) return;
        const from = activeIndex.value;
        const to = hoverIndex.value;
        const rects = layouts.value;
        const orig = rects[from];
        const dest = rects[to];
        const targetX = orig && dest && numColumns > 1 ? dest.x - orig.x : 0;
        const targetY = orig && dest ? dest.y - orig.y : 0;

        isSettling.set(true);
        if (reduzirMovimento) {
          dragX.set(targetX);
          dragY.set(targetY);
          runOnJS(onDragCommit)(from, to);
          return;
        }

        const dur = 140;
        dragX.set(
          withTiming(targetX, {
            duration: dur,
            easing: Easing.bezier(0.33, 1, 0.68, 1),
          })
        );
        dragY.set(
          withTiming(
            targetY,
            {
              duration: dur,
              easing: Easing.bezier(0.33, 1, 0.68, 1),
            },
            () => {
              runOnJS(onDragCommit)(from, to);
            }
          )
        );
      });
  }, [
    index,
    numColumns,
    disabled,
    reduzirMovimento,
    activeIndex,
    hoverIndex,
    dragX,
    dragY,
    isSettling,
    layouts,
    onDragStart,
    onDragCommit,
  ]);

  if (disabled) return null;

  const handleVisual = (
    <View
      ref={webNodeRef}
      style={[
        styles.dragHandle,
        { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
        Platform.OS === 'web'
          ? ({ cursor: 'grab', touchAction: 'none', userSelect: 'none' } as ViewStyle)
          : undefined,
      ]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Arrastar para reordenar item"
      accessibilityHint="Segure e arraste para mudar a posição na lista"
    >
      <AppIcon name="drag-handle" size={16} color={cores.textoTerciario} />
    </View>
  );

  if (Platform.OS === 'web') {
    return handleVisual;
  }

  return <GestureDetector gesture={panGesture}>{handleVisual}</GestureDetector>;
}

interface SlotProps<T> {
  item: T;
  index: number;
  numColumns: number;
  gap: number;
  disabled: boolean;
  reduzirMovimento: boolean;
  activeIndex: SharedValue<number>;
  hoverIndex: SharedValue<number>;
  dragX: SharedValue<number>;
  dragY: SharedValue<number>;
  isSettling: SharedValue<boolean>;
  layouts: SharedValue<SlotRect[]>;
  corDestaque: string;
  onMeasure: (index: number, rect: SlotRect) => void;
  onDragStart: () => void;
  onDragCommit: (from: number, to: number) => void;
  renderItem: (params: ReorderableItemRenderParams<T>) => React.ReactNode;
}

function ReorderableSlot<T>({
  item,
  index,
  numColumns,
  gap,
  disabled,
  reduzirMovimento,
  activeIndex,
  hoverIndex,
  dragX,
  dragY,
  isSettling,
  layouts,
  corDestaque,
  onMeasure,
  onDragStart,
  onDragCommit,
  renderItem,
}: SlotProps<T>) {
  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { x, y, width, height } = e.nativeEvent.layout;
      onMeasure(index, { x, y, width, height });
    },
    [index, onMeasure]
  );

  const animatedStyle = useAnimatedStyle(() => {
    const from = activeIndex.value;
    const hover = hoverIndex.value;
    const rects = layouts.value;

    if (from === -1) {
      return {
        transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }],
        zIndex: 0,
        opacity: 1,
      };
    }

    if (index === from) {
      const alvoEscala = isSettling.value || reduzirMovimento ? 1 : 1.02;
      return {
        transform: [
          { translateX: numColumns > 1 ? dragX.value : 0 },
          { translateY: dragY.value },
          { scale: reduzirMovimento ? alvoEscala : withSpring(alvoEscala, SPRING_CONFIG) },
        ],
        zIndex: 100,
        opacity: isSettling.value ? 1 : 0.96,
      };
    }

    let destino = index;
    if (from < hover && index > from && index <= hover) {
      destino = index - 1;
    } else if (from > hover && index >= hover && index < from) {
      destino = index + 1;
    }

    const atualRect = rects[index];
    const destRect = rects[destino];
    const dx = atualRect && destRect ? destRect.x - atualRect.x : 0;
    const dy = atualRect && destRect ? destRect.y - atualRect.y : 0;

    return {
      transform: [
        { translateX: reduzirMovimento ? dx : withSpring(dx, SPRING_CONFIG) },
        { translateY: reduzirMovimento ? dy : withSpring(dy, SPRING_CONFIG) },
        { scale: 1 },
      ],
      zIndex: 1,
      opacity: 1,
    };
  }, [index, numColumns, reduzirMovimento]);

  const highlightStyle = useAnimatedStyle(() => {
    const ativo = activeIndex.value === index && !isSettling.value;
    return {
      borderColor: ativo ? corDestaque : 'transparent',
      borderWidth: ativo ? 2 : 0,
      borderRadius: RAIO.md + 2,
      shadowOpacity: ativo ? 0.18 : 0,
      elevation: ativo ? 8 : 0,
    };
  }, [index, corDestaque]);

  const dragHandle = (
    <DragHandle
      index={index}
      numColumns={numColumns}
      disabled={disabled}
      reduzirMovimento={reduzirMovimento}
      activeIndex={activeIndex}
      hoverIndex={hoverIndex}
      dragX={dragX}
      dragY={dragY}
      isSettling={isSettling}
      layouts={layouts}
      onDragStart={onDragStart}
      onDragCommit={onDragCommit}
    />
  );

  return (
    <Animated.View
      onLayout={handleLayout}
      style={[
        numColumns > 1
          ? {
              width: '50%',
              paddingHorizontal: gap / 2,
              marginBottom: gap,
            }
          : {
              width: '100%',
              marginBottom: gap,
            },
        animatedStyle,
      ]}
    >
      <Animated.View style={[styles.highlightFrame, highlightStyle]}>
        {renderItem({ item, index, dragHandle })}
      </Animated.View>
    </Animated.View>
  );
}

export function ReorderableList<T>({
  data,
  keyExtractor,
  renderItem,
  onReorder,
  numColumns = 1,
  gap = 8,
  onDragStateChange,
  disabled = false,
  style,
}: ReorderableListProps<T>) {
  const { cores } = useTheme();
  const reduzirMovimento = useReducedMotion();

  const activeIndex = useSharedValue(-1);
  const hoverIndex = useSharedValue(-1);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const isSettling = useSharedValue(false);
  const layouts = useSharedValue<SlotRect[]>([]);

  const rectsRef = useRef<SlotRect[]>([]);
  const pendingResetRef = useRef(false);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const assinaturaOrdem = useMemo(
    () => data.map((it) => keyExtractor(it)).join('|'),
    [data, keyExtractor]
  );

  const resetarEstadoArraste = useCallback(() => {
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    pendingResetRef.current = false;
    activeIndex.set(-1);
    hoverIndex.set(-1);
    dragX.set(0);
    dragY.set(0);
    isSettling.set(false);
    onDragStateChange?.(false);
  }, [activeIndex, hoverIndex, dragX, dragY, isSettling, onDragStateChange]);

  // Após o React atualizar a nova ordem no DOM/nativo (antes do paint), zera offsets sem piscar
  useLayoutEffect(() => {
    if (pendingResetRef.current) {
      resetarEstadoArraste();
    }
    // Mantém array de medidas sincronizado com o tamanho atual da lista
    if (rectsRef.current.length > data.length) {
      rectsRef.current = rectsRef.current.slice(0, data.length);
      layouts.set([...rectsRef.current]);
    }
  }, [assinaturaOrdem, data.length, layouts, resetarEstadoArraste]);

  useEffect(() => {
    return () => {
      if (safetyTimerRef.current) {
        clearTimeout(safetyTimerRef.current);
      }
    };
  }, []);

  const handleMeasure = useCallback(
    (idx: number, rect: SlotRect) => {
      // Não sobrescreve medidas enquanto um arraste estiver em andamento
      if (activeIndex.value !== -1) return;
      rectsRef.current[idx] = rect;
      layouts.set([...rectsRef.current]);
    },
    [activeIndex, layouts]
  );

  const handleDragStart = useCallback(() => {
    onDragStateChange?.(true);
  }, [onDragStateChange]);

  const handleDragCommit = useCallback(
    (from: number, to: number) => {
      if (from < 0 || to < 0 || from === to || from >= data.length || to >= data.length) {
        resetarEstadoArraste();
        return;
      }

      pendingResetRef.current = true;
      onReorder(from, to);

      // Fallback caso o pai não mude a assinatura da lista
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = setTimeout(() => {
        if (pendingResetRef.current) {
          resetarEstadoArraste();
        }
      }, 90);
    },
    [data.length, onReorder, resetarEstadoArraste]
  );

  const desabilitado = disabled || data.length < 2;

  return (
    <View
      style={[
        styles.container,
        numColumns > 1 && {
          flexDirection: 'row',
          flexWrap: 'wrap',
          marginHorizontal: -(gap / 2),
        },
        style,
      ]}
    >
      {data.map((item, index) => (
        <ReorderableSlot
          key={keyExtractor(item)}
          item={item}
          index={index}
          numColumns={numColumns}
          gap={gap}
          disabled={desabilitado}
          reduzirMovimento={reduzirMovimento}
          activeIndex={activeIndex}
          hoverIndex={hoverIndex}
          dragX={dragX}
          dragY={dragY}
          isSettling={isSettling}
          layouts={layouts}
          corDestaque={cores.primaria}
          onMeasure={handleMeasure}
          onDragStart={handleDragStart}
          onDragCommit={handleDragCommit}
          renderItem={renderItem}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  highlightFrame: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
  },
  dragHandle: {
    width: 26,
    height: 36,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
