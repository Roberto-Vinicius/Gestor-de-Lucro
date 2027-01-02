/**
 * @file components/FiltrosEstoqueModal.tsx
 * @description Botão compacto "Filtros" com contador + painel/lista de filtros em gaveta animada
 * para Início e Estoque (Tipo, Status e Ordenação).
 */

import { AppIcon } from './AppIcon';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ESPACAMENTO, estaInteragindo, FONTES, RAIO, SOMBRA_CARD } from '../constants';
import { useTheme } from '../store/useThemeStore';
import type { StatusItemEstoque } from '../types';
import {
  STATUS_ESTOQUE_ATIVOS,
  TIPOS_ITEM,
  type TipoItemCanonico,
} from '../utils/lote';
import { AnimatedSheetModal } from './AnimatedSheetModal';

export type FiltroTipoEstoque = 'todos' | TipoItemCanonico;
export type FiltroStatusEstoque = 'todos' | Exclude<StatusItemEstoque, 'vendido'>;
export type OrdenacaoEstoque = 'recentes' | 'antigos' | 'maior_valor';

const OPCOES_ORDENACAO: { id: OrdenacaoEstoque; label: string }[] = [
  { id: 'recentes', label: 'Mais recentes' },
  { id: 'antigos', label: 'Mais antigos' },
  { id: 'maior_valor', label: 'Maior custo' },
];

