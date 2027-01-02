/**
 * @file app/(drawer)/index.tsx
 * @description Dashboard Swiss App Shell: barra de ações, grade unificada de KPIs, estoque filtrável e painel de detalhe.
 */

import { AppIcon } from '../../src/components/AppIcon';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnimatedSheetModal } from '../../src/components/AnimatedSheetModal';
import { AnuncioComboDetalheModal } from '../../src/components/AnuncioComboDetalheModal';
import { CardCompra } from '../../src/components/CardCompra';
import {
  BotaoFiltros,
  FiltrosEstoqueModal,
  type FiltroStatusEstoque,
  type FiltroTipoEstoque,
  type OrdenacaoEstoque,
} from '../../src/components/FiltrosEstoqueModal';
import { LoadingOverlay } from '../../src/components/LoadingOverlay';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { ScreenTransition } from '../../src/components/ScreenTransition';
import {
  ESPACAMENTO,
  estaInteragindo,
  FONTES,
  LARGURA_MAXIMA,
  LARGURA_MAXIMA_DESKTOP,
  RAIO,
  RECURSOS,
  SOMBRA_CARD,
  WEB_CARD_PROPS,
  WEB_INPUT_SHELL_PROPS,
} from '../../src/constants';
import { useIsDesktop } from '../../src/hooks/useIsDesktop';
import { sugerirPrecoComMuse } from '../../src/services/museService';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useEstoqueStore } from '../../src/store/useEstoqueStore';
import { usePreferenciasStore } from '../../src/store/usePreferenciasStore';
import { useTheme } from '../../src/store/useThemeStore';
import { useUIStore } from '../../src/store/useUIStore';
import type { AnuncioCombo, Compra, StatusItemEstoque } from '../../src/types';
import { confirmar, exibirPopup } from '../../src/utils/alert';
import {
  calcularDiasEntre,
  calcularPrecoPorMargem,
  formatarDataBr,
  formatarMoeda,
  formatarPorcentagem,
  formatarTempoEstoque,
} from '../../src/utils/format';
import {
  anuncioComboAtivo,
  infoTipoItem,
  itemEmEstoque,
  obterComprasAtivasDoAnuncioCombo,
  STATUS_ESTOQUE_ATIVOS,
  tipoCanonicoDoItem,
} from '../../src/utils/lote';
import {
  montarContextoFinanceiro,
  type SugestaoPrecoMuse,
} from '../../src/utils/museContexto';

const MARGENS_SIMULACAO = [20, 35, 50];

