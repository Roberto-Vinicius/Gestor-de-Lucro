/**
 * @file app/(drawer)/estoque.tsx
 * @description Tela dedicada de Estoque LootLedger: busca, filtros por tipo (Console, Jogo,
 * Acessório, Eletrônico, Veículo, Outro), status (Em estoque, Anunciado, Reservado), ordenação
 * e painel de detalhes com troca rápida de status e ação "Marcar como vendido".
 */

import { AppIcon } from '../../src/components/AppIcon';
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
import { AnuncioLoteModal } from '../../src/components/AnuncioLoteModal';
import { CardAnuncioCombo } from '../../src/components/CardAnuncioCombo';
import { CardCompra } from '../../src/components/CardCompra';
import {
  BotaoFiltros,
  FiltrosEstoqueModal,
  type FiltroStatusEstoque,
  type FiltroTipoEstoque,
  type OrdenacaoEstoque,
} from '../../src/components/FiltrosEstoqueModal';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { ScreenTransition } from '../../src/components/ScreenTransition';
import { ESPACAMENTO, estaInteragindo, FONTES, LARGURA_MAXIMA, LARGURA_MAXIMA_DESKTOP, RAIO, SOMBRA_CARD } from '../../src/constants';
import { useIsDesktop } from '../../src/hooks/useIsDesktop';
import { useEstoqueStore } from '../../src/store/useEstoqueStore';
import { usePreferenciasStore } from '../../src/store/usePreferenciasStore';
import { useTheme } from '../../src/store/useThemeStore';
import { useUIStore } from '../../src/store/useUIStore';
import type {
  AnuncioCombo,
  Compra,
  NovoAnuncioCombo,
  StatusItemEstoque,
} from '../../src/types';
import { confirmar } from '../../src/utils/alert';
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
  obterAnuncioComboDoItem,
  obterComprasAtivasDoAnuncioCombo,
  somarCustoCompras,
  STATUS_ESTOQUE_ATIVOS,
  tipoCanonicoDoItem,
} from '../../src/utils/lote';
import { calcularLucro } from '../../src/utils/resumo';

const MARGENS_SIMULACAO = [20, 35, 50];

