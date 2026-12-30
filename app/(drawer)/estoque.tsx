/**
 * @file app/(drawer)/estoque.tsx
 * @description Tela dedicada de Estoque LootLedger: busca, filtros por tipo (Console, Jogo,
 * Acessório, Eletrônico, Veículo, Outro), status (Em estoque, Anunciado, Reservado), ordenação
 * e painel de detalhes com troca rápida de status e ação "Marcar como vendido".
 */

import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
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
import { CardCompra } from '../../src/components/CardCompra';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { ScreenTransition } from '../../src/components/ScreenTransition';
import { ESPACAMENTO, FONTES, LARGURA_MAXIMA, RAIO, SOMBRA_CARD } from '../../src/constants';
import { useEstoqueStore } from '../../src/store/useEstoqueStore';
import { usePreferenciasStore } from '../../src/store/usePreferenciasStore';
import { useTheme } from '../../src/store/useThemeStore';
import { useUIStore } from '../../src/store/useUIStore';
import type { Compra, StatusItemEstoque } from '../../src/types';
import { confirmar } from '../../src/utils/alert';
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
import { calcularLucro } from '../../src/utils/resumo';

type OrdenacaoEstoque = 'recentes' | 'antigos' | 'maior_valor';
type FiltroTipo = 'todos' | TipoItemCanonico;
type FiltroStatus = 'todos' | Exclude<StatusItemEstoque, 'vendido'>;

const MARGENS_SIMULACAO = [20, 35, 50];

