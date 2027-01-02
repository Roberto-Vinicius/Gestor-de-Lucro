/**
 * @file app/(drawer)/venda/nova.tsx
 * @description Formulário de Nova Venda / Edição com suporte a venda de 1 item ou combo (múltiplos itens/acessórios).
 */

import { AppIcon } from '../../../src/components/AppIcon';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useReducedMotion,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnimatedSheetModal } from '../../../src/components/AnimatedSheetModal';
import { NotaVendaModal } from '../../../src/components/NotaVendaModal';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { ReorderableList } from '../../../src/components/ReorderableList';
import { ScreenTransition } from '../../../src/components/ScreenTransition';
import { ESPACAMENTO, estaInteragindo, FONTES, LARGURA_MAXIMA, LARGURA_MAXIMA_DESKTOP, RAIO, SOMBRA_CARD } from '../../../src/constants';
import { useIsDesktop } from '../../../src/hooks/useIsDesktop';
import { useEstoqueStore } from '../../../src/store/useEstoqueStore';
import { useTheme } from '../../../src/store/useThemeStore';
import { useUIStore } from '../../../src/store/useUIStore';
import type { CanalVenda, Compra, Venda } from '../../../src/types';
import {
  calcularPrecoPorMargem,
  formatarDataBr,
  formatarMoeda,
  formatarPorcentagem,
} from '../../../src/utils/format';
import {
  CANAIS_VENDA,
  infoTipoItem,
  itemEmEstoque,
  obterComprasDaVenda,
  somarCustoCompras,
  tipoCanonicoDoItem,
  TIPOS_ITEM,
  type TipoItemCanonico,
} from '../../../src/utils/lote';
import {
  desmaskMoeda,
  maskData,
  maskMoeda,
  maskTelefone,
  parseDataBr,
} from '../../../src/utils/masks';
import { moverItem } from '../../../src/utils/ordem';
import { calcularLucro } from '../../../src/utils/resumo';

const ATALHOS_MARGEM = [20, 30, 50, 100];

const FORMAS_PAGAMENTO: { valor: string }[] = [
  { valor: 'PIX' },
  { valor: 'Dinheiro' },
  { valor: 'Cartão de Crédito' },
  { valor: 'Cartão de Débito' },
  { valor: 'Parcelado' },
  { valor: 'Transferência' },
  { valor: 'Outro' },
];

const FORMAS_FIXAS = new Set(
  FORMAS_PAGAMENTO.filter((f) => f.valor !== 'Outro').map((f) => f.valor)
);

function decomporFormaInicial(valorSalvo?: string): { forma: string; outro: string } {
  const limpo = (valorSalvo ?? '').trim();
  if (!limpo) return { forma: '', outro: '' };
  if (FORMAS_FIXAS.has(limpo)) return { forma: limpo, outro: '' };
  if (limpo === 'Outro') return { forma: 'Outro', outro: '' };
  return { forma: 'Outro', outro: limpo };
}

type FiltroTipoModal = 'todos' | TipoItemCanonico;

function dataComOffset(diasAtras: number): string {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  return formatarDataBr(d);
}

function combinarDetalhes(itens: Compra[]): string {
  return itens
    .map((c) => (c.detalhes ? `${c.nomeProduto}: ${c.detalhes}` : c.nomeProduto))
    .join('\n');
}

interface FormProps {
  vendaEmEdicao?: Venda;
  itensIniciais: Compra[];
  precoInicial?: number;
  onConcluirEdicao: () => void;
  onLimparPreselecao: () => void;
  onVendaRegistrada: (venda: Venda, itens: Compra[]) => void;
}

