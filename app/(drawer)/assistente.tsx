/**
 * @file app/(drawer)/assistente.tsx
 * @description Assistente financeiro e extrator visual integrado ao Meta Muse (foto ou texto → adiciona itens ao estoque).
 */

import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { ScreenTransition } from '../../src/components/ScreenTransition';
import { ESPACAMENTO, FONTES, LARGURA_MAXIMA, RAIO, RECURSOS } from '../../src/constants';
import {
  consultarMuse,
  extrairItensPorFotoComMuse,
  MuseConfigError,
  type MensagemMuse,
} from '../../src/services/museService';
import { useEstoqueStore } from '../../src/store/useEstoqueStore';
import { usePreferenciasStore } from '../../src/store/usePreferenciasStore';
import { useTheme } from '../../src/store/useThemeStore';
import { useUIStore } from '../../src/store/useUIStore';
import { formatarMoeda } from '../../src/utils/format';
import { escolherImagemParaMuse, type ImagemSelecionada } from '../../src/utils/imagem';
import { desmaskMoeda, maskMoeda, parseDataBr } from '../../src/utils/masks';
import {
  montarContextoFinanceiro,
  type CompraExtraidaMuse,
} from '../../src/utils/museContexto';

const SUGESTOES_PROMPT = [
  {
    titulo: 'Estoque parado',
    prompt:
      'Analise meus itens há mais tempo em estoque e diga quais devo priorizar com desconto ou divulgação.',
  },
  {
    titulo: 'Bater meta do mês',
    prompt:
      'Com base no meu lucro atual e na minha meta mensal, quanto falta e o que preciso vender para bater a meta?',
  },
  {
    titulo: 'Melhorar margem',
    prompt:
      'Avalie minhas vendas recentes e minha margem média. Onde posso ganhar mais lucro líquido?',
  },
  {
    titulo: 'Cadastrar por texto',
    prompt: 'Adicione um PS4 Slim 1TB que comprei hoje por 1450 reais com 2 controles.',
  },
];

let sequenciaMensagem = 0;
function criarIdMensagem(prefixo: 'u' | 'a'): string {
  sequenciaMensagem += 1;
  return `${prefixo}-${sequenciaMensagem}`;
}

// ─── Card interativo de confirmação de itens extraídos ───────────────────────

interface ItemEditavel {
  selecionado: boolean;
  nomeProduto: string;
  valorStr: string;
  dataCompra: string;
  detalhes: string;
  observacao: string;
}

