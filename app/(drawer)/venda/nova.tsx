/**
 * @file app/(drawer)/venda/nova.tsx
 * @description Formulário de venda estilo suíço sólido com pré-seleção, atalhos de margem e busca no modal.
 */

import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { ESPACAMENTO, FONTES, LARGURA_MAXIMA, RAIO } from '../../../src/constants';
import { useEstoqueStore } from '../../../src/store/useEstoqueStore';
import { useTheme } from '../../../src/store/useThemeStore';
import { useUIStore } from '../../../src/store/useUIStore';
import type { Compra, Venda } from '../../../src/types';
import {
  calcularPrecoPorMargem,
  formatarDataBr,
  formatarMoeda,
} from '../../../src/utils/format';
import {
  desmaskMoeda,
  maskData,
  maskMoeda,
  maskTelefone,
  parseDataBr,
} from '../../../src/utils/masks';
import { calcularLucro } from '../../../src/utils/resumo';

const ATALHOS_MARGEM = [20, 30, 50, 100];

function dataComOffset(diasAtras: number): string {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  return formatarDataBr(d);
}

interface FormProps {
  vendaEmEdicao?: Venda;
  compraInicial?: Compra;
  precoInicial?: number;
  onConcluirEdicao: () => void;
  onLimparPreselecao: () => void;
}