function FormularioVenda({
  vendaEmEdicao,
  itensIniciais,
  precoInicial,
  onConcluirEdicao,
  onLimparPreselecao,
  onVendaRegistrada,
}: FormProps) {
  const { compras, registrarVenda, editarVenda } = useEstoqueStore();
  const { mostrarSnackbar } = useUIStore();
  const { cores } = useTheme();
  const isDesktop = useIsDesktop();
  const reduzirMovimento = useReducedMotion();
  const { width } = useWindowDimensions();
  const ehMobile = width < 480;

  const comprasDisponiveis = useMemo(
    () => compras.filter(itemEmEstoque),
    [compras]
  );

  const [modalVisible, setModalVisible] = useState(false);
  const [buscaModal, setBuscaModal] = useState('');
  const [filtroTipoModal, setFiltroTipoModal] = useState<FiltroTipoModal>('todos');

  const [itensSelecionados, setItensSelecionados] = useState<Compra[]>(() => itensIniciais);
  const [dataVendaStr, setDataVendaStr] = useState(() =>
    vendaEmEdicao ? formatarDataBr(vendaEmEdicao.dataVenda) : dataComOffset(0)
  );
  const [detalhesFinais, setDetalhesFinais] = useState(() => {
    if (vendaEmEdicao) return vendaEmEdicao.detalhesFinaisProduto;
    if (itensIniciais.length === 1) return itensIniciais[0].detalhes;
    if (itensIniciais.length > 1) return combinarDetalhes(itensIniciais);
    return '';
  });
  const [detalhesEditadosManualmente, setDetalhesEditadosManualmente] = useState(
    Boolean(vendaEmEdicao)
  );
  const [valorVendaStr, setValorVendaStr] = useState(() => {
    if (vendaEmEdicao) {
      return maskMoeda(String(Math.round(vendaEmEdicao.valorVenda * 100)));
    }
    if (precoInicial && precoInicial > 0) {
      return maskMoeda(String(Math.round(precoInicial * 100)));
    }
    return '';
  });
  const [custosVendaStr, setCustosVendaStr] = useState(() =>
    vendaEmEdicao?.custosVenda && vendaEmEdicao.custosVenda > 0
      ? maskMoeda(String(Math.round(vendaEmEdicao.custosVenda * 100)))
      : ''
  );
  const [canalVenda, setCanalVenda] = useState<CanalVenda | ''>(
    () => vendaEmEdicao?.canalVenda ?? ''
  );
  const [compradorNome, setCompradorNome] = useState(
    () => vendaEmEdicao?.compradorNome ?? ''
  );
  const [compradorTelefone, setCompradorTelefone] = useState(
    () => vendaEmEdicao?.compradorTelefone ?? ''
  );
  const formaInicial = decomporFormaInicial(vendaEmEdicao?.observacaoVenda);
  const [formaPagamento, setFormaPagamento] = useState(formaInicial.forma);
  const [outraFormaPagamento, setOutraFormaPagamento] = useState(formaInicial.outro);
  const [salvando, setSalvando] = useState(false);
  const [arrastandoItens, setArrastandoItens] = useState(false);

  const custoTotal = useMemo(
    () => somarCustoCompras(itensSelecionados),
    [itensSelecionados]
  );
  const valorVendaNum = desmaskMoeda(valorVendaStr);
  const custosVendaNum = desmaskMoeda(custosVendaStr);
  const { lucro: lucroReal, margem: margemLucro } =
    itensSelecionados.length > 0
      ? calcularLucro(custoTotal, valorVendaNum, custosVendaNum)
      : { lucro: 0, margem: 0 };

  const idsSelecionados = useMemo(
    () => new Set(itensSelecionados.map((c) => c.id)),
    [itensSelecionados]
  );

  const comprasModalFiltradas = useMemo(() => {
    const termo = buscaModal.trim().toLowerCase();
    return comprasDisponiveis.filter((c) => {
      if (filtroTipoModal !== 'todos' && tipoCanonicoDoItem(c) !== filtroTipoModal) return false;
      if (!termo) return true;
      return (
        c.nomeProduto.toLowerCase().includes(termo) ||
        (c.categoria ?? '').toLowerCase().includes(termo) ||
        c.detalhes.toLowerCase().includes(termo) ||
        (c.loteNome ?? '').toLowerCase().includes(termo)
      );
    });
  }, [comprasDisponiveis, buscaModal, filtroTipoModal]);

  const sincronizarDetalhesAuto = useCallback(
    (novaLista: Compra[]) => {
      if (detalhesEditadosManualmente) return;
      if (novaLista.length === 0) setDetalhesFinais('');
      else if (novaLista.length === 1) setDetalhesFinais(novaLista[0].detalhes);
      else setDetalhesFinais(combinarDetalhes(novaLista));
    },
    [detalhesEditadosManualmente]
  );

  const reordenarItensSelecionados = useCallback(
    (de: number, para: number) => {
      setItensSelecionados((prev) => {
        const proxima = moverItem(prev, de, para);
        sincronizarDetalhesAuto(proxima);
        return proxima;
      });
    },
    [sincronizarDetalhesAuto]
  );

  const alternarItemModal = (compra: Compra) => {
    setItensSelecionados((prev) => {
      const existe = prev.some((c) => c.id === compra.id);
      const proxima = existe ? prev.filter((c) => c.id !== compra.id) : [...prev, compra];
      sincronizarDetalhesAuto(proxima);
      return proxima;
    });
  };

  const removerItemSelecionado = (id: string) => {
    if (vendaEmEdicao) return;
    setItensSelecionados((prev) => {
      const proxima = prev.filter((c) => c.id !== id);
      sincronizarDetalhesAuto(proxima);
      return proxima;
    });
  };

  const limparFormulario = () => {
    setItensSelecionados([]);
    setDataVendaStr(dataComOffset(0));
    setDetalhesFinais('');
    setDetalhesEditadosManualmente(false);
    setValorVendaStr('');
    setCustosVendaStr('');
    setCanalVenda('');
    setCompradorNome('');
    setCompradorTelefone('');
    setFormaPagamento('');
    setOutraFormaPagamento('');
    onLimparPreselecao();
  };

  const aplicarMargemRapida = (margemPct: number) => {
    if (custoTotal <= 0) return;
    const preco = calcularPrecoPorMargem(custoTotal, margemPct);
    setValorVendaStr(maskMoeda(String(Math.round(preco * 100))));
  };

  const handleSalvar = async () => {
    if (itensSelecionados.length === 0) {
      mostrarSnackbar('Selecione pelo menos um item do estoque.', 'aviso');
      return;
    }
    if (valorVendaNum <= 0) {
      mostrarSnackbar('Informe um valor de venda válido.', 'aviso');
      return;
    }

    let dataObj = new Date();
    if (!vendaEmEdicao) {
      const parsed = parseDataBr(dataVendaStr);
      if (!parsed) {
        mostrarSnackbar('Data da venda inválida. Use DD/MM/AAAA.', 'erro');
        return;
      }
      const hoje = new Date();
      hoje.setHours(23, 59, 59, 999);
      if (parsed > hoje) {
        mostrarSnackbar('A data da venda não pode estar no futuro.', 'erro');
        return;
      }
      dataObj = parsed;
    }

    const formaPagamentoFinal =
      formaPagamento === 'Outro'
        ? outraFormaPagamento.trim() || 'Outro'
        : formaPagamento;

    setSalvando(true);
    try {
      if (vendaEmEdicao) {
        const compraIdsOrdenados = itensSelecionados.map((c) => c.id);
        const { offline } = await editarVenda(vendaEmEdicao.id, {
          compraIds: compraIdsOrdenados,
          valorVenda: valorVendaNum,
          custosVenda: custosVendaNum,
          canalVenda,
          compradorNome: compradorNome.trim(),
          compradorTelefone: compradorTelefone.trim(),
          observacaoVenda: formaPagamentoFinal,
          detalhesFinaisProduto: detalhesFinais.trim(),
        });
        mostrarSnackbar(
          offline ? 'Alteração salva offline.' : 'Venda atualizada com sucesso.',
          'sucesso'
        );
        onConcluirEdicao();
        return;
      }

      const itensVendidosSnapshot = [...itensSelecionados];
      const compraIds = itensVendidosSnapshot.map((c) => c.id);
      const { offline, venda } = await registrarVenda({
        compraId: compraIds[0],
        compraIds,
        valorVenda: valorVendaNum,
        custosVenda: custosVendaNum,
        canalVenda,
        compradorNome: compradorNome.trim(),
        compradorTelefone: compradorTelefone.trim(),
        observacaoVenda: formaPagamentoFinal,
        detalhesFinaisProduto: detalhesFinais.trim(),
        dataVenda: dataObj,
      });

      mostrarSnackbar(
        offline
          ? 'Venda salva offline. Será sincronizada ao reconectar.'
          : compraIds.length > 1
            ? `Combo com ${compraIds.length} itens vendido e baixado do estoque.`
            : 'Venda registrada e estoque atualizado.',
        'sucesso'
      );
      onVendaRegistrada(venda, itensVendidosSnapshot);
      limparFormulario();
    } catch (e) {
      mostrarSnackbar(
        e instanceof Error ? e.message : 'Não foi possível registrar a venda.',
        'erro'
      );
    } finally {
      setSalvando(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        scrollEnabled={!arrastandoItens}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.formWrapper, isDesktop && styles.formWrapperDesktop]}>
          <View style={styles.cabecalho}>
            <Text style={[styles.titulo, { color: cores.texto }]}>
              {vendaEmEdicao ? 'Editar venda' : 'Registrar venda'}
            </Text>
            <Text style={[styles.subtitulo, { color: cores.textoSecundario }]}>
              {vendaEmEdicao
                ? 'Atualize valor, comprador ou detalhes finais desta venda.'
                : 'Selecione 1 item ou monte um combo juntando console e acessórios disponíveis.'}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              SOMBRA_CARD,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            {/* Itens incluídos na venda */}
            <View style={styles.formGroup}>
              <View style={styles.itensHeaderRow}>
                <Text style={[styles.label, { color: cores.texto }]}>
                  {itensSelecionados.length > 1
                    ? `Itens do combo (${itensSelecionados.length})`
                    : 'Itens da venda'}
                </Text>
                {itensSelecionados.length > 0 && (
                  <Text style={[styles.custoTotalTag, { color: cores.primariaTexto }]}>
                    Custo total: {formatarMoeda(custoTotal)}
                  </Text>
                )}
              </View>

              {itensSelecionados.length > 0 && (
                <View style={styles.itensSelecionadosLista}>
                  <ReorderableList
                    data={itensSelecionados}
                    keyExtractor={(item) => item.id}
                    gap={8}
                    onDragStateChange={setArrastandoItens}
                    onReorder={reordenarItensSelecionados}
                    renderItem={({ item, dragHandle }) => {
                      const info = infoTipoItem(item);
                      return (
                        <View
                          style={[
                            styles.itemChipRow,
                            {
                              backgroundColor: cores.fundoSutil,
                              borderColor: cores.borda,
                            },
                          ]}
                        >
                          {dragHandle}
                          <View style={{ flex: 1, gap: 2 }}>
                            <View style={styles.itemChipTituloRow}>
                              <Text
                                style={[styles.itemChipNome, { color: cores.texto }]}
                                numberOfLines={1}
                              >
                                {item.nomeProduto}
                              </Text>
                              <View
                                style={[
                                  styles.miniTag,
                                  {
                                    backgroundColor: cores.primariaSuave,
                                    borderColor: cores.primariaBorda,
                                  },
                                ]}
                              >
                                <Text style={[styles.miniTagTexto, { color: cores.primariaTexto }]}>
                                  {info.label}
                                </Text>
                              </View>
                            </View>
                            <Text style={[styles.itemChipMeta, { color: cores.textoSecundario }]}>
                              Custo: {formatarMoeda(item.valorCompra)}
                              {item.loteNome ? ` · ${item.loteNome}` : ''}
                            </Text>
                          </View>

                          {!vendaEmEdicao && (
                            <Pressable
                              onPress={() => removerItemSelecionado(item.id)}
                              hitSlop={8}
                              accessibilityRole="button"
                              accessibilityLabel={`Remover ${item.nomeProduto} da venda`}
                            >
                              <AppIcon name="close-circle" size={20} color={cores.textoTerciario} />
                            </Pressable>
                          )}
                        </View>
                      );
                    }}
                  />
                </View>
              )}

              {!vendaEmEdicao && (
                <Pressable
                  style={(state) => {
                    const { pressed, hovered, ativo } = estaInteragindo(state);
                    return [
                      styles.selectButton,
                      {
                        backgroundColor: pressed
                          ? cores.fundoPressionado
                          : hovered
                            ? cores.primariaSuave
                            : cores.fundoInput,
                        borderColor:
                          ativo || itensSelecionados.length > 0
                            ? cores.primaria
                            : cores.bordaForte,
                      },
                    ];
                  }}
                  onPress={() => setModalVisible(true)}
                  accessibilityRole="button"
                >
                  <View style={styles.selectButtonEsq}>
                    <AppIcon
                      name={
                        itensSelecionados.length > 0 ? 'add-circle-outline' : 'cube-outline'
                      }
                      size={18}
                      color={cores.primaria}
                    />
                    <Text
                      style={{
                        color:
                          itensSelecionados.length > 0
                            ? cores.primariaTexto
                            : cores.textoSecundario,
                        fontSize: 14,
                        fontWeight: '600',
                      }}
                    >
                      {itensSelecionados.length > 0
                        ? 'Adicionar ou alterar itens/acessórios'
                        : 'Selecionar itens do estoque'}
                    </Text>
                  </View>
                  <AppIcon name="chevron-down" size={18} color={cores.textoSecundario} />
                </Pressable>
              )}
            </View>

            {itensSelecionados.length > 0 && (
              <>
                <View style={[styles.rowDupla, ehMobile && styles.colMobile]}>
                  <View style={[styles.formGroup, !ehMobile && { flex: 1 }]}>
                    <Text style={[styles.label, { color: cores.texto }]}>
                      Valor total da venda (R$)
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        styles.inputNumero,
                        {
                          backgroundColor: cores.fundoInput,
                          borderColor: cores.bordaForte,
                          color: cores.texto,
                        },
                      ]}
                      placeholder="0,00"
                      placeholderTextColor={cores.textoTerciario}
                      keyboardType="number-pad"
                      value={valorVendaStr}
                      onChangeText={(txt) => setValorVendaStr(maskMoeda(txt))}
                    />
                  </View>

                  <View style={[styles.formGroup, !ehMobile && { flex: 1 }]}>
                    <Text style={[styles.label, { color: cores.texto }]}>Data da venda</Text>
                    <TextInput
                      style={[
                        styles.input,
                        styles.inputNumero,
                        {
                          backgroundColor: vendaEmEdicao
                            ? cores.fundoSutil
                            : cores.fundoInput,
                          borderColor: cores.bordaForte,
                          color: vendaEmEdicao ? cores.textoSecundario : cores.texto,
                        },
                      ]}
                      placeholder="DD/MM/AAAA"
                      placeholderTextColor={cores.textoTerciario}
                      keyboardType="number-pad"
                      editable={!vendaEmEdicao}
                      value={dataVendaStr}
                      onChangeText={(txt) => setDataVendaStr(maskData(txt))}
                    />
                  </View>
                </View>

                {custoTotal > 0 && (
                  <View style={styles.margensBloco}>
                    <Text style={[styles.atalhoLabel, { color: cores.textoSecundario }]}>
                      Sugerir preço por margem sobre o custo total:
                    </Text>
                    <View style={styles.atalhosRow}>
                      {ATALHOS_MARGEM.map((m) => (
                        <Pressable
                          key={m}
                          style={(state) => {
                            const { ativo } = estaInteragindo(state);
                            return [
                              styles.atalhoChip,
                              {
                                backgroundColor: ativo
                                  ? cores.primaria
                                  : cores.primariaSuave,
                                borderColor: ativo ? cores.primaria : cores.primariaBorda,
                              },
                            ];
                          }}
                          onPress={() => aplicarMargemRapida(m)}
                          accessibilityRole="button"
                        >
                          {(state) => {
                            const { ativo } = estaInteragindo(state);
                            return (
                              <Text
                                style={[
                                  styles.atalhoTexto,
                                  {
                                    color: ativo
                                      ? cores.textoSobrePrimaria
                                      : cores.primariaTexto,
                                  },
                                ]}
                              >
                                +{m}%
                              </Text>
                            );
                          }}
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}

                {valorVendaStr.length > 0 && (
                  <Animated.View
                    entering={reduzirMovimento ? undefined : FadeIn.duration(180)}
                    style={[
                      styles.lucroBox,
                      {
                        backgroundColor:
                          lucroReal >= 0 ? cores.sucessoSuave : cores.erroSuave,
                        borderColor:
                          lucroReal >= 0 ? cores.sucessoBorda : cores.erroBorda,
                      },
                    ]}
                  >
                    <View style={styles.lucroInfo}>
                      <AppIcon
                        name={lucroReal >= 0 ? 'trending-up' : 'trending-down'}
                        size={18}
                        color={lucroReal >= 0 ? cores.sucesso : cores.erro}
                      />
                      <Text
                        style={[
                          styles.lucroLabel,
                          { color: lucroReal >= 0 ? cores.sucesso : cores.erro },
                        ]}
                      >
                        {lucroReal >= 0 ? 'Lucro líquido' : 'Prejuízo'}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.lucroValor,
                        { color: lucroReal >= 0 ? cores.sucesso : cores.erro },
                      ]}
                    >
                      {formatarMoeda(lucroReal)}
                      {custoTotal > 0 || valorVendaNum > 0
                        ? ` (${formatarPorcentagem(margemLucro, 1)})`
                        : ''}
                    </Text>
                  </Animated.View>
                )}

                {/* Custos extras (frete, taxa, reparo) + Canal de venda */}
                <View style={styles.formGroup}>
                  <Text style={[styles.label, { color: cores.texto }]}>
                    Custos da venda (opcional — frete, taxa, reparo)
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      styles.inputNumero,
                      {
                        backgroundColor: cores.fundoInput,
                        borderColor: cores.bordaForte,
                        color: cores.texto,
                      },
                    ]}
                    placeholder="0,00"
                    placeholderTextColor={cores.textoTerciario}
                    keyboardType="number-pad"
                    value={custosVendaStr}
                    onChangeText={(txt) => setCustosVendaStr(maskMoeda(txt))}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={[styles.label, { color: cores.texto }]}>Canal de venda</Text>
                  <View style={styles.pagamentosGrid}>
                    {CANAIS_VENDA.map((c) => {
                      const ativo = canalVenda === c.valor;
                      return (
                        <Pressable
                          key={c.valor}
                          style={(state) => {
                            const { pressed, hovered } = estaInteragindo(state);
                            return [
                              styles.pagamentoChip,
                              {
                                backgroundColor: ativo
                                  ? hovered
                                    ? cores.primariaEscura
                                    : cores.primaria
                                  : pressed
                                    ? cores.fundoPressionado
                                    : hovered
                                      ? cores.primariaSuave
                                      : cores.fundoInput,
                                borderColor:
                                  ativo || hovered ? cores.primaria : cores.bordaForte,
                              },
                            ];
                          }}
                          onPress={() =>
                            setCanalVenda((atual) => (atual === c.valor ? '' : c.valor))
                          }
                          accessibilityRole="button"
                          accessibilityState={{ selected: ativo }}
                        >
                          <Text
                            style={[
                              styles.pagamentoChipTexto,
                              {
                                color: ativo ? cores.textoSobrePrimaria : cores.texto,
                              },
                            ]}
                          >
                            {c.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={[styles.rowDupla, ehMobile && styles.colMobile]}>
                  <View style={[styles.formGroup, !ehMobile && { flex: 1 }]}>
                    <Text style={[styles.label, { color: cores.texto }]}>
                      Comprador (opcional)
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: cores.fundoInput,
                          borderColor: cores.bordaForte,
                          color: cores.texto,
                        },
                      ]}
                      placeholder="Nome"
                      placeholderTextColor={cores.textoTerciario}
                      value={compradorNome}
                      onChangeText={setCompradorNome}
                    />
                  </View>

                  <View style={[styles.formGroup, !ehMobile && { flex: 1 }]}>
                    <Text style={[styles.label, { color: cores.texto }]}>
                      Telefone (opcional)
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        styles.inputNumero,
                        {
                          backgroundColor: cores.fundoInput,
                          borderColor: cores.bordaForte,
                          color: cores.texto,
                        },
                      ]}
                      placeholder="(00) 00000-0000"
                      placeholderTextColor={cores.textoTerciario}
                      keyboardType="phone-pad"
                      value={compradorTelefone}
                      onChangeText={(txt) => setCompradorTelefone(maskTelefone(txt))}
                    />
                  </View>
                </View>

                <View style={styles.formGroup}>
                  <Text style={[styles.label, { color: cores.texto }]}>
                    Detalhes do(s) item(ns) entregue(s)
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      styles.textArea,
                      {
                        backgroundColor: cores.fundoInput,
                        borderColor: cores.bordaForte,
                        color: cores.texto,
                      },
                    ]}
                    placeholder="Condição na entrega, acessórios inclusos..."
                    placeholderTextColor={cores.textoTerciario}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    value={detalhesFinais}
                    onChangeText={(txt) => {
                      setDetalhesEditadosManualmente(true);
                      setDetalhesFinais(txt);
                    }}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={[styles.label, { color: cores.texto }]}>
                    Forma de pagamento
                  </Text>
                  <View style={styles.pagamentosGrid}>
                    {FORMAS_PAGAMENTO.map((fp) => {
                      const ativo = formaPagamento === fp.valor;
                      return (
                        <Pressable
                          key={fp.valor}
                          style={(state) => {
                            const { pressed, hovered } = estaInteragindo(state);
                            return [
                              styles.pagamentoChip,
                              {
                                backgroundColor: ativo
                                  ? hovered
                                    ? cores.primariaEscura
                                    : cores.primaria
                                  : pressed
                                    ? cores.fundoPressionado
                                    : hovered
                                      ? cores.primariaSuave
                                      : cores.fundoInput,
                                borderColor: ativo
                                  ? cores.primaria
                                  : hovered
                                    ? cores.primaria
                                    : cores.bordaForte,
                              },
                            ];
                          }}
                          onPress={() =>
                            setFormaPagamento((atual) =>
                              atual === fp.valor ? '' : fp.valor
                            )
                          }
                          accessibilityRole="button"
                          accessibilityState={{ selected: ativo }}
                        >
                          <Text
                            style={[
                              styles.pagamentoChipTexto,
                              {
                                color: ativo
                                  ? cores.textoSobrePrimaria
                                  : cores.texto,
                              },
                            ]}
                          >
                            {fp.valor}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {formaPagamento === 'Outro' && (
                    <Animated.View
                      entering={
                        reduzirMovimento
                          ? undefined
                          : FadeInDown.duration(160).easing(Easing.bezier(0.33, 1, 0.68, 1))
                      }
                      style={{ marginTop: 6 }}
                    >
                      <TextInput
                        style={[
                          styles.input,
                          {
                            backgroundColor: cores.fundoInput,
                            borderColor: cores.bordaForte,
                            color: cores.texto,
                          },
                        ]}
                        placeholder="Ex: Troca + R$ 400 no PIX"
                        placeholderTextColor={cores.textoTerciario}
                        value={outraFormaPagamento}
                        onChangeText={setOutraFormaPagamento}
                      />
                    </Animated.View>
                  )}
                </View>
              </>
            )}
          </View>

        </View>
      </ScrollView>

      {itensSelecionados.length > 0 && (
        <View
          style={[
            styles.stickyFooter,
            { backgroundColor: cores.fundoSecundario, borderTopColor: cores.borda },
          ]}
        >
          <View style={[styles.stickyFooterInner, isDesktop && styles.formWrapperDesktop]}>
            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.btnSalvar,
                  {
                    backgroundColor: ativo ? cores.primariaEscura : cores.primaria,
                    opacity: salvando ? 0.7 : 1,
                  },
                ];
              }}
              onPress={() => void handleSalvar()}
              disabled={salvando}
              accessibilityRole="button"
            >
              {salvando ? (
                <ActivityIndicator color={cores.textoSobrePrimaria} />
              ) : (
                <Text style={[styles.btnSalvarTexto, { color: cores.textoSobrePrimaria }]}>
                  {vendaEmEdicao
                    ? 'Salvar alterações'
                    : itensSelecionados.length > 1
                      ? `Confirmar combo (${itensSelecionados.length} itens)`
                      : 'Confirmar venda'}
                </Text>
              )}
            </Pressable>

            {vendaEmEdicao && (
              <Pressable
                style={(state) => {
                  const { pressed, hovered, ativo } = estaInteragindo(state);
                  return [
                    styles.btnCancelar,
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
                onPress={onConcluirEdicao}
                disabled={salvando}
                accessibilityRole="button"
              >
                <Text style={[styles.btnCancelarTexto, { color: cores.textoSecundario }]}>
                  Cancelar edição
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      )}

      {/* Modal multisseleção de itens/acessórios do estoque */}
      <AnimatedSheetModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        sheetStyle={styles.modalBody}
      >
        <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: cores.texto }]}>
                  Selecionar itens da venda
                </Text>
                <Text style={[styles.modalSub, { color: cores.textoSecundario }]}>
                  Marque 1 ou vários itens para montar um combo
                </Text>
              </View>
              <Pressable
                onPress={() => setModalVisible(false)}
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.modalCloseBtn,
                    {
                      backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                      borderColor: ativo ? cores.bordaForte : cores.borda,
                    },
                  ];
                }}
                accessibilityRole="button"
                accessibilityLabel="Fechar lista de produtos"
              >
                <AppIcon name="close" size={18} color={cores.texto} />
              </Pressable>
            </View>

            {comprasDisponiveis.length > 0 && (
              <View style={styles.modalFiltros}>
                <View
                  style={[
                    styles.modalBusca,
                    { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
                  ]}
                >
                  <AppIcon name="search-outline" size={16} color={cores.textoTerciario} />
                  <TextInput
                    style={[styles.modalBuscaInput, { color: cores.texto }]}
                    placeholder="Buscar produto, acessório ou lote"
                    placeholderTextColor={cores.textoTerciario}
                    value={buscaModal}
                    onChangeText={setBuscaModal}
                  />
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  <Pressable
                    style={[
                      styles.modalTipoBtn,
                      {
                        paddingHorizontal: 12,
                        backgroundColor:
                          filtroTipoModal === 'todos' ? cores.primaria : cores.fundoSutil,
                      },
                    ]}
                    onPress={() => setFiltroTipoModal('todos')}
                  >
                    <Text
                      style={[
                        styles.modalTipoTexto,
                        {
                          color:
                            filtroTipoModal === 'todos'
                              ? cores.textoSobrePrimaria
                              : cores.textoSecundario,
                        },
                      ]}
                    >
                      Todos
                    </Text>
                  </Pressable>
                  {TIPOS_ITEM.map((op) => {
                    const ativo = filtroTipoModal === op.valor;
                    return (
                      <Pressable
                        key={op.valor}
                        style={[
                          styles.modalTipoBtn,
                          {
                            paddingHorizontal: 12,
                            backgroundColor: ativo ? cores.primaria : cores.fundoSutil,
                          },
                        ]}
                        onPress={() => setFiltroTipoModal(op.valor)}
                      >
                        <Text
                          style={[
                            styles.modalTipoTexto,
                            {
                              color: ativo
                                ? cores.textoSobrePrimaria
                                : cores.textoSecundario,
                            },
                          ]}
                        >
                          {op.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {comprasModalFiltradas.length === 0 ? (
              <Text style={[styles.emptyText, { color: cores.textoSecundario }]}>
                {comprasDisponiveis.length === 0
                  ? 'Nenhum item disponível em estoque.'
                  : 'Nenhum item corresponde a este filtro.'}
              </Text>
            ) : (
              <FlatList
                data={comprasModalFiltradas}
                keyExtractor={(item) => item.id}
                ItemSeparatorComponent={() => (
                  <View style={[styles.modalSeparator, { backgroundColor: cores.divisor }]} />
                )}
                renderItem={({ item }) => {
                  const marcado = idsSelecionados.has(item.id);
                  const info = infoTipoItem(item);
                  return (
                    <Pressable
                      style={(state) => {
                        const { ativo } = estaInteragindo(state);
                        return [
                          styles.modalItem,
                          marcado && { backgroundColor: cores.primariaSuave },
                          ativo && !marcado && { backgroundColor: cores.fundoSutil },
                        ];
                      }}
                      onPress={() => alternarItemModal(item)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: marcado }}
                    >
                      <AppIcon
                        name={marcado ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={marcado ? cores.primaria : cores.textoTerciario}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={styles.itemChipTituloRow}>
                          <Text
                            style={[styles.modalItemNome, { color: cores.texto }]}
                            numberOfLines={1}
                          >
                            {item.nomeProduto}
                          </Text>
                          <View
                            style={[
                              styles.miniTag,
                              {
                                backgroundColor: cores.fundoCard,
                                borderColor: cores.borda,
                              },
                            ]}
                          >
                            <Text style={[styles.miniTagTexto, { color: cores.textoSecundario }]}>
                              {info.label}
                            </Text>
                          </View>
                        </View>
                        {item.loteNome || item.detalhes ? (
                          <Text
                            style={[styles.modalItemDetalhe, { color: cores.textoTerciario }]}
                            numberOfLines={1}
                          >
                            {[item.loteNome, item.detalhes].filter(Boolean).join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      <Text style={[styles.modalItemCusto, { color: cores.primaria }]}>
                        {formatarMoeda(item.valorCompra)}
                      </Text>
                    </Pressable>
                  );
                }}
              />
            )}

            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.modalBtnConcluir,
                  { backgroundColor: ativo ? cores.primariaEscura : cores.primaria },
                ];
              }}
              onPress={() => setModalVisible(false)}
              accessibilityRole="button"
            >
              <Text style={[styles.modalBtnConcluirTexto, { color: cores.textoSobrePrimaria }]}>
                {itensSelecionados.length > 0
                  ? `Concluir (${itensSelecionados.length} ${itensSelecionados.length === 1 ? 'item' : 'itens'} · ${formatarMoeda(custoTotal)})`
                  : 'Fechar'}
              </Text>
            </Pressable>
      </AnimatedSheetModal>
    </View>
  );
}

export default function NovaVendaScreen() {
  const { compras, vendas } = useEstoqueStore();
  const { vendaId, compraId, compraIds, precoSugerido } = useLocalSearchParams<{
    vendaId?: string;
    compraId?: string;
    compraIds?: string;
    precoSugerido?: string;
  }>();
  const router = useRouter();
  const navigation = useNavigation();
  const { cores } = useTheme();
  const [notaEmitida, setNotaEmitida] = useState<{ venda: Venda; itens: Compra[] } | null>(
    null
  );
  const [notaModalAberta, setNotaModalAberta] = useState(false);

  const vendaEmEdicao = vendaId ? vendas.find((v) => v.id === vendaId) : undefined;

  useEffect(() => {
    navigation.setOptions({
      headerTitle: vendaEmEdicao ? 'Editar venda' : 'Registrar venda',
    });
  }, [navigation, vendaEmEdicao]);
  const itensIniciais = useMemo(() => {
    if (vendaEmEdicao) return obterComprasDaVenda(vendaEmEdicao, compras);
    if (compraIds) {
      const idsLista = Array.from(
        new Set(
          compraIds
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        )
      );
      const mapa = new Map(compras.map((c) => [c.id, c]));
      return idsLista
        .map((id) => mapa.get(id))
        .filter((c): c is Compra => c !== undefined && itemEmEstoque(c));
    }
    if (compraId) {
      const c = compras.find((x) => x.id === compraId && itemEmEstoque(x));
      return c ? [c] : [];
    }
    return [];
  }, [vendaEmEdicao, compraId, compraIds, compras]);

  const precoNum = precoSugerido ? parseFloat(precoSugerido) : undefined;
  const precoInicial =
    precoNum && Number.isFinite(precoNum) && precoNum > 0 ? precoNum : undefined;

  const formKey = vendaEmEdicao
    ? `edit-${vendaEmEdicao.id}`
    : itensIniciais.length > 0
      ? `sell-${itensIniciais.map((c) => c.id).join('-')}-${precoInicial ?? ''}`
      : 'nova-venda';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />
      <ScreenTransition>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <FormularioVenda
            key={formKey}
            vendaEmEdicao={vendaEmEdicao}
            itensIniciais={itensIniciais}
            precoInicial={precoInicial}
            onConcluirEdicao={() => {
              router.setParams({
                vendaId: undefined,
                compraId: undefined,
                compraIds: undefined,
                precoSugerido: undefined,
              });
              router.replace('/(drawer)/historico');
            }}
            onLimparPreselecao={() => {
              if (compraId || compraIds || precoSugerido) {
                router.setParams({
                  compraId: undefined,
                  compraIds: undefined,
                  precoSugerido: undefined,
                });
              }
            }}
            onVendaRegistrada={(venda, itens) => {
              setNotaEmitida({ venda, itens });
              setNotaModalAberta(true);
            }}
          />
        </KeyboardAvoidingView>
      </ScreenTransition>

      <NotaVendaModal
        visible={notaModalAberta}
        venda={notaEmitida?.venda ?? null}
        itens={notaEmitida?.itens ?? []}
        recemCriada
        onClose={() => setNotaModalAberta(false)}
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
  formWrapper: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.formulario,
    alignSelf: 'center',
    gap: ESPACAMENTO.md,
  },
  formWrapperDesktop: {
    maxWidth: LARGURA_MAXIMA_DESKTOP.formulario,
  },
  cabecalho: {
    gap: 4,
    paddingHorizontal: 2,
  },
  titulo: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitulo: {
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.md,
    gap: ESPACAMENTO.md,
  },
  formGroup: {
    gap: 6,
  },
  itensHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
  },
  custoTotalTag: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  itensSelecionadosLista: {
    gap: 8,
    marginBottom: 4,
  },
  itemChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  itemChipTituloRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemChipNome: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
  itemChipMeta: {
    fontSize: 12,
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  miniTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RAIO.xs,
    borderWidth: 1,
  },
  miniTagTexto: {
    fontSize: 10,
    fontWeight: '700',
  },
  rowDupla: {
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
  },
  colMobile: {
    flexDirection: 'column',
  },
  stickyFooter: {
    borderTopWidth: 1,
    paddingHorizontal: ESPACAMENTO.md,
    paddingVertical: 12,
  },
  stickyFooterInner: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.formulario,
    alignSelf: 'center',
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 46,
  },
  inputNumero: {
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  textArea: {
    minHeight: 76,
  },
  selectButton: {
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 46,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: ESPACAMENTO.sm,
  },
  selectButtonEsq: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  margensBloco: {
    gap: 6,
    marginTop: -4,
  },
  atalhoLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  atalhosRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  atalhoChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  atalhoTexto: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  pagamentosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pagamentoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  pagamentoChipTexto: {
    fontSize: 13,
    fontWeight: '600',
  },
  lucroBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: ESPACAMENTO.sm,
  },
  lucroInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  lucroLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  lucroValor: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  botoesAcao: {
    gap: ESPACAMENTO.sm,
  },
  btnSalvar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RAIO.md,
    minHeight: 52,
  },
  btnSalvarTexto: {
    fontSize: 15,
    fontWeight: '700',
  },
  btnCancelar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RAIO.md,
    borderWidth: 1,
    minHeight: 44,
  },
  btnCancelarTexto: {
    fontSize: 14,
    fontWeight: '600',
  },
  modalBody: {
    paddingHorizontal: ESPACAMENTO.lg,
    paddingBottom: ESPACAMENTO.lg,
    paddingTop: ESPACAMENTO.sm,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalSub: {
    fontSize: 12,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFiltros: {
    gap: 8,
  },
  modalBusca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  modalBuscaInput: {
    flex: 1,
    paddingVertical: 9,
    fontSize: 14,
  },
  modalTipoBar: {
    flexDirection: 'row',
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  modalTipoBtn: {
    flex: 1,
    minHeight: 34,
    borderRadius: RAIO.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTipoTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalSeparator: {
    height: 1,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: RAIO.sm,
    gap: 10,
  },
  modalItemNome: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
  modalItemDetalhe: {
    fontSize: 12,
  },
  modalItemCusto: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: ESPACAMENTO.xl,
    fontSize: 14,
  },
  modalBtnConcluir: {
    minHeight: 46,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  modalBtnConcluirTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
});