function CardItensSugeridos({
  itens,
  confirmado,
  onConfirmar,
}: {
  itens: CompraExtraidaMuse[];
  confirmado: boolean;
  onConfirmar: (itensFinais: CompraExtraidaMuse[]) => Promise<void>;
}) {
  const { cores } = useTheme();
  const { mostrarSnackbar } = useUIStore();
  const [salvando, setSalvando] = useState(false);

  const [editaveis, setEditaveis] = useState<ItemEditavel[]>(() =>
    itens.map((it) => ({
      selecionado: true,
      nomeProduto: it.nomeProduto,
      valorStr: it.valorCompra > 0 ? maskMoeda(String(Math.round(it.valorCompra * 100))) : '',
      dataCompra: it.dataCompra,
      detalhes: it.detalhes,
      observacao: it.observacao,
    }))
  );

  const atualizar = (idx: number, patch: Partial<ItemEditavel>) => {
    setEditaveis((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const qtdSelecionados = editaveis.filter((i) => i.selecionado).length;

  const handleConfirmar = async () => {
    const escolhidos = editaveis.filter((i) => i.selecionado);
    if (escolhidos.length === 0) {
      mostrarSnackbar('Selecione pelo menos 1 item para adicionar.', 'aviso');
      return;
    }

    const prontos: CompraExtraidaMuse[] = [];
    for (const item of escolhidos) {
      if (!item.nomeProduto.trim()) {
        mostrarSnackbar('Preencha o nome de todos os itens selecionados.', 'aviso');
        return;
      }
      const valor = desmaskMoeda(item.valorStr);
      if (valor <= 0) {
        mostrarSnackbar(`Informe o custo de "${item.nomeProduto.trim()}".`, 'aviso');
        return;
      }
      prontos.push({
        nomeProduto: item.nomeProduto.trim(),
        valorCompra: valor,
        dataCompra: item.dataCompra,
        detalhes: item.detalhes,
        observacao: item.observacao,
      });
    }

    setSalvando(true);
    try {
      await onConfirmar(prontos);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <View
      style={[
        styles.itensBox,
        { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
      ]}
    >
      <Text style={[styles.itensTitulo, { color: cores.texto }]}>
        {itens.length === 1
          ? 'Item identificado — revise e confirme:'
          : `${itens.length} itens identificados — revise e confirme:`}
      </Text>

      {editaveis.map((item, idx) => (
        <View
          key={idx}
          style={[
            styles.itemLinha,
            {
              backgroundColor: cores.fundoCard,
              borderColor: item.selecionado ? cores.primariaBorda : cores.borda,
              opacity: item.selecionado ? 1 : 0.6,
            },
          ]}
        >
          <View style={styles.itemLinhaTopo}>
            <Pressable
              style={styles.checkboxBtn}
              onPress={() => !confirmado && atualizar(idx, { selecionado: !item.selecionado })}
              disabled={confirmado}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.selecionado }}
              accessibilityLabel={`Selecionar ${item.nomeProduto}`}
            >
              <Ionicons
                name={item.selecionado ? 'checkbox' : 'square-outline'}
                size={20}
                color={item.selecionado ? cores.primaria : cores.textoTerciario}
              />
            </Pressable>

            <TextInput
              style={[
                styles.itemInputNome,
                {
                  color: cores.texto,
                  backgroundColor: confirmado ? 'transparent' : cores.fundoInput,
                  borderColor: confirmado ? 'transparent' : cores.borda,
                },
              ]}
              value={item.nomeProduto}
              editable={!confirmado}
              onChangeText={(txt) => atualizar(idx, { nomeProduto: txt })}
              placeholder="Nome do produto"
              placeholderTextColor={cores.textoTerciario}
            />
          </View>

          <View style={styles.itemLinhaValor}>
            <Text style={[styles.itemLabelCusto, { color: cores.textoSecundario }]}>
              Custo (R$)
            </Text>
            <TextInput
              style={[
                styles.itemInputValor,
                {
                  color: cores.texto,
                  backgroundColor: confirmado ? 'transparent' : cores.fundoInput,
                  borderColor:
                    !confirmado && desmaskMoeda(item.valorStr) <= 0
                      ? cores.aviso
                      : confirmado
                        ? 'transparent'
                        : cores.borda,
                },
              ]}
              value={item.valorStr}
              editable={!confirmado}
              onChangeText={(txt) => atualizar(idx, { valorStr: maskMoeda(txt) })}
              keyboardType="number-pad"
              placeholder="0,00"
              placeholderTextColor={cores.textoTerciario}
            />
            <Text style={[styles.itemDataTag, { color: cores.textoTerciario }]}>
              {item.dataCompra}
            </Text>
          </View>

          {item.detalhes ? (
            <Text style={[styles.itemDetalhe, { color: cores.textoSecundario }]} numberOfLines={2}>
              {item.detalhes}
            </Text>
          ) : null}
        </View>
      ))}

      {confirmado ? (
        <View
          style={[
            styles.confirmadoBar,
            { backgroundColor: cores.sucessoSuave, borderColor: cores.sucessoBorda },
          ]}
        >
          <Ionicons name="checkmark-circle" size={17} color={cores.sucesso} />
          <Text style={[styles.confirmadoTexto, { color: cores.sucesso }]}>
            Adicionado ao estoque
          </Text>
        </View>
      ) : (
        <Pressable
          style={({ pressed }) => [
            styles.btnConfirmarItens,
            {
              backgroundColor:
                qtdSelecionados === 0
                  ? cores.bordaForte
                  : pressed
                    ? cores.primariaEscura
                    : cores.primaria,
              opacity: salvando ? 0.7 : 1,
            },
          ]}
          onPress={() => void handleConfirmar()}
          disabled={salvando || qtdSelecionados === 0}
          accessibilityRole="button"
        >
          {salvando ? (
            <ActivityIndicator size="small" color={cores.textoSobrePrimaria} />
          ) : (
            <>
              <Ionicons name="add-circle-outline" size={17} color={cores.textoSobrePrimaria} />
              <Text style={[styles.btnConfirmarTexto, { color: cores.textoSobrePrimaria }]}>
                Adicionar {qtdSelecionados}{' '}
                {qtdSelecionados === 1 ? 'item ao estoque' : 'itens ao estoque'}
              </Text>
            </>
          )}
        </Pressable>
      )}
    </View>
  );
}

// ─── Tela Principal do Assistente Muse ───────────────────────────────────────

export default function AssistenteMuseScreen() {
  if (!RECURSOS.assistenteIA) {
    return <Redirect href="/" />;
  }
  return <AssistenteMuseConteudo />;
}

function AssistenteMuseConteudo() {
  const { compras, vendas, resumo, online, adicionarCompra } = useEstoqueStore();
  const { metaMensalLucro, alertaDiasEstoque } = usePreferenciasStore();
  const { mostrarSnackbar } = useUIStore();
  const { cores } = useTheme();

  const [mensagens, setMensagens] = useState<MensagemMuse[]>([]);
  const [entrada, setEntrada] = useState('');
  const [imagemAnexa, setImagemAnexa] = useState<ImagemSelecionada | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erroConfig, setErroConfig] = useState<string | null>(null);
  const [erroApi, setErroApi] = useState<string | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const contexto = useMemo(
    () =>
      montarContextoFinanceiro(compras, vendas, resumo, {
        metaMensalLucro,
        alertaDiasEstoque,
      }),
    [compras, vendas, resumo, metaMensalLucro, alertaDiasEstoque]
  );

  const selecionarFoto = async (origem: 'galeria' | 'camera') => {
    try {
      const img = await escolherImagemParaMuse(origem);
      if (img) {
        setImagemAnexa(img);
      }
    } catch (e) {
      mostrarSnackbar(
        e instanceof Error ? e.message : 'Não foi possível selecionar a imagem.',
        'erro'
      );
    }
  };

  const confirmarItensNoEstoque = async (msgId: string, itens: CompraExtraidaMuse[]) => {
    let offlineAlgum = false;
    for (const item of itens) {
      const dataObj = parseDataBr(item.dataCompra) ?? new Date();
      const { offline } = await adicionarCompra({
        nomeProduto: item.nomeProduto,
        valorCompra: item.valorCompra,
        detalhes: item.detalhes,
        observacao: item.observacao,
        dataCompra: dataObj,
        status: 'disponível',
      });
      if (offline) offlineAlgum = true;
    }

    setMensagens((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, itensConfirmados: true } : m))
    );

    mostrarSnackbar(
      offlineAlgum
        ? `${itens.length} ${itens.length === 1 ? 'item salvo' : 'itens salvos'} offline.`
        : `${itens.length} ${itens.length === 1 ? 'item adicionado' : 'itens adicionados'} ao estoque!`,
      'sucesso'
    );
  };

  const enviar = async (textoBruto?: string) => {
    const pergunta = (textoBruto ?? entrada).trim();
    const foto = textoBruto ? null : imagemAnexa;

    if ((!pergunta && !foto) || enviando) return;

    if (!online) {
      mostrarSnackbar('O Assistente Muse precisa de conexão com a internet.', 'aviso');
      return;
    }

    const msgUsuario: MensagemMuse = {
      id: criarIdMensagem('u'),
      role: 'user',
      content: pergunta || 'Identificar itens desta foto para adicionar ao estoque.',
      imagemUri: foto?.uri,
    };

    const historicoParaApi = mensagens.map(({ role, content }) => ({ role, content }));
    setMensagens((prev) => [...prev, msgUsuario]);
    if (!textoBruto) {
      setEntrada('');
      setImagemAnexa(null);
    }
    setEnviando(true);
    setErroConfig(null);
    setErroApi(null);

    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      if (foto) {
        const { resumo: resumoFoto, itens, modelo } = await extrairItensPorFotoComMuse(
          foto.dataUrl,
          pergunta || undefined
        );
        setMensagens((prev) => [
          ...prev,
          {
            id: criarIdMensagem('a'),
            role: 'assistant',
            content: resumoFoto,
            modelo,
            itensSugeridos: itens,
          },
        ]);
      } else {
        const { resposta, itensSugeridos, modelo } = await consultarMuse(
          pergunta,
          historicoParaApi,
          contexto
        );
        setMensagens((prev) => [
          ...prev,
          {
            id: criarIdMensagem('a'),
            role: 'assistant',
            content: resposta,
            modelo,
            itensSugeridos,
          },
        ]);
      }
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      if (e instanceof MuseConfigError) {
        setErroConfig(e.message);
      } else {
        const detalhe = e instanceof Error ? e.message : 'Erro ao consultar o Meta Muse.';
        setErroApi(detalhe);
        mostrarSnackbar(detalhe, 'erro');
      }
    } finally {
      setEnviando(false);
    }
  };

  const podeEnviar = (entrada.trim().length > 0 || imagemAnexa !== null) && !enviando;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />

      <ScreenTransition>
        <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        <View style={styles.shell}>
          {/* Cabeçalho com contexto sincronizado */}
          <View
            style={[
              styles.contextoBar,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <View style={styles.contextoInfo}>
              <View style={styles.contextoTituloRow}>
                <View style={[styles.museTag, { backgroundColor: cores.primaria }]}>
                  <Ionicons
                    name="hardware-chip-outline"
                    size={13}
                    color={cores.textoSobrePrimaria}
                  />
                  <Text style={[styles.museTagTexto, { color: cores.textoSobrePrimaria }]}>
                    Meta Muse
                  </Text>
                </View>
                <Text style={[styles.contextoSub, { color: cores.textoSecundario }]}>
                  Texto ou foto para adicionar itens
                </Text>
              </View>
              <Text style={[styles.contextoDados, { color: cores.texto }]}>
                {contexto.resumo.itensDisponiveis} itens · Estoque{' '}
                {formatarMoeda(contexto.resumo.capitalEmEstoque)} · Lucro mês{' '}
                {formatarMoeda(contexto.resumo.lucroMes)}
              </Text>
            </View>

            {mensagens.length > 0 && (
              <Pressable
                style={({ pressed }) => [
                  styles.btnLimpar,
                  {
                    backgroundColor: pressed ? cores.fundoPressionado : cores.fundoSutil,
                    borderColor: cores.borda,
                  },
                ]}
                onPress={() => {
                  setMensagens([]);
                  setErroConfig(null);
                  setErroApi(null);
                  setImagemAnexa(null);
                }}
                accessibilityRole="button"
                accessibilityLabel="Limpar conversa"
              >
                <Ionicons name="trash-outline" size={15} color={cores.textoSecundario} />
                <Text style={[styles.btnLimparTexto, { color: cores.textoSecundario }]}>
                  Limpar
                </Text>
              </Pressable>
            )}
          </View>

          {erroConfig && (
            <View
              style={[
                styles.configCard,
                { backgroundColor: cores.avisoSuave, borderColor: cores.avisoBorda },
              ]}
            >
              <View style={styles.configHeader}>
                <Ionicons name="construct-outline" size={18} color={cores.aviso} />
                <Text style={[styles.configTitulo, { color: cores.aviso }]}>
                  Ativação pendente no Supabase
                </Text>
              </View>
              <Text style={[styles.configDesc, { color: cores.texto }]}>{erroConfig}</Text>
              <View
                style={[
                  styles.codeBox,
                  { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                ]}
              >
                <Text style={[styles.codeText, { color: cores.texto }]} selectable>
                  {
                    'supabase secrets set MODEL_API_KEY=sua_chave_meta_ai\nsupabase functions deploy muse-assistant'
                  }
                </Text>
              </View>
            </View>
          )}

          {erroApi && (
            <View
              style={[
                styles.configCard,
                { backgroundColor: cores.erroSuave, borderColor: cores.erroBorda },
              ]}
            >
              <View style={styles.configHeader}>
                <Ionicons name="alert-circle-outline" size={18} color={cores.erro} />
                <Text style={[styles.configTitulo, { color: cores.erro }]}>
                  Erro ao chamar o Meta Muse
                </Text>
              </View>
              <Text style={[styles.configDesc, { color: cores.texto }]} selectable>
                {erroApi}
              </Text>
            </View>
          )}

          {/* Conversa ou tela inicial */}
          <ScrollView
            ref={scrollRef}
            style={styles.chatScroll}
            contentContainerStyle={styles.chatContent}
            keyboardShouldPersistTaps="handled"
          >
            {mensagens.length === 0 ? (
              <View style={styles.vazioBloco}>
                <View
                  style={[
                    styles.vazioCard,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <Text style={[styles.vazioTitulo, { color: cores.texto }]}>
                    Consultor e cadastro visual com Meta Muse
                  </Text>
                  <Text style={[styles.vazioSub, { color: cores.textoSecundario }]}>
                    Envie uma foto (anúncio, nota fiscal, cupom ou lista de produtos) para
                    extrair e adicionar os itens ao estoque automaticamente, ou pergunte sobre
                    suas vendas e lucro.
                  </Text>

                  {/* Ação direta para enviar foto */}
                  <View style={styles.fotoAcoesRow}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.btnFotoHero,
                        { backgroundColor: pressed ? cores.primariaEscura : cores.primaria },
                      ]}
                      onPress={() => void selecionarFoto('galeria')}
                      accessibilityRole="button"
                    >
                      <Ionicons name="image-outline" size={18} color={cores.textoSobrePrimaria} />
                      <Text style={[styles.btnFotoHeroTexto, { color: cores.textoSobrePrimaria }]}>
                        Enviar foto / print
                      </Text>
                    </Pressable>

                    {Platform.OS !== 'web' && (
                      <Pressable
                        style={({ pressed }) => [
                          styles.btnFotoSec,
                          {
                            backgroundColor: pressed ? cores.fundoSutil : cores.fundoCard,
                            borderColor: cores.bordaForte,
                          },
                        ]}
                        onPress={() => void selecionarFoto('camera')}
                        accessibilityRole="button"
                      >
                        <Ionicons name="camera-outline" size={18} color={cores.primaria} />
                        <Text style={[styles.btnFotoSecTexto, { color: cores.texto }]}>
                          Câmera
                        </Text>
                      </Pressable>
                    )}
                  </View>

                  <View style={styles.sugestoesGrid}>
                    {SUGESTOES_PROMPT.map((s) => (
                      <Pressable
                        key={s.titulo}
                        style={({ pressed }) => [
                          styles.sugestaoCard,
                          {
                            backgroundColor: pressed ? cores.fundoPressionado : cores.fundoSutil,
                            borderColor: cores.borda,
                          },
                        ]}
                        onPress={() => void enviar(s.prompt)}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.sugestaoTitulo, { color: cores.primariaTexto }]}>
                          {s.titulo}
                        </Text>
                        <Text
                          style={[styles.sugestaoDesc, { color: cores.textoSecundario }]}
                          numberOfLines={2}
                        >
                          {s.prompt}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>
            ) : (
              mensagens.map((m) => {
                const ehUsuario = m.role === 'user';
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.msgRow,
                      ehUsuario ? styles.msgRowUsuario : styles.msgRowAssistente,
                    ]}
                  >
                    <View
                      style={[
                        styles.bolha,
                        ehUsuario
                          ? {
                              backgroundColor: cores.primaria,
                              borderColor: cores.primaria,
                            }
                          : {
                              backgroundColor: cores.fundoCard,
                              borderColor: cores.borda,
                              width: m.itensSugeridos?.length ? '100%' : undefined,
                            },
                      ]}
                    >
                      {!ehUsuario && (
                        <Text style={[styles.bolhaMeta, { color: cores.primaria }]}>
                          Muse{m.modelo ? ` · ${m.modelo}` : ''}
                        </Text>
                      )}

                      {m.imagemUri ? (
                        <Image
                          source={{ uri: m.imagemUri }}
                          style={styles.bolhaImagem}
                          resizeMode="cover"
                        />
                      ) : null}

                      <Text
                        style={[
                          styles.bolhaTexto,
                          { color: ehUsuario ? cores.textoSobrePrimaria : cores.texto },
                        ]}
                        selectable
                      >
                        {m.content}
                      </Text>

                      {!ehUsuario && m.itensSugeridos && m.itensSugeridos.length > 0 && (
                        <CardItensSugeridos
                          itens={m.itensSugeridos}
                          confirmado={Boolean(m.itensConfirmados)}
                          onConfirmar={(finais) => confirmarItensNoEstoque(m.id, finais)}
                        />
                      )}
                    </View>
                  </View>
                );
              })
            )}

            {enviando && (
              <View style={styles.msgRowAssistente}>
                <View
                  style={[
                    styles.bolhaLoading,
                    { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                  ]}
                >
                  <ActivityIndicator size="small" color={cores.primaria} />
                  <Text style={[styles.loadingTexto, { color: cores.textoSecundario }]}>
                    Analisando com Meta Muse...
                  </Text>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Preview da imagem anexada antes de enviar */}
          {imagemAnexa && (
            <View
              style={[
                styles.previewBar,
                { backgroundColor: cores.fundoCard, borderTopColor: cores.borda },
              ]}
            >
              <Image
                source={{ uri: imagemAnexa.uri }}
                style={[styles.previewThumb, { borderColor: cores.borda }]}
                resizeMode="cover"
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.previewTitulo, { color: cores.texto }]}>
                  Foto pronta para análise
                </Text>
                <Text style={[styles.previewSub, { color: cores.textoSecundario }]}>
                  Adicione uma legenda opcional (ex.: valor pago) e toque em enviar.
                </Text>
              </View>
              <Pressable
                style={[
                  styles.previewRemover,
                  { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                ]}
                onPress={() => setImagemAnexa(null)}
                accessibilityRole="button"
                accessibilityLabel="Remover foto anexada"
              >
                <Ionicons name="close" size={16} color={cores.texto} />
              </Pressable>
            </View>
          )}

          {/* Barra de envio */}
          <View
            style={[
              styles.composerBar,
              { backgroundColor: cores.fundoSecundario, borderTopColor: cores.borda },
            ]}
          >
            <Pressable
              style={({ pressed }) => [
                styles.btnAnexo,
                {
                  backgroundColor: pressed ? cores.fundoPressionado : cores.fundoSutil,
                  borderColor: imagemAnexa ? cores.primaria : cores.borda,
                },
              ]}
              onPress={() => void selecionarFoto('galeria')}
              disabled={enviando}
              accessibilityRole="button"
              accessibilityLabel="Anexar foto ou print"
            >
              <Ionicons
                name="image-outline"
                size={20}
                color={imagemAnexa ? cores.primaria : cores.textoSecundario}
              />
            </Pressable>

            {Platform.OS !== 'web' && (
              <Pressable
                style={({ pressed }) => [
                  styles.btnAnexo,
                  {
                    backgroundColor: pressed ? cores.fundoPressionado : cores.fundoSutil,
                    borderColor: cores.borda,
                  },
                ]}
                onPress={() => void selecionarFoto('camera')}
                disabled={enviando}
                accessibilityRole="button"
                accessibilityLabel="Tirar foto com a câmera"
              >
                <Ionicons name="camera-outline" size={20} color={cores.textoSecundario} />
              </Pressable>
            )}

            <TextInput
              style={[
                styles.composerInput,
                {
                  backgroundColor: cores.fundoInput,
                  borderColor: cores.bordaForte,
                  color: cores.texto,
                },
              ]}
              placeholder={
                imagemAnexa
                  ? 'Legenda opcional (ex: comprei por 1450)...'
                  : 'Pergunte, peça para cadastrar ou envie uma foto...'
              }
              placeholderTextColor={cores.textoTerciario}
              value={entrada}
              onChangeText={setEntrada}
              onSubmitEditing={() => void enviar()}
              multiline
              maxLength={600}
              accessibilityLabel="Mensagem para o Assistente Muse"
            />

            <Pressable
              style={({ pressed }) => [
                styles.btnEnviar,
                {
                  backgroundColor: !podeEnviar
                    ? cores.fundoSutil
                    : pressed
                      ? cores.primariaEscura
                      : cores.primaria,
                },
              ]}
              onPress={() => void enviar()}
              disabled={!podeEnviar}
              accessibilityRole="button"
              accessibilityLabel="Enviar mensagem"
            >
              <Ionicons
                name="arrow-up"
                size={20}
                color={!podeEnviar ? cores.textoTerciario : cores.textoSobrePrimaria}
              />
            </Pressable>
          </View>
        </View>
        </KeyboardAvoidingView>
      </ScreenTransition>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: LARGURA_MAXIMA.conteudo,
    alignSelf: 'center',
  },
  contextoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ESPACAMENTO.sm,
    marginHorizontal: ESPACAMENTO.md,
    marginTop: ESPACAMENTO.md,
    padding: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  contextoInfo: {
    flex: 1,
    gap: 5,
  },
  contextoTituloRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  museTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RAIO.sm,
  },
  museTagTexto: {
    fontSize: 11,
    fontWeight: '700',
  },
  contextoSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  contextoDados: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  btnLimpar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  btnLimparTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  configCard: {
    marginHorizontal: ESPACAMENTO.md,
    marginTop: ESPACAMENTO.sm,
    padding: ESPACAMENTO.md,
    borderRadius: RAIO.md,
    borderWidth: 1,
    gap: 8,
  },
  configHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  configTitulo: {
    fontSize: 14,
    fontWeight: '700',
  },
  configDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  codeBox: {
    borderRadius: RAIO.sm,
    borderWidth: 1,
    padding: 10,
  },
  codeText: {
    fontSize: 12,
    fontFamily: FONTES.mono,
    lineHeight: 18,
  },
  chatScroll: {
    flex: 1,
  },
  chatContent: {
    padding: ESPACAMENTO.md,
    gap: 12,
    flexGrow: 1,
  },
  vazioBloco: {
    flex: 1,
    justifyContent: 'center',
  },
  vazioCard: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.lg,
    gap: 12,
  },
  vazioTitulo: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  vazioSub: {
    fontSize: 14,
    lineHeight: 20,
  },
  fotoAcoesRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  btnFotoHero: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: RAIO.md,
    paddingHorizontal: 14,
  },
  btnFotoHeroTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
  btnFotoSec: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnFotoSecTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
  sugestoesGrid: {
    gap: 8,
    marginTop: 4,
  },
  sugestaoCard: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 12,
    gap: 3,
  },
  sugestaoTitulo: {
    fontSize: 13,
    fontWeight: '700',
  },
  sugestaoDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  msgRow: {
    flexDirection: 'row',
  },
  msgRowUsuario: {
    justifyContent: 'flex-end',
  },
  msgRowAssistente: {
    justifyContent: 'flex-start',
  },
  bolha: {
    maxWidth: '92%',
    borderRadius: RAIO.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 8,
  },
  bolhaMeta: {
    fontSize: 11,
    fontWeight: '700',
  },
  bolhaImagem: {
    width: 220,
    height: 165,
    borderRadius: RAIO.sm,
  },
  bolhaTexto: {
    fontSize: 14,
    lineHeight: 21,
  },
  bolhaLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RAIO.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  loadingTexto: {
    fontSize: 13,
    fontWeight: '500',
  },
  itensBox: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  itensTitulo: {
    fontSize: 13,
    fontWeight: '700',
  },
  itemLinha: {
    borderRadius: RAIO.sm,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  itemLinhaTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkboxBtn: {
    padding: 2,
  },
  itemInputNome: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RAIO.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
    fontWeight: '600',
  },
  itemLinhaValor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 28,
  },
  itemLabelCusto: {
    fontSize: 12,
    fontWeight: '600',
  },
  itemInputValor: {
    width: 116,
    borderWidth: 1,
    borderRadius: RAIO.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  itemDataTag: {
    fontSize: 12,
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    marginLeft: 'auto',
  },
  itemDetalhe: {
    fontSize: 12,
    paddingLeft: 28,
    lineHeight: 17,
  },
  btnConfirmarItens: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: RAIO.md,
  },
  btnConfirmarTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
  confirmadoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  confirmadoTexto: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: ESPACAMENTO.md,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  previewThumb: {
    width: 48,
    height: 48,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  previewTitulo: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewSub: {
    fontSize: 12,
  },
  previewRemover: {
    width: 34,
    height: 34,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: ESPACAMENTO.md,
    borderTopWidth: 1,
  },
  btnAnexo: {
    width: 44,
    height: 44,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    maxHeight: 110,
    fontSize: 14,
  },
  btnEnviar: {
    width: 44,
    height: 44,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
