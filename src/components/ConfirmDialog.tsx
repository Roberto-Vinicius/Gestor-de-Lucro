/**
 * @file components/ConfirmDialog.tsx
 * @description Popup central animado de confirmação e aviso (substitui Alert/window.confirm).
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { ESPACAMENTO, estaInteragindo, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';
import { useUIStore, type DialogoEstado } from '../store/useUIStore';
import { AppIcon, type NomeIcone } from './AppIcon';

function iconeDoDialogo(dialogo: DialogoEstado): NomeIcone {
  if (dialogo.tipo === 'aviso') return 'information-circle-outline';
  const acao = dialogo.textoConfirmar.toLowerCase();
  if (acao.includes('excluir') || acao.includes('remover')) return 'trash-outline';
  if (acao.includes('estornar')) return 'return-up-back-outline';
  if (acao.includes('sair')) return 'log-out-outline';
  return 'alert-circle-outline';
}

export function ConfirmDialog() {
  const dialogo = useUIStore((s) => s.dialogo);
  const fecharDialogo = useUIStore((s) => s.fecharDialogo);
  const { cores } = useTheme();
  const reduzirMovimento = useReducedMotion();

  const visivel = dialogo !== null;
  const [montado, setMontado] = useState(visivel);
  const [snapshot, setSnapshot] = useState<DialogoEstado | null>(dialogo);
  const [executando, setExecutando] = useState(false);

  if (dialogo && dialogo !== snapshot) {
    setSnapshot(dialogo);
  }
  if (visivel && !montado) {
    setMontado(true);
  }

  const opacidadeFundo = useSharedValue(visivel ? 1 : 0);
  const escalaCard = useSharedValue(visivel ? 1 : 0.94);

  useEffect(() => {
    if (visivel) {
      if (reduzirMovimento) {
        opacidadeFundo.value = 1;
        escalaCard.value = 1;
        return;
      }
      opacidadeFundo.value = withTiming(1, {
        duration: 180,
        easing: Easing.out(Easing.quad),
      });
      escalaCard.value = withTiming(1, {
        duration: 210,
        easing: Easing.out(Easing.cubic),
      });
    } else if (montado) {
      if (reduzirMovimento) {
        opacidadeFundo.value = 0;
        escalaCard.value = 0.94;
        return;
      }
      opacidadeFundo.value = withTiming(0, {
        duration: 140,
        easing: Easing.in(Easing.quad),
      });
      escalaCard.value = withTiming(
        0.95,
        {
          duration: 140,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          if (finished) {
            runOnJS(setMontado)(false);
          }
        }
      );
    }
  }, [visivel, montado, reduzirMovimento, opacidadeFundo, escalaCard]);

  const estiloBackdrop = useAnimatedStyle(() => ({
    opacity: opacidadeFundo.value,
  }));

  const estiloCard = useAnimatedStyle(() => ({
    opacity: opacidadeFundo.value,
    transform: [{ scale: escalaCard.value }],
  }));

  const exibir = visivel || (montado && !reduzirMovimento);
  if (!exibir || !snapshot) return null;

  const ehDestrutivo = Boolean(snapshot.destrutivo);

  const handleFechar = () => {
    if (executando) return;
    fecharDialogo();
  };

  const handleConfirmar = async () => {
    if (executando) return;
    const acao = snapshot.onConfirm;
    if (!acao) {
      fecharDialogo();
      return;
    }

    try {
      setExecutando(true);
      await acao();
    } finally {
      setExecutando(false);
      fecharDialogo();
    }
  };

  return (
    <Modal
      visible={exibir}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleFechar}
    >
      <View style={styles.root}>
        <Animated.View
          style={[styles.backdrop, { backgroundColor: cores.overlay }, estiloBackdrop]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleFechar}
            disabled={executando}
            accessibilityRole="button"
            accessibilityLabel="Fechar popup"
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.card,
            { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            estiloCard,
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.headerRow}>
            <View
              style={[
                styles.iconeBox,
                {
                  backgroundColor: ehDestrutivo
                    ? cores.erroSuave
                    : snapshot.tipo === 'aviso'
                      ? cores.avisoSuave
                      : cores.primariaSuave,
                  borderColor: ehDestrutivo
                    ? cores.erroBorda
                    : snapshot.tipo === 'aviso'
                      ? cores.avisoBorda
                      : cores.primariaBorda,
                },
              ]}
            >
              <AppIcon
                name={iconeDoDialogo(snapshot)}
                size={20}
                color={
                  ehDestrutivo
                    ? cores.erro
                    : snapshot.tipo === 'aviso'
                      ? cores.aviso
                      : cores.primaria
                }
              />
            </View>

            <View style={styles.textos}>
              <Text style={[styles.titulo, { color: cores.texto }]}>
                {snapshot.titulo}
              </Text>
              <Text style={[styles.mensagem, { color: cores.textoSecundario }]}>
                {snapshot.mensagem}
              </Text>
            </View>
          </View>

          <View style={styles.acoesRow}>
            {snapshot.tipo === 'confirmar' && (
              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.btnSecundario,
                    {
                      backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                      borderColor: ativo ? cores.primaria : cores.bordaForte,
                      opacity: executando ? 0.6 : 1,
                    },
                  ];
                }}
                onPress={handleFechar}
                disabled={executando}
                accessibilityRole="button"
              >
                <Text style={[styles.btnSecundarioTexto, { color: cores.texto }]}>
                  {snapshot.textoCancelar ?? 'Cancelar'}
                </Text>
              </Pressable>
            )}

            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.btnPrimario,
                  {
                    backgroundColor: ehDestrutivo
                      ? ativo
                        ? cores.erroBorda
                        : cores.erro
                      : ativo
                        ? cores.primariaEscura
                        : cores.primaria,
                    opacity: executando ? 0.75 : 1,
                  },
                ];
              }}
              onPress={() => void handleConfirmar()}
              disabled={executando}
              accessibilityRole="button"
            >
              {executando ? (
                <ActivityIndicator size="small" color={cores.textoSobrePrimaria} />
              ) : (
                <Text style={[styles.btnPrimarioTexto, { color: cores.textoSobrePrimaria }]}>
                  {snapshot.textoConfirmar}
                </Text>
              )}
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ESPACAMENTO.lg,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.lg,
    gap: ESPACAMENTO.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  iconeBox: {
    width: 40,
    height: 40,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textos: {
    flex: 1,
    gap: 6,
  },
  titulo: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  mensagem: {
    fontSize: 14,
    lineHeight: 20,
  },
  acoesRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  btnSecundario: {
    flex: 1,
    minHeight: 44,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnSecundarioTexto: {
    fontSize: 14,
    fontWeight: '600',
  },
  btnPrimario: {
    flex: 1,
    minHeight: 44,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnPrimarioTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
});
