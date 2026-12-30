/**
 * @file components/CardCompra.tsx
 * @description Linha tabular limpa de produto em estoque (estilo suíço, superfície sólida, sem brilho).
 */

import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ESPACAMENTO, FONTES, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';
import type { Compra } from '../types';
import {
  calcularDiasEntre,
  formatarDataBr,
  formatarMoeda,
  formatarTempoEstoque,
} from '../utils/format';
import { tipoDoItem } from '../utils/lote';

export { formatarMoeda };

interface Props {
  compra: Compra;
  alertaDias?: number;
  onPress?: (compra: Compra) => void;
  onVender?: (compra: Compra) => void;
}

export function CardCompra({ compra, alertaDias = 30, onPress, onVender }: Props) {
  const { cores } = useTheme();
  const isVendido = compra.status === 'vendido';
  const ehAcessorio = tipoDoItem(compra) === 'acessorio';
  const dias = calcularDiasEntre(compra.dataCompra);
  const paradoMuitoTempo = !isVendido && dias >= alertaDias;

  const corFaixa = isVendido
    ? cores.bordaForte
    : paradoMuitoTempo
      ? cores.aviso
      : cores.primaria;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: cores.fundoCard,
          borderColor: paradoMuitoTempo ? cores.avisoBorda : cores.borda,
        },
        isVendido && styles.cardVendido,
      ]}
    >
      {/* Indicador lateral sólido (3px) */}
      <View style={[styles.faixaLateral, { backgroundColor: corFaixa }]} />

      <View style={styles.conteudo}>
        <Pressable
          style={({ pressed }) => [styles.linhaTopo, pressed && styles.pressionado]}
          onPress={() => onPress?.(compra)}
          accessibilityRole="button"
          accessibilityLabel={`${compra.nomeProduto}, custo ${formatarMoeda(compra.valorCompra)}`}
        >
          <View style={styles.tituloArea}>
            <View style={styles.nomeRow}>
              <Text
                style={[styles.nome, { color: isVendido ? cores.textoSecundario : cores.texto }]}
                numberOfLines={1}
              >
                {compra.nomeProduto}
              </Text>
              {ehAcessorio && (
                <View
                  style={[
                    styles.tipoBadge,
                    { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                  ]}
                >
                  <Text style={[styles.tipoBadgeTexto, { color: cores.textoSecundario }]}>
                    Acessório
                  </Text>
                </View>
              )}
            </View>
            {compra.loteNome || compra.detalhes ? (
              <Text style={[styles.detalhes, { color: cores.textoSecundario }]} numberOfLines={1}>
                {[compra.loteNome, compra.detalhes].filter(Boolean).join(' · ')}
              </Text>
            ) : null}
          </View>

          <View style={styles.valorArea}>
            <Text
              style={[
                styles.valor,
                { color: isVendido ? cores.textoSecundario : cores.texto },
              ]}
            >
              {formatarMoeda(compra.valorCompra)}
            </Text>
            <Text style={[styles.dataTexto, { color: cores.textoTerciario }]}>
              {formatarDataBr(compra.dataCompra)}
            </Text>
          </View>
        </Pressable>

        <View style={[styles.linhaRodape, { borderTopColor: cores.divisor }]}>
          <Pressable
            style={({ pressed }) => [styles.statusMeta, pressed && styles.pressionado]}
            onPress={() => onPress?.(compra)}
            accessibilityRole="button"
            accessibilityLabel={`Ver detalhes de ${compra.nomeProduto}`}
          >
            <View
              style={[
                styles.statusPonto,
                {
                  backgroundColor: isVendido
                    ? cores.textoTerciario
                    : paradoMuitoTempo
                      ? cores.aviso
                      : cores.primaria,
                },
              ]}
            />
            <Text
              style={[
                styles.statusTexto,
                {
                  color: isVendido
                    ? cores.textoSecundario
                    : paradoMuitoTempo
                      ? cores.aviso
                      : cores.textoSecundario,
                },
              ]}
            >
              {isVendido
                ? 'Vendido'
                : paradoMuitoTempo
                  ? `Parado ${formatarTempoEstoque(dias)}`
                  : `Em estoque · ${formatarTempoEstoque(dias)}`}
            </Text>
          </Pressable>

          {!isVendido && onVender ? (
            <Pressable
              style={({ pressed }) => [
                styles.btnVender,
                {
                  backgroundColor: pressed ? cores.primaria : cores.primariaSuave,
                  borderColor: cores.primariaBorda,
                },
              ]}
              onPress={() => onVender(compra)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Vender ${compra.nomeProduto}`}
            >
              {({ pressed }) => (
                <>
                  <Text
                    style={[
                      styles.btnVenderTexto,
                      { color: pressed ? cores.textoSobrePrimaria : cores.primariaTexto },
                    ]}
                  >
                    Vender
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={13}
                    color={pressed ? cores.textoSobrePrimaria : cores.primariaTexto}
                  />
                </>
              )}
            </Pressable>
          ) : (
            <Pressable
              onPress={() => onPress?.(compra)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Abrir detalhes de ${compra.nomeProduto}`}
            >
              <Ionicons name="chevron-forward" size={16} color={cores.textoTerciario} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: RAIO.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardVendido: {
    opacity: 0.72,
  },
  pressionado: {
    opacity: 0.78,
  },
  faixaLateral: {
    width: 3,
  },
  conteudo: {
    flex: 1,
    paddingHorizontal: ESPACAMENTO.md,
    paddingVertical: 13,
    gap: 10,
  },
  linhaTopo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: ESPACAMENTO.md,
  },
  tituloArea: {
    flex: 1,
    gap: 3,
  },
  nomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nome: {
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
  },
  tipoBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RAIO.xs,
    borderWidth: 1,
  },
  tipoBadgeTexto: {
    fontSize: 10,
    fontWeight: '700',
  },
  detalhes: {
    fontSize: 13,
  },
  valorArea: {
    alignItems: 'flex-end',
    gap: 2,
  },
  valor: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  dataTexto: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  linhaRodape: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: ESPACAMENTO.sm,
  },
  statusMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  statusPonto: {
    width: 6,
    height: 6,
    borderRadius: RAIO.full,
  },
  statusTexto: {
    fontSize: 12,
    fontWeight: '500',
  },
  btnVender: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  btnVenderTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
});
