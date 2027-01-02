/**
 * @file app/(drawer)/historico/index.tsx
 * @description Histórico estilo suíço sólido com filtros rápidos, faixa de resumo e contato WhatsApp.
 */

import { AppIcon } from '../../../src/components/AppIcon';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnimatedSheetModal } from '../../../src/components/AnimatedSheetModal';
import { BotaoFiltros } from '../../../src/components/FiltrosEstoqueModal';
import { NotaVendaModal } from '../../../src/components/NotaVendaModal';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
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
  WEB_INPUT_SHELL_PROPS,
} from '../../../src/constants';
import { useIsDesktop } from '../../../src/hooks/useIsDesktop';
import { useEstoqueStore } from '../../../src/store/useEstoqueStore';
import { useTheme } from '../../../src/store/useThemeStore';
import { useUIStore } from '../../../src/store/useUIStore';
import type { Compra, Venda } from '../../../src/types';
import { confirmar } from '../../../src/utils/alert';
import {
  formatarDataBr,
  formatarMoeda,
  formatarPorcentagem,
  telefoneParaWhatsApp,
} from '../../../src/utils/format';
import {
  formatarTituloVenda,
  infoTipoItem,
  itemEmEstoque,
  labelCanalVenda,
  labelStatusItem,
  obterComprasDaVenda,
} from '../../../src/utils/lote';
import { maskData, parseDataBr } from '../../../src/utils/masks';

type FiltroPeriodo = 'tudo' | '7d' | '30d' | 'mes' | 'personalizado';

