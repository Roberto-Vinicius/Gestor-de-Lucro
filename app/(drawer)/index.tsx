/**
 * @file app/(drawer)/index.tsx
 * @description Dashboard Swiss App Shell: barra de ações, grade unificada de KPIs, estoque filtrável e painel de detalhe.
 */

import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { CardCompra } from '../../src/components/CardCompra';
import { LoadingOverlay } from '../../src/components/LoadingOverlay';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { ScreenTransition } from '../../src/components/ScreenTransition';
import { ESPACAMENTO, FONTES, LARGURA_MAXIMA, RAIO, RECURSOS, SOMBRA_CARD } from '../../src/constants';
import { sugerirPrecoComMuse } from '../../src/services/museService';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useEstoqueStore } from '../../src/store/useEstoqueStore';
import { usePreferenciasStore } from '../../src/store/usePreferenciasStore';
import { useTheme } from '../../src/store/useThemeStore';
import { useUIStore } from '../../src/store/useUIStore';
import type { Compra, StatusItemEstoque } from '../../src/types';
import { confirmar, exibirPopup } from '../../src/utils/alert';
import {
  calcularDiasEntre,
  calcularPrecoPorMargem,
  formatarDataBr,
  formatarMoeda,
  formatarTempoEstoque,
} from '../../src/utils/format';
import {
  infoTipoItem,
  itemEmEstoque,
  STATUS_ESTOQUE_ATIVOS,
  tipoCanonicoDoItem,
  TIPOS_ITEM,
  type TipoItemCanonico,
} from '../../src/utils/lote';
import {
  montarContextoFinanceiro,
  type SugestaoPrecoMuse,
} from '../../src/utils/museContexto';

type OrdenacaoEstoque = 'recentes' | 'antigos' | 'maior_valor';
type FiltroTipoEstoque = 'todos' | TipoItemCanonico;

const MARGENS_SIMULACAO = [20, 35, 50];

