/**
 * @file app/(drawer)/relatorios/index.tsx
 * @description Relatórios executivos estilo suíço sólido: KPIs, gráfico interativo, ranking e exportação CSV/Resumo.
 */

import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CardResumo } from '../../../src/components/CardResumo';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { RelatorioImprimirModal } from '../../../src/components/RelatorioImprimirModal';
import { ScreenTransition } from '../../../src/components/ScreenTransition';
import {
  ESPACAMENTO,
  estaInteragindo,
  FONTES,
  LARGURA_MAXIMA,
  LARGURA_MAXIMA_DESKTOP,
  RAIO,
  SOMBRA_CARD,
  WEB_CARD_PROPS,
} from '../../../src/constants';
import { useIsDesktop } from '../../../src/hooks/useIsDesktop';
import { useEstoqueStore } from '../../../src/store/useEstoqueStore';
import { usePreferenciasStore } from '../../../src/store/usePreferenciasStore';
import { useTheme } from '../../../src/store/useThemeStore';
import { useUIStore } from '../../../src/store/useUIStore';
import {
  formatarMoeda,
  formatarMoedaCompacta,
  formatarPorcentagem,
  formatarTempoEstoque,
} from '../../../src/utils/format';
import {
  calcularIndicadoresPeriodo,
  gerarCsv,
  gerarResumoTexto,
  itensEstoqueParado,
  lucroPorCategoria,
  lucroPorMes,
  topProdutos,
} from '../../../src/utils/relatorios';

type PeriodoMeses = 3 | 6 | 12;

function BarraAnimada({
  altura,
  cor,
  negativa = false,
}: {
  altura: number;
  cor: string;
  negativa?: boolean;
}) {
  const reduzirMovimento = useReducedMotion();
  const h = useSharedValue(reduzirMovimento ? altura : 0);

  useEffect(() => {
    if (reduzirMovimento) {
      h.set(altura);
      return;
    }
    h.set(
      withTiming(altura, {
        duration: 280,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
      })
    );
  }, [altura, reduzirMovimento, h]);

  const estilo = useAnimatedStyle(() => ({
    height: h.value,
  }));

  return (
    <Animated.View
      style={[
        negativa ? styles.barraNegativa : styles.barra,
        { backgroundColor: cor },
        estilo,
      ]}
    />
  );
}

