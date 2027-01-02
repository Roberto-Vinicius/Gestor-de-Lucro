/**
 * @file components/AnuncioLoteModal.tsx
 * @description Gaveta para criar ou editar um anúncio em lote (combo): permite selecionar
 * múltiplos itens do estoque e definir um preço único para o combo, sem ratear nos itens.
 */

import { AppIcon } from './AppIcon';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ESPACAMENTO, estaInteragindo, FONTES, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';
import { useUIStore } from '../store/useUIStore';
import type { AnuncioCombo, Compra, NovoAnuncioCombo } from '../types';
import { calcularPrecoPorMargem, formatarMoeda, formatarPorcentagem } from '../utils/format';
import { escolherFotoItem } from '../utils/imagem';
import {
  anuncioComboAtivo,
  gerarTituloAnuncioCombo,
  infoTipoItem,
  itemEmEstoque,
  somarCustoCompras,
} from '../utils/lote';
import { desmaskMoeda, maskMoeda } from '../utils/masks';
import { calcularLucro } from '../utils/resumo';
import { AnimatedSheetModal } from './AnimatedSheetModal';

const ATALHOS_MARGEM = [20, 35, 50];

interface Props {
  visible: boolean;
  onClose: () => void;
  compras: Compra[];
  anunciosExistentes: AnuncioCombo[];
  anuncioEmEdicao?: AnuncioCombo | null;
  onSalvar: (dados: NovoAnuncioCombo, idEdicao?: string) => Promise<void>;
}

export function AnuncioLoteModal({
  visible,
  onClose,
  compras,
  anunciosExistentes,
  anuncioEmEdicao,
  onSalvar,
}: Props) {
  return (
    <AnimatedSheetModal visible={visible} onClose={onClose} sheetStyle={styles.sheet}>
      {visible && (
        <AnuncioLoteForm
          key={anuncioEmEdicao ? `edit-${anuncioEmEdicao.id}` : 'novo'}
          onClose={onClose}
          compras={compras}
          anunciosExistentes={anunciosExistentes}
          anuncioEmEdicao={anuncioEmEdicao}
          onSalvar={onSalvar}
        />
      )}
    </AnimatedSheetModal>
  );
}