export default function HistoricoScreen() {
  const { compras, vendas, carregarDados, excluirCompra, estornarVenda } = useEstoqueStore();
  const router = useRouter();
  const { mostrarSnackbar } = useUIStore();
  const { cores } = useTheme();
  const isDesktop = useIsDesktop();
  const reduzirMovimento = useReducedMotion();

  const [abaAtiva, setAbaAtiva] = useState<'compras' | 'vendas'>('compras');
  const [larguraTabs, setLarguraTabs] = useState(0);
  const tabSlideX = useSharedValue(0);
  const listaOffsetX = useSharedValue(0);
  const listaOpacity = useSharedValue(1);
  const [busca, setBusca] = useState('');
  const [periodo, setPeriodo] = useState<FiltroPeriodo>('tudo');
  const [dataInicioStr, setDataInicioStr] = useState('');
  const [dataFimStr, setDataFimStr] = useState('');
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [notaSelecionada, setNotaSelecionada] = useState<{
    venda: Venda;
    itens: Compra[];
  } | null>(null);
  const [notaAberta, setNotaAberta] = useState(false);
  const [acaoMenu, setAcaoMenu] = useState<
    | { tipo: 'compra'; compra: Compra }
    | { tipo: 'venda'; venda: Venda; itens: Compra[]; titulo: string }
    | null
  >(null);
  const [acaoMenuAberto, setAcaoMenuAberto] = useState(false);

  const onRefresh = useCallback(async () => {
    setAtualizando(true);
    try {
      await carregarDados({ silencioso: true });
    } finally {
      setAtualizando(false);
    }
  }, [carregarDados]);

  const executar = async (fn: () => Promise<{ offline: boolean }>, ok: string) => {
    try {
      const { offline } = await fn();
      mostrarSnackbar(offline ? `${ok} (salvo offline)` : ok, 'sucesso');
    } catch (e) {
      mostrarSnackbar(e instanceof Error ? e.message : 'Operação falhou.', 'erro');
    }
  };

  const intervaloDatas = useMemo(() => {
    const agora = new Date();
    const fimHoje = new Date(
      agora.getFullYear(),
      agora.getMonth(),
      agora.getDate(),
      23,
      59,
      59,
      999
    );

    if (periodo === '7d') {
      const inicio = new Date(
        agora.getFullYear(),
        agora.getMonth(),
        agora.getDate() - 6,
        0,
        0,
        0,
        0
      );
      return { inicio, fim: fimHoje };
    }
    if (periodo === '30d') {
      const inicio = new Date(
        agora.getFullYear(),
        agora.getMonth(),
        agora.getDate() - 29,
        0,
        0,
        0,
        0
      );
      return { inicio, fim: fimHoje };
    }
    if (periodo === 'mes') {
      const inicio = new Date(agora.getFullYear(), agora.getMonth(), 1, 0, 0, 0, 0);
      return { inicio, fim: fimHoje };
    }
    if (periodo === 'personalizado') {
      const di = parseDataBr(dataInicioStr);
      const df = parseDataBr(dataFimStr);
      if (di) di.setHours(0, 0, 0, 0);
      if (df) df.setHours(23, 59, 59, 999);
      return { inicio: di, fim: df };
    }
    return { inicio: null, fim: null };
  }, [periodo, dataInicioStr, dataFimStr]);

  const comprasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return compras
      .filter((c) => {
        if (
          termo &&
          !c.nomeProduto.toLowerCase().includes(termo) &&
          !c.detalhes.toLowerCase().includes(termo) &&
          !(c.loteNome ?? '').toLowerCase().includes(termo)
        ) {
          return false;
        }
        if (intervaloDatas.inicio && c.dataCompra < intervaloDatas.inicio) return false;
        if (intervaloDatas.fim && c.dataCompra > intervaloDatas.fim) return false;
        return true;
      })
      .sort((a, b) => b.dataCompra.getTime() - a.dataCompra.getTime());
  }, [compras, busca, intervaloDatas]);

  const vendasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return vendas
      .filter((v) => {
        if (termo) {
          const nomes = obterComprasDaVenda(v, compras)
            .map((c) => c.nomeProduto.toLowerCase())
            .join(' ');
          const achou =
            nomes.includes(termo) ||
            v.compradorNome.toLowerCase().includes(termo) ||
            v.compradorTelefone.toLowerCase().includes(termo) ||
            v.observacaoVenda.toLowerCase().includes(termo) ||
            labelCanalVenda(v.canalVenda).toLowerCase().includes(termo);
          if (!achou) return false;
        }
        if (intervaloDatas.inicio && v.dataVenda < intervaloDatas.inicio) return false;
        if (intervaloDatas.fim && v.dataVenda > intervaloDatas.fim) return false;
        return true;
      })
      .sort((a, b) => b.dataVenda.getTime() - a.dataVenda.getTime());
  }, [vendas, compras, busca, intervaloDatas]);

  const resumoFiltrado = useMemo(() => {
    if (abaAtiva === 'compras') {
      const total = comprasFiltradas.reduce((acc, c) => acc + c.valorCompra, 0);
      return { qtd: comprasFiltradas.length, total, lucro: 0 };
    }
    const total = vendasFiltradas.reduce((acc, v) => acc + v.valorVenda, 0);
    const lucro = vendasFiltradas.reduce((acc, v) => acc + v.lucroReais, 0);
    return { qtd: vendasFiltradas.length, total, lucro };
  }, [abaAtiva, comprasFiltradas, vendasFiltradas]);

  const temFiltrosAtivos = busca.trim().length > 0 || periodo !== 'tudo';

  const limparFiltros = () => {
    setBusca('');
    setPeriodo('tudo');
    setDataInicioStr('');
    setDataFimStr('');
  };

  const larguraPill = larguraTabs > 8 ? (larguraTabs - 8) / 2 : 0;

  const selecionarAba = useCallback(
    (novaAba: 'compras' | 'vendas') => {
      if (novaAba === abaAtiva) return;
      const indoParaVendas = novaAba === 'vendas';
      setAbaAtiva(novaAba);

      const alvoPill = indoParaVendas ? larguraPill : 0;
      if (reduzirMovimento) {
        tabSlideX.set(alvoPill);
        listaOffsetX.set(0);
        listaOpacity.set(1);
        return;
      }

      const curva = Easing.bezier(0.22, 1, 0.36, 1);
      tabSlideX.set(withTiming(alvoPill, { duration: 220, easing: curva }));
      listaOffsetX.set(indoParaVendas ? 28 : -28);
      listaOpacity.set(0);
      listaOffsetX.set(withTiming(0, { duration: 220, easing: curva }));
      listaOpacity.set(withTiming(1, { duration: 200, easing: curva }));
    },
    [abaAtiva, larguraPill, reduzirMovimento, tabSlideX, listaOffsetX, listaOpacity]
  );

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tabSlideX.value }],
  }));

  const listaAnimStyle = useAnimatedStyle(() => ({
    opacity: listaOpacity.value,
    transform: [{ translateX: listaOffsetX.value }],
  }));

  const abrirWhatsApp = async (telefone: string, nomeProduto: string) => {
    const numero = telefoneParaWhatsApp(telefone);
    if (!numero) {
      mostrarSnackbar('Telefone inválido para abrir no WhatsApp.', 'aviso');
      return;
    }
    const msg = encodeURIComponent(`Olá! Sobre a compra do ${nomeProduto}:`);
    try {
      await Linking.openURL(`https://wa.me/${numero}?text=${msg}`);
    } catch {
      mostrarSnackbar('Não foi possível abrir o WhatsApp.', 'erro');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />

      <ScreenTransition>
        <View style={[styles.topoWrapper, isDesktop && styles.wrapperDesktop]}>
        <View
          style={[
            styles.tabsContainer,
            { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
          ]}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && Math.abs(w - larguraTabs) > 0.5) {
              setLarguraTabs(w);
              const pillW = (w - 8) / 2;
              tabSlideX.set(abaAtiva === 'vendas' ? pillW : 0);
            }
          }}
        >
          {larguraPill > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.tabIndicator,
                { width: larguraPill, backgroundColor: cores.primaria },
                indicatorStyle,
              ]}
            />
          )}

          <Pressable
            style={(state) => {
              const { hovered } = estaInteragindo(state);
              return [
                styles.tab,
                abaAtiva !== 'compras' && hovered
                  ? { backgroundColor: cores.fundoPressionado }
                  : undefined,
              ];
            }}
            onPress={() => selecionarAba('compras')}
            accessibilityRole="button"
            accessibilityState={{ selected: abaAtiva === 'compras' }}
          >
            <Text
              style={[
                styles.tabText,
                {
                  color:
                    abaAtiva === 'compras'
                      ? cores.textoSobrePrimaria
                      : cores.textoSecundario,
                },
              ]}
            >
              Compras ({compras.length})
            </Text>
          </Pressable>

          <Pressable
            style={(state) => {
              const { hovered } = estaInteragindo(state);
              return [
                styles.tab,
                abaAtiva !== 'vendas' && hovered
                  ? { backgroundColor: cores.fundoPressionado }
                  : undefined,
              ];
            }}
            onPress={() => selecionarAba('vendas')}
            accessibilityRole="button"
            accessibilityState={{ selected: abaAtiva === 'vendas' }}
          >
            <Text
              style={[
                styles.tabText,
                {
                  color:
                    abaAtiva === 'vendas'
                      ? cores.textoSobrePrimaria
                      : cores.textoSecundario,
                },
              ]}
            >
              Vendas ({vendas.length})
            </Text>
          </Pressable>
        </View>

        <View style={styles.buscaFiltroRow}>
          <View
            {...WEB_INPUT_SHELL_PROPS}
            style={[
              styles.buscaBox,
              SOMBRA_CARD,
              { flex: 1, backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <AppIcon name="search-outline" size={17} color={cores.textoTerciario} />
            <TextInput
              style={[styles.buscaInput, { color: cores.texto }]}
              placeholder={
                abaAtiva === 'compras'
                  ? 'Buscar por produto ou detalhe'
                  : 'Buscar por produto, comprador ou pagamento'
              }
              placeholderTextColor={cores.textoTerciario}
              value={busca}
              onChangeText={setBusca}
              accessibilityLabel="Buscar no histórico"
            />
            {busca.length > 0 && (
              <Pressable
                onPress={() => setBusca('')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Limpar busca"
              >
                <AppIcon name="close-circle" size={17} color={cores.textoTerciario} />
              </Pressable>
            )}
          </View>

          <BotaoFiltros
            ativos={periodo !== 'tudo' ? 1 : 0}
            onPress={() => setFiltrosAbertos(true)}
          />
        </View>

        <View
          style={[
            styles.resumoStrip,
            { backgroundColor: cores.fundoCard, borderColor: cores.borda },
          ]}
        >
          <View style={styles.resumoCol}>
            <Text style={[styles.resumoLabel, { color: cores.textoTerciario }]}>
              Registros
            </Text>
            <Text style={[styles.resumoValor, { color: cores.texto }]}>
              {resumoFiltrado.qtd}
            </Text>
          </View>
          <View style={[styles.resumoDiv, { backgroundColor: cores.divisor }]} />
          <View style={styles.resumoCol}>
            <Text style={[styles.resumoLabel, { color: cores.textoTerciario }]}>
              {abaAtiva === 'compras' ? 'Total investido' : 'Faturado'}
            </Text>
            <Text style={[styles.resumoValor, { color: cores.texto }]}>
              {formatarMoeda(resumoFiltrado.total)}
            </Text>
          </View>
          {abaAtiva === 'vendas' && (
            <>
              <View style={[styles.resumoDiv, { backgroundColor: cores.divisor }]} />
              <View style={styles.resumoCol}>
                <Text style={[styles.resumoLabel, { color: cores.textoTerciario }]}>
                  Lucro líquido
                </Text>
                <Text
                  style={[
                    styles.resumoValor,
                    { color: resumoFiltrado.lucro >= 0 ? cores.sucesso : cores.erro },
                  ]}
                >
                  {formatarMoeda(resumoFiltrado.lucro)}
                </Text>
              </View>
            </>
          )}
        </View>
      </View>

      <Animated.View style={[styles.listContainer, listaAnimStyle]}>
        {abaAtiva === 'compras' ? (
          <FlatList
            data={comprasFiltradas}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.flatlistContent, isDesktop && styles.wrapperDesktop]}
            refreshControl={
              <RefreshControl
                refreshing={atualizando}
                onRefresh={() => void onRefresh()}
                tintColor={cores.primaria}
                colors={[cores.primaria]}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <AppIcon name="bag-outline" size={30} color={cores.textoTerciario} />
                <Text style={[styles.emptyText, { color: cores.textoSecundario }]}>
                  Nenhuma compra encontrada para este filtro.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const disponivel = itemEmEstoque(item);
              const info = infoTipoItem(item);
              return (
                <View
                  {...WEB_CARD_PROPS}
                  style={[
                    styles.card,
                    SOMBRA_CARD,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.cardTitle, { color: cores.texto }]}>
                        {item.nomeProduto}
                      </Text>
                      <Text style={[styles.cardDate, { color: cores.textoTerciario }]}>
                        {formatarDataBr(item.dataCompra)} · {info.label}
                        {item.categoria ? ` · ${item.categoria}` : ''}
                        {item.loteNome ? ` · ${item.loteNome}` : ''}
                      </Text>
                    </View>
                    <Text style={[styles.cardValor, { color: cores.texto }]}>
                      {formatarMoeda(item.valorCompra)}
                    </Text>
                  </View>

                  {item.detalhes ? (
                    <Text
                      style={[styles.cardInfoSecundaria, { color: cores.textoSecundario }]}
                      numberOfLines={2}
                    >
                      {item.detalhes}
                    </Text>
                  ) : null}

                  <View style={[styles.cardFooter, { borderTopColor: cores.divisor }]}>
                    <View
                      style={[
                        styles.statusBadgeFooter,
                        {
                          backgroundColor:
                            item.status === 'vendido'
                              ? cores.sucessoSuave
                              : item.status === 'anunciado'
                                ? cores.avisoSuave
                                : cores.estoqueSuave,
                          borderColor:
                            item.status === 'vendido'
                              ? cores.sucessoBorda
                              : item.status === 'anunciado'
                                ? cores.avisoBorda
                                : cores.estoqueBorda,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeFooterText,
                          {
                            color:
                              item.status === 'vendido'
                                ? cores.sucesso
                                : item.status === 'anunciado'
                                  ? cores.aviso
                                  : cores.estoque,
                          },
                        ]}
                      >
                        {labelStatusItem(item.status)}
                      </Text>
                    </View>

                    {disponivel && (
                      <View style={styles.acoesRow}>
                        <Pressable
                          style={(state) => {
                            const { pressed, hovered } = state as {
                              pressed: boolean;
                              hovered?: boolean;
                            };
                            const ativo = pressed || hovered;
                            return [
                              styles.acaoPillPrimaria,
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
                          onPress={() =>
                            router.push({
                              pathname: '/(drawer)/venda/nova',
                              params: { compraId: item.id },
                            })
                          }
                          accessibilityRole="button"
                        >
                          {(state) => {
                            const { pressed, hovered } = state as {
                              pressed: boolean;
                              hovered?: boolean;
                            };
                            const ativo = pressed || hovered;
                            return (
                              <Text
                                style={[
                                  styles.acaoTexto,
                                  {
                                    color: ativo
                                      ? cores.textoSobrePrimaria
                                      : cores.primariaTexto,
                                  },
                                ]}
                              >
                                Vender
                              </Text>
                            );
                          }}
                        </Pressable>

                        <Pressable
                          style={(state) => {
                            const { ativo } = estaInteragindo(state);
                            return [
                              styles.btnMais,
                              {
                                backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                                borderColor: ativo ? cores.bordaForte : cores.borda,
                              },
                            ];
                          }}
                          onPress={() => {
                            setAcaoMenu({ tipo: 'compra', compra: item });
                            setAcaoMenuAberto(true);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Mais ações para ${item.nomeProduto}`}
                        >
                          <AppIcon
                            name="ellipsis-horizontal"
                            size={18}
                            color={cores.texto}
                          />
                        </Pressable>
                      </View>
                    )}
                  </View>
                </View>
              );
            }}
          />
        ) : (
          <FlatList
            data={vendasFiltradas}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.flatlistContent, isDesktop && styles.wrapperDesktop]}
            refreshControl={
              <RefreshControl
                refreshing={atualizando}
                onRefresh={() => void onRefresh()}
                tintColor={cores.primaria}
                colors={[cores.primaria]}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <AppIcon name="receipt-outline" size={30} color={cores.textoTerciario} />
                <Text style={[styles.emptyText, { color: cores.textoSecundario }]}>
                  Nenhuma venda encontrada para este filtro.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const itensDaVenda = obterComprasDaVenda(item, compras);
              const ehCombo = itensDaVenda.length > 1;
              const nomeProduto = formatarTituloVenda(item, compras);
              const temLucro = item.lucroReais >= 0;
              const temWhats = Boolean(telefoneParaWhatsApp(item.compradorTelefone));

              return (
                <View
                  {...WEB_CARD_PROPS}
                  style={[
                    styles.card,
                    SOMBRA_CARD,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.cardTitle, { color: cores.texto }]}>
                        {nomeProduto}
                      </Text>
                      <Text style={[styles.cardDate, { color: cores.textoTerciario }]}>
                        {formatarDataBr(item.dataVenda)}
                        {item.compradorNome ? ` · ${item.compradorNome}` : ''}
                      </Text>
                    </View>
                    <Text style={[styles.cardValor, { color: cores.texto }]}>
                      {formatarMoeda(item.valorVenda)}
                    </Text>
                  </View>

                  {ehCombo && (
                    <View
                      style={[
                        styles.comboLista,
                        { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                      ]}
                    >
                      <Text style={[styles.comboTitulo, { color: cores.primariaTexto }]}>
                        Combo · {itensDaVenda.length} itens
                      </Text>
                      {itensDaVenda.map((c) => (
                        <Text
                          key={c.id}
                          style={[styles.comboItemTexto, { color: cores.textoSecundario }]}
                          numberOfLines={1}
                        >
                          • {c.nomeProduto} ({formatarMoeda(c.valorCompra)})
                        </Text>
                      ))}
                    </View>
                  )}

                  <View style={styles.badgeRow}>
                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor: temLucro ? cores.sucessoSuave : cores.erroSuave,
                          borderColor: temLucro ? cores.sucessoBorda : cores.erroBorda,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          { color: temLucro ? cores.sucesso : cores.erro },
                        ]}
                      >
                        {temLucro ? 'Lucro' : 'Prejuízo'}: {formatarMoeda(item.lucroReais)} (
                        {formatarPorcentagem(item.margemLucroPorcentagem, 1)})
                      </Text>
                    </View>

                    {item.observacaoVenda ? (
                      <View
                        style={[
                          styles.badgePagamento,
                          {
                            backgroundColor: cores.primariaSuave,
                            borderColor: cores.primariaBorda,
                          },
                        ]}
                      >
                        <AppIcon
                          name="wallet-outline"
                          size={12}
                          color={cores.primariaTexto}
                        />
                        <Text
                          style={[
                            styles.badgePagamentoText,
                            { color: cores.primariaTexto },
                          ]}
                          numberOfLines={1}
                        >
                          {item.observacaoVenda}
                        </Text>
                      </View>
                    ) : null}

                    {labelCanalVenda(item.canalVenda) ? (
                      <View
                        style={[
                          styles.badgePagamento,
                          {
                            backgroundColor: cores.fundoSutil,
                            borderColor: cores.borda,
                          },
                        ]}
                      >
                        <AppIcon
                          name="storefront-outline"
                          size={12}
                          color={cores.textoSecundario}
                        />
                        <Text
                          style={[
                            styles.badgePagamentoText,
                            { color: cores.textoSecundario },
                          ]}
                          numberOfLines={1}
                        >
                          {labelCanalVenda(item.canalVenda)}
                        </Text>
                      </View>
                    ) : null}

                    {item.custosVenda && item.custosVenda > 0 ? (
                      <View
                        style={[
                          styles.badgePagamento,
                          {
                            backgroundColor: cores.avisoSuave,
                            borderColor: cores.avisoBorda,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.badgePagamentoText, { color: cores.aviso }]}
                          numberOfLines={1}
                        >
                          Custos {formatarMoeda(item.custosVenda)}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={[styles.cardFooter, { borderTopColor: cores.divisor }]}>
                    <View style={styles.acoesRow}>
                      <Pressable
                        style={(state) => {
                          const { pressed, hovered } = state as {
                            pressed: boolean;
                            hovered?: boolean;
                          };
                          const ativo = pressed || hovered;
                          return [
                            styles.acaoPillPrimaria,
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
                        onPress={() => {
                          setNotaSelecionada({ venda: item, itens: itensDaVenda });
                          setNotaAberta(true);
                        }}
                        accessibilityRole="button"
                      >
                        {(state) => {
                          const { pressed, hovered } = state as {
                            pressed: boolean;
                            hovered?: boolean;
                          };
                          const ativo = pressed || hovered;
                          return (
                            <>
                              <AppIcon
                                name="document-text-outline"
                                size={15}
                                color={ativo ? cores.textoSobrePrimaria : cores.primariaTexto}
                              />
                              <Text
                                style={[
                                  styles.acaoTexto,
                                  {
                                    color: ativo
                                      ? cores.textoSobrePrimaria
                                      : cores.primariaTexto,
                                  },
                                ]}
                              >
                                Nota
                              </Text>
                            </>
                          );
                        }}
                      </Pressable>

                      {temWhats && (
                        <Pressable
                          style={(state) => {
                            const { pressed, hovered } = estaInteragindo(state);
                            return [
                              styles.acaoPillWhatsApp,
                              {
                                backgroundColor: pressed
                                  ? '#17A44E'
                                  : hovered
                                    ? '#1EBE5D'
                                    : '#25D366',
                                borderColor: pressed
                                  ? '#159446'
                                  : hovered
                                    ? '#1AA852'
                                    : '#1EB958',
                              },
                            ];
                          }}
                          onPress={() =>
                            void abrirWhatsApp(item.compradorTelefone, nomeProduto)
                          }
                          accessibilityRole="button"
                        >
                          <AppIcon name="logo-whatsapp" size={15} color="#FFFFFF" />
                          <Text style={[styles.acaoTexto, { color: '#FFFFFF' }]}>
                            WhatsApp
                          </Text>
                        </Pressable>
                      )}

                      <Pressable
                        style={(state) => {
                          const { ativo } = estaInteragindo(state);
                          return [
                            styles.btnMais,
                            {
                              backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                              borderColor: ativo ? cores.bordaForte : cores.borda,
                            },
                          ];
                        }}
                        onPress={() => {
                          setAcaoMenu({
                            tipo: 'venda',
                            venda: item,
                            itens: itensDaVenda,
                            titulo: nomeProduto,
                          });
                          setAcaoMenuAberto(true);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Mais ações para venda de ${nomeProduto}`}
                      >
                        <AppIcon name="ellipsis-horizontal" size={18} color={cores.texto} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}
      </Animated.View>
      </ScreenTransition>

      <NotaVendaModal
        visible={notaAberta}
        venda={notaSelecionada?.venda ?? null}
        itens={notaSelecionada?.itens ?? []}
        onClose={() => setNotaAberta(false)}
      />

      {/* Menu "•••" de ações secundárias e destrutivas separadas */}
      <AnimatedSheetModal
        visible={acaoMenuAberto}
        onClose={() => setAcaoMenuAberto(false)}
      >
        {acaoMenu && (
          <View style={styles.filtroSheet}>
            <View style={styles.filtroSheetHeader}>
              <Text
                style={[styles.filtroSheetTitulo, { color: cores.texto, flex: 1 }]}
                numberOfLines={1}
              >
                {acaoMenu.tipo === 'compra' ? acaoMenu.compra.nomeProduto : acaoMenu.titulo}
              </Text>
              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.filtroSheetClose,
                    {
                      backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                      borderColor: ativo ? cores.bordaForte : cores.borda,
                    },
                  ];
                }}
                onPress={() => setAcaoMenuAberto(false)}
              >
                <AppIcon name="close" size={20} color={cores.texto} />
              </Pressable>
            </View>

            <View
              style={[
                styles.filtroLista,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.menuAcaoRow,
                    ativo && { backgroundColor: cores.fundoSutil },
                  ];
                }}
                onPress={() => {
                  setAcaoMenuAberto(false);
                  if (acaoMenu.tipo === 'compra') {
                    router.push({
                      pathname: '/(drawer)/compra/novo',
                      params: { id: acaoMenu.compra.id, origem: 'historico' },
                    });
                  } else {
                    router.push({
                      pathname: '/(drawer)/venda/nova',
                      params: { vendaId: acaoMenu.venda.id },
                    });
                  }
                }}
              >
                <AppIcon name="create-outline" size={20} color={cores.primaria} />
                <Text style={[styles.menuAcaoTxt, { color: cores.texto }]}>
                  {acaoMenu.tipo === 'compra' ? 'Editar item' : 'Editar venda'}
                </Text>
              </Pressable>

              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.menuAcaoRow,
                    { borderTopWidth: 1, borderTopColor: cores.divisor },
                    ativo && { backgroundColor: cores.erroSuave },
                  ];
                }}
                onPress={() => {
                  setAcaoMenuAberto(false);
                  if (acaoMenu.tipo === 'compra') {
                    const c = acaoMenu.compra;
                    confirmar(
                      'Excluir compra',
                      `Remover "${c.nomeProduto}" do estoque?`,
                      () => void executar(() => excluirCompra(c.id), 'Compra excluída.'),
                      'Excluir'
                    );
                  } else {
                    const v = acaoMenu.venda;
                    const ehCombo = acaoMenu.itens.length > 1;
                    confirmar(
                      'Estornar venda',
                      ehCombo
                        ? `Desfazer esta venda combo ("${acaoMenu.titulo}")? Todos os ${acaoMenu.itens.length} itens voltarão ao estoque.`
                        : `Desfazer a venda de "${acaoMenu.titulo}"? O item voltará ao estoque.`,
                      () => void executar(() => estornarVenda(v.id), 'Venda estornada.'),
                      'Estornar'
                    );
                  }
                }}
              >
                <AppIcon
                  name={
                    acaoMenu.tipo === 'compra'
                      ? 'trash-outline'
                      : 'return-up-back-outline'
                  }
                  size={20}
                  color={cores.erro}
                />
                <Text style={[styles.menuAcaoTxt, { color: cores.erro }]}>
                  {acaoMenu.tipo === 'compra' ? 'Excluir compra' : 'Estornar venda'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </AnimatedSheetModal>

      {/* Gaveta de filtros do Histórico */}
      <AnimatedSheetModal
        visible={filtrosAbertos}
        onClose={() => setFiltrosAbertos(false)}
      >
        <ScrollView contentContainerStyle={styles.filtroSheet}>
          <View style={styles.filtroSheetHeader}>
            <Text style={[styles.filtroSheetTitulo, { color: cores.texto }]}>
              Filtrar histórico
            </Text>
            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.filtroSheetClose,
                  {
                    backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                    borderColor: ativo ? cores.bordaForte : cores.borda,
                  },
                ];
              }}
              onPress={() => setFiltrosAbertos(false)}
            >
              <AppIcon name="close" size={20} color={cores.texto} />
            </Pressable>
          </View>

          <View
            style={[
              styles.filtroLista,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            {(
              [
                { id: 'tudo', label: 'Todo o período' },
                { id: '7d', label: 'Últimos 7 dias' },
                { id: '30d', label: 'Últimos 30 dias' },
                { id: 'mes', label: 'Este mês' },
                { id: 'personalizado', label: 'Período personalizado' },
              ] as const
            ).map((op, idx) => {
              const ativo = periodo === op.id;
              return (
                <Pressable
                  key={op.id}
                  style={(state) => {
                    const { ativo: hover } = estaInteragindo(state);
                    return [
                      styles.filtroListaRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: cores.divisor },
                      ativo && { backgroundColor: cores.primariaSuave },
                      hover && !ativo && { backgroundColor: cores.fundoSutil },
                    ];
                  }}
                  onPress={() => setPeriodo(op.id)}
                >
                  <Text
                    style={[
                      styles.filtroListaTxt,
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

          {periodo === 'personalizado' && (
            <View style={styles.filterContainer}>
              <View style={styles.filterGroup}>
                <Text style={[styles.filterLabel, { color: cores.textoSecundario }]}>
                  Data inicial
                </Text>
                <TextInput
                  style={[
                    styles.filterInput,
                    {
                      backgroundColor: cores.fundoCard,
                      borderColor: cores.bordaForte,
                      color: cores.texto,
                    },
                  ]}
                  placeholder="DD/MM/AAAA"
                  placeholderTextColor={cores.textoTerciario}
                  keyboardType="number-pad"
                  value={dataInicioStr}
                  onChangeText={(txt) => setDataInicioStr(maskData(txt))}
                />
              </View>
              <View style={styles.filterGroup}>
                <Text style={[styles.filterLabel, { color: cores.textoSecundario }]}>
                  Data final
                </Text>
                <TextInput
                  style={[
                    styles.filterInput,
                    {
                      backgroundColor: cores.fundoCard,
                      borderColor: cores.bordaForte,
                      color: cores.texto,
                    },
                  ]}
                  placeholder="DD/MM/AAAA"
                  placeholderTextColor={cores.textoTerciario}
                  keyboardType="number-pad"
                  value={dataFimStr}
                  onChangeText={(txt) => setDataFimStr(maskData(txt))}
                />
              </View>
            </View>
          )}

          <View style={styles.filtroRodape}>
            {temFiltrosAtivos && (
              <Pressable
                style={(state) => {
                  const { pressed, hovered, ativo } = estaInteragindo(state);
                  return [
                    styles.filtroBtnSec,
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
                onPress={() => {
                  limparFiltros();
                  setFiltrosAbertos(false);
                }}
              >
                <Text style={[styles.filtroBtnSecTxt, { color: cores.texto }]}>Limpar</Text>
              </Pressable>
            )}
            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.filtroBtnPrim,
                  { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
                ];
              }}
              onPress={() => setFiltrosAbertos(false)}
            >
              <Text style={[styles.filtroBtnPrimTxt, { color: cores.textoSobrePrimaria }]}>
                Aplicar
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </AnimatedSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  buscaFiltroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filtroSheet: {
    padding: ESPACAMENTO.lg,
    paddingTop: ESPACAMENTO.sm,
    gap: ESPACAMENTO.md,
  },
  filtroSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filtroSheetTitulo: {
    fontSize: 18,
    fontWeight: '700',
  },
  filtroSheetClose: {
    width: 38,
    height: 38,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filtroLista: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  filtroListaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    paddingHorizontal: 14,
  },
  filtroListaTxt: {
    fontSize: 14,
  },
  filtroRodape: {
    flexDirection: 'row',
    gap: 10,
  },
  filtroBtnSec: {
    flex: 1,
    minHeight: 44,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filtroBtnSecTxt: {
    fontSize: 14,
    fontWeight: '600',
  },
  filtroBtnPrim: {
    flex: 1.4,
    minHeight: 44,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filtroBtnPrimTxt: {
    fontSize: 14,
    fontWeight: '600',
  },
  topoWrapper: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.conteudo,
    alignSelf: 'center',
    paddingHorizontal: ESPACAMENTO.md,
    paddingTop: ESPACAMENTO.md,
    paddingBottom: ESPACAMENTO.sm,
    gap: 10,
  },
  wrapperDesktop: {
    maxWidth: LARGURA_MAXIMA_DESKTOP.conteudo,
    paddingHorizontal: ESPACAMENTO.lg,
  },
  tabsContainer: {
    flexDirection: 'row',
    position: 'relative',
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 3,
    overflow: 'hidden',
  },
  tabIndicator: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    borderRadius: RAIO.sm,
  },
  tab: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RAIO.sm,
    zIndex: 1,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  buscaBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  buscaInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  chipTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterContainer: {
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
  },
  filterGroup: {
    flex: 1,
    gap: 4,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterInput: {
    borderWidth: 1,
    borderRadius: RAIO.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    minHeight: 42,
    fontSize: 14,
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  resumoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RAIO.md,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  resumoCol: {
    flex: 1,
    gap: 2,
  },
  resumoDiv: {
    width: 1,
    height: 28,
    marginHorizontal: 10,
  },
  resumoLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  resumoValor: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  listContainer: {
    flex: 1,
  },
  flatlistContent: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.conteudo,
    alignSelf: 'center',
    padding: ESPACAMENTO.md,
    paddingTop: ESPACAMENTO.xs,
    paddingBottom: ESPACAMENTO.xxl,
    gap: 10,
  },
  card: {
    borderRadius: RAIO.md,
    padding: ESPACAMENTO.md,
    borderWidth: 1,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: ESPACAMENTO.md,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  cardDate: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  cardValor: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  cardInfoSecundaria: {
    fontSize: 13,
    lineHeight: 18,
  },
  comboLista: {
    borderRadius: RAIO.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
  },
  comboTitulo: {
    fontSize: 11,
    fontWeight: '700',
  },
  comboItemTexto: {
    fontSize: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  statusBadgeFooter: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadgeFooterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  badgePagamento: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    maxWidth: '100%',
  },
  badgePagamentoText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: ESPACAMENTO.sm,
    flexWrap: 'wrap',
  },
  acoesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
  acaoPillPrimaria: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  acaoPillWhatsApp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnMais: {
    width: 40,
    height: 40,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuAcaoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  menuAcaoTxt: {
    fontSize: 15,
    fontWeight: '600',
  },
  acaoTexto: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: ESPACAMENTO.xxl,
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