export default function DashboardScreen() {
  const router = useRouter();
  const { cores } = useTheme();
  const { mostrarSnackbar } = useUIStore();
  const { metaMensalLucro, alertaDiasEstoque } = usePreferenciasStore();
  const session = useAuthStore((s) => s.session);
  const { compras, vendas, resumo, status, erro, online, carregarDados, editarCompra, excluirCompra, limparErro } =
    useEstoqueStore();

  const [atualizando, setAtualizando] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipoEstoque>('todos');
  const [ordenacao, setOrdenacao] = useState<OrdenacaoEstoque>('recentes');
  const [itemDetalhe, setItemDetalhe] = useState<Compra | null>(null);
  const [modalDetalheAberto, setModalDetalheAberto] = useState(false);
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
  }, [compras, busca, filtroTipo, ordenacao]);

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

  const itensParadosCount = useMemo(
    () =>
      compras.filter(
        (c) => itemEmEstoque(c) && calcularDiasEntre(c.dataCompra) >= alertaDiasEstoque
      ).length,
    [compras, alertaDiasEstoque]
  );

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
      router.push({ pathname: '/(drawer)/compra/novo', params: { id: compra.id } });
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

  const renderCompra = useCallback(
    ({ item }: { item: Compra }) => (
      <View style={styles.itemWrapper}>
        <CardCompra
          compra={item}
          alertaDias={alertaDiasEstoque}
          onPress={abrirDetalhe}
          onVender={abrirVenda}
        />
      </View>
    ),
    [alertaDiasEstoque, abrirDetalhe, abrirVenda]
  );

  if (status === 'carregando' && compras.length === 0) {
    return <LoadingOverlay mensagem="Carregando seu estoque..." />;
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />

      <ScreenTransition>
        <FlashList
          data={comprasDisponiveis}
          renderItem={renderCompra}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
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
          <View style={styles.headerWrapper}>
            {/* 1. Barra de título e ações primárias (App Shell) */}
            <View style={styles.toolbar}>
              <View style={styles.toolbarTituloArea}>
                <Text style={[styles.paginaTitulo, { color: cores.texto }]}>
                  Início
                </Text>
                <Text style={[styles.paginaSubtitulo, { color: cores.textoSecundario }]}>
                  {totalDisponiveis}{' '}
                  {totalDisponiveis === 1 ? 'item em estoque' : 'itens em estoque'}
                </Text>
              </View>

              <View style={styles.toolbarAcoes}>
                <Pressable
                  style={({ pressed }) => [
                    styles.btnPrimario,
                    { backgroundColor: pressed ? cores.primariaEscura : cores.primaria },
                  ]}
                  onPress={() => router.push('/(drawer)/compra/novo')}
                  accessibilityRole="button"
                >
                  <Ionicons name="add" size={20} color={cores.textoSobrePrimaria} />
                  <Text style={[styles.btnTexto, { color: cores.textoSobrePrimaria }]}>
                    Nova compra
                  </Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.btnSecundario,
                    {
                      backgroundColor: pressed ? cores.fundoSutil : cores.fundoCard,
                      borderColor: cores.bordaForte,
                    },
                  ]}
                  onPress={() => router.push('/(drawer)/venda/nova')}
                  accessibilityRole="button"
                >
                  <Ionicons name="cash-outline" size={20} color={cores.primaria} />
                  <Text style={[styles.btnTexto, { color: cores.texto }]}>Registrar venda</Text>
                </Pressable>
              </View>
            </View>

            {/* 2. Grade Swiss de KPIs (superfície sólida única com divisores 1px) */}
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
                      style={({ pressed }) => [
                        styles.metaLinkBtn,
                        {
                          backgroundColor: pressed ? cores.fundoPressionado : cores.fundoSutil,
                          borderColor: cores.borda,
                        },
                      ]}
                      onPress={() => router.push('/(drawer)/configuracoes')}
                      accessibilityRole="button"
                      accessibilityLabel="Configurar meta mensal"
                    >
                      <Ionicons name="flag-outline" size={14} color={cores.primaria} />
                      <Text style={[styles.metaLinkTexto, { color: cores.textoSecundario }]}>
                        {metaMensalLucro > 0 ? `${progressoMeta.toFixed(0)}% da meta` : 'Definir meta'}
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
                  <Text style={[styles.kpiSubLabel, { color: cores.textoSecundario }]}>
                    Margem média
                  </Text>
                  <Text
                    style={[styles.kpiSubValor, { color: cores.primaria }]}
                    numberOfLines={1}
                  >
                    {resumo.mediaMargemLucro.toFixed(1)}%
                  </Text>
                </View>
              </View>
            </View>

            {/* Alerta sólido de itens parados */}
            {itensParadosCount > 0 && (
              <Pressable
                style={({ pressed }) => [
                  styles.alertaParado,
                  {
                    backgroundColor: pressed ? cores.avisoBorda : cores.avisoSuave,
                    borderColor: cores.avisoBorda,
                  },
                ]}
                onPress={() => setOrdenacao('antigos')}
                accessibilityRole="button"
              >
                <Ionicons name="time-outline" size={17} color={cores.aviso} />
                <Text style={[styles.alertaParadoTexto, { color: cores.aviso }]}>
                  {itensParadosCount}{' '}
                  {itensParadosCount === 1
                    ? `item há mais de ${alertaDiasEstoque} dias em estoque`
                    : `itens há mais de ${alertaDiasEstoque} dias em estoque`}
                </Text>
                <Text style={[styles.alertaParadoAcao, { color: cores.aviso }]}>Ver</Text>
              </Pressable>
            )}

            {/* 3. Barra de filtros do estoque */}
            <View style={styles.secaoRow}>
              <Text style={[styles.secaoTitulo, { color: cores.texto }]}>
                Estoque disponível
              </Text>
              {totalDisponiveis > 0 && (
                <Text style={[styles.secaoContagem, { color: cores.textoSecundario }]}>
                  {comprasDisponiveis.length} de {totalDisponiveis}
                </Text>
              )}
            </View>

            {totalDisponiveis > 0 && (
              <View style={styles.controlesLista}>
                <View
                  style={[
                    styles.buscaBox,
                    { backgroundColor: cores.fundoCard, borderColor: cores.bordaForte },
                  ]}
                >
                  <Ionicons name="search-outline" size={17} color={cores.textoTerciario} />
                  <TextInput
                    style={[styles.buscaInput, { color: cores.texto }]}
                    placeholder="Buscar produto, acessório ou lote"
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
                      <Ionicons name="close-circle" size={17} color={cores.textoTerciario} />
                    </Pressable>
                  )}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.tipoFiltroRow}
                >
                  <Pressable
                    style={[
                      styles.tipoFiltroChip,
                      {
                        backgroundColor:
                          filtroTipo === 'todos' ? cores.primariaSuave : cores.fundoCard,
                        borderColor:
                          filtroTipo === 'todos' ? cores.primariaBorda : cores.borda,
                      },
                    ]}
                    onPress={() => setFiltroTipo('todos')}
                    accessibilityRole="button"
                    accessibilityState={{ selected: filtroTipo === 'todos' }}
                  >
                    <Text
                      style={[
                        styles.tipoFiltroTexto,
                        {
                          color:
                            filtroTipo === 'todos'
                              ? cores.primariaTexto
                              : cores.textoSecundario,
                        },
                      ]}
                    >
                      Todos
                    </Text>
                  </Pressable>

                  {TIPOS_ITEM.map((op) => {
                    const ativo = filtroTipo === op.valor;
                    return (
                      <Pressable
                        key={op.valor}
                        style={[
                          styles.tipoFiltroChip,
                          {
                            backgroundColor: ativo ? cores.primariaSuave : cores.fundoCard,
                            borderColor: ativo ? cores.primariaBorda : cores.borda,
                          },
                        ]}
                        onPress={() => setFiltroTipo(op.valor)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: ativo }}
                      >
                        <Text
                          style={[
                            styles.tipoFiltroTexto,
                            { color: ativo ? cores.primariaTexto : cores.textoSecundario },
                          ]}
                        >
                          {op.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View
                  style={[
                    styles.sortBar,
                    { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                  ]}
                >
                  {(
                    [
                      { id: 'recentes', label: 'Mais recentes' },
                      { id: 'antigos', label: 'Mais antigos' },
                      { id: 'maior_valor', label: 'Maior custo' },
                    ] as const
                  ).map((op) => {
                    const ativo = ordenacao === op.id;
                    return (
                      <Pressable
                        key={op.id}
                        style={[
                          styles.sortBtn,
                          ativo && {
                            backgroundColor: cores.fundoCard,
                            borderColor: cores.borda,
                          },
                        ]}
                        onPress={() => setOrdenacao(op.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: ativo }}
                      >
                        <Text
                          style={[
                            styles.sortTexto,
                            {
                              color: ativo ? cores.primaria : cores.textoSecundario,
                              fontWeight: ativo ? '700' : '500',
                            },
                          ]}
                        >
                          {op.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.itemWrapper}>
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <View
                style={[
                  styles.emptyIconBox,
                  { backgroundColor: cores.primariaSuave, borderColor: cores.primariaBorda },
                ]}
              >
                <Ionicons
                  name={busca ? 'search-outline' : 'cube-outline'}
                  size={24}
                  color={cores.primaria}
                />
              </View>
              <Text style={[styles.emptyTitulo, { color: cores.texto }]}>
                {busca ? 'Nenhum produto encontrado' : 'Nenhum item em estoque'}
              </Text>
              <Text style={[styles.emptySubtitulo, { color: cores.textoSecundario }]}>
                {busca
                  ? 'Limpe a busca ou tente outro termo para listar o estoque.'
                  : 'Registre sua primeira compra para acompanhar capital investido e lucros.'}
              </Text>
              {busca ? (
                <Pressable
                  style={({ pressed }) => [
                    styles.emptyBtn,
                    {
                      backgroundColor: pressed ? cores.primariaBorda : cores.primariaSuave,
                      borderColor: cores.primariaBorda,
                      borderWidth: 1,
                    },
                  ]}
                  onPress={() => setBusca('')}
                  accessibilityRole="button"
                >
                  <Text style={[styles.emptyBtnTexto, { color: cores.primariaTexto }]}>
                    Limpar busca
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  style={({ pressed }) => [
                    styles.emptyBtn,
                    { backgroundColor: pressed ? cores.primariaEscura : cores.primaria },
                  ]}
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
                    style={({ pressed }) => [
                      styles.modalClose,
                      {
                        backgroundColor: pressed ? cores.fundoPressionado : cores.fundoSutil,
                        borderColor: cores.borda,
                      },
                    ]}
                    onPress={fecharDetalhe}
                    accessibilityRole="button"
                    accessibilityLabel="Fechar detalhes"
                  >
                    <Ionicons name="close" size={18} color={cores.texto} />
                  </Pressable>
                </View>

                <View
                  style={[
                    styles.detalheCard,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <View style={styles.detalheLinha}>
                    <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                      Custo alocado
                    </Text>
                    <Text style={[styles.detalheValor, { color: cores.texto }]}>
                      {formatarMoeda(itemDetalhe.valorCompra)}
                    </Text>
                  </View>

                  <View style={[styles.detalheLinha, { borderTopWidth: 1, borderTopColor: cores.divisor, paddingTop: 10 }]}>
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
                        return (
                          <Pressable
                            key={st.valor}
                            style={[
                              styles.tipoFiltroChip,
                              {
                                flex: 1,
                                alignItems: 'center',
                                backgroundColor: ativo ? cores.primariaSuave : cores.fundoInput,
                                borderColor: ativo ? cores.primaria : cores.borda,
                              },
                            ]}
                            onPress={() => void alterarStatusRapido(itemDetalhe, st.valor)}
                          >
                            <Text
                              style={[
                                styles.tipoFiltroTexto,
                                { color: ativo ? cores.primariaTexto : cores.textoSecundario },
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

                {/* Simulador rápido de preço */}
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
                            <Ionicons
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
                            style={({ pressed }) => [
                              styles.simuladorCard,
                              {
                                backgroundColor: pressed ? cores.fundoSutil : cores.fundoCard,
                                borderColor: cores.borda,
                              },
                            ]}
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

                <Pressable
                  style={({ pressed }) => [
                    styles.modalBtnPrimario,
                    { backgroundColor: pressed ? cores.primariaEscura : cores.primaria },
                  ]}
                  onPress={() => abrirVenda(itemDetalhe)}
                  accessibilityRole="button"
                >
                  <Ionicons name="cash-outline" size={18} color={cores.textoSobrePrimaria} />
                  <Text style={[styles.modalBtnTexto, { color: cores.textoSobrePrimaria }]}>
                    Marcar como vendido
                  </Text>
                </Pressable>

                <View style={styles.modalAcoesSec}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.modalBtnSec,
                      {
                        backgroundColor: pressed ? cores.fundoSutil : cores.fundoCard,
                        borderColor: cores.bordaForte,
                      },
                    ]}
                    onPress={() => abrirEdicao(itemDetalhe)}
                    accessibilityRole="button"
                  >
                    <Ionicons name="create-outline" size={17} color={cores.primaria} />
                    <Text style={[styles.modalBtnSecTexto, { color: cores.texto }]}>Editar</Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.modalBtnSec,
                      {
                        backgroundColor: pressed ? cores.erroBorda : cores.erroSuave,
                        borderColor: cores.erroBorda,
                      },
                    ]}
                    onPress={() => confirmarExclusao(itemDetalhe)}
                    accessibilityRole="button"
                  >
                    <Ionicons name="trash-outline" size={17} color={cores.erro} />
                    <Text style={[styles.modalBtnSecTexto, { color: cores.erro }]}>Excluir</Text>
                  </Pressable>
                </View>
          </ScrollView>
        )}
      </AnimatedSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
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
  paginaSubtitulo: {
    fontSize: 13,
    fontWeight: '500',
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
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  alertaParadoTexto: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  alertaParadoAcao: {
    fontSize: 13,
    fontWeight: '700',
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
  detalheLinha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