function AnuncioLoteForm({
  onClose,
  compras,
  anunciosExistentes,
  anuncioEmEdicao,
  onSalvar,
}: Omit<Props, 'visible'>) {
  const { cores } = useTheme();
  const { mostrarSnackbar } = useUIStore();
  const itensDisponiveis = useMemo(() => compras.filter(itemEmEstoque), [compras]);

  const [busca, setBusca] = useState('');
  const [selecionadosIds, setSelecionadosIds] = useState<string[]>(() =>
    anuncioEmEdicao
      ? anuncioEmEdicao.compraIds.filter((id) =>
          itensDisponiveis.some((c) => c.id === id)
        )
      : []
  );
  const [titulo, setTitulo] = useState(() => anuncioEmEdicao?.titulo ?? '');
  const [precoStr, setPrecoStr] = useState(() =>
    anuncioEmEdicao
      ? maskMoeda(String(Math.round(anuncioEmEdicao.precoAnunciado * 100)))
      : ''
  );
  const [observacao, setObservacao] = useState(() => anuncioEmEdicao?.observacao ?? '');
  const [fotoUrl, setFotoUrl] = useState(() => anuncioEmEdicao?.fotoUrl ?? '');
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [salvando, setSalvando] = useState(false);

  // Mapa de itens já vinculados a OUTROS combos ativos (evita conflito de anúncio)
  const outroComboPorItem = useMemo(() => {
    const mapa = new Map<string, AnuncioCombo>();
    for (const a of anunciosExistentes) {
      if (anuncioEmEdicao && a.id === anuncioEmEdicao.id) continue;
      if (!anuncioComboAtivo(a, compras)) continue;
      for (const cid of a.compraIds) {
        if (!mapa.has(cid)) mapa.set(cid, a);
      }
    }
    return mapa;
  }, [anunciosExistentes, anuncioEmEdicao, compras]);

  const selecionadosSet = useMemo(() => new Set(selecionadosIds), [selecionadosIds]);

  const itensSelecionados = useMemo(() => {
    const mapa = new Map(itensDisponiveis.map((c) => [c.id, c]));
    return selecionadosIds
      .map((id) => mapa.get(id))
      .filter((c): c is Compra => Boolean(c));
  }, [itensDisponiveis, selecionadosIds]);

  const itensFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return itensDisponiveis;
    return itensDisponiveis.filter(
      (c) =>
        c.nomeProduto.toLowerCase().includes(termo) ||
        (c.categoria ?? '').toLowerCase().includes(termo) ||
        (c.loteNome ?? '').toLowerCase().includes(termo) ||
        c.detalhes.toLowerCase().includes(termo)
    );
  }, [itensDisponiveis, busca]);

  const custoTotal = useMemo(
    () => somarCustoCompras(itensSelecionados),
    [itensSelecionados]
  );
  const precoNum = desmaskMoeda(precoStr);
  const projecao =
    itensSelecionados.length > 0 && precoNum > 0
      ? calcularLucro(custoTotal, precoNum)
      : null;

  const tituloSugerido = useMemo(
    () => gerarTituloAnuncioCombo(itensSelecionados),
    [itensSelecionados]
  );

  const alternarItem = (item: Compra) => {
    if (outroComboPorItem.has(item.id) && !selecionadosSet.has(item.id)) {
      return;
    }
    setSelecionadosIds((prev) =>
      prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
    );
  };

  const aplicarMargem = (margemPct: number) => {
    if (custoTotal <= 0) return;
    const valor = calcularPrecoPorMargem(custoTotal, margemPct);
    setPrecoStr(maskMoeda(String(Math.round(valor * 100))));
  };

  const fotosDosItensSelecionados = useMemo(
    () =>
      itensSelecionados.filter(
        (c) => Boolean(c.fotoUrl && c.fotoUrl.trim().length > 0)
      ),
    [itensSelecionados]
  );

  const selecionarFotoCombo = async (origem: 'galeria' | 'camera') => {
    if (enviandoFoto) return;
    setEnviandoFoto(true);
    try {
      const img = await escolherFotoItem(origem);
      if (!img) return;
      setFotoUrl(img.url);
      mostrarSnackbar(
        img.armazenamento === 'storage'
          ? 'Foto do combo enviada.'
          : 'Foto do combo anexada.',
        'sucesso'
      );
    } catch (e) {
      mostrarSnackbar(
        e instanceof Error ? e.message : 'Não foi possível selecionar a foto.',
        'erro'
      );
    } finally {
      setEnviandoFoto(false);
    }
  };

  const podeSalvar =
    !salvando && !enviandoFoto && itensSelecionados.length >= 2 && precoNum > 0;

  const handleSalvar = async () => {
    if (!podeSalvar) return;
    setSalvando(true);
    try {
      const tituloFinal = titulo.trim() || tituloSugerido;
      await onSalvar(
        {
          titulo: tituloFinal,
          precoAnunciado: precoNum,
          compraIds: itensSelecionados.map((c) => c.id),
          observacao: observacao.trim(),
          fotoUrl: fotoUrl.trim(),
        },
        anuncioEmEdicao?.id
      );
      onClose();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.tituloModal, { color: cores.texto }]}>
            {anuncioEmEdicao ? 'Editar anúncio em lote' : 'Anunciar em lote'}
          </Text>
          <Text style={[styles.subtituloModal, { color: cores.textoSecundario }]}>
            Escolha os itens do combo. O preço anunciado fica no combo, sem ratear nos itens.
          </Text>
        </View>
        <Pressable
          style={[
            styles.closeBtn,
            { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
          ]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar anúncio em lote"
        >
          <AppIcon name="close" size={20} color={cores.texto} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Seleção de itens */}
        <View style={styles.secao}>
          <View style={styles.secaoHeaderRow}>
            <Text style={[styles.secaoLabel, { color: cores.textoSecundario }]}>
              Itens do combo ({itensSelecionados.length})
            </Text>
            <Text style={[styles.secaoMeta, { color: cores.textoSecundario }]}>
              Custo somado: {formatarMoeda(custoTotal)}
            </Text>
          </View>

          {itensDisponiveis.length > 0 && (
            <View
              style={[
                styles.buscaBox,
                { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
              ]}
            >
              <AppIcon name="search-outline" size={16} color={cores.textoSecundario} />
              <TextInput
                style={[styles.buscaInput, { color: cores.texto }]}
                placeholder="Buscar item do estoque"
                placeholderTextColor={cores.textoTerciario}
                value={busca}
                onChangeText={setBusca}
              />
              {busca.length > 0 && (
                <Pressable onPress={() => setBusca('')} hitSlop={8}>
                  <AppIcon name="close-circle" size={16} color={cores.textoSecundario} />
                </Pressable>
              )}
            </View>
          )}

          {itensDisponiveis.length < 2 ? (
            <View
              style={[
                styles.avisoBox,
                { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
              ]}
            >
              <AppIcon name="cube-outline" size={20} color={cores.textoSecundario} />
              <Text style={[styles.avisoTxt, { color: cores.textoSecundario }]}>
                Cadastre pelo menos 2 itens ativos no estoque para criar um anúncio em lote.
              </Text>
            </View>
          ) : itensFiltrados.length === 0 ? (
            <Text style={[styles.vazioTxt, { color: cores.textoSecundario }]}>
              Nenhum item encontrado para esta busca.
            </Text>
          ) : (
            <View
              style={[
                styles.listaItens,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              {itensFiltrados.map((item, idx) => {
                const marcado = selecionadosSet.has(item.id);
                const outroCombo = outroComboPorItem.get(item.id);
                const bloqueado = Boolean(outroCombo) && !marcado;
                const info = infoTipoItem(item);

                return (
                  <Pressable
                    key={item.id}
                    style={(state) => {
                      const { pressed, hovered } = estaInteragindo(state);
                      return [
                        styles.itemRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: cores.divisor },
                        marcado && { backgroundColor: cores.primariaSuave },
                        (pressed || hovered) &&
                          !marcado &&
                          !bloqueado && { backgroundColor: cores.fundoSutil },
                        bloqueado && { opacity: 0.55 },
                      ];
                    }}
                    onPress={() => alternarItem(item)}
                    disabled={bloqueado}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: marcado, disabled: bloqueado }}
                  >
                    <AppIcon
                      name={marcado ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={
                        marcado
                          ? cores.primaria
                          : bloqueado
                            ? cores.bordaForte
                            : cores.textoSecundario
                      }
                    />

                    {item.fotoUrl ? (
                      <Image
                        source={{ uri: item.fotoUrl }}
                        style={[styles.thumb, { borderColor: cores.borda }]}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.monograma,
                          { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                        ]}
                      >
                        <Text style={[styles.monogramaTxt, { color: cores.textoSecundario }]}>
                          {info.monograma}
                        </Text>
                      </View>
                    )}

                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[styles.itemNome, { color: cores.texto }]}
                        numberOfLines={1}
                      >
                        {item.nomeProduto}
                      </Text>
                      <Text
                        style={[styles.itemSub, { color: cores.textoSecundario }]}
                        numberOfLines={1}
                      >
                        {outroCombo
                          ? `Já no combo: ${outroCombo.titulo}`
                          : [info.label, item.categoria, item.loteNome]
                              .filter(Boolean)
                              .join(' · ')}
                      </Text>
                    </View>

                    <Text style={[styles.itemCusto, { color: cores.texto }]}>
                      {formatarMoeda(item.valorCompra)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* 2. Valor do combo (não rateado) + Título */}
        <View style={styles.secao}>
          <Text style={[styles.secaoLabel, { color: cores.textoSecundario }]}>
            Dados do anúncio em lote
          </Text>

          <View style={styles.campo}>
            <Text style={[styles.label, { color: cores.texto }]}>
              Valor anunciado do combo *
            </Text>
            <View
              style={[
                styles.inputBox,
                { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
              ]}
            >
              <Text style={[styles.prefixo, { color: cores.textoSecundario }]}>R$</Text>
              <TextInput
                style={[styles.inputValor, { color: cores.texto }]}
                placeholder="0,00"
                placeholderTextColor={cores.textoTerciario}
                keyboardType="numeric"
                value={precoStr}
                onChangeText={(txt) => setPrecoStr(maskMoeda(txt))}
                accessibilityLabel="Valor anunciado do combo"
              />
            </View>

            {custoTotal > 0 && (
              <View style={styles.margemRow}>
                {ATALHOS_MARGEM.map((m) => (
                  <Pressable
                    key={m}
                    style={(state) => {
                      const { ativo } = estaInteragindo(state);
                      return [
                        styles.margemChip,
                        {
                          backgroundColor: ativo ? cores.primariaSuave : cores.fundoCard,
                          borderColor: ativo ? cores.primaria : cores.bordaForte,
                        },
                      ];
                    }}
                    onPress={() => aplicarMargem(m)}
                  >
                    <Text style={[styles.margemChipTxt, { color: cores.primariaTexto }]}>
                      +{m}% ({formatarMoeda(calcularPrecoPorMargem(custoTotal, m))})
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          <View style={styles.campo}>
            <Text style={[styles.label, { color: cores.texto }]}>
              Título do combo (opcional)
            </Text>
            <View
              style={[
                styles.inputBox,
                { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
              ]}
            >
              <TextInput
                style={[styles.input, { color: cores.texto }]}
                placeholder={
                  tituloSugerido
                    ? `Ex.: ${tituloSugerido}`
                    : 'Ex.: Kit PS4 Pro + 2 controles'
                }
                placeholderTextColor={cores.textoTerciario}
                value={titulo}
                onChangeText={setTitulo}
                accessibilityLabel="Título do combo"
              />
            </View>
          </View>

          <View style={styles.campo}>
            <Text style={[styles.label, { color: cores.texto }]}>
              Foto do lote (opcional)
            </Text>

            {fotoUrl ? (
              <View
                style={[
                  styles.fotoPreviewRow,
                  { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                ]}
              >
                <Image
                  source={{ uri: fotoUrl }}
                  style={[styles.fotoThumb, { borderColor: cores.borda }]}
                  resizeMode="cover"
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.fotoTitulo, { color: cores.texto }]}>
                    {enviandoFoto ? 'Enviando foto...' : 'Foto do lote anexada'}
                  </Text>
                  <View style={styles.fotoAcoesInline}>
                    <Pressable
                      disabled={enviandoFoto}
                      onPress={() => void selecionarFotoCombo('galeria')}
                    >
                      <Text style={[styles.fotoLink, { color: cores.primaria }]}>Trocar</Text>
                    </Pressable>
                    <Pressable disabled={enviandoFoto} onPress={() => setFotoUrl('')}>
                      <Text style={[styles.fotoLink, { color: cores.erro }]}>Remover</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.fotoBotoesRow}>
                <Pressable
                  disabled={enviandoFoto}
                  style={(state) => {
                    const { pressed, hovered, ativo } = estaInteragindo(state);
                    return [
                      styles.btnFoto,
                      {
                        backgroundColor: pressed
                          ? cores.fundoPressionado
                          : hovered
                            ? cores.primariaSuave
                            : cores.fundoInput,
                        borderColor: ativo ? cores.primaria : cores.bordaForte,
                        opacity: enviandoFoto ? 0.6 : 1,
                      },
                    ];
                  }}
                  onPress={() => void selecionarFotoCombo('galeria')}
                  accessibilityRole="button"
                >
                  {enviandoFoto && <ActivityIndicator size="small" color={cores.primaria} />}
                  <Text style={[styles.btnFotoTxt, { color: cores.texto }]}>
                    {enviandoFoto ? 'Enviando...' : 'Escolher foto'}
                  </Text>
                </Pressable>
                {Platform.OS !== 'web' && (
                  <Pressable
                    disabled={enviandoFoto}
                    style={(state) => {
                      const { pressed, hovered, ativo } = estaInteragindo(state);
                      return [
                        styles.btnFoto,
                        {
                          backgroundColor: pressed
                            ? cores.fundoPressionado
                            : hovered
                              ? cores.primariaSuave
                              : cores.fundoInput,
                          borderColor: ativo ? cores.primaria : cores.bordaForte,
                          opacity: enviandoFoto ? 0.6 : 1,
                        },
                      ];
                    }}
                    onPress={() => void selecionarFotoCombo('camera')}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.btnFotoTxt, { color: cores.texto }]}>Câmera</Text>
                  </Pressable>
                )}
              </View>
            )}

            {!fotoUrl && fotosDosItensSelecionados.length > 0 && (
              <View style={styles.fotosSugestaoWrap}>
                <Text style={[styles.fotosSugestaoLabel, { color: cores.textoSecundario }]}>
                  Ou usar foto de um item:
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {fotosDosItensSelecionados.map((it) => (
                    <Pressable
                      key={it.id}
                      style={(state) => {
                        const { ativo } = estaInteragindo(state);
                        return [
                          styles.fotoSugestaoChip,
                          {
                            backgroundColor: ativo ? cores.primariaSuave : cores.fundoCard,
                            borderColor: ativo ? cores.primaria : cores.borda,
                          },
                        ];
                      }}
                      onPress={() => setFotoUrl(it.fotoUrl ?? '')}
                      accessibilityRole="button"
                      accessibilityLabel={`Usar foto de ${it.nomeProduto}`}
                    >
                      <Image
                        source={{ uri: it.fotoUrl }}
                        style={[styles.fotoSugestaoMini, { borderColor: cores.borda }]}
                        resizeMode="cover"
                      />
                      <Text
                        style={[styles.fotoSugestaoTxt, { color: cores.texto }]}
                        numberOfLines={1}
                      >
                        {it.nomeProduto}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>

          <View style={styles.campo}>
            <Text style={[styles.label, { color: cores.texto }]}>
              Observação (opcional)
            </Text>
            <View
              style={[
                styles.inputBox,
                { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
              ]}
            >
              <TextInput
                style={[styles.input, { color: cores.texto }]}
                placeholder="Ex.: Anunciado na OLX e Marketplace"
                placeholderTextColor={cores.textoTerciario}
                value={observacao}
                onChangeText={setObservacao}
                accessibilityLabel="Observação do anúncio"
              />
            </View>
          </View>

          {/* Resumo financeiro do combo */}
          {projecao && (
            <View
              style={[
                styles.resumoCard,
                { backgroundColor: cores.primariaSuave, borderColor: cores.primariaBorda },
              ]}
            >
              <View style={styles.resumoLinha}>
                <Text style={[styles.resumoLabel, { color: cores.textoSecundario }]}>
                  Custo total ({itensSelecionados.length} itens)
                </Text>
                <Text style={[styles.resumoValor, { color: cores.texto }]}>
                  {formatarMoeda(custoTotal)}
                </Text>
              </View>
              <View style={styles.resumoLinha}>
                <Text style={[styles.resumoLabel, { color: cores.textoSecundario }]}>
                  Preço anunciado do combo
                </Text>
                <Text style={[styles.resumoValor, { color: cores.primaria }]}>
                  {formatarMoeda(precoNum)}
                </Text>
              </View>
              <View
                style={[
                  styles.resumoLinha,
                  { borderTopWidth: 1, borderTopColor: cores.primariaBorda, paddingTop: 8 },
                ]}
              >
                <Text style={[styles.resumoLabel, { color: cores.texto }]}>
                  Lucro potencial do combo
                </Text>
                <Text
                  style={[
                    styles.resumoValor,
                    { color: projecao.lucro < 0 ? cores.erro : cores.primariaTexto },
                  ]}
                >
                  {projecao.lucro >= 0 ? '+' : ''}
                  {formatarMoeda(projecao.lucro)}
                  {custoTotal > 0
                    ? ` (${formatarPorcentagem(projecao.margem, 1)})`
                    : ' · custo zero'}
                </Text>
              </View>
              <Text style={[styles.resumoNota, { color: cores.textoSecundario }]}>
                Valor exclusivo do combo — o preço não será rateado entre os itens.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Rodapé fixo */}
      <View
        style={[
          styles.rodape,
          { backgroundColor: cores.fundoSecundario, borderTopColor: cores.divisor },
        ]}
      >
        <Pressable
          style={(state) => {
            const { ativo } = estaInteragindo(state);
            return [
              styles.btnSalvar,
              {
                backgroundColor: !podeSalvar
                  ? cores.bordaForte
                  : ativo
                    ? cores.primariaEscura
                    : cores.primaria,
              },
            ];
          }}
          onPress={() => void handleSalvar()}
          disabled={!podeSalvar}
          accessibilityRole="button"
        >
          {salvando ? (
            <ActivityIndicator color={cores.textoSobrePrimaria} />
          ) : (
            <Text style={[styles.btnSalvarTxt, { color: cores.textoSobrePrimaria }]}>
              {anuncioEmEdicao
                ? 'Salvar alterações'
                : itensSelecionados.length >= 2
                  ? `Anunciar combo (${itensSelecionados.length} itens)`
                  : 'Selecione pelo menos 2 itens'}
            </Text>
          )}
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: ESPACAMENTO.lg,
    paddingTop: ESPACAMENTO.sm,
    paddingBottom: 12,
  },
  tituloModal: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
  subtituloModal: {
    fontSize: 12,
    lineHeight: 17,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: ESPACAMENTO.lg,
    paddingBottom: ESPACAMENTO.lg,
    gap: ESPACAMENTO.md,
  },
  secao: {
    gap: 10,
  },
  secaoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  secaoLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  secaoMeta: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  buscaBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 12,
    minHeight: 40,
  },
  buscaInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
  },
  avisoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RAIO.md,
    padding: 12,
  },
  avisoTxt: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  vazioTxt: {
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 12,
  },
  listaItens: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 56,
  },
  thumb: {
    width: 36,
    height: 36,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  monograma: {
    width: 36,
    height: 36,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramaTxt: {
    fontSize: 11,
    fontWeight: '700',
  },
  itemNome: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  itemSub: {
    fontSize: 12,
  },
  itemCusto: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  campo: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  prefixo: {
    fontSize: 14,
    fontWeight: '600',
  },
  inputValor: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },
  margemRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  margemChip: {
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  margemChipTxt: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  resumoCard: {
    borderWidth: 1,
    borderRadius: RAIO.lg,
    padding: 12,
    gap: 8,
  },
  resumoLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resumoLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  resumoValor: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  resumoNota: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  rodape: {
    padding: ESPACAMENTO.md,
    paddingHorizontal: ESPACAMENTO.lg,
    borderTopWidth: 1,
  },
  btnSalvar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: RAIO.md,
    paddingHorizontal: 16,
  },
  btnSalvarTxt: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
  fotoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: RAIO.md,
    padding: 10,
  },
  fotoThumb: {
    width: 56,
    height: 56,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  fotoTitulo: {
    fontSize: 13,
    fontWeight: '600',
  },
  fotoAcoesInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  fotoLink: {
    fontSize: 13,
    fontWeight: '600',
  },
  fotoBotoesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btnFoto: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnFotoTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
  fotosSugestaoWrap: {
    gap: 6,
    marginTop: 4,
  },
  fotosSugestaoLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  fotoSugestaoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingRight: 10,
    paddingLeft: 4,
    paddingVertical: 4,
    maxWidth: 180,
  },
  fotoSugestaoMini: {
    width: 28,
    height: 28,
    borderRadius: RAIO.xs,
    borderWidth: 1,
  },
  fotoSugestaoTxt: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
});
