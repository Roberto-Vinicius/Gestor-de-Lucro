/**
 * @file components/AnuncioComboDetalheModal.tsx
 * @description Preview / detalhes de um anúncio em lote (combo) com foto, resumo financeiro,
 * lista de itens incluídos e ações de venda, edição e remoção.
 */

import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ESPACAMENTO, estaInteragindo, FONTES, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';
import type { AnuncioCombo, Compra } from '../types';
import { formatarDataBr, formatarMoeda, formatarPorcentagem } from '../utils/format';
import { somarCustoCompras } from '../utils/lote';
import { calcularLucro } from '../utils/resumo';
import { AnimatedSheetModal } from './AnimatedSheetModal';
import { AppIcon } from './AppIcon';

interface Props {
  visible: boolean;
  anuncio: AnuncioCombo | null;
  itens: Compra[];
  onClose: () => void;
  onVenderCombo: (anuncio: AnuncioCombo, itens: Compra[]) => void;
  onEditar?: (anuncio: AnuncioCombo) => void;
  onRemover?: (anuncio: AnuncioCombo) => void;
}

export function AnuncioComboDetalheModal({
  visible,
  anuncio,
  itens,
  onClose,
  onVenderCombo,
  onEditar,
  onRemover,
}: Props) {
  const { cores } = useTheme();

  return (
    <AnimatedSheetModal visible={visible} onClose={onClose}>
      {anuncio && (() => {
        const custoCombo = somarCustoCompras(itens);
        const projCombo = calcularLucro(custoCombo, anuncio.precoAnunciado);
        return (
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalHeader}>
              {anuncio.fotoUrl ? (
                <Image
                  source={{ uri: anuncio.fotoUrl }}
                  style={[styles.modalThumb, { borderColor: cores.borda }]}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[
                    styles.modalMonograma,
                    { backgroundColor: cores.primariaSuave, borderColor: cores.primariaBorda },
                  ]}
                >
                  <AppIcon name="layers-outline" size={22} color={cores.primaria} />
                </View>
              )}

              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.modalTitulo, { color: cores.texto }]}>
                  {anuncio.titulo}
                </Text>
                <Text style={[styles.modalSub, { color: cores.textoSecundario }]}>
                  Anúncio em lote · {itens.length}{' '}
                  {itens.length === 1 ? 'item' : 'itens'} ·{' '}
                  {formatarDataBr(anuncio.criadoEm)}
                </Text>
              </View>

              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.modalClose,
                    {
                      backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                      borderColor: ativo ? cores.bordaForte : cores.borda,
                    },
                  ];
                }}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fechar preview do combo"
              >
                <AppIcon name="close" size={20} color={cores.texto} />
              </Pressable>
            </View>

            <View
              style={[
                styles.detalheCard,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <View style={anuncio.fotoUrl ? styles.detalheTopoComFoto : undefined}>
                {anuncio.fotoUrl ? (
                  <Image
                    source={{ uri: anuncio.fotoUrl }}
                    style={[styles.detalheFotoMini, { borderColor: cores.borda }]}
                    resizeMode="cover"
                  />
                ) : null}

                <View style={styles.detalheMetricasCol}>
                  <View style={styles.detalheLinha}>
                    <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                      Preço anunciado do combo
                    </Text>
                    <Text style={[styles.detalheValor, { color: cores.primaria }]}>
                      {formatarMoeda(anuncio.precoAnunciado)}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.detalheLinha,
                      { borderTopWidth: 1, borderTopColor: cores.divisor, paddingTop: 10 },
                    ]}
                  >
                    <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                      Custo total dos itens
                    </Text>
                    <Text style={[styles.detalheValor, { color: cores.texto }]}>
                      {formatarMoeda(custoCombo)}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.detalheLinha,
                      { borderTopWidth: 1, borderTopColor: cores.divisor, paddingTop: 10 },
                    ]}
                  >
                    <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                      Lucro potencial do combo
                    </Text>
                    <Text
                      style={[
                        styles.detalheValor,
                        { color: projCombo.lucro < 0 ? cores.erro : cores.primariaTexto },
                      ]}
                    >
                      {projCombo.lucro >= 0 ? '+' : ''}
                      {formatarMoeda(projCombo.lucro)}
                      {custoCombo > 0
                        ? ` (${formatarPorcentagem(projCombo.margem, 1)})`
                        : ' · custo zero'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={[styles.detalheBloco, { borderTopColor: cores.divisor }]}>
                <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                  Itens incluídos (valor não rateado)
                </Text>
                {itens.map((it) => (
                  <View key={it.id} style={styles.comboItemLinha}>
                    <Text
                      style={[styles.comboItemNome, { color: cores.texto }]}
                      numberOfLines={1}
                    >
                      {it.nomeProduto}
                    </Text>
                    <Text style={[styles.comboItemCusto, { color: cores.textoSecundario }]}>
                      {formatarMoeda(it.valorCompra)}
                    </Text>
                  </View>
                ))}
              </View>

              {anuncio.observacao ? (
                <View style={[styles.detalheBloco, { borderTopColor: cores.divisor }]}>
                  <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                    Observação
                  </Text>
                  <Text style={[styles.detalheTxt, { color: cores.texto }]}>
                    {anuncio.observacao}
                  </Text>
                </View>
              ) : null}
            </View>

            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.modalBtnPrimario,
                  { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
                ];
              }}
              onPress={() => onVenderCombo(anuncio, itens)}
              accessibilityRole="button"
            >
              <Text style={[styles.modalBtnTxt, { color: cores.textoSobrePrimaria }]}>
                Vender combo ({formatarMoeda(anuncio.precoAnunciado)})
              </Text>
            </Pressable>

            {(onEditar || onRemover) && (
              <View style={styles.modalAcoesSec}>
                {onEditar && (
                  <Pressable
                    style={(state) => {
                      const { pressed, hovered, ativo } = estaInteragindo(state);
                      return [
                        styles.modalBtnSec,
                        {
                          backgroundColor: pressed
                            ? cores.fundoPressionado
                            : hovered
                              ? cores.primariaSuave
                              : cores.fundoCard,
                          borderColor: ativo ? cores.primaria : cores.bordaForte,
                        },
                      ];
                    }}
                    onPress={() => onEditar(anuncio)}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.modalBtnSecTxt, { color: cores.texto }]}>Editar</Text>
                  </Pressable>
                )}

                {onRemover && (
                  <Pressable
                    style={(state) => {
                      const { ativo } = estaInteragindo(state);
                      return [
                        styles.modalBtnSec,
                        {
                          backgroundColor: ativo ? cores.erroBorda : cores.erroSuave,
                          borderColor: ativo ? cores.erro : cores.erroBorda,
                        },
                      ];
                    }}
                    onPress={() => onRemover(anuncio)}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.modalBtnSecTxt, { color: cores.erro }]}>Remover</Text>
                  </Pressable>
                )}
              </View>
            )}
          </ScrollView>
        );
      })()}
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  modalScroll: {
    padding: ESPACAMENTO.lg,
    paddingTop: ESPACAMENTO.sm,
    gap: ESPACAMENTO.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalThumb: {
    width: 48,
    height: 48,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  modalMonograma: {
    width: 48,
    height: 48,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
  modalSub: {
    fontSize: 12,
  },
  modalClose: {
    width: 38,
    height: 38,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detalheCard: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.md,
    gap: 10,
  },
  detalheTopoComFoto: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  detalheFotoMini: {
    width: 88,
    height: 88,
    borderRadius: RAIO.md,
    borderWidth: 1,
    flexShrink: 0,
  },
  detalheMetricasCol: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  detalheLinha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  detalheBloco: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 4,
  },
  detalheLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  detalheValor: {
    fontSize: 15,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  detalheTxt: {
    fontSize: 14,
    lineHeight: 20,
  },
  comboItemLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 4,
  },
  comboItemNome: {
    flex: 1,
    fontSize: 14,
  },
  comboItemCusto: {
    fontSize: 13,
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  modalBtnPrimario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: RAIO.md,
  },
  modalBtnTxt: {
    fontSize: 15,
    fontWeight: '600',
  },
  modalAcoesSec: {
    flexDirection: 'row',
    gap: 8,
  },
  modalBtnSec: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  modalBtnSecTxt: {
    fontSize: 14,
    fontWeight: '600',
  },
});