function FormularioVenda({
  vendaEmEdicao,
  compraInicial,
  precoInicial,
  onConcluirEdicao,
  onLimparPreselecao,
}: FormProps) {
  const { compras, registrarVenda, editarVenda } = useEstoqueStore();
  const { mostrarSnackbar } = useUIStore();
  const { cores } = useTheme();

  const comprasDisponiveis = useMemo(
    () => compras.filter((c) => c.status === 'disponível'),
    [compras]
  );

  const [modalVisible, setModalVisible] = useState(false);
  const [buscaModal, setBuscaModal] = useState('');
  const [compraSelecionada, setCompraSelecionada] = useState<Compra | null>(
    () => compraInicial ?? null
  );
  const [dataVendaStr, setDataVendaStr] = useState(() =>
    vendaEmEdicao ? formatarDataBr(vendaEmEdicao.dataVenda) : dataComOffset(0)
  );
  const [detalhesFinais, setDetalhesFinais] = useState(
    () => vendaEmEdicao?.detalhesFinaisProduto ?? compraInicial?.detalhes ?? ''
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
  const [compradorNome, setCompradorNome] = useState(
    () => vendaEmEdicao?.compradorNome ?? ''
  );
  const [compradorTelefone, setCompradorTelefone] = useState(
    () => vendaEmEdicao?.compradorTelefone ?? ''
  );
  const [observacao, setObservacao] = useState(
    () => vendaEmEdicao?.observacaoVenda ?? ''
  );
  const [salvando, setSalvando] = useState(false);

  const valorVendaNum = desmaskMoeda(valorVendaStr);
  const { lucro: lucroReal, margem: margemLucro } = compraSelecionada
    ? calcularLucro(compraSelecionada.valorCompra, valorVendaNum)
    : { lucro: 0, margem: 0 };

  const comprasModalFiltradas = useMemo(() => {
    const termo = buscaModal.trim().toLowerCase();
    if (!termo) return comprasDisponiveis;
    return comprasDisponiveis.filter(
      (c) =>
        c.nomeProduto.toLowerCase().includes(termo) ||
        c.detalhes.toLowerCase().includes(termo)
    );
  }, [comprasDisponiveis, buscaModal]);

  const limparFormulario = () => {
    setCompraSelecionada(null);
    setDataVendaStr(dataComOffset(0));
    setDetalhesFinais('');
    setValorVendaStr('');
    setCompradorNome('');
    setCompradorTelefone('');
    setObservacao('');
    onLimparPreselecao();
  };

  const handleSelecionarCompra = (compra: Compra) => {
    setCompraSelecionada(compra);
    setDetalhesFinais(compra.detalhes);
    setBuscaModal('');
    setModalVisible(false);
  };

  const aplicarMargemRapida = (margemPct: number) => {
    if (!compraSelecionada) return;
    const preco = calcularPrecoPorMargem(compraSelecionada.valorCompra, margemPct);
    setValorVendaStr(maskMoeda(String(Math.round(preco * 100))));
  };

  const handleSalvar = async () => {
    if (!compraSelecionada) {
      mostrarSnackbar('Selecione um produto do estoque.', 'aviso');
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

    setSalvando(true);
    try {
      if (vendaEmEdicao) {
        const { offline } = await editarVenda(vendaEmEdicao.id, {
          valorVenda: valorVendaNum,
          compradorNome: compradorNome.trim(),
          compradorTelefone: compradorTelefone.trim(),
          observacaoVenda: observacao.trim(),
          detalhesFinaisProduto: detalhesFinais.trim(),
        });
        mostrarSnackbar(
          offline ? 'Alteração salva offline.' : 'Venda atualizada com sucesso.',
          'sucesso'
        );
        onConcluirEdicao();
        return;
      }

      const { offline } = await registrarVenda({
        compraId: compraSelecionada.id,
        valorVenda: valorVendaNum,
        compradorNome: compradorNome.trim(),
        compradorTelefone: compradorTelefone.trim(),
        observacaoVenda: observacao.trim(),
        detalhesFinaisProduto: detalhesFinais.trim(),
        dataVenda: dataObj,
      });

      mostrarSnackbar(
        offline
          ? 'Venda salva offline. Será sincronizada ao reconectar.'
          : 'Venda registrada e estoque atualizado.',
        'sucesso'
      );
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
    <>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formWrapper}>
          <View style={styles.cabecalho}>
            <Text style={[styles.titulo, { color: cores.texto }]}>
              {vendaEmEdicao ? 'Editar venda' : 'Registrar venda'}
            </Text>
            <Text style={[styles.subtitulo, { color: cores.textoSecundario }]}>
              {vendaEmEdicao
                ? 'Atualize valor, comprador ou detalhes finais desta venda.'
                : 'Escolha um item disponível para calcular lucro e dar baixa no estoque.'}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: cores.texto }]}>Produto</Text>
              <Pressable
                style={({ pressed }) => [
                  styles.selectButton,
                  {
                    backgroundColor:
                      pressed && !vendaEmEdicao ? cores.fundoSutil : cores.fundoInput,
                    borderColor: compraSelecionada ? cores.primaria : cores.bordaForte,
                  },
                ]}
                onPress={() => !vendaEmEdicao && setModalVisible(true)}
                disabled={Boolean(vendaEmEdicao)}
                accessibilityRole="button"
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: compraSelecionada ? cores.texto : cores.textoTerciario,
                      fontSize: 15,
                      fontWeight: compraSelecionada ? '600' : '400',
                    }}
                    numberOfLines={1}
                  >
                    {compraSelecionada
                      ? compraSelecionada.nomeProduto
                      : 'Selecionar produto do estoque'}
                  </Text>
                  {compraSelecionada && (
                    <Text style={[styles.selectCusto, { color: cores.primariaTexto }]}>
                      Custo original: {formatarMoeda(compraSelecionada.valorCompra)}
                    </Text>
                  )}
                </View>
                {!vendaEmEdicao && (
                  <Ionicons name="chevron-down" size={18} color={cores.textoSecundario} />
                )}
              </Pressable>
            </View>

            {compraSelecionada && (
              <>
                <View style={styles.rowDupla}>
                  <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text style={[styles.label, { color: cores.texto }]}>
                      Valor da venda (R$)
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

                  <View style={[styles.formGroup, { flex: 1 }]}>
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

                {/* Atalhos rápidos de margem */}
                <View style={styles.margensBloco}>
                  <Text style={[styles.atalhoLabel, { color: cores.textoSecundario }]}>
                    Sugerir preço por margem:
                  </Text>
                  <View style={styles.atalhosRow}>
                    {ATALHOS_MARGEM.map((m) => (
                      <Pressable
                        key={m}
                        style={({ pressed }) => [
                          styles.atalhoChip,
                          {
                            backgroundColor: pressed
                              ? cores.primaria
                              : cores.primariaSuave,
                            borderColor: cores.primariaBorda,
                          },
                        ]}
                        onPress={() => aplicarMargemRapida(m)}
                        accessibilityRole="button"
                      >
                        {({ pressed }) => (
                          <Text
                            style={[
                              styles.atalhoTexto,
                              {
                                color: pressed
                                  ? cores.textoSobrePrimaria
                                  : cores.primariaTexto,
                              },
                            ]}
                          >
                            +{m}%
                          </Text>
                        )}
                      </Pressable>
                    ))}
                  </View>
                </View>

                {/* Projeção de lucro */}
                {valorVendaStr.length > 0 && (
                  <View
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
                      <Ionicons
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
                      {formatarMoeda(lucroReal)} ({margemLucro.toFixed(1)}%)
                    </Text>
                  </View>
                )}

                <View style={styles.rowDupla}>
                  <View style={[styles.formGroup, { flex: 1 }]}>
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

                  <View style={[styles.formGroup, { flex: 1 }]}>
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
                    Detalhes do produto entregue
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
                    onChangeText={setDetalhesFinais}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={[styles.label, { color: cores.texto }]}>
                    Observação da venda (opcional)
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
                    placeholder="Ex: Pago via PIX, garantia de 30 dias"
                    placeholderTextColor={cores.textoTerciario}
                    multiline
                    numberOfLines={2}
                    textAlignVertical="top"
                    value={observacao}
                    onChangeText={setObservacao}
                  />
                </View>
              </>
            )}
          </View>

          {compraSelecionada && (
            <View style={styles.botoesAcao}>
              <Pressable
                style={({ pressed }) => [
                  styles.btnSalvar,
                  {
                    backgroundColor: pressed ? cores.primariaEscura : cores.primaria,
                    opacity: salvando ? 0.7 : 1,
                  },
                ]}
                onPress={handleSalvar}
                disabled={salvando}
                accessibilityRole="button"
              >
                {salvando ? (
                  <ActivityIndicator color={cores.textoSobrePrimaria} />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={18}
                      color={cores.textoSobrePrimaria}
                    />
                    <Text style={[styles.btnSalvarTexto, { color: cores.textoSobrePrimaria }]}>
                      {vendaEmEdicao ? 'Salvar alterações' : 'Confirmar venda'}
                    </Text>
                  </>
                )}
              </Pressable>

              {vendaEmEdicao && (
                <Pressable
                  style={({ pressed }) => [
                    styles.btnCancelar,
                    {
                      backgroundColor: pressed ? cores.fundoSutil : cores.fundoCard,
                      borderColor: cores.bordaForte,
                    },
                  ]}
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
          )}
        </View>
      </ScrollView>

      {/* Modal de seleção de produto */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: cores.overlay }]}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: cores.fundoSecundario, borderColor: cores.borda },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: cores.texto }]}>
                Selecionar produto
              </Text>
              <Pressable
                onPress={() => setModalVisible(false)}
                style={({ pressed }) => [
                  styles.modalCloseBtn,
                  {
                    backgroundColor: pressed ? cores.fundoPressionado : cores.fundoSutil,
                    borderColor: cores.borda,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Fechar lista de produtos"
              >
                <Ionicons name="close" size={18} color={cores.texto} />
              </Pressable>
            </View>

            {comprasDisponiveis.length > 0 && (
              <View
                style={[
                  styles.modalBusca,
                  { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
                ]}
              >
                <Ionicons name="search-outline" size={16} color={cores.textoTerciario} />
                <TextInput
                  style={[styles.modalBuscaInput, { color: cores.texto }]}
                  placeholder="Buscar item disponível"
                  placeholderTextColor={cores.textoTerciario}
                  value={buscaModal}
                  onChangeText={setBuscaModal}
                />
              </View>
            )}

            {comprasModalFiltradas.length === 0 ? (
              <Text style={[styles.emptyText, { color: cores.textoSecundario }]}>
                {comprasDisponiveis.length === 0
                  ? 'Nenhum produto disponível em estoque.'
                  : 'Nenhum produto corresponde à busca.'}
              </Text>
            ) : (
              <FlatList
                data={comprasModalFiltradas}
                keyExtractor={(item) => item.id}
                ItemSeparatorComponent={() => (
                  <View style={[styles.modalSeparator, { backgroundColor: cores.divisor }]} />
                )}
                renderItem={({ item }) => (
                  <Pressable
                    style={({ pressed }) => [
                      styles.modalItem,
                      pressed && { backgroundColor: cores.fundoSutil },
                    ]}
                    onPress={() => handleSelecionarCompra(item)}
                    accessibilityRole="button"
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.modalItemNome, { color: cores.texto }]}>
                        {item.nomeProduto}
                      </Text>
                      {item.detalhes ? (
                        <Text
                          style={[styles.modalItemDetalhe, { color: cores.textoTerciario }]}
                          numberOfLines={1}
                        >
                          {item.detalhes}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[styles.modalItemCusto, { color: cores.primaria }]}>
                      {formatarMoeda(item.valorCompra)}
                    </Text>
                  </Pressable>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

export default function NovaVendaScreen() {
  const { compras, vendas } = useEstoqueStore();
  const { vendaId, compraId, precoSugerido } = useLocalSearchParams<{
    vendaId?: string;
    compraId?: string;
    precoSugerido?: string;
  }>();
  const router = useRouter();
  const { cores } = useTheme();

  const vendaEmEdicao = vendaId ? vendas.find((v) => v.id === vendaId) : undefined;
  const compraInicial = vendaEmEdicao
    ? compras.find((c) => c.id === vendaEmEdicao.compraId)
    : compraId
      ? compras.find((c) => c.id === compraId && c.status === 'disponível')
      : undefined;

  const precoNum = precoSugerido ? parseFloat(precoSugerido) : undefined;
  const precoInicial =
    precoNum && Number.isFinite(precoNum) && precoNum > 0 ? precoNum : undefined;

  const formKey = vendaEmEdicao
    ? `edit-${vendaEmEdicao.id}`
    : compraInicial
      ? `sell-${compraInicial.id}-${precoInicial ?? ''}`
      : 'nova-venda';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FormularioVenda
          key={formKey}
          vendaEmEdicao={vendaEmEdicao}
          compraInicial={compraInicial}
          precoInicial={precoInicial}
          onConcluirEdicao={() => {
            router.setParams({
              vendaId: undefined,
              compraId: undefined,
              precoSugerido: undefined,
            });
            router.replace('/(drawer)/historico');
          }}
          onLimparPreselecao={() => {
            if (compraId || precoSugerido) {
              router.setParams({ compraId: undefined, precoSugerido: undefined });
            }
          }}
        />
      </KeyboardAvoidingView>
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
  rowDupla: {
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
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
    fontSize: 15,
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
    minHeight: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: ESPACAMENTO.sm,
  },
  selectCusto: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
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
    minHeight: 48,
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
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.formulario,
    alignSelf: 'center',
    borderTopLeftRadius: RAIO.xl,
    borderTopRightRadius: RAIO.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: '75%',
    padding: ESPACAMENTO.lg,
    gap: ESPACAMENTO.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBusca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  modalBuscaInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
  },
  modalSeparator: {
    height: 1,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 6,
    borderRadius: RAIO.sm,
    gap: ESPACAMENTO.md,
  },
  modalItemNome: {
    fontSize: 15,
    fontWeight: '600',
  },
  modalItemDetalhe: {
    fontSize: 12,
  },
  modalItemCusto: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: ESPACAMENTO.xl,
    fontSize: 14,
  },
});