export default function EstoqueScreen() {
  const router = useRouter();
  const { cores } = useTheme();
  const isDesktop = useIsDesktop();
  const { mostrarSnackbar } = useUIStore();
  const { alertaDiasEstoque } = usePreferenciasStore();
  const {
    compras,
    anunciosCombo,
    carregarDados,
    editarCompra,
    excluirCompra,
    criarAnuncioCombo,
    editarAnuncioCombo,
    excluirAnuncioCombo,
  } = useEstoqueStore();

  const [atualizando, setAtualizando] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipoEstoque>('todos');
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatusEstoque>('todos');
  const [ordenacao, setOrdenacao] = useState<OrdenacaoEstoque>('recentes');
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [itemDetalheId, setItemDetalheId] = useState<string | null>(null);
  const [modalAberto, setModalAberto] = useState(false);
  const [anuncioModalAberto, setAnuncioModalAberto] = useState(false);
  const [anuncioEmEdicao, setAnuncioEmEdicao] = useState<AnuncioCombo | null>(null);
  const [anuncioDetalheId, setAnuncioDetalheId] = useState<string | null>(null);
  const [modalComboAberto, setModalComboAberto] = useState(false);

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

  const itemDetalhe = useMemo(
    () => (itemDetalheId ? compras.find((c) => c.id === itemDetalheId) ?? null : null),
    [compras, itemDetalheId]
  );

  const anuncioDetalhe = useMemo(
    () =>
      anuncioDetalheId
        ? anunciosCombo.find((a) => a.id === anuncioDetalheId) ?? null
        : null,
    [anunciosCombo, anuncioDetalheId]
  );

  const itensDoAnuncioDetalhe = useMemo(
    () =>
      anuncioDetalhe ? obterComprasAtivasDoAnuncioCombo(anuncioDetalhe, compras) : [],
    [anuncioDetalhe, compras]
  );

  const itensAtivos = useMemo(() => compras.filter(itemEmEstoque), [compras]);

  const combosAtivos = useMemo(
    () => anunciosCombo.filter((a) => anuncioComboAtivo(a, compras)),
    [anunciosCombo, compras]
  );

  const comboPorItem = useMemo(() => {
    const mapa = new Map<string, AnuncioCombo>();
    for (const a of combosAtivos) {
      for (const cid of a.compraIds) {
        if (!mapa.has(cid)) mapa.set(cid, a);
      }
    }
    return mapa;
  }, [combosAtivos]);

  const combosFiltrados = useMemo(() => {
    if (filtroStatus !== 'todos' && filtroStatus !== 'anunciado') return [];
    const termo = busca.trim().toLowerCase();
    return combosAtivos
      .map((anuncio) => ({
        anuncio,
        itens: obterComprasAtivasDoAnuncioCombo(anuncio, compras),
      }))
      .filter(({ anuncio, itens }) => {
        if (itens.length === 0) return false;
        if (
          filtroTipo !== 'todos' &&
          !itens.some((c) => tipoCanonicoDoItem(c) === filtroTipo)
        ) {
          return false;
        }
        if (!termo) return true;
        return (
          anuncio.titulo.toLowerCase().includes(termo) ||
          anuncio.observacao.toLowerCase().includes(termo) ||
          itens.some(
            (c) =>
              c.nomeProduto.toLowerCase().includes(termo) ||
              (c.categoria ?? '').toLowerCase().includes(termo) ||
              (c.loteNome ?? '').toLowerCase().includes(termo)
          )
        );
      });
  }, [combosAtivos, compras, busca, filtroTipo, filtroStatus]);

  const anuncioDoItemDetalhe = useMemo(
    () =>
      itemDetalhe
        ? obterAnuncioComboDoItem(itemDetalhe.id, anunciosCombo, compras)
        : undefined,
    [itemDetalhe, anunciosCombo, compras]
  );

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
      router.push({
        pathname: '/(drawer)/compra/novo',
        params: { id: compra.id, origem: 'estoque' },
      });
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

  const abrirVendaCombo = useCallback(
    (anuncio: AnuncioCombo, itens: Compra[]) => {
      setModalComboAberto(false);
      setModalAberto(false);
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

  const abrirNovoAnuncioLote = useCallback(() => {
    setAnuncioEmEdicao(null);
    setAnuncioModalAberto(true);
  }, []);

  const abrirDetalheCombo = useCallback((anuncio: AnuncioCombo) => {
    setAnuncioDetalheId(anuncio.id);
    setModalComboAberto(true);
  }, []);

  const abrirEdicaoCombo = useCallback((anuncio: AnuncioCombo) => {
    setModalComboAberto(false);
    setAnuncioEmEdicao(anuncio);
    setAnuncioModalAberto(true);
  }, []);

  const salvarAnuncioLote = useCallback(
    async (dados: NovoAnuncioCombo, idEdicao?: string) => {
      try {
        if (idEdicao) {
          const { offline } = await editarAnuncioCombo(idEdicao, dados);
          mostrarSnackbar(
            offline ? 'Anúncio em lote salvo offline.' : 'Anúncio em lote atualizado.',
            'sucesso'
          );
        } else {
          const { offline } = await criarAnuncioCombo(dados);
          mostrarSnackbar(
            offline ? 'Anúncio em lote salvo offline.' : 'Anúncio em lote publicado.',
            'sucesso'
          );
        }
      } catch (e) {
        mostrarSnackbar(
          e instanceof Error ? e.message : 'Não foi possível salvar o anúncio em lote.',
          'erro'
        );
        throw e;
      }
    },
    [criarAnuncioCombo, editarAnuncioCombo, mostrarSnackbar]
  );

  const confirmarExclusaoCombo = useCallback(
    (anuncio: AnuncioCombo) => {
      setModalComboAberto(false);
      confirmar(
        'Remover anúncio em lote',
        `Encerrar o anúncio "${anuncio.titulo}"? Os itens sem preço individual voltarão para Em estoque.`,
        async () => {
          try {
            const { offline } = await excluirAnuncioCombo(anuncio.id);
            mostrarSnackbar(
              offline ? 'Remoção salva offline.' : 'Anúncio em lote removido.',
              'sucesso'
            );
          } catch (e) {
            mostrarSnackbar(
              e instanceof Error
                ? e.message
                : 'Não foi possível remover o anúncio em lote.',
              'erro'
            );
          }
        },
        'Remover'
      );
    },
    [excluirAnuncioCombo, mostrarSnackbar]
  );

  const linhasItens = useMemo<Compra[][]>(() => {
    if (!isDesktop) return itensFiltrados.map((c) => [c]);
    const pares: Compra[][] = [];
    for (let i = 0; i < itensFiltrados.length; i += 2) {
      pares.push(itensFiltrados.slice(i, i + 2));
    }
    return pares;
  }, [itensFiltrados, isDesktop]);

  const renderLinhaItem = useCallback(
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
              />
            </View>
          ) : (
            <View style={styles.gridColDesktop} />
          )}
        </View>
      );
    },
    [isDesktop, alertaDiasEstoque, comboPorItem, abrirDetalhe, abrirVenda]
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />

      <ScreenTransition>
        <FlashList
          data={linhasItens}
          renderItem={renderLinhaItem}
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
              {/* Barra superior: título + secundário à esquerda + único botão primário azul à direita */}
              <View style={styles.toolbar}>
                <View style={{ gap: 2, flexShrink: 1 }}>
                  <Text
                    style={[
                      styles.paginaTitulo,
                      isDesktop && styles.paginaTituloDesktop,
                      { color: cores.texto },
                    ]}
                  >
                    Estoque
                  </Text>
                  <Text
                    style={[
                      styles.paginaSub,
                      isDesktop && styles.rotuloDesktop,
                      { color: cores.textoSecundario },
                    ]}
                  >
                    {itensFiltrados.length}{' '}
                    {itensFiltrados.length === 1 ? 'item' : 'itens'} ·{' '}
                    {formatarMoeda(valorTotalFiltrado)} investido
                  </Text>
                </View>

                <View style={styles.toolbarAcoes}>
                  <Pressable
                    style={(state) => {
                      const { pressed, hovered, ativo } = estaInteragindo(state);
                      return [
                        styles.btnSecundario,
                        SOMBRA_CARD,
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
                    onPress={abrirNovoAnuncioLote}
                    accessibilityRole="button"
                    accessibilityLabel="Anunciar itens em lote"
                  >
                    <Text
                      style={[
                        styles.btnSecundarioTexto,
                        isDesktop && styles.btnTextoDesktop,
                        { color: cores.texto },
                      ]}
                    >
                      Anunciar em lote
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
                      Adicionar item
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Busca + botão Filtros que abre a lista de filtros */}
              <View style={styles.buscaFiltroRow}>
                <View
                  style={[
                    styles.buscaBox,
                    SOMBRA_CARD,
                    { flex: 1, backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <AppIcon name="search-outline" size={20} color={cores.textoSecundario} />
                  <TextInput
                    style={[styles.buscaInput, { color: cores.texto }]}
                    placeholder="Buscar por nome, categoria ou lote"
                    placeholderTextColor={cores.textoSecundario}
                    value={busca}
                    onChangeText={setBusca}
                  />
                  {busca.length > 0 && (
                    <Pressable onPress={() => setBusca('')} hitSlop={8}>
                      <AppIcon name="close-circle" size={18} color={cores.textoSecundario} />
                    </Pressable>
                  )}
                </View>

                <BotaoFiltros
                  ativos={qtdFiltrosAtivos}
                  onPress={() => setFiltrosAbertos(true)}
                />
              </View>

              {/* Anúncios em lote ativos (preço do combo, sem rateio) */}
              {combosFiltrados.length > 0 && (
                <View style={styles.combosSecao}>
                  <View style={styles.combosHeader}>
                    <Text
                      style={[
                        styles.combosTitulo,
                        isDesktop && styles.secaoTituloDesktop,
                        { color: isDesktop ? cores.texto : cores.textoSecundario },
                      ]}
                    >
                      Anúncios em lote ({combosFiltrados.length})
                    </Text>
                  </View>
                  <View style={styles.combosLista}>
                    {combosFiltrados.map(({ anuncio, itens }) => (
                      <CardAnuncioCombo
                        key={anuncio.id}
                        anuncio={anuncio}
                        itens={itens}
                        onPress={abrirDetalheCombo}
                        onVenderCombo={abrirVendaCombo}
                      />
                    ))}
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
                  SOMBRA_CARD,
                  { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                ]}
              >
                <AppIcon
                  name={temFiltroOuBusca ? 'options-outline' : 'cube-outline'}
                  size={28}
                  color={cores.textoSecundario}
                />
                <Text style={[styles.emptyTitulo, { color: cores.texto }]}>
                  {temFiltroOuBusca ? 'Nenhum item neste filtro' : 'Nenhum item em estoque'}
                </Text>
                <Text style={[styles.emptySub, { color: cores.textoSecundario }]}>
                  {temFiltroOuBusca
                    ? 'Nenhum item corresponde aos filtros selecionados.'
                    : 'Cadastre uma nova compra para começar a controlar seu estoque.'}
                </Text>
                {temFiltroOuBusca && (
                  <Pressable
                    style={[
                      styles.btnLimparVazio,
                      { backgroundColor: cores.primariaSuave, borderColor: cores.primariaBorda },
                    ]}
                    onPress={limparFiltros}
                  >
                    <Text style={[styles.btnLimparVazioTxt, { color: cores.primariaTexto }]}>
                      Limpar filtros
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

      {/* Detalhes do item + troca rápida de status */}
      <AnimatedSheetModal visible={modalAberto} onClose={() => setModalAberto(false)}>
        {itemDetalhe && (
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.modalTitulo, { color: cores.texto }]}>
                  {itemDetalhe.nomeProduto}
                </Text>
                <Text style={[styles.modalSub, { color: cores.textoSecundario }]}>
                  Comprado em {formatarDataBr(itemDetalhe.dataCompra)} ·{' '}
                  {formatarTempoEstoque(calcularDiasEntre(itemDetalhe.dataCompra))}
                </Text>
              </View>

              <Pressable
                style={[
                  styles.modalClose,
                  { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                ]}
                onPress={() => setModalAberto(false)}
              >
                <AppIcon name="close" size={20} color={cores.texto} />
              </Pressable>
            </View>

            {/* Troca rápida de status */}
            <View style={styles.statusBloco}>
              <Text style={[styles.secaoLabel, { color: cores.textoSecundario }]}>Status</Text>
              <View style={styles.statusRow}>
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
                          styles.statusOpcao,
                          {
                            flexDirection: 'row',
                            gap: 7,
                            backgroundColor: ativo
                              ? bgAtivo
                              : hovered
                                ? bgAtivo
                                : cores.fundoCard,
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
                          styles.statusOpcaoTxt,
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

            {/* Resumo financeiro do item */}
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
                    <Text style={[styles.detalheTxt, { color: cores.texto, fontWeight: '600' }]}>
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

              {typeof itemDetalhe.precoAnunciado === 'number' &&
                itemDetalhe.precoAnunciado > 0 &&
                (() => {
                  const p = calcularLucro(itemDetalhe.valorCompra, itemDetalhe.precoAnunciado);
                  return (
                    <View
                      style={[
                        styles.detalheLinha,
                        { borderTopWidth: 1, borderTopColor: cores.divisor, paddingTop: 10 },
                      ]}
                    >
                      <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                        Lucro projetado
                      </Text>
                      <Text
                        style={[
                          styles.detalheValor,
                          { color: p.lucro >= 0 ? cores.primariaTexto : cores.erro },
                        ]}
                      >
                        {formatarMoeda(p.lucro)}
                        {itemDetalhe.valorCompra > 0
                          ? ` (${formatarPorcentagem(p.margem, 1)})`
                          : ' · custo zero'}
                      </Text>
                    </View>
                  );
                })()}

              {anuncioDoItemDetalhe && (
                <Pressable
                  style={[
                    styles.comboVinculoBox,
                    { backgroundColor: cores.primariaSuave, borderColor: cores.primariaBorda },
                  ]}
                  onPress={() => {
                    setModalAberto(false);
                    abrirDetalheCombo(anuncioDoItemDetalhe);
                  }}
                  accessibilityRole="button"
                >
                  <AppIcon name="layers-outline" size={18} color={cores.primaria} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.comboVinculoTitulo, { color: cores.primariaTexto }]}>
                      No combo: {anuncioDoItemDetalhe.titulo}
                    </Text>
                    <Text style={[styles.comboVinculoSub, { color: cores.textoSecundario }]}>
                      Preço do combo: {formatarMoeda(anuncioDoItemDetalhe.precoAnunciado)} (não
                      rateado neste item)
                    </Text>
                  </View>
                  <AppIcon name="chevron-forward" size={16} color={cores.primaria} />
                </Pressable>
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
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.modalBtnPrimario,
                  { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
                ];
              }}
              onPress={() => abrirVenda(itemDetalhe)}
            >
              <Text style={[styles.modalBtnTxt, { color: cores.textoSobrePrimaria }]}>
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
              >
                <Text style={[styles.modalBtnSecTxt, { color: cores.texto }]}>Editar</Text>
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
              >
                <Text style={[styles.modalBtnSecTxt, { color: cores.erro }]}>Excluir</Text>
              </Pressable>
            </View>
          </ScrollView>
        )}
      </AnimatedSheetModal>

      {/* Modal criar/editar anúncio em lote */}
      <AnuncioLoteModal
        visible={anuncioModalAberto}
        onClose={() => {
          setAnuncioModalAberto(false);
          setAnuncioEmEdicao(null);
        }}
        compras={compras}
        anunciosExistentes={anunciosCombo}
        anuncioEmEdicao={anuncioEmEdicao}
        onSalvar={salvarAnuncioLote}
      />

      {/* Detalhes do anúncio em lote */}
      <AnimatedSheetModal
        visible={modalComboAberto}
        onClose={() => setModalComboAberto(false)}
      >
        {anuncioDetalhe && (() => {
          const custoCombo = somarCustoCompras(itensDoAnuncioDetalhe);
          const projCombo = calcularLucro(custoCombo, anuncioDetalhe.precoAnunciado);
          return (
            <ScrollView contentContainerStyle={styles.modalScroll}>
              <View style={styles.modalHeader}>
                <View
                  style={[
                    styles.modalMonograma,
                    { backgroundColor: cores.primariaSuave, borderColor: cores.primariaBorda },
                  ]}
                >
                  <AppIcon name="layers-outline" size={22} color={cores.primaria} />
                </View>

                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.modalTitulo, { color: cores.texto }]}>
                    {anuncioDetalhe.titulo}
                  </Text>
                  <Text style={[styles.modalSub, { color: cores.textoSecundario }]}>
                    Anúncio em lote · {itensDoAnuncioDetalhe.length}{' '}
                    {itensDoAnuncioDetalhe.length === 1 ? 'item' : 'itens'} ·{' '}
                    {formatarDataBr(anuncioDetalhe.criadoEm)}
                  </Text>
                </View>

                <Pressable
                  style={[
                    styles.modalClose,
                    { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                  ]}
                  onPress={() => setModalComboAberto(false)}
                >
                  <AppIcon name="close" size={20} color={cores.texto} />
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
                    Preço anunciado do combo
                  </Text>
                  <Text style={[styles.detalheValor, { color: cores.primaria }]}>
                    {formatarMoeda(anuncioDetalhe.precoAnunciado)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.detalheLinha,
                    { borderTopWidth: 1, borderTopColor: cores.divisor, paddingTop: 10 },
                  ]}
                >
                  <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                    Custo total dos itens
                  </Text>
                  <Text style={[styles.detalheValor, { color: cores.texto }]}>
                    {formatarMoeda(custoCombo)}
                  </Text>
                </View>

                <View style={styles.detalheLinha}>
                  <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                    Lucro potencial do combo
                  </Text>
                  <Text
                    style={[
                      styles.detalheValor,
                      { color: projCombo.lucro < 0 ? cores.erro : cores.primariaTexto },
                    ]}
                  >
                    {projCombo.lucro >= 0 ? '+' : ''}
                    {formatarMoeda(projCombo.lucro)}
                    {custoCombo > 0
                      ? ` (${formatarPorcentagem(projCombo.margem, 1)})`
                      : ' · custo zero'}
                  </Text>
                </View>

                <View style={[styles.detalheBloco, { borderTopColor: cores.divisor }]}>
                  <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                    Itens incluídos (valor não rateado)
                  </Text>
                  {itensDoAnuncioDetalhe.map((it) => (
                    <View key={it.id} style={styles.comboItemDetalheLinha}>
                      <Text
                        style={[styles.comboItemDetalheNome, { color: cores.texto }]}
                        numberOfLines={1}
                      >
                        {it.nomeProduto}
                      </Text>
                      <Text style={[styles.comboItemDetalheCusto, { color: cores.textoSecundario }]}>
                        {formatarMoeda(it.valorCompra)}
                      </Text>
                    </View>
                  ))}
                </View>

                {anuncioDetalhe.observacao ? (
                  <View style={[styles.detalheBloco, { borderTopColor: cores.divisor }]}>
                    <Text style={[styles.detalheLabel, { color: cores.textoSecundario }]}>
                      Observação
                    </Text>
                    <Text style={[styles.detalheTxt, { color: cores.texto }]}>
                      {anuncioDetalhe.observacao}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.modalBtnPrimario,
                    { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
                  ];
                }}
                onPress={() => abrirVendaCombo(anuncioDetalhe, itensDoAnuncioDetalhe)}
              >
                <Text style={[styles.modalBtnTxt, { color: cores.textoSobrePrimaria }]}>
                  Vender combo ({formatarMoeda(anuncioDetalhe.precoAnunciado)})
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
                  onPress={() => abrirEdicaoCombo(anuncioDetalhe)}
                >
                  <Text style={[styles.modalBtnSecTxt, { color: cores.texto }]}>Editar</Text>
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
                  onPress={() => confirmarExclusaoCombo(anuncioDetalhe)}
                >
                  <Text style={[styles.modalBtnSecTxt, { color: cores.erro }]}>Remover</Text>
                </Pressable>
              </View>
            </ScrollView>
          );
        })()}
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
  wrapperDesktop: {
    maxWidth: LARGURA_MAXIMA_DESKTOP.conteudo,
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
  paginaTituloDesktop: {
    fontSize: 24,
    fontWeight: '700',
  },
  paginaSub: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  rotuloDesktop: {
    fontSize: 14,
    fontWeight: '400',
  },
  btnTextoDesktop: {
    fontSize: 15,
    fontWeight: '600',
  },
  secaoTituloDesktop: {
    fontSize: 18,
    fontWeight: '600',
  },
  btnPrimario: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
  },
  toolbarAcoes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  btnSecundario: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnSecundarioTexto: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  combosSecao: {
    gap: 8,
    marginTop: 4,
  },
  combosHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  combosTitulo: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  combosLista: {
    gap: 8,
  },
  comboVinculoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RAIO.md,
    padding: 10,
    marginTop: 4,
  },
  comboVinculoTitulo: {
    fontSize: 13,
    fontWeight: '600',
  },
  comboVinculoSub: {
    fontSize: 11,
  },
  comboItemDetalheLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 4,
  },
  comboItemDetalheNome: {
    flex: 1,
    fontSize: 14,
  },
  comboItemDetalheCusto: {
    fontSize: 13,
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  btnTexto: {
    fontSize: 14,
    fontWeight: '600',
  },
  buscaFiltroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  btnLimparVazio: {
    marginTop: 6,
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: RAIO.md,
    borderWidth: 1,
    justifyContent: 'center',
  },
  btnLimparVazioTxt: {
    fontSize: 13,
    fontWeight: '600',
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
