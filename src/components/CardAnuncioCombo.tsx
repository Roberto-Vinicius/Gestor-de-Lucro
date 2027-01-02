/**
 * @file components/CardAnuncioCombo.tsx
 * @description Card de anúncio em lote (combo) no Estoque: exibe o preço único do combo
 * (sem ratear nos itens), custo somado, lucro projetado em azul e ação direta "Vender combo".
 */

import { AppIcon } from './AppIcon';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ESPACAMENTO, FONTES, RAIO, SOMBRA_CARD, WEB_CARD_PROPS } from '../constants';
import { useTheme } from '../store/useThemeStore';
import type { AnuncioCombo, Compra } from '../types';
import { formatarDataBr, formatarMoeda, formatarPorcentagem } from '../utils/format';
import { somarCustoCompras } from '../utils/lote';
import { calcularLucro } from '../utils/resumo';

interface Props {
  anuncio: AnuncioCombo;
  itens: Compra[];
  onPress: (anuncio: AnuncioCombo) => void;
  onVenderCombo: (anuncio: AnuncioCombo, itens: Compra[]) => void;
}

export function CardAnuncioCombo({ anuncio, itens, onPress, onVenderCombo }: Props) {
  const { cores } = useTheme();
  const custoTotal = somarCustoCompras(itens);
  const projecao = calcularLucro(custoTotal, anuncio.precoAnunciado);
  const qtdTotalOriginal = anuncio.compraIds.length;
  const algumJaVendido = itens.length < qtdTotalOriginal;

  return (
    <View
      {...WEB_CARD_PROPS}
      style={[
        styles.card,
        SOMBRA_CARD,
        {
          backgroundColor: cores.fundoCard,
          borderColor: cores.borda,
        },
      ]}
    >
      <View style={styles.conteudo}>
        <Pressable
          style={({ pressed }) => [styles.linhaTopo, pressed && styles.pressionado]}
          onPress={() => onPress(anuncio)}
          accessibilityRole="button"
          accessibilityLabel={`Anúncio em lote ${anuncio.titulo}, preço ${formatarMoeda(anuncio.precoAnunciado)}`}
        >
          {anuncio.fotoUrl ? (
            <Image
              source={{ uri: anuncio.fotoUrl }}
              style={[styles.thumbImg, { borderColor: cores.borda }]}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.iconeBox,
                { backgroundColor: cores.primariaSuave, borderColor: cores.primariaBorda },
              ]}
            >
              <AppIcon name="layers-outline" size={22} color={cores.primaria} />
            </View>
          )}

          <View style={styles.tituloArea}>
            <Text style={[styles.titulo, { color: cores.texto }]} numberOfLines={2}>
              {anuncio.titulo}
            </Text>
            <Text style={[styles.submeta, { color: cores.textoSecundario }]} numberOfLines={1}>
              Anúncio em lote · {itens.length}{' '}
              {itens.length === 1 ? 'item' : 'itens'}
              {algumJaVendido ? ` (${qtdTotalOriginal - itens.length} já vendido)` : ''}
            </Text>
            {anuncio.observacao ? (
              <Text style={[styles.obs, { color: cores.textoTerciario }]} numberOfLines={1}>
                {anuncio.observacao}
              </Text>
            ) : null}
          </View>

          <View style={styles.valorArea}>
            <Text style={[styles.valorCombo, { color: cores.primaria }]}>
              {formatarMoeda(anuncio.precoAnunciado)}
            </Text>
            <Text
              style={[
                styles.lucroInline,
                { color: projecao.lucro < 0 ? cores.erro : cores.primariaTexto },
              ]}
              numberOfLines={1}
            >
              {projecao.lucro >= 0 ? '+' : ''}
              {formatarMoeda(projecao.lucro)}
              {custoTotal > 0 ? ` (${formatarPorcentagem(projecao.margem, 0)})` : ' · custo zero'}
            </Text>
          </View>
        </Pressable>

        {/* Lista compacta dos itens que compõem o combo */}
        <Pressable
          style={({ pressed }) => [
            styles.itensBox,
            { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
            pressed && styles.pressionado,
          ]}
          onPress={() => onPress(anuncio)}
          accessibilityRole="button"
          accessibilityLabel={`Ver itens do anúncio ${anuncio.titulo}`}
        >
          {itens.map((item, idx) => (
            <View
              key={item.id}
              style={[
                styles.itemLinha,
                idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.divisor },
              ]}
            >
              <Text style={[styles.itemNome, { color: cores.texto }]} numberOfLines={1}>
                {item.nomeProduto}
              </Text>
              <Text style={[styles.itemCusto, { color: cores.textoSecundario }]}>
                Custo {formatarMoeda(item.valorCompra)}
              </Text>
            </View>
          ))}
        </Pressable>

        {/* Rodapé padronizado */}
        <View style={[styles.linhaRodape, { borderTopColor: cores.divisor }]}>
          <Pressable
            style={({ pressed }) => [styles.statusArea, pressed && styles.pressionado]}
            onPress={() => onPress(anuncio)}
            accessibilityRole="button"
            accessibilityLabel={`Ver detalhes de ${anuncio.titulo}`}
          >
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: cores.avisoSuave, borderColor: cores.avisoBorda },
              ]}
            >
              <Text style={[styles.statusBadgeTexto, { color: cores.aviso }]}>
                Combo anunciado
              </Text>
            </View>

            <Text style={[styles.metaTexto, { color: cores.textoSecundario }]} numberOfLines={1}>
              Custo {formatarMoeda(custoTotal)} · {formatarDataBr(anuncio.criadoEm)}
            </Text>
          </Pressable>

          <Pressable
            style={(state) => {
              const { pressed, hovered } = state as { pressed: boolean; hovered?: boolean };
              const ativo = pressed || hovered;
              return [
                styles.btnVender,
                {
                  backgroundColor: pressed
                    ? cores.primariaEscura
                    : hovered
                      ? cores.primaria
                      : cores.primariaSuave,
                  borderColor: ativo ? cores.primaria : cores.primariaBorda,
                },
              ];
            }}
            onPress={() => onVenderCombo(anuncio, itens)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Vender combo ${anuncio.titulo}`}
          >
            {(state) => {
              const { pressed, hovered } = state as { pressed: boolean; hovered?: boolean };
              const ativo = pressed || hovered;
              return (
                <Text
                  style={[
                    styles.btnVenderTexto,
                    { color: ativo ? cores.textoSobrePrimaria : cores.primariaTexto },
                  ]}
                >
                  Vender combo
                </Text>
              );
            }}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  pressionado: {
    opacity: 0.78,
  },
  conteudo: {
    padding: 14,
    gap: 11,
  },
  linhaTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumbImg: {
    width: 56,
    height: 56,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    flexShrink: 0,
  },
  iconeBox: {
    width: 56,
    height: 56,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  tituloArea: {
    flex: 1,
    gap: 2,
  },
  titulo: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
  submeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  obs: {
    fontSize: 12,
  },
  valorArea: {
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },
  valorCombo: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  lucroInline: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  itensBox: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  itemLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 6,
  },
  itemNome: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    fontFamily: FONTES.sans,
  },
  itemCusto: {
    fontSize: 12,
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  linhaRodape: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: ESPACAMENTO.sm,
  },
  statusArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  statusBadge: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadgeTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  metaTexto: {
    fontSize: 12,
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  btnVender: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnVenderTexto: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: FONTES.sans,
    letterSpacing: 0.1,
  },
});
