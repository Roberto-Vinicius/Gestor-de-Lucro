/**
 * @file app/(drawer)/compra/novo.tsx
 * @description Formulário de compra estilo suíço sólido (Pressable, superfícies foscas, sem efeitos de vidro/neon).
 */

import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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
import { ESPACAMENTO, FONTES, LARGURA_MAXIMA, RAIO, RECURSOS } from '../../../src/constants';
import {
  extrairCompraComMuse,
  extrairItensPorFotoComMuse,
} from '../../../src/services/museService';
import { useEstoqueStore } from '../../../src/store/useEstoqueStore';
import { useTheme } from '../../../src/store/useThemeStore';
import { useUIStore } from '../../../src/store/useUIStore';
import type { Compra } from '../../../src/types';
import { formatarDataBr } from '../../../src/utils/format';
import { escolherImagemParaMuse } from '../../../src/utils/imagem';
import { desmaskMoeda, maskData, maskMoeda, parseDataBr } from '../../../src/utils/masks';

function dataComOffset(diasAtras: number): string {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  return formatarDataBr(d);
}

interface FormProps {
  emEdicao?: Compra;
  onConcluirEdicao: () => void;
}

function FormularioCompra({ emEdicao, onConcluirEdicao }: FormProps) {
  const { adicionarCompra, editarCompra, online } = useEstoqueStore();
  const { mostrarSnackbar } = useUIStore();
  const { cores } = useTheme();

  const [dataStr, setDataStr] = useState(() =>
    emEdicao ? formatarDataBr(emEdicao.dataCompra) : dataComOffset(0)
  );
  const [nomeProduto, setNomeProduto] = useState(() => emEdicao?.nomeProduto ?? '');
  const [valorCompraStr, setValorCompraStr] = useState(() =>
    emEdicao ? maskMoeda(String(Math.round(emEdicao.valorCompra * 100))) : ''
  );
  const [detalhes, setDetalhes] = useState(() => emEdicao?.detalhes ?? '');
  const [observacao, setObservacao] = useState(() => emEdicao?.observacao ?? '');
  const [salvando, setSalvando] = useState(false);

  const [museAberto, setMuseAberto] = useState(false);
  const [textoMuse, setTextoMuse] = useState('');
  const [extraindoMuse, setExtraindoMuse] = useState(false);

  const handleExtrairMuse = async () => {
    if (!textoMuse.trim()) {
      mostrarSnackbar('Cole ou digite os dados da compra para extrair.', 'aviso');
      return;
    }
    if (!online) {
      mostrarSnackbar('A extração com Meta Muse requer internet.', 'aviso');
      return;
    }
    setExtraindoMuse(true);
    try {
      const { dados } = await extrairCompraComMuse(textoMuse);
      if (dados.nomeProduto) setNomeProduto(dados.nomeProduto);
      if (dados.valorCompra > 0) {
        setValorCompraStr(maskMoeda(String(Math.round(dados.valorCompra * 100))));
      }
      if (dados.dataCompra) setDataStr(dados.dataCompra);
      if (dados.detalhes) setDetalhes(dados.detalhes);
      if (dados.observacao) setObservacao(dados.observacao);
      setMuseAberto(false);
      setTextoMuse('');
      mostrarSnackbar('Campos preenchidos com Meta Muse. Revise e confirme.', 'sucesso');
    } catch (e) {
      mostrarSnackbar(
        e instanceof Error ? e.message : 'Não foi possível extrair os dados.',
        'erro'
      );
    } finally {
      setExtraindoMuse(false);
    }
  };

  const handleExtrairFotoMuse = async () => {
    if (!online) {
      mostrarSnackbar('A leitura de foto com Meta Muse requer internet.', 'aviso');
      return;
    }
    try {
      const img = await escolherImagemParaMuse('galeria');
      if (!img) return;

      setExtraindoMuse(true);
      const { itens } = await extrairItensPorFotoComMuse(img.dataUrl, textoMuse || undefined);
      if (itens.length === 0) {
        mostrarSnackbar('Nenhum item identificado na foto. Tente outra imagem.', 'aviso');
        return;
      }
      const primeiro = itens[0];
      if (primeiro.nomeProduto) setNomeProduto(primeiro.nomeProduto);
      if (primeiro.valorCompra > 0) {
        setValorCompraStr(maskMoeda(String(Math.round(primeiro.valorCompra * 100))));
      }
      if (primeiro.dataCompra) setDataStr(primeiro.dataCompra);
      if (primeiro.detalhes) setDetalhes(primeiro.detalhes);
      if (primeiro.observacao) setObservacao(primeiro.observacao);
      setMuseAberto(false);
      setTextoMuse('');
      mostrarSnackbar(
        itens.length > 1
          ? `1º item preenchido (para cadastrar ${itens.length} itens de uma vez, use o Assistente Muse).`
          : 'Campos preenchidos pela foto. Revise e confirme.',
        'sucesso'
      );
    } catch (e) {
      mostrarSnackbar(
        e instanceof Error ? e.message : 'Não foi possível ler a foto.',
        'erro'
      );
    } finally {
      setExtraindoMuse(false);
    }
  };

  const limparFormulario = () => {
    setDataStr(dataComOffset(0));
    setNomeProduto('');
    setValorCompraStr('');
    setDetalhes('');
    setObservacao('');
  };

  const handleSalvar = async () => {
    if (!nomeProduto.trim()) {
      mostrarSnackbar('Informe o nome do produto.', 'aviso');
      return;
    }

    const valor = desmaskMoeda(valorCompraStr);
    if (valor <= 0) {
      mostrarSnackbar('Informe um valor de compra válido.', 'aviso');
      return;
    }

    const dataObj = parseDataBr(dataStr);
    if (!dataObj) {
      mostrarSnackbar('Data inválida. Use o formato DD/MM/AAAA.', 'erro');
      return;
    }

    const hoje = new Date();
    hoje.setHours(23, 59, 59, 999);
    if (dataObj > hoje) {
      mostrarSnackbar('A data da compra não pode estar no futuro.', 'erro');
      return;
    }

    setSalvando(true);
    try {
      const payload = {
        nomeProduto: nomeProduto.trim(),
        valorCompra: valor,
        detalhes: detalhes.trim(),
        observacao: observacao.trim(),
        dataCompra: dataObj,
      };

      if (emEdicao) {
        const { offline } = await editarCompra(emEdicao.id, payload);
        mostrarSnackbar(
          offline ? 'Alteração salva offline.' : 'Compra atualizada com sucesso.',
          'sucesso'
        );
        onConcluirEdicao();
        return;
      }

      const { offline } = await adicionarCompra({ ...payload, status: 'disponível' });
      mostrarSnackbar(
        offline
          ? 'Compra salva offline. Será sincronizada ao reconectar.'
          : 'Produto adicionado ao estoque.',
        'sucesso'
      );
      limparFormulario();
    } catch {
      mostrarSnackbar('Não foi possível salvar a compra.', 'erro');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.formWrapper}>
        <View style={styles.cabecalho}>
          <Text style={[styles.titulo, { color: cores.texto }]}>
            {emEdicao ? 'Editar compra' : 'Registrar compra'}
          </Text>
          <Text style={[styles.subtitulo, { color: cores.textoSecundario }]}>
            {emEdicao
              ? 'Atualize os dados do item selecionado.'
              : 'Adicione um item ao estoque para acompanhar custo e margem.'}
          </Text>
        </View>

        {!emEdicao && RECURSOS.assistenteIA && (
          <View
            style={[
              styles.museCard,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <Pressable
              style={styles.museToggle}
              onPress={() => setMuseAberto((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: museAberto }}
            >
              <View style={styles.museToggleEsq}>
                <Ionicons name="hardware-chip-outline" size={17} color={cores.primaria} />
                <Text style={[styles.museToggleTitulo, { color: cores.texto }]}>
                  Preencher por texto ou foto com Meta Muse
                </Text>
              </View>
              <Ionicons
                name={museAberto ? 'chevron-up' : 'chevron-down'}
                size={17}
                color={cores.textoSecundario}
              />
            </Pressable>

            {museAberto && (
              <View style={[styles.museBody, { borderTopColor: cores.divisor }]}>
                <Text style={[styles.museHint, { color: cores.textoSecundario }]}>
                  Cole uma mensagem ou descreva a compra (ex: &quot;iPhone 13 128GB azul 2350 ontem no pix do Carlos&quot;).
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    styles.museTextArea,
                    {
                      backgroundColor: cores.fundoInput,
                      borderColor: cores.bordaForte,
                      color: cores.texto,
                    },
                  ]}
                  placeholder="Descreva a compra aqui..."
                  placeholderTextColor={cores.textoTerciario}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  value={textoMuse}
                  onChangeText={setTextoMuse}
                />
                <View style={styles.museBotoesRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.btnMuse,
                      {
                        flex: 1,
                        backgroundColor: pressed ? cores.primariaBorda : cores.primariaSuave,
                        borderColor: cores.primariaBorda,
                        opacity: extraindoMuse ? 0.7 : 1,
                      },
                    ]}
                    onPress={() => void handleExtrairMuse()}
                    disabled={extraindoMuse}
                    accessibilityRole="button"
                  >
                    {extraindoMuse ? (
                      <ActivityIndicator size="small" color={cores.primaria} />
                    ) : (
                      <>
                        <Ionicons
                          name="flash-outline"
                          size={16}
                          color={cores.primariaTexto}
                        />
                        <Text style={[styles.btnMuseTexto, { color: cores.primariaTexto }]}>
                          Extrair texto
                        </Text>
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.btnMuse,
                      {
                        flex: 1,
                        backgroundColor: pressed ? cores.fundoSutil : cores.fundoCard,
                        borderColor: cores.bordaForte,
                        opacity: extraindoMuse ? 0.7 : 1,
                      },
                    ]}
                    onPress={() => void handleExtrairFotoMuse()}
                    disabled={extraindoMuse}
                    accessibilityRole="button"
                  >
                    <Ionicons name="image-outline" size={16} color={cores.primaria} />
                    <Text style={[styles.btnMuseTexto, { color: cores.texto }]}>
                      Usar foto
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        )}

        <View
          style={[
            styles.card,
            { backgroundColor: cores.fundoCard, borderColor: cores.borda },
          ]}
        >
          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: cores.texto }]}>Nome do produto</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: cores.fundoInput,
                  borderColor: cores.bordaForte,
                  color: cores.texto,
                },
              ]}
              placeholder="Ex: iPhone 13 128GB"
              placeholderTextColor={cores.textoTerciario}
              value={nomeProduto}
              onChangeText={setNomeProduto}
            />
          </View>

          <View style={styles.rowDupla}>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={[styles.label, { color: cores.texto }]}>Custo (R$)</Text>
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
                value={valorCompraStr}
                onChangeText={(txt) => setValorCompraStr(maskMoeda(txt))}
              />
            </View>

            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={[styles.label, { color: cores.texto }]}>Data da compra</Text>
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
                placeholder="DD/MM/AAAA"
                placeholderTextColor={cores.textoTerciario}
                keyboardType="number-pad"
                value={dataStr}
                onChangeText={(txt) => setDataStr(maskData(txt))}
              />
            </View>
          </View>

          <View style={styles.atalhosRow}>
            {[
              { label: 'Hoje', dias: 0 },
              { label: 'Ontem', dias: 1 },
            ].map((at) => {
              const valorAlvo = dataComOffset(at.dias);
              const ativo = dataStr === valorAlvo;
              return (
                <Pressable
                  key={at.label}
                  style={[
                    styles.atalhoChip,
                    {
                      backgroundColor: ativo ? cores.primariaSuave : cores.fundoSutil,
                      borderColor: ativo ? cores.primariaBorda : cores.borda,
                    },
                  ]}
                  onPress={() => setDataStr(valorAlvo)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: ativo }}
                >
                  <Text
                    style={[
                      styles.atalhoTexto,
                      { color: ativo ? cores.primariaTexto : cores.textoSecundario },
                    ]}
                  >
                    {at.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: cores.texto }]}>
              Detalhes do produto (opcional)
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
              placeholder="Ex: Cor azul, bateria 94%, acompanha caixa"
              placeholderTextColor={cores.textoTerciario}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              value={detalhes}
              onChangeText={setDetalhes}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: cores.texto }]}>
              Observação interna (opcional)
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
              placeholder="Ex: Fornecedor, forma de pagamento, garantia"
              placeholderTextColor={cores.textoTerciario}
              multiline
              numberOfLines={2}
              textAlignVertical="top"
              value={observacao}
              onChangeText={setObservacao}
            />
          </View>
        </View>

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
                  name={emEdicao ? 'checkmark-circle-outline' : 'bag-check-outline'}
                  size={18}
                  color={cores.textoSobrePrimaria}
                />
                <Text style={[styles.btnSalvarTexto, { color: cores.textoSobrePrimaria }]}>
                  {emEdicao ? 'Salvar alterações' : 'Confirmar compra'}
                </Text>
              </>
            )}
          </Pressable>

          {emEdicao && (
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
      </View>
    </ScrollView>
  );
}

export default function NovaCompraScreen() {
  const { compras } = useEstoqueStore();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { cores } = useTheme();

  const emEdicao = id ? compras.find((c) => c.id === id) : undefined;

  const concluirEdicao = () => {
    router.setParams({ id: undefined });
    router.replace('/(drawer)/historico');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FormularioCompra
          key={emEdicao?.id ?? 'nova-compra'}
          emEdicao={emEdicao}
          onConcluirEdicao={concluirEdicao}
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
    minHeight: 84,
  },
  atalhosRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: -6,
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
    fontWeight: '600',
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
  museCard: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  museToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: ESPACAMENTO.md,
    minHeight: 46,
    gap: ESPACAMENTO.sm,
  },
  museToggleEsq: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  museToggleTitulo: {
    fontSize: 14,
    fontWeight: '600',
  },
  museBody: {
    borderTopWidth: 1,
    padding: ESPACAMENTO.md,
    gap: 10,
  },
  museHint: {
    fontSize: 12,
    lineHeight: 18,
  },
  museTextArea: {
    minHeight: 74,
  },
  museBotoesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btnMuse: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnMuseTexto: {
    fontSize: 13,
    fontWeight: '700',
  },
});