export default function DashboardScreen() {
  const router = useRouter();
  const { cores } = useTheme();
  const isDesktop = useIsDesktop();
  const { mostrarSnackbar } = useUIStore();
  const { metaMensalLucro, alertaDiasEstoque } = usePreferenciasStore();
  const session = useAuthStore((s) => s.session);
  const {
    compras,
    vendas,
    anunciosCombo,
    resumo,
    status,
    erro,
    online,
    carregarDados,
    editarCompra,
    excluirCompra,
    limparErro,
  } = useEstoqueStore();

  const comboPorItem = useMemo(() => {
    const mapa = new Map<string, AnuncioCombo>();
    for (const a of anunciosCombo) {
      if (!anuncioComboAtivo(a, compras)) continue;
      for (const cid of a.compraIds) {
        if (!mapa.has(cid)) mapa.set(cid, a);
      }
    }
    return mapa;
  }, [anunciosCombo, compras]);

  const [atualizando, setAtualizando] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipoEstoque>('todos');
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatusEstoque>('todos');
  const [ordenacao, setOrdenacao] = useState<OrdenacaoEstoque>('recentes');
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [itemDetalhe, setItemDetalhe] = useState<Compra | null>(null);
  const [modalDetalheAberto, setModalDetalheAberto] = useState(false);
  const [anuncioComboDetalheId, setAnuncioComboDetalheId] = useState<string | null>(null);
  const [modalComboAberto, setModalComboAberto] = useState(false);
  const [alertaParadoFechado, setAlertaParadoFechado] = useState(false);
  const [modalParadosAberto, setModalParadosAberto] = useState(false);
  const [sugestaoMuse, setSugestaoMuse] = useState<SugestaoPrecoMuse | null>(null);
  const [carregandoMuse, setCarregandoMuse] = useState(false);

  const abrirDetalhe = useCallback((compra: Compra) => {
    setSugestaoMuse(null);
    setItemDetalhe(compra);
    setModalDetalheAberto(true);
  }, []);

  const fecharDetalhe = useCallback(() => {
    setModalDetalheAberto(false);
  }, []);

  const pedirSugestaoMuse = useCallback(async () => {
    if (!itemDetalhe || carregandoMuse) return;
    if (!online) {
      mostrarSnackbar('A sugestão com Meta Muse precisa de internet.', 'aviso');
      return;
    }
    setCarregandoMuse(true);
    try {
      const ctx = montarContextoFinanceiro(compras, vendas, resumo, {
        metaMensalLucro,
        alertaDiasEstoque,
      });
      const { sugestao } = await sugerirPrecoComMuse(itemDetalhe, ctx);
      setSugestaoMuse(sugestao);
    } catch (e) {
      mostrarSnackbar(
        e instanceof Error ? e.message : 'Não foi possível consultar o Meta Muse.',
        'erro'
      );
    } finally {
      setCarregandoMuse(false);
    }
  }, [
    itemDetalhe,
    carregandoMuse,
    online,
    compras,
    vendas,
    resumo,
    metaMensalLucro,
    alertaDiasEstoque,
    mostrarSnackbar,
  ]);

  useEffect(() => {
    if (session) {
      void carregarDados();
    }
  }, [session, carregarDados]);

  useEffect(() => {
    if (erro) {
      exibirPopup('Atenção', erro, limparErro);
    }
  }, [erro, limparErro]);

  const onRefresh = useCallback(async () => {
    setAtualizando(true);
    try {
      await carregarDados({ silencioso: true });
    } finally {
      setAtualizando(false);
    }
  }, [carregarDados]);

  const comprasDisponiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const filtradas = compras.filter((c) => {
      if (!itemEmEstoque(c)) return false;
      if (filtroTipo !== 'todos' && tipoCanonicoDoItem(c) !== filtroTipo) return false;
      if (filtroStatus !== 'todos' && c.status !== filtroStatus) return false;
      if (!termo) return true;
      return (
        c.nomeProduto.toLowerCase().includes(termo) ||
        (c.categoria ?? '').toLowerCase().includes(termo) ||
        c.detalhes.toLowerCase().includes(termo) ||
        (c.loteNome ?? '').toLowerCase().includes(termo)
      );
    });

    return filtradas.sort((a, b) => {
      if (ordenacao === 'antigos') return a.dataCompra.getTime() - b.dataCompra.getTime();
      if (ordenacao === 'maior_valor') return b.valorCompra - a.valorCompra;
      return b.dataCompra.getTime() - a.dataCompra.getTime();
    });
  }, [compras, busca, filtroTipo, filtroStatus, ordenacao]);

  const qtdFiltrosAtivos =
    (filtroTipo !== 'todos' ? 1 : 0) +
    (filtroStatus !== 'todos' ? 1 : 0) +
    (ordenacao !== 'recentes' ? 1 : 0);

  const temFiltroOuBusca = busca.trim().length > 0 || qtdFiltrosAtivos > 0;

  const limparFiltros = useCallback(() => {
    setBusca('');
    setFiltroTipo('todos');
    setFiltroStatus('todos');
    setOrdenacao('recentes');
  }, []);

  const irmaosLoteDisponiveis = useMemo(() => {
    if (!itemDetalhe?.loteId) return 0;
    return compras.filter(
      (c) =>
        itemEmEstoque(c) &&
        c.loteId === itemDetalhe.loteId &&
        c.id !== itemDetalhe.id
    ).length;
  }, [compras, itemDetalhe]);

  const totalDisponiveis = useMemo(
    () => compras.filter(itemEmEstoque).length,
    [compras]
  );

  const itensParados = useMemo(
    () =>
      compras
        .filter(
          (c) => itemEmEstoque(c) && calcularDiasEntre(c.dataCompra) >= alertaDiasEstoque
        )
        .sort((a, b) => a.dataCompra.getTime() - b.dataCompra.getTime()),
    [compras, alertaDiasEstoque]
  );

  const itensParadosCount = itensParados.length;

  const alterarStatusRapido = useCallback(
    async (compra: Compra, novoStatus: Exclude<StatusItemEstoque, 'vendido'>) => {
      if (compra.status === novoStatus) return;
      setItemDetalhe({ ...compra, status: novoStatus });
      try {
        const { offline } = await editarCompra(compra.id, { status: novoStatus });
        mostrarSnackbar(offline ? 'Status salvo offline.' : 'Status atualizado.', 'sucesso');
      } catch (e) {
        setItemDetalhe(compra);
        mostrarSnackbar(
          e instanceof Error ? e.message : 'Não foi possível atualizar o status.',
          'erro'
        );
      }
    },
    [editarCompra, mostrarSnackbar]
  );

  const progressoMeta =
    metaMensalLucro > 0
      ? Math.max(0, Math.min(100, (resumo.lucroMes / metaMensalLucro) * 100))
      : 0;

  const abrirVenda = useCallback(
    (compra: Compra, precoSugerido?: number) => {
      setModalDetalheAberto(false);
      setSugestaoMuse(null);
      const preco =
        precoSugerido && precoSugerido > 0
          ? precoSugerido
          : compra.precoAnunciado && compra.precoAnunciado > 0
            ? compra.precoAnunciado
            : undefined;
      router.push({
        pathname: '/(drawer)/venda/nova',
        params: {
          compraId: compra.id,
          ...(preco ? { precoSugerido: String(preco) } : {}),
        },
      });
    },
    [router]
  );

  const abrirEdicao = useCallback(
    (compra: Compra) => {
      setModalDetalheAberto(false);
      router.push({
        pathname: '/(drawer)/compra/novo',
        params: { id: compra.id, origem: 'inicio' },
      });
    },
    [router]
  );

  const confirmarExclusao = useCallback(
    (compra: Compra) => {
      setModalDetalheAberto(false);
      confirmar(
        'Excluir produto',
        `Remover "${compra.nomeProduto}" do estoque?`,
        async () => {
          try {
            const { offline } = await excluirCompra(compra.id);
            mostrarSnackbar(
              offline ? 'Exclusão salva offline.' : 'Produto removido do estoque.',
              'sucesso'
            );
          } catch (e) {
            mostrarSnackbar(
              e instanceof Error ? e.message : 'Não foi possível excluir o produto.',
              'erro'
            );
          }
        },
        'Excluir'
      );
    },
    [excluirCompra, mostrarSnackbar]
  );

  const linhasEstoque = useMemo<Compra[][]>(() => {
    if (!isDesktop) return comprasDisponiveis.map((c) => [c]);
    const pares: Compra[][] = [];
    for (let i = 0; i < comprasDisponiveis.length; i += 2) {
      pares.push(comprasDisponiveis.slice(i, i + 2));
    }
    return pares;
  }, [comprasDisponiveis, isDesktop]);

  const abrirDetalheCombo = useCallback((anuncio: AnuncioCombo) => {
    setAnuncioComboDetalheId(anuncio.id);
    setModalComboAberto(true);
  }, []);

  const abrirVendaCombo = useCallback(
    (anuncio: AnuncioCombo, itens: Compra[]) => {
      setModalComboAberto(false);
      const idsAtivos = itens.map((c) => c.id);
      if (idsAtivos.length === 0) return;
      router.push({
        pathname: '/(drawer)/venda/nova',
        params: {
          compraIds: idsAtivos.join(','),
          precoSugerido: String(anuncio.precoAnunciado),
        },
      });
    },
    [router]
  );

  const anuncioComboDetalhe = useMemo(
    () =>
      anuncioComboDetalheId
        ? anunciosCombo.find((a) => a.id === anuncioComboDetalheId) ?? null
        : null,
    [anunciosCombo, anuncioComboDetalheId]
  );

  const itensDoComboDetalhe = useMemo(
    () =>
      anuncioComboDetalhe
        ? obterComprasAtivasDoAnuncioCombo(anuncioComboDetalhe, compras)
        : [],
    [anuncioComboDetalhe, compras]
  );

  const renderLinhaCompra = useCallback(
    ({ item: par }: { item: Compra[] }) => {
      if (!isDesktop) {
        const c = par[0];
        return (
          <View style={styles.itemWrapper}>
            <CardCompra
              compra={c}
              alertaDias={alertaDiasEstoque}
              anuncioCombo={comboPorItem.get(c.id)}
              onPress={abrirDetalhe}
              onVender={abrirVenda}
              onAbrirCombo={abrirDetalheCombo}
            />
          </View>
        );
      }

      return (
        <View style={[styles.itemWrapper, styles.wrapperDesktop, styles.gridRowDesktop]}>
          <View style={styles.gridColDesktop}>
            <CardCompra
              compra={par[0]}
              alertaDias={alertaDiasEstoque}
              anuncioCombo={comboPorItem.get(par[0].id)}
              onPress={abrirDetalhe}
              onVender={abrirVenda}
              onAbrirCombo={abrirDetalheCombo}
            />
          </View>
          {par[1] ? (
            <View style={styles.gridColDesktop}>
              <CardCompra
                compra={par[1]}
                alertaDias={alertaDiasEstoque}
                anuncioCombo={comboPorItem.get(par[1].id)}
                onPress={abrirDetalhe}
                onVender={abrirVenda}
                onAbrirCombo={abrirDetalheCombo}
              />
            </View>
          ) : (
            <View style={styles.gridColDesktop} />
          )}
        </View>
      );
    },
    [isDesktop, alertaDiasEstoque, comboPorItem, abrirDetalhe, abrirVenda, abrirDetalheCombo]
  );

  if (status === 'carregando' && compras.length === 0) {
    return <LoadingOverlay mensagem="Carregando seu estoque..." />;
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />

      <ScreenTransition>
        <FlashList
          data={linhasEstoque}
          renderItem={renderLinhaCompra}
          keyExtractor={(par) => par.map((c) => c.id).join('_')}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={{ height: isDesktop ? 12 : 8 }} />}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={() => void onRefresh()}
            tintColor={cores.primaria}
            colors={[cores.primaria]}
          />
        }
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={[styles.headerWrapper, isDesktop && styles.wrapperDesktop]}>
            {/* 1. Barra de título e ações (secundário à esquerda, principal azul à direita) */}
            <View style={styles.toolbar}>
              <View style={styles.toolbarTituloArea}>
                <Text
                  style={[
                    styles.paginaTitulo,
                    isDesktop && styles.paginaTituloDesktop,
                    { color: cores.texto },
                  ]}
                >
                  Início
                </Text>
                <Text
                  style={[
                    styles.paginaSubtitulo,
                    isDesktop && styles.rotuloDesktop,
                    { color: cores.textoSecundario },
                  ]}
                >
                  {totalDisponiveis}{' '}
                  {totalDisponiveis === 1 ? 'item em estoque' : 'itens em estoque'}
                </Text>
              </View>

              <View style={styles.toolbarAcoes}>
                <Pressable
                  style={(state) => {
                    const { pressed, hovered, ativo } = estaInteragindo(state);
                    return [
                      styles.btnSecundario,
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
                  onPress={() => router.push('/(drawer)/venda/nova')}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.btnTexto,
                      isDesktop && styles.btnTextoDesktop,
                      { color: cores.texto },
                    ]}
                  >
                    Registrar venda
                  </Text>
                </Pressable>

                <Pressable
                  style={(state) => {
                    const { ativo } = estaInteragindo(state);
                    return [
                      styles.btnPrimario,
                      { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
                    ];
                  }}
                  onPress={() => router.push('/(drawer)/compra/novo')}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.btnTexto,
                      isDesktop && styles.btnTextoDesktop,
                      { color: cores.textoSobrePrimaria },
                    ]}
                  >
                    Nova compra
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* 2. Bento Grid de KPIs no Desktop / Superfície Swiss compacta no Mobile */}
            {isDesktop ? (
              <View style={styles.kpiBentoGrid}>
                {/* Tile 1: Destaque — Lucro do mês + Meta */}
                <View
                  {...WEB_CARD_PROPS}
                  style={[
                    styles.kpiBentoHero,
                    SOMBRA_CARD,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <View
                    style={[styles.kpiBentoTopoBarra, { backgroundColor: cores.primaria }]}
                  />
                  <View style={styles.kpiBentoHeroBody}>
                    <View style={styles.kpiDestaqueTopo}>
                      <View style={{ gap: 4 }}>
                        <Text style={[styles.kpiLabel, { color: cores.textoSecundario }]}>
                          Lucro do mês
                        </Text>
                        <Text
                          style={[
                            styles.kpiValorPrincipal,
                            styles.kpiValorPrincipalDesktop,
                            {
                              color:
                                resumo.lucroMes < 0
                                  ? cores.erro
                                  : resumo.lucroMes > 0
                                    ? cores.sucesso
                                    : cores.texto,
                            },
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          {formatarMoeda(resumo.lucroMes)}
                        </Text>
                      </View>

                      <Pressable
                        style={(state) => {
                          const { pressed, hovered } = estaInteragindo(state);
                          return [
                            styles.metaLinkBtn,
                            {
                              backgroundColor: pressed
                                ? cores.fundoPressionado
                                : hovered
                                  ? cores.primariaSuave
                                  : cores.fundoSutil,
                              borderColor: hovered ? cores.primariaBorda : cores.borda,
                            },
                          ];
                        }}
                        onPress={() => router.push('/(drawer)/configuracoes')}
                        accessibilityRole="button"
                        accessibilityLabel="Configurar meta mensal"
                      >
                        <Text style={[styles.metaLinkTexto, { color: cores.textoSecundario }]}>
                          {metaMensalLucro > 0
                            ? `${formatarPorcentagem(progressoMeta, 0)} da meta`
                            : 'Definir meta'}
                        </Text>
                      </Pressable>
                    </View>

                    {metaMensalLucro > 0 ? (
                      <View style={styles.metaBarraBloco}>
                        <View style={[styles.metaTrilha, { backgroundColor: cores.fundoSutil }]}>
                          <View
                            style={[
                              styles.metaPreenchimento,
                              {
                                width: `${progressoMeta}%`,
                                backgroundColor:
                                  progressoMeta >= 100 ? cores.sucesso : cores.primaria,
                              },
                            ]}
                          />
                        </View>
                        <Text style={[styles.metaLegenda, { color: cores.textoTerciario }]}>
                          Meta mensal: {formatarMoeda(metaMensalLucro)}
                        </Text>
                      </View>
                    ) : (
                      <Text style={[styles.kpiBentoHint, { color: cores.textoTerciario }]}>
                        Resultado líquido realizado no mês atual
                      </Text>
                    )}
                  </View>
                </View>

                {/* Tile 2: Capital em estoque */}
                <View
                  {...WEB_CARD_PROPS}
                  style={[
                    styles.kpiBentoTile,
                    SOMBRA_CARD,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <Text style={[styles.kpiLabel, { color: cores.textoSecundario }]}>
                    Em estoque
                  </Text>
                  <Text
                    style={[styles.kpiBentoValor, { color: cores.texto }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatarMoeda(resumo.valorInvestido)}
                  </Text>
                  <Text style={[styles.kpiBentoHint, { color: cores.textoTerciario }]}>
                    {totalDisponiveis} {totalDisponiveis === 1 ? 'item ativo' : 'itens ativos'}
                  </Text>
                </View>

                {/* Tile 3: Lucro no ano */}
                <View
                  {...WEB_CARD_PROPS}
                  style={[
                    styles.kpiBentoTile,
                    SOMBRA_CARD,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <Text style={[styles.kpiLabel, { color: cores.textoSecundario }]}>
                    Lucro no ano
                  </Text>
                  <Text
                    style={[
                      styles.kpiBentoValor,
                      {
                        color:
                          resumo.lucroAno < 0
                            ? cores.erro
                            : resumo.lucroAno > 0
                              ? cores.sucesso
                              : cores.texto,
                      },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatarMoeda(resumo.lucroAno)}
                  </Text>
                  <Text style={[styles.kpiBentoHint, { color: cores.textoTerciario }]}>
                    {vendas.length} {vendas.length === 1 ? 'venda registrada' : 'vendas registradas'}
                  </Text>
                </View>

                {/* Tile 4: Margem sobre faturamento */}
                <View
                  {...WEB_CARD_PROPS}
                  style={[
                    styles.kpiBentoTile,
                    SOMBRA_CARD,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <Text
                    style={[styles.kpiLabel, { color: cores.textoSecundario }]}
                    numberOfLines={1}
                  >
                    Margem média
                  </Text>
                  <Text
                    style={[styles.kpiBentoValor, { color: cores.primaria }]}
                    numberOfLines={1}
                  >
                    {formatarPorcentagem(resumo.mediaMargemLucro, 1)}
                  </Text>
                  <Text style={[styles.kpiBentoHint, { color: cores.textoTerciario }]}>
                    sobre faturamento
                  </Text>
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.kpiLedger,
                  SOMBRA_CARD,
                  { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                ]}
              >
                {/* Linha principal: Lucro do mês + Meta */}
                <View style={styles.kpiDestaqueRow}>
                  <View style={[styles.kpiFaixaAzul, { backgroundColor: cores.primaria }]} />
                  <View style={styles.kpiDestaqueConteudo}>
                    <View style={styles.kpiDestaqueTopo}>
                      <View style={{ gap: 2 }}>
                        <Text style={[styles.kpiLabel, { color: cores.textoSecundario }]}>
                          Lucro do mês
                        </Text>
                        <Text
                          style={[
                            styles.kpiValorPrincipal,
                            { color: resumo.lucroMes < 0 ? cores.erro : cores.texto },
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          {formatarMoeda(resumo.lucroMes)}
                        </Text>
                      </View>

                      <Pressable
                        style={(state) => {
                          const { pressed, hovered } = estaInteragindo(state);
                          return [
                            styles.metaLinkBtn,
                            {
                              backgroundColor: pressed
                                ? cores.fundoPressionado
                                : hovered
                                  ? cores.primariaSuave
                                  : cores.fundoSutil,
                              borderColor: hovered ? cores.primariaBorda : cores.borda,
                            },
                          ];
                        }}
                        onPress={() => router.push('/(drawer)/configuracoes')}
                        accessibilityRole="button"
                        accessibilityLabel="Configurar meta mensal"
                      >
                        <Text style={[styles.metaLinkTexto, { color: cores.textoSecundario }]}>
                          {metaMensalLucro > 0
                            ? `${formatarPorcentagem(progressoMeta, 0)} da meta`
                            : 'Definir meta'}
                        </Text>
                      </Pressable>
                    </View>

                    {metaMensalLucro > 0 && (
                      <View style={styles.metaBarraBloco}>
                        <View style={[styles.metaTrilha, { backgroundColor: cores.fundoSutil }]}>
                          <View
                            style={[
                              styles.metaPreenchimento,
                              {
                                width: `${progressoMeta}%`,
                                backgroundColor:
                                  progressoMeta >= 100 ? cores.sucesso : cores.primaria,
                              },
                            ]}
                          />
                        </View>
                        <Text style={[styles.metaLegenda, { color: cores.textoTerciario }]}>
                          Meta: {formatarMoeda(metaMensalLucro)}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                {/* Linha secundária: 3 métricas alinhadas com divisores verticais */}
                <View style={[styles.kpiSubRow, { borderTopColor: cores.divisor }]}>
                  <View style={styles.kpiCelula}>
                    <Text style={[styles.kpiSubLabel, { color: cores.textoSecundario }]}>
                      Em estoque
                    </Text>
                    <Text
                      style={[styles.kpiSubValor, { color: cores.texto }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {formatarMoeda(resumo.valorInvestido)}
                    </Text>
                  </View>

                  <View style={[styles.kpiDivisorV, { backgroundColor: cores.divisor }]} />

                  <View style={styles.kpiCelula}>
                    <Text style={[styles.kpiSubLabel, { color: cores.textoSecundario }]}>
                      Lucro no ano
                    </Text>
                    <Text
                      style={[
                        styles.kpiSubValor,
                        { color: resumo.lucroAno < 0 ? cores.erro : cores.texto },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {formatarMoeda(resumo.lucroAno)}
                    </Text>
                  </View>

                  <View style={[styles.kpiDivisorV, { backgroundColor: cores.divisor }]} />

                  <View style={styles.kpiCelula}>
                    <Text
                      style={[styles.kpiSubLabel, { color: cores.textoSecundario }]}
                      numberOfLines={1}
                    >
                      Margem s/ fat.
                    </Text>
                    <Text
                      style={[styles.kpiSubValor, { color: cores.primaria }]}
                      numberOfLines={1}
                    >
                      {formatarPorcentagem(resumo.mediaMargemLucro, 1)}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Alerta dispensável de itens parados (vermelho) */}
            {itensParadosCount > 0 && !alertaParadoFechado && (
              <View
                style={[
                  styles.alertaParado,
                  {
                    backgroundColor: cores.erroSuave,
                    borderColor: cores.erroBorda,
                  },
                ]}
              >
                <Pressable
                  style={(state) => {
                    const { pressed, hovered } = estaInteragindo(state);
                    return [
                      styles.alertaParadoConteudo,
                      (pressed || hovered) && { opacity: 0.78 },
                    ];
                  }}
                  onPress={() => setModalParadosAberto(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ver ${itensParadosCount} itens há mais de ${alertaDiasEstoque} dias em estoque`}
                >
                  <AppIcon name="time-outline" size={17} color={cores.erro} />
                  <Text style={[styles.alertaParadoTexto, { color: cores.erro }]}>
                    {itensParadosCount}{' '}
                    {itensParadosCount === 1
                      ? `item há mais de ${alertaDiasEstoque} dias em estoque`
                      : `itens há mais de ${alertaDiasEstoque} dias em estoque`}
                  </Text>
                  <Text style={[styles.alertaParadoAcao, { color: cores.erro }]}>Ver</Text>
                </Pressable>

                <View
                  style={[styles.alertaParadoDivisor, { backgroundColor: cores.erroBorda }]}
                />

                <Pressable
                  style={(state) => {
                    const { pressed, hovered } = estaInteragindo(state);
                    return [
                      styles.alertaParadoFechar,
                      (pressed || hovered) && { backgroundColor: cores.erroBorda },
                    ];
                  }}
                  onPress={() => setAlertaParadoFechado(true)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Fechar alerta de itens parados"
                >
                  <AppIcon name="close" size={16} color={cores.erro} />
                </Pressable>
              </View>
            )}

            {/* 3. Barra de filtros do estoque */}
            <View style={styles.secaoRow}>
              <Text
                style={[
                  styles.secaoTitulo,
                  isDesktop && styles.secaoTituloDesktop,
                  { color: cores.texto },
                ]}
              >
                Estoque disponível
              </Text>
              {totalDisponiveis > 0 && (
                <Text
                  style={[
                    styles.secaoContagem,
                    isDesktop && styles.rotuloDesktop,
                    { color: cores.textoSecundario },
                  ]}
                >
                  {comprasDisponiveis.length} de {totalDisponiveis}
                </Text>
              )}
            </View>

            {totalDisponiveis > 0 && (
              <View style={styles.buscaFiltroRow}>
                <View
                  {...WEB_INPUT_SHELL_PROPS}
                  style={[
                    styles.buscaBox,
                    { flex: 1, backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <AppIcon name="search-outline" size={18} color={cores.textoTerciario} />
                  <TextInput
                    style={[styles.buscaInput, { color: cores.texto }]}
                    placeholder="Buscar produto, categoria ou lote"
                    placeholderTextColor={cores.textoTerciario}
                    value={busca}
                    onChangeText={setBusca}
                    accessibilityLabel="Buscar no estoque"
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
                  ativos={qtdFiltrosAtivos}
                  onPress={() => setFiltrosAbertos(true)}
                />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.itemWrapper}>
            <View
              style={[
                styles.emptyCard,
                SOMBRA_CARD,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <View
                style={[
                  styles.emptyIconBox,
                  { backgroundColor: cores.primariaSuave, borderColor: cores.primariaBorda },
                ]}
              >
                <AppIcon
                  name={temFiltroOuBusca ? 'options-outline' : 'cube-outline'}
                  size={24}
                  color={cores.primaria}
                />
              </View>
              <Text style={[styles.emptyTitulo, { color: cores.texto }]}>
                {temFiltroOuBusca ? 'Nenhum item neste filtro' : 'Nenhum item em estoque'}
              </Text>
              <Text style={[styles.emptySubtitulo, { color: cores.textoSecundario }]}>
                {temFiltroOuBusca
                  ? 'Nenhum item corresponde aos filtros ou à busca atual.'
                  : 'Registre sua primeira compra para acompanhar capital investido e lucros.'}
              </Text>
              {temFiltroOuBusca ? (
                <Pressable
                  style={(state) => {
                    const { ativo } = estaInteragindo(state);
                    return [
                      styles.emptyBtn,
                      {
                        backgroundColor: ativo ? cores.primariaBorda : cores.primariaSuave,
                        borderColor: ativo ? cores.primaria : cores.primariaBorda,
                        borderWidth: 1,
                      },
                    ];
                  }}
                  onPress={limparFiltros}
                  accessibilityRole="button"
                >
                  <Text style={[styles.emptyBtnTexto, { color: cores.primariaTexto }]}>
                    Limpar filtros
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  style={(state) => {
                    const { ativo } = estaInteragindo(state);
                    return [
                      styles.emptyBtn,
                      { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
                    ];
                  }}
                  onPress={() => router.push('/(drawer)/compra/novo')}
                  accessibilityRole="button"
                >
                  <Text style={[styles.emptyBtnTexto, { color: cores.textoSobrePrimaria }]}>
                    Registrar primeira compra
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        }
      />
      </ScreenTransition>

      <FiltrosEstoqueModal
        visible={filtrosAbertos}
        onClose={() => setFiltrosAbertos(false)}
        filtroTipo={filtroTipo}
        onChangeTipo={setFiltroTipo}
        filtroStatus={filtroStatus}
        onChangeStatus={setFiltroStatus}
        ordenacao={ordenacao}
        onChangeOrdenacao={setOrdenacao}
        onLimpar={() => {
          limparFiltros();
          setFiltrosAbertos(false);
        }}
      />

      {/* Painel de Detalhes do Produto */}
      <AnimatedSheetModal visible={modalDetalheAberto} onClose={fecharDetalhe}>
        {itemDetalhe && (
          <ScrollView contentContainerStyle={styles.modalScroll}>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[styles.modalTitulo, { color: cores.texto }]}>
                      {itemDetalhe.nomeProduto}
                    </Text>
                    <Text style={[styles.modalSubtitulo, { color: cores.textoSecundario }]}>
                      Comprado em {formatarDataBr(itemDetalhe.dataCompra)} ·{' '}
                      {formatarTempoEstoque(calcularDiasEntre(itemDetalhe.dataCompra))}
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
                    onPress={fecharDetalhe}
                    accessibilityRole="button"
                    accessibilityLabel="Fechar detalhes"
                  >
                    <AppIcon name="close" size={18} color={cores.texto} />
                  </Pressable>
                </View>

                <View
                  style={[
                    styles.detalheCard,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <View style={itemDetalhe.fotoUrl ? styles.detalheTopoComFoto : undefined}>
                    {itemDetalhe.fotoUrl ? (
                      <Image
                        source={{ uri: itemDetalhe.fotoUrl }}
                        style={[styles.detalheFotoMini, { borderColor: cores.borda }]}
                        resizeMode="cover"
                      />
                    ) : null}

                    <View style={styles.detalheMetricasCol}>
                      <View style={styles.detalheLinha}>
                        <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                          Custo alocado
                        </Text>
                        <Text style={[styles.detalheValor, { color: cores.texto }]}>
                          {formatarMoeda(itemDetalhe.valorCompra)}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.detalheLinha,
                          { borderTopWidth: 1, borderTopColor: cores.divisor, paddingTop: 10 },
                        ]}
                      >
                        <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                          Tipo
                        </Text>
                        <Text style={[styles.detalheTexto, { color: cores.texto, fontWeight: '600' }]}>
                          {infoTipoItem(itemDetalhe).label}
                          {itemDetalhe.categoria ? ` · ${itemDetalhe.categoria}` : ''}
                        </Text>
                      </View>

                      {typeof itemDetalhe.precoAnunciado === 'number' &&
                        itemDetalhe.precoAnunciado > 0 && (
                          <View
                            style={[
                              styles.detalheLinha,
                              { borderTopWidth: 1, borderTopColor: cores.divisor, paddingTop: 10 },
                            ]}
                          >
                            <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                              Preço anunciado
                            </Text>
                            <Text style={[styles.detalheValor, { color: cores.primaria }]}>
                              {formatarMoeda(itemDetalhe.precoAnunciado)}
                            </Text>
                          </View>
                        )}
                    </View>
                  </View>

                  <View
                    style={[
                      styles.detalheBloco,
                      { borderTopColor: cores.divisor },
                    ]}
                  >
                    <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                      Status no estoque
                    </Text>
                    <View style={styles.tipoFiltroRow}>
                      {STATUS_ESTOQUE_ATIVOS.map((st) => {
                        const ativo = itemDetalhe.status === st.valor;
                        const ehAnunciado = st.valor === 'anunciado';
                        const bgAtivo = ehAnunciado ? cores.avisoSuave : cores.estoqueSuave;
                        const bdAtivo = ehAnunciado ? cores.avisoBorda : cores.estoqueBorda;
                        const corStatus = ehAnunciado ? cores.aviso : cores.estoque;
                        return (
                          <Pressable
                            key={st.valor}
                            style={(state) => {
                              const { hovered } = estaInteragindo(state);
                              return [
                                styles.tipoFiltroChip,
                                {
                                  flex: 1,
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 7,
                                  backgroundColor:
                                    ativo || hovered ? bgAtivo : cores.fundoInput,
                                  borderColor: ativo || hovered ? bdAtivo : cores.borda,
                                },
                              ];
                            }}
                            onPress={() => void alterarStatusRapido(itemDetalhe, st.valor)}
                          >
                            <View
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: RAIO.full,
                                backgroundColor: corStatus,
                              }}
                            />
                            <Text
                              style={[
                                styles.tipoFiltroTexto,
                                { color: ativo ? corStatus : cores.textoSecundario },
                              ]}
                            >
                              {st.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {itemDetalhe.loteNome ? (
                    <View style={[styles.detalheBloco, { borderTopColor: cores.divisor }]}>
                      <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                        Lote de origem
                      </Text>
                      <Text style={[styles.detalheTexto, { color: cores.texto }]}>
                        {itemDetalhe.loteNome}
                        {irmaosLoteDisponiveis > 0
                          ? ` · +${irmaosLoteDisponiveis} ${irmaosLoteDisponiveis === 1 ? 'item do lote ainda em estoque' : 'itens do lote ainda em estoque'}`
                          : ''}
                      </Text>
                    </View>
                  ) : null}

                  {itemDetalhe.detalhes ? (
                    <View style={[styles.detalheBloco, { borderTopColor: cores.divisor }]}>
                      <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                        Detalhes do produto
                      </Text>
                      <Text style={[styles.detalheTexto, { color: cores.texto }]}>
                        {itemDetalhe.detalhes}
                      </Text>
                    </View>
                  ) : null}

                  {itemDetalhe.observacao ? (
                    <View style={[styles.detalheBloco, { borderTopColor: cores.divisor }]}>
                      <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                        Observação interna
                      </Text>
                      <Text style={[styles.detalheTexto, { color: cores.texto }]}>
                        {itemDetalhe.observacao}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Simulador rápido de preço (oculto quando o custo é zero) */}
                {itemDetalhe.valorCompra > 0 && (
                  <View style={styles.simuladorBloco}>
                    <View style={styles.simuladorHeaderRow}>
                      <Text style={[styles.simuladorTitulo, { color: cores.texto }]}>
                        Simulador de margem
                      </Text>
                      {RECURSOS.assistenteIA && (
                        <Pressable
                          style={({ pressed }) => [
                            styles.btnMuseInline,
                            {
                              backgroundColor: pressed ? cores.primariaBorda : cores.primariaSuave,
                              borderColor: cores.primariaBorda,
                            },
                          ]}
                          onPress={() => void pedirSugestaoMuse()}
                          disabled={carregandoMuse}
                          accessibilityRole="button"
                        >
                          {carregandoMuse ? (
                            <ActivityIndicator size="small" color={cores.primaria} />
                          ) : (
                            <>
                              <AppIcon
                                name="hardware-chip-outline"
                                size={14}
                                color={cores.primariaTexto}
                              />
                              <Text style={[styles.btnMuseInlineTexto, { color: cores.primariaTexto }]}>
                                Sugerir com Muse
                              </Text>
                            </>
                          )}
                        </Pressable>
                      )}
                    </View>

                    {sugestaoMuse ? (
                      <View style={styles.museSugestaoWrap}>
                        <View style={styles.simuladorGrid}>
                          {(
                            [
                              sugestaoMuse.rapido,
                              sugestaoMuse.recomendado,
                              sugestaoMuse.margemAlta,
                            ] as const
                          ).map((faixa, idx) => {
                            const lucro = faixa.preco - itemDetalhe.valorCompra;
                            const destaque = idx === 1;
                            return (
                              <Pressable
                                key={faixa.rotulo + idx}
                                style={({ pressed }) => [
                                  styles.simuladorCard,
                                  {
                                    backgroundColor: pressed
                                      ? cores.fundoSutil
                                      : destaque
                                        ? cores.primariaSuave
                                        : cores.fundoCard,
                                    borderColor: destaque ? cores.primaria : cores.borda,
                                  },
                                ]}
                                onPress={() => abrirVenda(itemDetalhe, faixa.preco)}
                                accessibilityRole="button"
                              >
                                <Text
                                  style={[
                                    styles.simuladorMargem,
                                    { color: destaque ? cores.primariaTexto : cores.primaria },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {faixa.rotulo}
                                </Text>
                                <Text style={[styles.simuladorPreco, { color: cores.texto }]}>
                                  {formatarMoeda(faixa.preco)}
                                </Text>
                                <Text
                                  style={[
                                    styles.simuladorLucro,
                                    { color: lucro >= 0 ? cores.sucesso : cores.erro },
                                  ]}
                                >
                                  {lucro >= 0 ? '+' : ''}
                                  {formatarMoeda(lucro)}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        <Text style={[styles.museJustificativa, { color: cores.textoSecundario }]}>
                          {sugestaoMuse.justificativa}
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.simuladorGrid}>
                        {MARGENS_SIMULACAO.map((m) => {
                          const preco = calcularPrecoPorMargem(itemDetalhe.valorCompra, m);
                          const lucro = preco - itemDetalhe.valorCompra;
                          return (
                            <Pressable
                              key={m}
                              style={(state) => {
                                const { pressed, hovered } = estaInteragindo(state);
                                return [
                                  styles.simuladorCard,
                                  {
                                    backgroundColor: pressed
                                      ? cores.fundoPressionado
                                      : hovered
                                        ? cores.primariaSuave
                                        : cores.fundoCard,
                                    borderColor: hovered ? cores.primaria : cores.borda,
                                  },
                                ];
                              }}
                              onPress={() => abrirVenda(itemDetalhe, preco)}
                              accessibilityRole="button"
                            >
                              <Text style={[styles.simuladorMargem, { color: cores.primaria }]}>
                                +{m}%
                              </Text>
                              <Text style={[styles.simuladorPreco, { color: cores.texto }]}>
                                {formatarMoeda(preco)}
                              </Text>
                              <Text style={[styles.simuladorLucro, { color: cores.sucesso }]}>
                                +{formatarMoeda(lucro)}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>
                )}

                <Pressable
                  style={(state) => {
                    const { ativo } = estaInteragindo(state);
                    return [
                      styles.modalBtnPrimario,
                      { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
                    ];
                  }}
                  onPress={() => abrirVenda(itemDetalhe)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.modalBtnTexto, { color: cores.textoSobrePrimaria }]}>
                    Marcar como vendido
                  </Text>
                </Pressable>

                <View style={styles.modalAcoesSec}>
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
                    onPress={() => abrirEdicao(itemDetalhe)}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.modalBtnSecTexto, { color: cores.texto }]}>Editar</Text>
                  </Pressable>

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
                    onPress={() => confirmarExclusao(itemDetalhe)}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.modalBtnSecTexto, { color: cores.erro }]}>Excluir</Text>
                  </Pressable>
                </View>
          </ScrollView>
        )}
      </AnimatedSheetModal>

      {/* Modal com a lista de itens parados */}
      <AnimatedSheetModal
        visible={modalParadosAberto}
        onClose={() => setModalParadosAberto(false)}
      >
        <View style={styles.paradosModalContainer}>
          <View style={styles.paradosHeader}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.paradosTitulo, { color: cores.texto }]}>
                Itens há mais de {alertaDiasEstoque} dias
              </Text>
              <Text style={[styles.paradosSub, { color: cores.textoSecundario }]}>
                {itensParadosCount}{' '}
                {itensParadosCount === 1 ? 'item parado' : 'itens parados'} · toque para ver
                detalhes
              </Text>
            </View>
            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.paradosCloseBtn,
                  {
                    backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                    borderColor: ativo ? cores.bordaForte : cores.borda,
                  },
                ];
              }}
              onPress={() => setModalParadosAberto(false)}
              accessibilityRole="button"
              accessibilityLabel="Fechar lista de itens parados"
            >
              <AppIcon name="close" size={18} color={cores.texto} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.paradosLista}>
            {itensParados.map((item, idx) => {
              const dias = calcularDiasEntre(item.dataCompra);
              const info = infoTipoItem(item);
              return (
                <Pressable
                  key={item.id}
                  style={(state) => {
                    const { ativo } = estaInteragindo(state);
                    return [
                      styles.paradosRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: cores.divisor },
                      ativo && { backgroundColor: cores.fundoSutil },
                    ];
                  }}
                  onPress={() => {
                    setModalParadosAberto(false);
                    abrirDetalhe(item);
                  }}
                  accessibilityRole="button"
                >
                  {item.fotoUrl ? (
                    <Image
                      source={{ uri: item.fotoUrl }}
                      style={[styles.paradosThumb, { borderColor: cores.borda }]}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.paradosMonograma,
                        { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                      ]}
                    >
                      <Text style={[styles.paradosMonogramaTxt, { color: cores.textoSecundario }]}>
                        {info.monograma}
                      </Text>
                    </View>
                  )}

                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.paradosNome, { color: cores.texto }]} numberOfLines={1}>
                      {item.nomeProduto}
                    </Text>
                    <Text style={[styles.paradosDias, { color: cores.erro }]}>
                      {formatarTempoEstoque(dias)} · {formatarDataBr(item.dataCompra)}
                    </Text>
                  </View>

                  <Text style={[styles.paradosValor, { color: cores.texto }]}>
                    {formatarMoeda(item.valorCompra)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={[styles.paradosRodape, { borderTopColor: cores.divisor }]}>
            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.paradosBtnOrdenar,
                  {
                    backgroundColor: ativo ? cores.primariaEscura : cores.primaria,
                  },
                ];
              }}
              onPress={() => {
                setOrdenacao('antigos');
                setModalParadosAberto(false);
              }}
              accessibilityRole="button"
            >
              <Text style={[styles.paradosBtnOrdenarTxt, { color: cores.textoSobrePrimaria }]}>
                Ordenar estoque por mais antigos
              </Text>
            </Pressable>
          </View>
        </View>
      </AnimatedSheetModal>
      {/* Modal de preview do combo ao tocar no botão "Combo: ..." do card */}
      <AnuncioComboDetalheModal
        visible={modalComboAberto}
        anuncio={anuncioComboDetalhe}
        itens={itensDoComboDetalhe}
        onClose={() => setModalComboAberto(false)}
        onVenderCombo={abrirVendaCombo}
      />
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
  listContent: { paddingBottom: ESPACAMENTO.xxl },
  headerWrapper: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.conteudo,
    alignSelf: 'center',
    padding: ESPACAMENTO.md,
    gap: ESPACAMENTO.md,
  },
  itemWrapper: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.conteudo,
    alignSelf: 'center',
    paddingHorizontal: ESPACAMENTO.md,
  },
  wrapperDesktop: {
    maxWidth: LARGURA_MAXIMA_DESKTOP.conteudo,
    paddingHorizontal: ESPACAMENTO.lg,
  },
  gridRowDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  gridColDesktop: {
    flex: 1,
    minWidth: 0,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toolbarTituloArea: {
    gap: 2,
    flexShrink: 1,
  },
  paginaTitulo: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  paginaTituloDesktop: {
    fontSize: 24,
    fontWeight: '700',
  },
  paginaSubtitulo: {
    fontSize: 13,
    fontWeight: '500',
  },
  rotuloDesktop: {
    fontSize: 14,
    fontWeight: '400',
  },
  toolbarAcoes: {
    flexDirection: 'row',
    gap: 8,
  },
  btnPrimario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
  },
  btnSecundario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
  btnTextoDesktop: {
    fontSize: 15,
    fontWeight: '600',
  },
  secaoTituloDesktop: {
    fontSize: 18,
    fontWeight: '600',
  },
  kpiBentoGrid: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  kpiBentoHero: {
    flex: 1.55,
    borderRadius: RAIO.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  kpiBentoTopoBarra: {
    height: 3,
    width: '100%',
  },
  kpiBentoHeroBody: {
    flex: 1,
    padding: 18,
    justifyContent: 'space-between',
    gap: 14,
  },
  kpiBentoTile: {
    flex: 1,
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: 18,
    justifyContent: 'space-between',
    gap: 8,
    minWidth: 0,
  },
  kpiBentoTileTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kpiBentoIcone: {
    width: 28,
    height: 28,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiBentoValor: {
    fontSize: 22,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  kpiBentoHint: {
    fontSize: 12,
    fontWeight: '500',
  },
  kpiLedger: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  kpiDestaqueRow: {
    flexDirection: 'row',
  },
  kpiFaixaAzul: {
    width: 4,
  },
  kpiDestaqueConteudo: {
    flex: 1,
    padding: ESPACAMENTO.md,
    gap: 12,
  },
  kpiDestaqueTopo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: ESPACAMENTO.sm,
    flexWrap: 'wrap',
  },
  kpiLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  kpiValorPrincipal: {
    fontSize: 30,
    fontWeight: '800',
    fontFamily: FONTES.mono,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  kpiValorPrincipalDesktop: {
    fontSize: 32,
    fontWeight: '700',
  },
  metaLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  metaLinkTexto: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  metaBarraBloco: {
    gap: 5,
  },
  metaTrilha: {
    height: 6,
    borderRadius: RAIO.xs,
    overflow: 'hidden',
  },
  metaPreenchimento: {
    height: '100%',
    borderRadius: RAIO.xs,
  },
  metaLegenda: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  kpiSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: ESPACAMENTO.md,
    gap: ESPACAMENTO.sm,
  },
  kpiCelula: {
    flex: 1,
    gap: 3,
  },
  kpiSubLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  kpiSubValor: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  kpiDivisorV: {
    width: 1,
    height: 30,
  },
  alertaParado: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingLeft: 12,
    paddingRight: 6,
    borderRadius: RAIO.md,
    borderWidth: 1,
    gap: 6,
  },
  alertaParadoConteudo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  alertaParadoTexto: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  alertaParadoAcao: {
    fontSize: 13,
    fontWeight: '700',
    paddingRight: 4,
  },
  alertaParadoDivisor: {
    width: 1,
    height: 20,
  },
  alertaParadoFechar: {
    width: 32,
    height: 32,
    borderRadius: RAIO.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paradosModalContainer: {
    maxHeight: '100%',
    flexShrink: 1,
  },
  paradosHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: ESPACAMENTO.lg,
    paddingTop: ESPACAMENTO.sm,
    paddingBottom: 12,
  },
  paradosTitulo: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
  paradosSub: {
    fontSize: 12,
  },
  paradosCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paradosLista: {
    paddingHorizontal: ESPACAMENTO.lg,
    paddingBottom: ESPACAMENTO.md,
  },
  paradosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  paradosThumb: {
    width: 40,
    height: 40,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  paradosMonograma: {
    width: 40,
    height: 40,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paradosMonogramaTxt: {
    fontSize: 12,
    fontWeight: '700',
  },
  paradosNome: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  paradosDias: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  paradosValor: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  paradosRodape: {
    padding: ESPACAMENTO.md,
    paddingHorizontal: ESPACAMENTO.lg,
    borderTopWidth: 1,
  },
  paradosBtnOrdenar: {
    minHeight: 44,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  paradosBtnOrdenarTxt: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  secaoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 4,
  },
  secaoTitulo: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  secaoContagem: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  controlesLista: {
    gap: 10,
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
  tipoFiltroRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tipoFiltroChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  tipoFiltroTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  sortBar: {
    flexDirection: 'row',
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  sortBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  sortTexto: {
    fontSize: 12,
  },
  emptyCard: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.xl,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconBox: {
    width: 48,
    height: 48,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitulo: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitulo: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  emptyBtn: {
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderRadius: RAIO.md,
  },
  emptyBtnTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalScroll: {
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
  modalSubtitulo: {
    fontSize: 13,
  },
  modalClose: {
    width: 40,
    height: 40,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detalheCard: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: ESPACAMENTO.md,
    gap: 12,
  },
  detalheTopoComFoto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  detalheFotoMini: {
    width: 88,
    height: 88,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  detalheMetricasCol: {
    flex: 1,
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
    fontSize: 18,
    fontWeight: '800',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  detalheTexto: {
    fontSize: 14,
    lineHeight: 20,
  },
  simuladorBloco: {
    gap: 8,
  },
  simuladorHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  btnMuseInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  btnMuseInlineTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
  museSugestaoWrap: {
    gap: 8,
  },
  museJustificativa: {
    fontSize: 12,
    lineHeight: 18,
  },
  simuladorTitulo: {
    fontSize: 14,
    fontWeight: '700',
  },
  simuladorGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  simuladorCard: {
    flex: 1,
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 10,
    gap: 2,
    alignItems: 'center',
  },
  simuladorMargem: {
    fontSize: 12,
    fontWeight: '800',
  },
  simuladorPreco: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  simuladorLucro: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  modalBtnPrimario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: RAIO.md,
  },
  modalBtnTexto: {
    fontSize: 15,
    fontWeight: '700',
  },
  modalAcoesSec: {
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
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
  modalBtnSecTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
});