export function BotaoFiltros({
  ativos,
  onPress,
}: {
  ativos: number;
  onPress: () => void;
}) {
  const { cores } = useTheme();
  const temAtivos = ativos > 0;

  return (
    <Pressable
      style={(state) => {
        const { pressed, hovered, ativo } = estaInteragindo(state);
        return [
          styles.btnFiltro,
          SOMBRA_CARD,
          {
            backgroundColor: temAtivos
              ? ativo
                ? cores.primariaBorda
                : cores.primariaSuave
              : pressed
                ? cores.fundoPressionado
                : hovered
                  ? cores.primariaSuave
                  : cores.fundoCard,
            borderColor: temAtivos || ativo ? cores.primaria : cores.bordaForte,
          },
        ];
      }}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        temAtivos ? `Abrir filtros (${ativos} ativos)` : 'Abrir filtros'
      }
    >
      <Text
        style={[
          styles.btnFiltroTexto,
          { color: temAtivos ? cores.primariaTexto : cores.texto },
        ]}
      >
        Filtros
      </Text>
      {temAtivos && (
        <View style={[styles.contadorBadge, { backgroundColor: cores.primaria }]}>
          <Text style={[styles.contadorTexto, { color: cores.textoSobrePrimaria }]}>
            {ativos}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

interface ModalProps {
  visible: boolean;
  onClose: () => void;
  filtroTipo: FiltroTipoEstoque;
  onChangeTipo: (t: FiltroTipoEstoque) => void;
  filtroStatus: FiltroStatusEstoque;
  onChangeStatus: (s: FiltroStatusEstoque) => void;
  ordenacao: OrdenacaoEstoque;
  onChangeOrdenacao: (o: OrdenacaoEstoque) => void;
  onLimpar: () => void;
}

export function FiltrosEstoqueModal({
  visible,
  onClose,
  filtroTipo,
  onChangeTipo,
  filtroStatus,
  onChangeStatus,
  ordenacao,
  onChangeOrdenacao,
  onLimpar,
}: ModalProps) {
  const { cores } = useTheme();

  return (
    <AnimatedSheetModal visible={visible} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={[styles.titulo, { color: cores.texto }]}>Filtros</Text>
          <Pressable
            style={(state) => {
              const { ativo } = estaInteragindo(state);
              return [
                styles.closeBtn,
                {
                  backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                  borderColor: ativo ? cores.bordaForte : cores.borda,
                },
              ];
            }}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar filtros"
          >
            <AppIcon name="close" size={20} color={cores.texto} />
          </Pressable>
        </View>

        {/* Seção: Tipo de item */}
        <View style={styles.secao}>
          <Text style={[styles.secaoLabel, { color: cores.textoSecundario }]}>
            Tipo de item
          </Text>
          <View
            style={[
              styles.listaBox,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            {(
              [
                { valor: 'todos' as const, label: 'Todos os tipos' },
                ...TIPOS_ITEM.map((t) => ({ valor: t.valor, label: t.label })),
              ]
            ).map((op, idx) => {
              const ativo = filtroTipo === op.valor;
              return (
                <Pressable
                  key={op.valor}
                  style={(state) => {
                    const { pressed, hovered } = estaInteragindo(state);
                    return [
                      styles.listaRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: cores.divisor },
                      ativo && { backgroundColor: cores.primariaSuave },
                      (pressed || hovered) && !ativo && { backgroundColor: cores.fundoSutil },
                    ];
                  }}
                  onPress={() => onChangeTipo(op.valor)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: ativo }}
                >
                  <Text
                    style={[
                      styles.listaRowTexto,
                      {
                        color: ativo ? cores.primariaTexto : cores.texto,
                        fontWeight: ativo ? '600' : '400',
                      },
                    ]}
                  >
                    {op.label}
                  </Text>
                  <AppIcon
                    name={ativo ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={ativo ? cores.primaria : cores.bordaForte}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Seção: Status */}
        <View style={styles.secao}>
          <Text style={[styles.secaoLabel, { color: cores.textoSecundario }]}>
            Status no estoque
          </Text>
          <View
            style={[
              styles.listaBox,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            {(
              [
                { valor: 'todos' as const, label: 'Todos os status' },
                ...STATUS_ESTOQUE_ATIVOS,
              ]
            ).map((op, idx) => {
              const ativo = filtroStatus === op.valor;
              const ehAnunciado = op.valor === 'anunciado';
              const ehEstoque = op.valor === 'disponível';
              const bgAtivo = ehAnunciado
                ? cores.avisoSuave
                : ehEstoque
                  ? cores.estoqueSuave
                  : cores.primariaSuave;
              const corAtivo = ehAnunciado
                ? cores.aviso
                : ehEstoque
                  ? cores.estoque
                  : cores.primariaTexto;
              const corIcone = ehAnunciado
                ? cores.aviso
                : ehEstoque
                  ? cores.estoque
                  : cores.primaria;
              return (
                <Pressable
                  key={op.valor}
                  style={(state) => {
                    const { pressed, hovered } = estaInteragindo(state);
                    return [
                      styles.listaRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: cores.divisor },
                      ativo && { backgroundColor: bgAtivo },
                      (pressed || hovered) && !ativo && { backgroundColor: cores.fundoSutil },
                    ];
                  }}
                  onPress={() => onChangeStatus(op.valor)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: ativo }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {(ehAnunciado || ehEstoque) && (
                      <View
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: RAIO.full,
                          backgroundColor: corIcone,
                        }}
                      />
                    )}
                    <Text
                      style={[
                        styles.listaRowTexto,
                        {
                          color: ativo ? corAtivo : cores.texto,
                          fontWeight: ativo ? '600' : '400',
                        },
                      ]}
                    >
                      {op.label}
                    </Text>
                  </View>
                  <AppIcon
                    name={ativo ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={ativo ? corIcone : cores.bordaForte}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Seção: Ordenação */}
        <View style={styles.secao}>
          <Text style={[styles.secaoLabel, { color: cores.textoSecundario }]}>
            Ordenar por
          </Text>
          <View
            style={[
              styles.listaBox,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            {OPCOES_ORDENACAO.map((op, idx) => {
              const ativo = ordenacao === op.id;
              return (
                <Pressable
                  key={op.id}
                  style={(state) => {
                    const { pressed, hovered } = estaInteragindo(state);
                    return [
                      styles.listaRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: cores.divisor },
                      ativo && { backgroundColor: cores.primariaSuave },
                      (pressed || hovered) && !ativo && { backgroundColor: cores.fundoSutil },
                    ];
                  }}
                  onPress={() => onChangeOrdenacao(op.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: ativo }}
                >
                  <Text
                    style={[
                      styles.listaRowTexto,
                      {
                        color: ativo ? cores.primariaTexto : cores.texto,
                        fontWeight: ativo ? '600' : '400',
                      },
                    ]}
                  >
                    {op.label}
                  </Text>
                  <AppIcon
                    name={ativo ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={ativo ? cores.primaria : cores.bordaForte}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Rodapé */}
        <View style={styles.rodape}>
          <Pressable
            style={(state) => {
              const { pressed, hovered, ativo } = estaInteragindo(state);
              return [
                styles.btnSec,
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
            onPress={onLimpar}
            accessibilityRole="button"
          >
            <Text style={[styles.btnSecTexto, { color: cores.texto }]}>Limpar</Text>
          </Pressable>

          <Pressable
            style={(state) => {
              const { ativo } = estaInteragindo(state);
              return [
                styles.btnPrimario,
                { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
              ];
            }}
            onPress={onClose}
            accessibilityRole="button"
          >
            <Text style={[styles.btnPrimarioTexto, { color: cores.textoSobrePrimaria }]}>
              Aplicar
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  btnFiltro: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnFiltroTexto: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  contadorBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: RAIO.full,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contadorTexto: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  scroll: {
    padding: ESPACAMENTO.lg,
    paddingTop: ESPACAMENTO.sm,
    gap: ESPACAMENTO.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titulo: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secao: {
    gap: 8,
  },
  secaoLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  listaBox: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  listaRowTexto: {
    fontSize: 14,
    fontFamily: FONTES.sans,
  },
  rodape: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  btnSec: {
    flex: 1,
    minHeight: 44,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecTexto: {
    fontSize: 14,
    fontWeight: '600',
  },
  btnPrimario: {
    flex: 1.4,
    minHeight: 44,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimarioTexto: {
    fontSize: 14,
    fontWeight: '600',
  },
});
