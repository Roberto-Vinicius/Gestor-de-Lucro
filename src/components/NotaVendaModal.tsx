/**
 * @file components/NotaVendaModal.tsx
 * @description Gaveta de pré-visualização e emissão de comprovante/nota de venda (Imprimir/PDF, WhatsApp e Copiar).
 */

import { AppIcon } from './AppIcon';
import React, { useMemo } from 'react';
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ESPACAMENTO, estaInteragindo, FONTES, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';
import { useUIStore } from '../store/useUIStore';
import type { Compra, Venda } from '../types';
import {
  formatarDataBr,
  formatarMoeda,
  telefoneParaWhatsApp,
} from '../utils/format';
import {
  montarHtmlNotaVenda,
  montarTextoNotaVenda,
  numeroNotaVenda,
} from '../utils/notaVenda';
import { AnimatedSheetModal } from './AnimatedSheetModal';

const LOGO_ICONE = require('../../assets/logo-lootledger.png');

interface Props {
  visible: boolean;
  venda: Venda | null;
  itens: Compra[];
  recemCriada?: boolean;
  onClose: () => void;
}

export function NotaVendaModal({
  visible,
  venda,
  itens,
  recemCriada = false,
  onClose,
}: Props) {
  const { cores } = useTheme();
  const { mostrarSnackbar } = useUIStore();

  const codigo = useMemo(() => (venda ? numeroNotaVenda(venda.id) : ''), [venda]);

  const imprimirOuPdf = async () => {
    if (!venda) return;

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const html = montarHtmlNotaVenda({ venda, itens });
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        iframe.setAttribute('aria-hidden', 'true');
        iframe.srcdoc = html;

        const limpar = () => {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 1000);
        };

        iframe.onload = () => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } catch {
            mostrarSnackbar('Não foi possível abrir a janela de impressão.', 'erro');
          } finally {
            limpar();
          }
        };

        document.body.appendChild(iframe);
      } catch {
        mostrarSnackbar('Não foi possível gerar a nota para impressão.', 'erro');
      }
      return;
    }

    // Android / iOS: compartilha comprovante formatado (WhatsApp, PDF/Impressora do sistema, Email)
    try {
      const texto = montarTextoNotaVenda({ venda, itens });
      await Share.share({
        title: `Comprovante ${codigo} — LootLedger`,
        message: texto,
      });
    } catch {
      mostrarSnackbar('Não foi possível compartilhar o comprovante.', 'erro');
    }
  };

  const enviarWhatsApp = async () => {
    if (!venda) return;
    const texto = montarTextoNotaVenda({ venda, itens });
    const numero = telefoneParaWhatsApp(venda.compradorTelefone);
    const url = numero
      ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
      : `https://wa.me/?text=${encodeURIComponent(texto)}`;

    try {
      await Linking.openURL(url);
    } catch {
      mostrarSnackbar('Não foi possível abrir o WhatsApp.', 'erro');
    }
  };

  const copiarOuCompartilhar = async () => {
    if (!venda) return;
    const texto = montarTextoNotaVenda({ venda, itens });
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(texto);
        mostrarSnackbar('Comprovante copiado para a área de transferência.', 'sucesso');
      } else {
        await Share.share({
          title: `Comprovante ${codigo} — LootLedger`,
          message: texto,
        });
      }
    } catch {
      mostrarSnackbar('Não foi possível copiar o comprovante.', 'erro');
    }
  };

  return (
    <AnimatedSheetModal visible={visible} onClose={onClose}>
      {venda && (
        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Cabeçalho do modal */}
          <View style={styles.modalHeader}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.modalTitulo, { color: cores.texto }]}>
                {recemCriada ? 'Venda concluída' : 'Nota / Comprovante'}
              </Text>
              <Text style={[styles.modalSub, { color: cores.textoSecundario }]}>
                {recemCriada
                  ? 'Envie ou imprima o comprovante para o comprador.'
                  : `Comprovante #${codigo}`}
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: pressed ? cores.fundoPressionado : cores.fundoSutil,
                  borderColor: cores.borda,
                },
              ]}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Fechar comprovante"
            >
              <AppIcon name="close" size={18} color={cores.texto} />
            </Pressable>
          </View>

          {/* Folha visual do comprovante */}
          <View
            style={[
              styles.folha,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            {/* Topo azul sólido da nota */}
            <View style={[styles.folhaTopo, { backgroundColor: cores.primaria }]}>
              <View style={styles.folhaMarca}>
                <Image
                  source={LOGO_ICONE}
                  style={styles.folhaLogo}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
                <View>
                  <Text style={[styles.folhaNomeApp, { color: cores.textoSobrePrimaria }]}>
                    LootLedger
                  </Text>
                  <Text style={[styles.folhaTipo, { color: cores.textoSobrePrimaria }]}>
                    Comprovante de venda
                  </Text>
                </View>
              </View>
              <View style={styles.codigoPill}>
                <Text style={[styles.codigoTexto, { color: cores.textoSobrePrimaria }]}>
                  #{codigo}
                </Text>
              </View>
            </View>

            {/* Corpo */}
            <View style={styles.folhaCorpo}>
              <View style={styles.metaGrid}>
                <View style={styles.metaItem}>
                  <Text style={[styles.metaLabel, { color: cores.textoTerciario }]}>
                    Data da venda
                  </Text>
                  <Text style={[styles.metaValor, { color: cores.texto }]}>
                    {formatarDataBr(venda.dataVenda)}
                  </Text>
                </View>

                <View style={styles.metaItem}>
                  <Text style={[styles.metaLabel, { color: cores.textoTerciario }]}>
                    Pagamento
                  </Text>
                  <Text style={[styles.metaValor, { color: cores.texto }]}>
                    {venda.observacaoVenda.trim() || 'Pago'}
                  </Text>
                </View>

                {venda.compradorNome.trim() ? (
                  <View style={styles.metaItem}>
                    <Text style={[styles.metaLabel, { color: cores.textoTerciario }]}>
                      Comprador
                    </Text>
                    <Text style={[styles.metaValor, { color: cores.texto }]}>
                      {venda.compradorNome.trim()}
                    </Text>
                  </View>
                ) : null}

                {venda.compradorTelefone.trim() ? (
                  <View style={styles.metaItem}>
                    <Text style={[styles.metaLabel, { color: cores.textoTerciario }]}>
                      Telefone
                    </Text>
                    <Text style={[styles.metaValor, { color: cores.texto }]}>
                      {venda.compradorTelefone.trim()}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={[styles.divisorTracejado, { borderTopColor: cores.borda }]} />

              <View style={styles.secao}>
                <Text style={[styles.secaoTitulo, { color: cores.textoSecundario }]}>
                  {itens.length > 1 ? `Itens (${itens.length})` : 'Item vendido'}
                </Text>
                {itens.length > 0 ? (
                  itens.map((it, idx) => (
                    <View
                      key={it.id}
                      style={[
                        styles.itemLinha,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: cores.divisor },
                      ]}
                    >
                      <Text style={[styles.itemIdx, { color: cores.textoTerciario }]}>
                        {idx + 1}.
                      </Text>
                      <Text style={[styles.itemNome, { color: cores.texto }]}>
                        {it.nomeProduto}
                      </Text>
                      <Text style={[styles.itemQtd, { color: cores.textoSecundario }]}>
                        1x
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={[styles.itemNome, { color: cores.texto }]}>1x Produto</Text>
                )}
              </View>

              {venda.detalhesFinaisProduto.trim() ? (
                <View
                  style={[
                    styles.detalhesBox,
                    { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                  ]}
                >
                  <Text style={[styles.metaLabel, { color: cores.textoTerciario }]}>
                    Detalhes / condição na entrega
                  </Text>
                  <Text style={[styles.detalhesTexto, { color: cores.textoSecundario }]}>
                    {venda.detalhesFinaisProduto.trim()}
                  </Text>
                </View>
              ) : null}

              <View
                style={[
                  styles.totalBox,
                  {
                    backgroundColor: cores.primariaSuave,
                    borderColor: cores.primariaBorda,
                  },
                ]}
              >
                <View>
                  <Text style={[styles.totalLabel, { color: cores.primariaTexto }]}>
                    Valor total pago
                  </Text>
                  {venda.observacaoVenda.trim() ? (
                    <Text style={[styles.totalSub, { color: cores.textoSecundario }]}>
                      Via {venda.observacaoVenda.trim()}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.totalValor, { color: cores.primaria }]}>
                  {formatarMoeda(venda.valorVenda)}
                </Text>
              </View>

              <Text style={[styles.avisoFiscal, { color: cores.textoTerciario }]}>
                Documento sem valor fiscal · Comprovante emitido pelo LootLedger
              </Text>
            </View>
          </View>

          {/* Ações */}
          <View style={styles.acoesBloco}>
            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.btnPrimario,
                  { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
                ];
              }}
              onPress={() => void imprimirOuPdf()}
              accessibilityRole="button"
            >
              <AppIcon
                name={Platform.OS === 'web' ? 'print-outline' : 'share-social-outline'}
                size={18}
                color={cores.textoSobrePrimaria}
              />
              <Text style={[styles.btnPrimarioTexto, { color: cores.textoSobrePrimaria }]}>
                {Platform.OS === 'web' ? 'Imprimir / Salvar PDF' : 'Compartilhar nota'}
              </Text>
            </Pressable>

            <View style={styles.acoesSecRow}>
              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.btnSec,
                    {
                      backgroundColor: ativo ? cores.sucessoBorda : cores.sucessoSuave,
                      borderColor: ativo ? cores.sucesso : cores.sucessoBorda,
                    },
                  ];
                }}
                onPress={() => void enviarWhatsApp()}
                accessibilityRole="button"
              >
                <AppIcon name="logo-whatsapp" size={17} color={cores.sucesso} />
                <Text style={[styles.btnSecTexto, { color: cores.sucesso }]}>WhatsApp</Text>
              </Pressable>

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
                onPress={() => void copiarOuCompartilhar()}
                accessibilityRole="button"
              >
                <AppIcon name="copy-outline" size={17} color={cores.primaria} />
                <Text style={[styles.btnSecTexto, { color: cores.texto }]}>
                  {Platform.OS === 'web' ? 'Copiar texto' : 'Enviar texto'}
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      )}
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: ESPACAMENTO.lg,
    paddingTop: ESPACAMENTO.sm,
    gap: ESPACAMENTO.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ESPACAMENTO.md,
  },
  modalTitulo: {
    fontSize: 19,
    fontWeight: '700',
  },
  modalSub: {
    fontSize: 13,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folha: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  folhaTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: ESPACAMENTO.md,
    paddingVertical: 14,
    gap: 10,
  },
  folhaMarca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  folhaLogo: {
    width: 26,
    height: 26,
  },
  folhaNomeApp: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  folhaTipo: {
    fontSize: 11,
    fontWeight: '500',
    opacity: 0.9,
  },
  codigoPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RAIO.sm,
  },
  codigoTexto: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  folhaCorpo: {
    padding: ESPACAMENTO.md,
    gap: 14,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metaItem: {
    minWidth: '45%',
    flexGrow: 1,
    gap: 2,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  metaValor: {
    fontSize: 14,
    fontWeight: '600',
  },
  divisorTracejado: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  secao: {
    gap: 6,
  },
  secaoTitulo: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  itemLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
  },
  itemIdx: {
    fontSize: 12,
    fontFamily: FONTES.mono,
    width: 20,
  },
  itemNome: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  itemQtd: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: FONTES.mono,
  },
  detalhesBox: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 10,
    gap: 4,
  },
  detalhesTexto: {
    fontSize: 13,
    lineHeight: 18,
  },
  totalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RAIO.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  totalSub: {
    fontSize: 11,
    marginTop: 1,
  },
  totalValor: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  avisoFiscal: {
    fontSize: 11,
    textAlign: 'center',
  },
  acoesBloco: {
    gap: 10,
  },
  btnPrimario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: RAIO.md,
  },
  btnPrimarioTexto: {
    fontSize: 15,
    fontWeight: '700',
  },
  acoesSecRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btnSec: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnSecTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
});