export default function RelatoriosScreen() {
  const { compras, vendas } = useEstoqueStore();
  const { alertaDiasEstoque } = usePreferenciasStore();
  const { mostrarSnackbar } = useUIStore();
  const { cores } = useTheme();
  const isDesktop = useIsDesktop();
  const router = useRouter();
  const reduzirMovimento = useReducedMotion();

  const [periodo, setPeriodo] = useState<PeriodoMeses>(6);
  const [mesSelecionadoChave, setMesSelecionadoChave] = useState<string | null>(null);
  const [modalImprimirAberto, setModalImprimirAberto] = useState(false);

  const meses = useMemo(() => lucroPorMes(vendas, periodo), [vendas, periodo]);
  const kpis = useMemo(
    () => calcularIndicadoresPeriodo(compras, vendas, periodo),
    [compras, vendas, periodo]
  );
  const ranking = useMemo(() => topProdutos(compras, vendas, 5), [compras, vendas]);
  const categorias = useMemo(
    () => lucroPorCategoria(compras, vendas, periodo),
    [compras, vendas, periodo]
  );
  const parados = useMemo(() => itensEstoqueParado(compras, 5), [compras]);

  const maxAbs = Math.max(1, ...meses.map((m) => Math.abs(m.lucro)));
  const temNegativo = meses.some((m) => m.lucro < 0);
  const mesAtivo =
    meses.find((m) => m.chave === mesSelecionadoChave) ?? meses[meses.length - 1];

  const exportarCsv = async () => {
    const csv = gerarCsv(compras, vendas);
    try {
      if (Platform.OS === 'web') {
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `lootledger-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        mostrarSnackbar('Arquivo CSV baixado.', 'sucesso');
      } else {
        await Share.share({ title: 'LootLedger (CSV)', message: csv });
      }
    } catch {
      mostrarSnackbar('Não foi possível exportar o CSV.', 'erro');
    }
  };

  const compartilharResumo = async () => {
    const texto = gerarResumoTexto(compras, vendas, periodo);
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(texto);
        mostrarSnackbar('Resumo copiado para a área de transferência.', 'sucesso');
      } else {
        await Share.share({ title: 'Resumo LootLedger', message: texto });
      }
    } catch {
      mostrarSnackbar('Não foi possível compartilhar o resumo.', 'erro');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />
      <ScreenTransition>
        <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.wrapper, isDesktop && styles.wrapperDesktop]}>
          <View style={styles.headerRow}>
            <Text
              style={[
                styles.tituloPagina,
                isDesktop && styles.tituloPaginaDesktop,
                { color: cores.texto },
              ]}
            >
              Desempenho
            </Text>
            <View
              style={[
                styles.periodoSwitch,
                { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
              ]}
            >
              {([3, 6, 12] as const).map((p) => {
                const ativo = periodo === p;
                return (
                  <Pressable
                    key={p}
                    style={(state) => {
                      const { hovered } = estaInteragindo(state);
                      return [
                        styles.periodoBtn,
                        ativo
                          ? { backgroundColor: hovered ? cores.primariaEscura : cores.primaria }
                          : hovered
                            ? { backgroundColor: cores.fundoPressionado }
                            : undefined,
                      ];
                    }}
                    onPress={() => {
                      setPeriodo(p);
                      setMesSelecionadoChave(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                  >
                    <Text
                      style={[
                        styles.periodoTexto,
                        { color: ativo ? cores.textoSobrePrimaria : cores.textoSecundario },
                      ]}
                    >
                      {p}M
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {isDesktop ? (
            <View style={styles.kpiGrid}>
              <CardResumo
                titulo="Lucro líquido"
                valor={formatarMoeda(kpis.lucroLiquido)}
                subtitulo={`${kpis.totalVendas} ${kpis.totalVendas === 1 ? 'venda' : 'vendas'}`}
                icone="trending-up-outline"
                corDestaque={kpis.lucroLiquido >= 0 ? cores.sucesso : cores.erro}
              />
              <CardResumo
                titulo="Faturamento"
                valor={formatarMoeda(kpis.faturamento)}
                subtitulo={`Ticket ${formatarMoeda(kpis.ticketMedio)}`}
                icone="wallet-outline"
                corDestaque={cores.primaria}
              />
              <CardResumo
                titulo="Margem média"
                valor={formatarPorcentagem(kpis.margemMedia, 1)}
                subtitulo={`Sobre faturamento · ${periodo}M`}
                icone="pie-chart-outline"
                corDestaque={cores.primaria}
              />
              <CardResumo
                titulo="Giro médio"
                valor={
                  kpis.tempoMedioGiroDias !== null
                    ? `${kpis.tempoMedioGiroDias} dias`
                    : '—'
                }
                subtitulo="Da compra até a venda"
                icone="timer-outline"
                corDestaque={cores.aviso}
              />
            </View>
          ) : (
            <>
              <View style={styles.kpiGrid}>
                <CardResumo
                  titulo="Lucro líquido"
                  valor={formatarMoeda(kpis.lucroLiquido)}
                  subtitulo={`${kpis.totalVendas} ${kpis.totalVendas === 1 ? 'venda' : 'vendas'}`}
                  icone="trending-up-outline"
                  corDestaque={kpis.lucroLiquido >= 0 ? cores.sucesso : cores.erro}
                />
                <CardResumo
                  titulo="Faturamento"
                  valor={formatarMoeda(kpis.faturamento)}
                  subtitulo={`Ticket ${formatarMoeda(kpis.ticketMedio)}`}
                  icone="wallet-outline"
                  corDestaque={cores.primaria}
                />
              </View>

              <View style={styles.kpiGrid}>
                <CardResumo
                  titulo="Margem média"
                  valor={formatarPorcentagem(kpis.margemMedia, 1)}
                  subtitulo={`Sobre o faturamento · ${periodo}M`}
                  icone="pie-chart-outline"
                  corDestaque={cores.primaria}
                />
                <CardResumo
                  titulo="Giro médio"
                  valor={
                    kpis.tempoMedioGiroDias !== null
                      ? `${kpis.tempoMedioGiroDias} dias`
                      : '—'
                  }
                  subtitulo="Da compra até a venda"
                  icone="timer-outline"
                  corDestaque={cores.aviso}
                />
              </View>
            </>
          )}

          {/* Gráfico de Lucro Mensal */}
          <View
            {...WEB_CARD_PROPS}
            style={[
              styles.secaoCard,
              SOMBRA_CARD,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <View style={styles.cardTopo}>
              <Text
                style={[
                  styles.secaoTitulo,
                  isDesktop && styles.secaoTituloDesktop,
                  { color: cores.texto },
                ]}
              >
                Lucro por mês
              </Text>
              <Text style={[styles.secaoSub, { color: cores.textoSecundario }]}>
                Toque em um mês para detalhar
              </Text>
            </View>

            {mesAtivo && (
              <Animated.View
                key={mesAtivo.chave}
                entering={reduzirMovimento ? undefined : FadeIn.duration(160)}
                style={[
                  styles.mesDetalhe,
                  { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                ]}
              >
                <Text style={[styles.mesDetalheLabel, { color: cores.texto }]}>
                  {mesAtivo.label} · {mesAtivo.vendas}{' '}
                  {mesAtivo.vendas === 1 ? 'venda' : 'vendas'}
                </Text>
                <Text
                  style={[
                    styles.mesDetalheValor,
                    { color: mesAtivo.lucro >= 0 ? cores.sucesso : cores.erro },
                  ]}
                >
                  {formatarMoeda(mesAtivo.lucro)}
                </Text>
              </Animated.View>
            )}

            <ScrollView
              horizontal={periodo === 12}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={
                periodo === 12 ? styles.graficoScroll : styles.graficoCheio
              }
            >
              {meses.map((m) => {
                const selecionado = mesAtivo?.chave === m.chave;
                const altura = Math.max(
                  m.lucro === 0 ? 4 : 10,
                  (Math.abs(m.lucro) / maxAbs) * (temNegativo ? 78 : 118)
                );
                const corBarra =
                  m.lucro === 0
                    ? cores.bordaForte
                    : m.lucro < 0
                      ? cores.erro
                      : selecionado
                        ? cores.primaria
                        : cores.primariaBorda;

                return (
                  <Pressable
                    key={m.chave}
                    style={[styles.coluna, periodo === 12 && { width: 46 }]}
                    onPress={() => setMesSelecionadoChave(m.chave)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: selecionado }}
                  >
                    <View
                      style={[
                        styles.areaPositiva,
                        { height: temNegativo ? 96 : 136 },
                      ]}
                    >
                      {m.lucro >= 0 && (
                        <>
                          {m.lucro > 0 && (
                            <Text
                              style={[
                                styles.valorBarra,
                                {
                                  color: selecionado
                                    ? cores.texto
                                    : cores.textoSecundario,
                                },
                              ]}
                              numberOfLines={1}
                            >
                              {formatarMoedaCompacta(m.lucro)}
                            </Text>
                          )}
                          <BarraAnimada altura={altura} cor={corBarra} />
                        </>
                      )}
                    </View>

                    <View
                      style={[styles.linhaZero, { backgroundColor: cores.divisor }]}
                    />

                    {temNegativo && (
                      <View style={styles.areaNegativa}>
                        {m.lucro < 0 && (
                          <>
                            <BarraAnimada altura={altura} cor={corBarra} negativa />
                            <Text
                              style={[styles.valorBarra, { color: cores.erro }]}
                              numberOfLines={1}
                            >
                              {formatarMoedaCompacta(m.lucro)}
                            </Text>
                          </>
                        )}
                      </View>
                    )}

                    <Text
                      style={[
                        styles.labelBarra,
                        {
                          color: selecionado ? cores.primaria : cores.textoSecundario,
                          fontWeight: selecionado ? '700' : '500',
                        },
                      ]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Lucro por categoria / tipo */}
          {categorias.length > 0 && (
            <View
              style={[
                styles.secaoCard,
                SOMBRA_CARD,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <View style={styles.cardTopo}>
                <Text
                  style={[
                    styles.secaoTitulo,
                    isDesktop && styles.secaoTituloDesktop,
                    { color: cores.texto },
                  ]}
                >
                  Lucro por categoria
                </Text>
                <Text style={[styles.secaoSub, { color: cores.textoSecundario }]}>
                  Margem sobre faturamento · {periodo}M
                </Text>
              </View>

              {categorias.map((cat, idx) => (
                <View
                  key={cat.nome}
                  style={[
                    styles.linhaLista,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: cores.divisor },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.nomeItem, { color: cores.texto }]} numberOfLines={1}>
                      {cat.nome}
                    </Text>
                    <Text style={[styles.metaItem, { color: cores.textoSecundario }]}>
                      {cat.vendas} {cat.vendas === 1 ? 'venda' : 'vendas'} · Faturado{' '}
                      {formatarMoeda(cat.faturamento)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Text
                      style={[
                        styles.valorDestaque,
                        { color: cat.lucro >= 0 ? cores.sucesso : cores.erro },
                      ]}
                    >
                      {formatarMoeda(cat.lucro)}
                    </Text>
                    <Text style={[styles.metaItem, { color: cores.textoSecundario }]}>
                      {formatarPorcentagem(cat.margemMedia, 1)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Melhores vendas */}
          <View
            style={[
              styles.secaoCard,
              SOMBRA_CARD,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <Text
              style={[
                styles.secaoTitulo,
                isDesktop && styles.secaoTituloDesktop,
                { color: cores.texto },
              ]}
            >
              Melhores vendas
            </Text>
            {ranking.length === 0 ? (
              <Text style={[styles.vazio, { color: cores.textoSecundario }]}>
                Nenhuma venda registrada ainda.
              </Text>
            ) : (
              ranking.map((r, i) => (
                <View
                  key={r.id}
                  style={[
                    styles.linhaLista,
                    i > 0 && {
                      borderTopWidth: 1,
                      borderTopColor: cores.divisor,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.posicaoBadge,
                      {
                        backgroundColor: i === 0 ? cores.primaria : cores.fundoSutil,
                        borderColor: i === 0 ? cores.primaria : cores.borda,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.posicaoTexto,
                        {
                          color:
                            i === 0
                              ? cores.textoSobrePrimaria
                              : cores.textoSecundario,
                        },
                      ]}
                    >
                      {i + 1}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[styles.nomeItem, { color: cores.texto }]}
                      numberOfLines={1}
                    >
                      {r.nome}
                    </Text>
                    <Text style={[styles.metaItem, { color: cores.textoTerciario }]}>
                      Vendido por {formatarMoeda(r.valorVenda)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Text
                      style={[
                        styles.valorDestaque,
                        { color: r.lucro >= 0 ? cores.sucesso : cores.erro },
                      ]}
                    >
                      {formatarMoeda(r.lucro)}
                    </Text>
                    <Text style={[styles.metaItem, { color: cores.textoSecundario }]}>
                      {formatarPorcentagem(r.margem, 1)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Estoque há mais tempo parado */}
          {parados.length > 0 && (
            <View
              style={[
                styles.secaoCard,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <View style={styles.cardTopo}>
                <Text
                  style={[
                    styles.secaoTitulo,
                    isDesktop && styles.secaoTituloDesktop,
                    { color: cores.texto },
                  ]}
                >
                  Mais tempo em estoque
                </Text>
                <Text style={[styles.secaoSub, { color: cores.textoSecundario }]}>
                  Toque para registrar venda
                </Text>
              </View>

              {parados.map(({ compra, diasEmEstoque }, i) => {
                const alerta = diasEmEstoque >= alertaDiasEstoque;
                return (
                  <Pressable
                    key={compra.id}
                    style={(state) => {
                      const { ativo } = estaInteragindo(state);
                      return [
                        styles.linhaLista,
                        i > 0 && {
                          borderTopWidth: 1,
                          borderTopColor: cores.divisor,
                        },
                        ativo && { backgroundColor: cores.fundoSutil },
                      ];
                    }}
                    onPress={() =>
                      router.push({
                        pathname: '/(drawer)/venda/nova',
                        params: { compraId: compra.id },
                      })
                    }
                    accessibilityRole="button"
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[styles.nomeItem, { color: cores.texto }]}
                        numberOfLines={1}
                      >
                        {compra.nomeProduto}
                      </Text>
                      <Text style={[styles.metaItem, { color: cores.textoTerciario }]}>
                        Custo {formatarMoeda(compra.valorCompra)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.pillTempo,
                        {
                          backgroundColor: alerta
                            ? cores.erroSuave
                            : cores.primariaSuave,
                          borderColor: alerta ? cores.erroBorda : cores.primariaBorda,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillTempoTexto,
                          { color: alerta ? cores.erro : cores.primariaTexto },
                        ]}
                      >
                        {formatarTempoEstoque(diasEmEstoque)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Exportações e Impressão */}
          <View style={styles.exportGroup}>
            <View style={styles.exportSecRow}>
              <Pressable
                style={(state) => {
                  const { pressed, hovered, ativo } = estaInteragindo(state);
                  return [
                    styles.btnExportSec,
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
                onPress={() => void compartilharResumo()}
                accessibilityRole="button"
                accessibilityLabel="Compartilhar resumo do período"
              >
                <Text style={[styles.btnExportTexto, { color: cores.texto }]}>
                  Resumo
                </Text>
              </Pressable>

              <Pressable
                style={(state) => {
                  const { pressed, hovered, ativo } = estaInteragindo(state);
                  return [
                    styles.btnExportSec,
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
                onPress={() => void exportarCsv()}
                accessibilityRole="button"
                accessibilityLabel="Exportar dados em CSV"
              >
                <Text style={[styles.btnExportTexto, { color: cores.texto }]}>
                  CSV
                </Text>
              </Pressable>
            </View>

            <Pressable
              style={(state) => {
                const hovered = (state as { pressed: boolean; hovered?: boolean }).hovered;
                return [
                  styles.btnExportPrimario,
                  {
                    backgroundColor:
                      state.pressed || hovered ? cores.primariaEscura : cores.primaria,
                  },
                ];
              }}
              onPress={() => setModalImprimirAberto(true)}
              accessibilityRole="button"
              accessibilityLabel="Imprimir relatório mensal em PDF"
            >
              <Text style={[styles.btnExportTexto, { color: cores.textoSobrePrimaria }]}>
                Imprimir relatório
              </Text>
            </Pressable>
          </View>
        </View>
        </ScrollView>
      </ScreenTransition>

      <RelatorioImprimirModal
        visible={modalImprimirAberto}
        compras={compras}
        vendas={vendas}
        mesInicialChave={mesAtivo?.chave}
        onClose={() => setModalImprimirAberto(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    padding: ESPACAMENTO.md,
    paddingBottom: ESPACAMENTO.xxl,
  },
  wrapper: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.conteudo,
    alignSelf: 'center',
    gap: ESPACAMENTO.md,
  },
  wrapperDesktop: {
    maxWidth: LARGURA_MAXIMA_DESKTOP.conteudo,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ESPACAMENTO.sm,
  },
  tituloPagina: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  tituloPaginaDesktop: {
    fontSize: 24,
    fontWeight: '700',
  },
  secaoTituloDesktop: {
    fontSize: 18,
    fontWeight: '600',
  },
  periodoSwitch: {
    flexDirection: 'row',
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  periodoBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: RAIO.sm,
  },
  periodoTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
  },
  secaoCard: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.md,
    gap: 12,
  },
  cardTopo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
    flexWrap: 'wrap',
  },
  secaoTitulo: {
    fontSize: 16,
    fontWeight: '700',
  },
  secaoSub: {
    fontSize: 12,
  },
  mesDetalhe: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  mesDetalheLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  mesDetalheValor: {
    fontSize: 14,
    fontWeight: '800',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  graficoCheio: {
    flexDirection: 'row',
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 6,
  },
  graficoScroll: {
    flexDirection: 'row',
    gap: 4,
    paddingTop: 6,
  },
  coluna: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  areaPositiva: {
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 4,
  },
  areaNegativa: {
    height: 92,
    justifyContent: 'flex-start',
    alignItems: 'center',
    gap: 4,
  },
  linhaZero: {
    width: '100%',
    height: 1,
  },
  barra: {
    width: 22,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  barraNegativa: {
    width: 22,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  valorBarra: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  labelBarra: {
    fontSize: 11,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  vazio: {
    fontSize: 14,
    paddingVertical: 8,
  },
  linhaLista: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  posicaoBadge: {
    width: 26,
    height: 26,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posicaoTexto: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  nomeItem: {
    fontSize: 14,
    fontWeight: '600',
  },
  metaItem: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  valorDestaque: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  pillTempo: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  pillTempoTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  exportGroup: {
    gap: ESPACAMENTO.sm,
  },
  exportSecRow: {
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
  },
  btnExportPrimario: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: RAIO.md,
  },
  btnExportSec: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnExportTexto: {
    fontSize: 15,
    fontWeight: '700',
  },
});
