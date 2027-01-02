/**
 * @file components/CardCompra.tsx
 * @description Card padronizado LootLedger: foto real ou quadrado cinza com monograma do tipo,
 * status (Em estoque / Anunciado / Reservado / Vendido), valores alinhados à direita e lucro/margem visíveis.
 */

import { AppIcon } from './AppIcon';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ESPACAMENTO,
  estaInteragindo,
  FONTES,
  RAIO,
  SOMBRA_CARD,
  WEB_CARD_PROPS,
} from '../constants';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { useTheme } from '../store/useThemeStore';
import type { AnuncioCombo, Compra } from '../types';
import {
  calcularDiasEntre,
  formatarDataBr,
  formatarMoeda,
  formatarTempoEstoque,
} from '../utils/format';
import { infoTipoItem, labelStatusItem } from '../utils/lote';

export { formatarMoeda };

interface Props {
  compra: Compra;
  alertaDias?: number;
  anuncioCombo?: AnuncioCombo;
  onPress?: (compra: Compra) => void;
  onVender?: (compra: Compra) => void;
  onAbrirCombo?: (anuncio: AnuncioCombo) => void;
}

export function CardCompra({
  compra,
  anuncioCombo,
  onPress,
  onVender,
  onAbrirCombo,
}: Props) {
  const { cores, isDark } = useTheme();
  const isDesktop = useIsDesktop();
  const isVendido = compra.status === 'vendido';
  const infoTipo = infoTipoItem(compra);
  const dias = calcularDiasEntre(compra.dataCompra);
  const emCombo = Boolean(anuncioCombo && !isVendido);

  const temAnuncio =
    typeof compra.precoAnunciado === 'number' &&
    Number.isFinite(compra.precoAnunciado) &&
    compra.precoAnunciado > 0;

  const statusEstilo = (() => {
    if (compra.status === 'vendido') {
      return {
        dot: cores.sucesso,
        bg: cores.sucessoSuave,
        bd: cores.sucessoBorda,
        txt: cores.sucesso,
      };
    }
    if (compra.status === 'anunciado') {
      return {
        dot: cores.aviso,
        bg: cores.avisoSuave,
        bd: cores.avisoBorda,
        txt: cores.aviso,
      };
    }
    return {
      dot: cores.textoTerciario,
      bg: cores.estoqueSuave,
      bd: cores.estoqueBorda,
      txt: cores.estoque,
    };
  })();

  const subtituloMeta = [
    infoTipo.label,
    compra.categoria?.trim() || '',
    compra.loteNome?.trim() || '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View
      {...WEB_CARD_PROPS}
      style={[
        styles.card,
        !isDark && SOMBRA_CARD,
        {
          backgroundColor: cores.fundoCard,
          borderColor: cores.borda,
        },
        isVendido && styles.cardVendido,
      ]}
    >
      <View style={styles.conteudo}>
        <Pressable
          style={({ pressed }) => [styles.linhaTopo, pressed && styles.pressionado]}
          onPress={() => onPress?.(compra)}
          accessibilityRole="button"
          accessibilityLabel={`${compra.nomeProduto}, custo ${formatarMoeda(compra.valorCompra)}`}
        >
          {/* Foto real ou quadrado cinza com monograma do tipo */}
          {compra.fotoUrl ? (
            <Image
              source={{ uri: compra.fotoUrl }}
              style={[styles.thumbImg, { borderColor: cores.borda }]}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.monogramaBox,
                { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
              ]}
            >
              <Text style={[styles.monogramaTexto, { color: cores.textoSecundario }]}>
                {infoTipo.monograma}
              </Text>
            </View>
          )}

          {/* Título e metadados */}
          <View style={styles.tituloArea}>
            <Text
              style={[
                styles.nome,
                isDesktop && styles.nomeDesktop,
                { color: isVendido ? cores.textoSecundario : cores.texto },
              ]}
              numberOfLines={2}
            >
              {compra.nomeProduto}
            </Text>
            <Text
              style={[
                styles.submeta,
                isDesktop && styles.textoPequenoDesktop,
                { color: cores.textoSecundario },
              ]}
              numberOfLines={1}
            >
              {subtituloMeta}
            </Text>
            {compra.detalhes ? (
              <Text
                style={[
                  styles.detalhes,
                  isDesktop && styles.textoPequenoDesktop,
                  { color: cores.textoTerciario },
                ]}
                numberOfLines={1}
              >
                {compra.detalhes}
              </Text>
            ) : null}
          </View>

          {/* Valores alinhados à direita: destaca Preço Anunciado ou identifica Custo */}
          <View style={styles.valorArea}>
            {temAnuncio && !isVendido ? (
              <>
                <Text
                  style={[
                    styles.valorRotulo,
                    isDesktop && styles.valorRotuloDesktop,
                    { color: cores.primariaTexto },
                  ]}
                >
                  Anunciado
                </Text>
                <Text style={[styles.valor, { color: cores.primaria }]}>
                  {formatarMoeda(compra.precoAnunciado as number)}
                </Text>
                <Text
                  style={[
                    styles.lucroInline,
                    isDesktop && styles.textoPequenoDesktop,
                    { color: cores.textoSecundario },
                  ]}
                  numberOfLines={1}
                >
                  Custo {formatarMoeda(compra.valorCompra)}
                </Text>
              </>
            ) : (
              <>
                <Text
                  style={[
                    styles.valorRotulo,
                    isDesktop && styles.valorRotuloDesktop,
                    { color: cores.textoSecundario },
                  ]}
                >
                  Custo
                </Text>
                <Text
                  style={[
                    styles.valor,
                    { color: isVendido ? cores.textoSecundario : cores.texto },
                  ]}
                >
                  {formatarMoeda(compra.valorCompra)}
                </Text>
                {anuncioCombo && !isVendido ? (
                  <Text
                    style={[
                      styles.lucroInline,
                      isDesktop && styles.textoPequenoDesktop,
                      { color: cores.primariaTexto },
                    ]}
                    numberOfLines={1}
                  >
                    Combo {formatarMoeda(anuncioCombo.precoAnunciado)}
                  </Text>
                ) : (
                  <Text
                    style={[
                      styles.dataTexto,
                      isDesktop && styles.textoPequenoDesktop,
                      { color: cores.textoSecundario },
                    ]}
                  >
                    {formatarDataBr(compra.dataCompra)}
                  </Text>
                )}
              </>
            )}
          </View>
        </Pressable>

        {/* Rodapé padronizado */}
        <View style={[styles.linhaRodape, { borderTopColor: cores.divisor }]}>
          {emCombo && anuncioCombo ? (
            <View style={styles.statusArea}>
              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.statusBadge,
                    { backgroundColor: statusEstilo.bg, borderColor: statusEstilo.bd },
                    ativo && styles.pressionado,
                  ];
                }}
                onPress={() => onPress?.(compra)}
                accessibilityRole="button"
                accessibilityLabel={`Ver detalhes de ${compra.nomeProduto}`}
              >
                <View style={[styles.statusDot, { backgroundColor: statusEstilo.dot }]} />
                <Text
                  style={[
                    styles.statusBadgeTexto,
                    isDesktop && styles.statusBadgeTextoDesktop,
                    { color: statusEstilo.txt },
                  ]}
                >
                  {labelStatusItem(compra.status)}
                </Text>
              </Pressable>

              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.btnComboPreview,
                    {
                      backgroundColor: ativo ? cores.primaria : cores.primariaSuave,
                      borderColor: ativo ? cores.primaria : cores.primariaBorda,
                    },
                  ];
                }}
                onPress={() =>
                  onAbrirCombo ? onAbrirCombo(anuncioCombo) : onPress?.(compra)
                }
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={`Abrir preview do combo ${anuncioCombo.titulo}`}
              >
                {(state) => {
                  const { ativo } = estaInteragindo(state);
                  return (
                    <Text
                      style={[
                        styles.btnComboPreviewTexto,
                        isDesktop && styles.textoPequenoDesktop,
                        { color: ativo ? cores.textoSobrePrimaria : cores.primariaTexto },
                      ]}
                      numberOfLines={1}
                    >
                      Combo: {anuncioCombo.titulo}
                    </Text>
                  );
                }}
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [styles.statusArea, ativo && styles.pressionado];
              }}
              onPress={() => onPress?.(compra)}
              accessibilityRole="button"
              accessibilityLabel={`Ver detalhes de ${compra.nomeProduto}`}
            >
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: statusEstilo.bg, borderColor: statusEstilo.bd },
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: statusEstilo.dot }]} />
                <Text
                  style={[
                    styles.statusBadgeTexto,
                    isDesktop && styles.statusBadgeTextoDesktop,
                    { color: statusEstilo.txt },
                  ]}
                >
                  {labelStatusItem(compra.status)}
                </Text>
              </View>

              <Text
                style={[
                  styles.tempoTexto,
                  isDesktop && styles.textoPequenoDesktop,
                  { color: cores.textoTerciario },
                ]}
                numberOfLines={1}
              >
                {isVendido
                  ? formatarDataBr(compra.dataCompra)
                  : formatarTempoEstoque(dias)}
              </Text>
            </Pressable>
          )}

          {!isVendido && onVender ? (
            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.btnVender,
                  {
                    backgroundColor: ativo ? cores.acaoPrimaria : cores.fundoSutil,
                    borderColor: ativo ? cores.acaoPrimaria : cores.bordaForte,
                  },
                ];
              }}
              onPress={() => onVender(compra)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Registrar venda de ${compra.nomeProduto}`}
            >
              {(state) => {
                const { ativo } = estaInteragindo(state);
                return (
                  <Text
                    style={[
                      styles.btnVenderTexto,
                      isDesktop && styles.btnVenderTextoDesktop,
                      { color: ativo ? cores.textoSobreAcaoPrimaria : cores.texto },
                    ]}
                  >
                    Vender
                  </Text>
                );
              }}
            </Pressable>
          ) : (
            <Pressable
              onPress={() => onPress?.(compra)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Abrir detalhes de ${compra.nomeProduto}`}
            >
              <AppIcon name="chevron-forward" size={18} color={cores.textoSecundario} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardVendido: {
    opacity: 0.72,
  },
  pressionado: {
    opacity: 0.8,
  },
  conteudo: {
    padding: 16,
    gap: 12,
  },
  linhaTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumbImg: {
    width: 56,
    height: 56,
    borderRadius: RAIO.md,
    borderWidth: 1,
    flexShrink: 0,
  },
  monogramaBox: {
    width: 56,
    height: 56,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  monogramaTexto: {
    fontSize: 13,
    fontWeight: '500',
    fontFamily: FONTES.mono,
  },
  tituloArea: {
    flex: 1,
    gap: 2,
  },
  nome: {
    fontSize: 15,
    fontWeight: '500',
    fontFamily: FONTES.sans,
  },
  nomeDesktop: {
    fontSize: 15,
    fontWeight: '500',
  },
  submeta: {
    fontSize: 13,
    fontWeight: '400',
  },
  detalhes: {
    fontSize: 12,
    fontWeight: '400',
  },
  textoPequenoDesktop: {
    fontSize: 13,
    fontWeight: '400',
  },
  valorArea: {
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },
  valorRotulo: {
    fontSize: 12,
    fontWeight: '400',
    textAlign: 'right',
  },
  valorRotuloDesktop: {
    fontSize: 12,
  },
  valor: {
    fontSize: 15,
    fontWeight: '500',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  lucroInline: {
    fontSize: 12,
    fontWeight: '400',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  dataTexto: {
    fontSize: 12,
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  linhaRodape: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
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
    flexDirection: 'row',
    height: 36,
    paddingHorizontal: 10,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: RAIO.full,
  },
  statusBadgeTexto: {
    fontSize: 12,
    fontWeight: '500',
  },
  statusBadgeTextoDesktop: {
    fontSize: 13,
    fontWeight: '500',
  },
  btnComboPreview: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
  },
  btnComboPreviewTexto: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: FONTES.sans,
  },
  tempoTexto: {
    fontSize: 12,
    fontFamily: FONTES.mono,
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  btnVender: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnVenderTexto: {
    fontSize: 13,
    fontWeight: '500',
    fontFamily: FONTES.sans,
  },
  btnVenderTextoDesktop: {
    fontSize: 13,
    fontWeight: '500',
  },
});