export default function EstoqueScreen() {
  const router = useRouter();
  const { cores } = useTheme();
  const { mostrarSnackbar } = useUIStore();
  const { alertaDiasEstoque } = usePreferenciasStore();
  const { compras, carregarDados, editarCompra, excluirCompra } = useEstoqueStore();

  const [atualizando, setAtualizando] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todos');
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('todos');
  const [ordenacao, setOrdenacao] = useState<OrdenacaoEstoque>('recentes');
  const [itemDetalheId, setItemDetalheId] = useState<string | null>(null);
  const [modalAberto, setModalAberto] = useState(false);

  const itemDetalhe = useMemo(
    () => (itemDetalheId ? compras.find((c) => c.id === itemDetalheId) ?? null : null),
    [compras, itemDetalheId]
  );

  const itensAtivos = useMemo(() => compras.filter(itemEmEstoque), [compras]);

  const itensFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return itensAtivos
      .filter((c) => {
        if (filtroTipo !== 'todos' && tipoCanonicoDoItem(c) !== filtroTipo) return false;
        if (filtroStatus !== 'todos' && c.status !== filtroStatus) return false;
        if (!termo) return true;
        return (
          c.nomeProduto.toLowerCase().includes(termo) ||
          (c.categoria ?? '').toLowerCase().includes(termo) ||
          c.detalhes.toLowerCase().includes(termo) ||
          (c.loteNome ?? '').toLowerCase().includes(termo)
        );
      })
      .sort((a, b) => {
        if (ordenacao === 'antigos') return a.dataCompra.getTime() - b.dataCompra.getTime();
        if (ordenacao === 'maior_valor') return b.valorCompra - a.valorCompra;
        return b.dataCompra.getTime() - a.dataCompra.getTime();
      });
  }, [itensAtivos, busca, filtroTipo, filtroStatus, ordenacao]);

  const valorTotalFiltrado = useMemo(
    () => itensFiltrados.reduce((acc, c) => acc + c.valorCompra, 0),
    [itensFiltrados]
  );

  const onRefresh = useCallback(async () => {
    setAtualizando(true);
    try {
      await carregarDados({ silencioso: true });
    } finally {
      setAtualizando(false);
    }
  }, [carregarDados]);

  const abrirDetalhe = useCallback((compra: Compra) => {
    setItemDetalheId(compra.id);
    setModalAberto(true);
  }, []);

  const abrirVenda = useCallback(
    (compra: Compra, precoSugerido?: number) => {
      setModalAberto(false);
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
      setModalAberto(false);
      router.push({ pathname: '/(drawer)/compra/novo', params: { id: compra.id } });
    },
    [router]
  );

  const alterarStatusRapido = useCallback(
    async (compra: Compra, novoStatus: Exclude<StatusItemEstoque, 'vendido'>) => {
      if (compra.status === novoStatus) return;
      try {
        const { offline } = await editarCompra(compra.id, { status: novoStatus });
        mostrarSnackbar(
          offline ? 'Status salvo offline.' : 'Status atualizado.',
          'sucesso'
        );
      } catch (e) {
        mostrarSnackbar(
          e instanceof Error ? e.message : 'Não foi possível atualizar o status.',
          'erro'
        );
      }
    },
    [editarCompra, mostrarSnackbar]
  );

  const confirmarExclusao = useCallback(
    (compra: Compra) => {
      setModalAberto(false);
      confirmar(
        'Excluir item',
        `Remover "${compra.nomeProduto}" do estoque?`,
        async () => {
          try {
            const { offline } = await excluirCompra(compra.id);
            mostrarSnackbar(
              offline ? 'Exclusão salva offline.' : 'Item removido do estoque.',
              'sucesso'
            );
          } catch (e) {
            mostrarSnackbar(
              e instanceof Error ? e.message : 'Não foi possível excluir o item.',
              'erro'
            );
          }
        },
        'Excluir'
      );
    },
    [excluirCompra, mostrarSnackbar]
  );

  const renderItem = useCallback(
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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />

      <ScreenTransition>
        <FlashList
          data={itensFiltrados}
          renderItem={renderItem}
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
              {/* Barra superior: título + único botão primário azul */}
              <View style={styles.toolbar}>
                <View style={{ gap: 2, flexShrink: 1 }}>
                  <Text style={[styles.paginaTitulo, { color: cores.texto }]}>Estoque</Text>
                  <Text style={[styles.paginaSub, { color: cores.textoSecundario }]}>
                    {itensFiltrados.length}{' '}
                    {itensFiltrados.length === 1 ? 'item' : 'itens'} ·{' '}
                    {formatarMoeda(valorTotalFiltrado)} investido
                  </Text>
                </View>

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
                    Adicionar item
                  </Text>
                </Pressable>
              </View>

              {/* Busca */}
              <View
                style={[
                  styles.buscaBox,
                  SOMBRA_CARD,
                  { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                ]}
              >
                <Ionicons name="search-outline" size={20} color={cores.textoSecundario} />
                <TextInput
                  style={[styles.buscaInput, { color: cores.texto }]}
                  placeholder="Buscar por nome, categoria ou lote"
                  placeholderTextColor={cores.textoSecundario}
                  value={busca}
                  onChangeText={setBusca}
                />
                {busca.length > 0 && (
                  <Pressable onPress={() => setBusca('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color={cores.textoSecundario} />
                  </Pressable>
                )}
              </View>

              {/* Filtro por tipo de item */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                <Pressable
                  style={[
                    styles.chip,
                    {
                      backgroundColor: filtroTipo === 'todos' ? cores.primariaSuave : cores.fundoCard,
                      borderColor: filtroTipo === 'todos' ? cores.primaria : cores.borda,
                    },
                  ]}
                  onPress={() => setFiltroTipo('todos')}
                >
                  <Text
                    style={[
                      styles.chipTexto,
                      {
                        color:
                          filtroTipo === 'todos' ? cores.primariaTexto : cores.textoSecundario,
                      },
                    ]}
                  >
                    Todos os tipos
                  </Text>
                </Pressable>

                {TIPOS_ITEM.map((t) => {
                  const ativo = filtroTipo === t.valor;
                  return (
                    <Pressable
                      key={t.valor}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: ativo ? cores.primariaSuave : cores.fundoCard,
                          borderColor: ativo ? cores.primaria : cores.borda,
                        },
                      ]}
                      onPress={() => setFiltroTipo(t.valor)}
                    >
                      <Text
                        style={[
                          styles.chipTexto,
                          { color: ativo ? cores.primariaTexto : cores.textoSecundario },
                        ]}
                      >
                        {t.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Filtro por status + ordenação */}
              <View style={styles.filtrosLinha}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  {(
                    [
                      { valor: 'todos', label: 'Todos status' },
                      ...STATUS_ESTOQUE_ATIVOS,
                    ] as const
                  ).map((st) => {
                    const ativo = filtroStatus === st.valor;
                    return (
                      <Pressable
                        key={st.valor}
                        style={[
                          styles.chipStatus,
                          {
                            backgroundColor: ativo ? cores.primaria : cores.fundoCard,
                            borderColor: ativo ? cores.primaria : cores.borda,
                          },
                        ]}
                        onPress={() => setFiltroStatus(st.valor)}
                      >
                        <Text
                          style={[
                            styles.chipTexto,
                            {
                              color: ativo ? cores.textoSobrePrimaria : cores.textoSecundario,
                            },
                          ]}
                        >
                          {st.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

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
                        ativo && { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                      ]}
                      onPress={() => setOrdenacao(op.id)}
                    >
                      <Text
                        style={[
                          styles.sortTexto,
                          {
                            color: ativo ? cores.primaria : cores.textoSecundario,
                            fontWeight: ativo ? '600' : '400',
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
                <Ionicons name="cube-outline" size={28} color={cores.textoSecundario} />
                <Text style={[styles.emptyTitulo, { color: cores.texto }]}>
                  Nenhum item encontrado
                </Text>
                <Text style={[styles.emptySub, { color: cores.textoSecundario }]}>
                  Ajuste os filtros ou cadastre uma nova compra no estoque.
                </Text>
              </View>
            </View>
          }
        />
      </ScreenTransition>

      {/* Detalhes do item + troca rápida de status */}
      <AnimatedSheetModal visible={modalAberto} onClose={() => setModalAberto(false)}>
        {itemDetalhe && (
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalHeader}>
              {itemDetalhe.fotoUrl ? (
                <Image
                  source={{ uri: itemDetalhe.fotoUrl }}
                  style={[styles.modalThumb, { borderColor: cores.borda }]}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[
                    styles.modalMonograma,
                    { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                  ]}
                >
                  <Text style={[styles.modalMonogramaTxt, { color: cores.textoSecundario }]}>
                    {infoTipoItem(itemDetalhe).monograma}
                  </Text>
                </View>
              )}

              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.modalTitulo, { color: cores.texto }]}>
                  {itemDetalhe.nomeProduto}
                </Text>
                <Text style={[styles.modalSub, { color: cores.textoSecundario }]}>
                  {infoTipoItem(itemDetalhe).label}
                  {itemDetalhe.categoria ? ` · ${itemDetalhe.categoria}` : ''} ·{' '}
                  {formatarDataBr(itemDetalhe.dataCompra)} (
                  {formatarTempoEstoque(calcularDiasEntre(itemDetalhe.dataCompra))})
                </Text>
              </View>

              <Pressable
                style={[
                  styles.modalClose,
                  { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                ]}
                onPress={() => setModalAberto(false)}
              >
                <Ionicons name="close" size={20} color={cores.texto} />
              </Pressable>
            </View>

            {/* Troca rápida de status */}
            <View style={styles.statusBloco}>
              <Text style={[styles.secaoLabel, { color: cores.textoSecundario }]}>Status</Text>
              <View style={styles.statusRow}>
                {STATUS_ESTOQUE_ATIVOS.map((st) => {
                  const ativo = itemDetalhe.status === st.valor;
                  return (
                    <Pressable
                      key={st.valor}
                      style={[
                        styles.statusOpcao,
                        {
                          backgroundColor: ativo ? cores.primariaSuave : cores.fundoCard,
                          borderColor: ativo ? cores.primaria : cores.borda,
                        },
                      ]}
                      onPress={() => void alterarStatusRapido(itemDetalhe, st.valor)}
                    >
                      <Text
                        style={[
                          styles.statusOpcaoTxt,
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

            {/* Resumo financeiro do item */}
            <View
              style={[
                styles.detalheCard,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <View style={styles.detalheLinha}>
                <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                  Valor de compra
                </Text>
                <Text style={[styles.detalheValor, { color: cores.texto }]}>
                  {formatarMoeda(itemDetalhe.valorCompra)}
                </Text>
              </View>

              {typeof itemDetalhe.precoAnunciado === 'number' &&
                itemDetalhe.precoAnunciado > 0 && (
                  <>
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
                    {(() => {
                      const p = calcularLucro(
                        itemDetalhe.valorCompra,
                        itemDetalhe.precoAnunciado
                      );
                      return (
                        <View style={styles.detalheLinha}>
                          <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                            Lucro projetado
                          </Text>
                          <Text
                            style={[
                              styles.detalheValor,
                              { color: p.lucro >= 0 ? cores.sucesso : cores.erro },
                            ]}
                          >
                            {formatarMoeda(p.lucro)} ({p.margem.toFixed(1)}%)
                          </Text>
                        </View>
                      );
                    })()}
                  </>
                )}

              {itemDetalhe.detalhes ? (
                <View style={[styles.detalheBloco, { borderTopColor: cores.divisor }]}>
                  <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                    Detalhes
                  </Text>
                  <Text style={[styles.detalheTxt, { color: cores.texto }]}>
                    {itemDetalhe.detalhes}
                  </Text>
                </View>
              ) : null}

              {itemDetalhe.observacao ? (
                <View style={[styles.detalheBloco, { borderTopColor: cores.divisor }]}>
                  <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                    Observação
                  </Text>
                  <Text style={[styles.detalheTxt, { color: cores.texto }]}>
                    {itemDetalhe.observacao}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Simulador de margem */}
            {itemDetalhe.valorCompra > 0 && (
              <View style={styles.simuladorGrid}>
                {MARGENS_SIMULACAO.map((m) => {
                  const preco = calcularPrecoPorMargem(itemDetalhe.valorCompra, m);
                  const lucro = preco - itemDetalhe.valorCompra;
                  return (
                    <Pressable
                      key={m}
                      style={[
                        styles.simuladorCard,
                        { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                      ]}
                      onPress={() => abrirVenda(itemDetalhe, preco)}
                    >
                      <Text style={[styles.simMargem, { color: cores.primaria }]}>+{m}%</Text>
                      <Text style={[styles.simPreco, { color: cores.texto }]}>
                        {formatarMoeda(preco)}
                      </Text>
                      <Text style={[styles.simLucro, { color: cores.sucesso }]}>
                        +{formatarMoeda(lucro)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.modalBtnPrimario,
                { backgroundColor: pressed ? cores.primariaEscura : cores.primaria },
              ]}
              onPress={() => abrirVenda(itemDetalhe)}
            >
              <Ionicons name="cash-outline" size={20} color={cores.textoSobrePrimaria} />
              <Text style={[styles.modalBtnTxt, { color: cores.textoSobrePrimaria }]}>
                Marcar como vendido
              </Text>
            </Pressable>

            <View style={styles.modalAcoesSec}>
              <Pressable
                style={[
                  styles.modalBtnSec,
                  { backgroundColor: cores.fundoCard, borderColor: cores.bordaForte },
                ]}
                onPress={() => abrirEdicao(itemDetalhe)}
              >
                <Ionicons name="create-outline" size={18} color={cores.primaria} />
                <Text style={[styles.modalBtnSecTxt, { color: cores.texto }]}>Editar</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.modalBtnSec,
                  { backgroundColor: cores.erroSuave, borderColor: cores.erroBorda },
                ]}
                onPress={() => confirmarExclusao(itemDetalhe)}
              >
                <Ionicons name="trash-outline" size={18} color={cores.erro} />
                <Text style={[styles.modalBtnSecTxt, { color: cores.erro }]}>Excluir</Text>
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
    gap: 12,
  },
  itemWrapper: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.conteudo,
    alignSelf: 'center',
    paddingHorizontal: ESPACAMENTO.md,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  paginaTitulo: {
    fontSize: 22,
    fontWeight: '700',
    fontFamily: FONTES.sans,
    letterSpacing: -0.3,
  },
  paginaSub: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  btnPrimario: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
  },
  btnTexto: {
    fontSize: 14,
    fontWeight: '600',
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
  filtrosLinha: {
    flexDirection: 'row',
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  chipStatus: {
    minHeight: 32,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  chipTexto: {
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
    minHeight: 34,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortTexto: {
    fontSize: 12,
  },
  emptyCard: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.xl,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitulo: {
    fontSize: 16,
    fontWeight: '600',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
  },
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
  modalMonogramaTxt: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: '700',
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
  statusBloco: {
    gap: 6,
  },
  secaoLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusOpcao: {
    flex: 1,
    minHeight: 38,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusOpcaoTxt: {
    fontSize: 12,
    fontWeight: '600',
  },
  detalheCard: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.md,
    gap: 10,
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
    fontSize: 16,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  detalheTxt: {
    fontSize: 14,
    lineHeight: 20,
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
    alignItems: 'center',
    gap: 2,
  },
  simMargem: {
    fontSize: 12,
    fontWeight: '700',
  },
  simPreco: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  simLucro: {
    fontSize: 11,
    fontWeight: '600',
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
