/**
 * @file app/(drawer)/compra/novo.tsx
 * @description Formulário de compra: suporta Item Único (Produto/Acessório) e Desmembramento de Lote com rateio de custo.
 */

import { AppIcon } from '../../../src/components/AppIcon';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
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
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  LinearTransition,
  useReducedMotion,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { ScreenTransition } from '../../../src/components/ScreenTransition';
import {
  ESPACAMENTO,
  estaInteragindo,
  FONTES,
  LARGURA_MAXIMA,
  LARGURA_MAXIMA_DESKTOP,
  RAIO,
  RECURSOS,
  SOMBRA_CARD,
} from '../../../src/constants';
import { useIsDesktop } from '../../../src/hooks/useIsDesktop';
import {
  extrairCompraComMuse,
  extrairItensPorFotoComMuse,
} from '../../../src/services/museService';
import { useEstoqueStore } from '../../../src/store/useEstoqueStore';
import { useTheme } from '../../../src/store/useThemeStore';
import { useUIStore } from '../../../src/store/useUIStore';
import type { Compra, NovaCompra } from '../../../src/types';
import { formatarDataBr, formatarMoeda, formatarPorcentagem } from '../../../src/utils/format';
import { escolherFotoItem, escolherImagemParaMuse } from '../../../src/utils/imagem';
import {
  calcularRestanteParaPrincipal,
  conferirSomaLote,
  dividirValorIgualmente,
  STATUS_ESTOQUE_ATIVOS,
  tipoCanonicoDoItem,
  TIPOS_ITEM,
  type TipoItemCanonico,
} from '../../../src/utils/lote';
import { desmaskMoeda, maskData, maskMoeda, parseDataBr } from '../../../src/utils/masks';
import { calcularLucro } from '../../../src/utils/resumo';

type ModoCadastro = 'unico' | 'lote';

interface ItemLoteForm {
  chave: string;
  nomeProduto: string;
  tipo: TipoItemCanonico;
  valorStr: string;
  detalhes: string;
  fotoUrl: string;
}

const ATALHOS_ACESSORIOS = [
  { label: 'Controle', nome: 'Controle' },
  { label: 'Base', nome: 'Base de resfriamento' },
  { label: 'Caixa', nome: 'Caixa original' },
  { label: 'Jogo', nome: 'Jogo físico', tipo: 'jogo' as TipoItemCanonico },
  { label: 'Cabo/Fonte', nome: 'Cabo / Fonte' },
];

let seqItemLote = 0;
function criarItemLote(
  tipo: TipoItemCanonico,
  nomeProduto = '',
  valorStr = ''
): ItemLoteForm {
  seqItemLote += 1;
  return {
    chave: `il-${seqItemLote}`,
    nomeProduto,
    tipo,
    valorStr,
    detalhes: '',
    fotoUrl: '',
  };
}

function dataComOffset(diasAtras: number): string {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  return formatarDataBr(d);
}

interface FormProps {
  emEdicao?: Compra;
  onConcluirEdicao: () => void;
}

const CATEGORIAS_SUGERIDAS = ['PS4', 'PS5', 'Xbox', 'Nintendo', 'Apple', 'PC'];

function FormularioCompra({ emEdicao, onConcluirEdicao }: FormProps) {
  const { compras, adicionarCompra, adicionarLote, editarCompra, online } = useEstoqueStore();
  const { mostrarSnackbar } = useUIStore();
  const { cores } = useTheme();
  const isDesktop = useIsDesktop();
  const reduzirMovimento = useReducedMotion();
  const { width } = useWindowDimensions();
  const ehMobile = width < 480;

  const sugestoesCategoria = useMemo(() => {
    const set = new Set<string>();
    for (const c of compras) {
      if (c.categoria?.trim()) set.add(c.categoria.trim());
    }
    for (const p of CATEGORIAS_SUGERIDAS) set.add(p);
    return Array.from(set).slice(0, 10);
  }, [compras]);

  const [modo, setModo] = useState<ModoCadastro>('unico');

  // Campos comuns / item único
  const [dataStr, setDataStr] = useState(() =>
    emEdicao ? formatarDataBr(emEdicao.dataCompra) : dataComOffset(0)
  );
  const [tipoUnico, setTipoUnico] = useState<TipoItemCanonico>(() =>
    emEdicao ? tipoCanonicoDoItem(emEdicao) : 'console'
  );
  const [categoria, setCategoria] = useState(() => emEdicao?.categoria ?? '');
  const [statusItem, setStatusItem] = useState<'disponível' | 'anunciado'>(() =>
    emEdicao?.status === 'anunciado' ? 'anunciado' : 'disponível'
  );
  const [nomeProduto, setNomeProduto] = useState(() => emEdicao?.nomeProduto ?? '');
  const [valorCompraStr, setValorCompraStr] = useState(() =>
    emEdicao ? maskMoeda(String(Math.round(emEdicao.valorCompra * 100))) : ''
  );
  const [precoAnunciadoStr, setPrecoAnunciadoStr] = useState(() =>
    emEdicao?.precoAnunciado && emEdicao.precoAnunciado > 0
      ? maskMoeda(String(Math.round(emEdicao.precoAnunciado * 100)))
      : ''
  );
  const [fotoUrl, setFotoUrl] = useState(() => emEdicao?.fotoUrl ?? '');
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [enviandoFotoLoteChave, setEnviandoFotoLoteChave] = useState<string | null>(null);
  const [detalhes, setDetalhes] = useState(() => emEdicao?.detalhes ?? '');
  const [observacao, setObservacao] = useState(() => emEdicao?.observacao ?? '');
  const [salvando, setSalvando] = useState(false);

  // Campos do modo Desmembrar Lote
  const [loteNome, setLoteNome] = useState('');
  const [valorTotalLoteStr, setValorTotalLoteStr] = useState('');
  const [itensLote, setItensLote] = useState<ItemLoteForm[]>(() => [
    criarItemLote('console'),
    criarItemLote('acessorio'),
  ]);

  // Painel opcional de IA (controlado por feature flag)
  const [museAberto, setMuseAberto] = useState(false);
  const [textoMuse, setTextoMuse] = useState('');
  const [extraindoMuse, setExtraindoMuse] = useState(false);

  const valorTotalLoteNum = desmaskMoeda(valorTotalLoteStr);
  const conferenciaLote = useMemo(
    () =>
      conferirSomaLote(
        valorTotalLoteNum,
        itensLote.map((it) => ({ valorCompra: desmaskMoeda(it.valorStr) }))
      ),
    [valorTotalLoteNum, itensLote]
  );

  const atualizarItemLote = (chave: string, patch: Partial<ItemLoteForm>) => {
    setItensLote((prev) => prev.map((it) => (it.chave === chave ? { ...it, ...patch } : it)));
  };

  const selecionarFotoItemLote = async (
    chave: string,
    origem: 'galeria' | 'camera'
  ) => {
    if (enviandoFotoLoteChave) return;
    setEnviandoFotoLoteChave(chave);
    try {
      const img = await escolherFotoItem(origem);
      if (!img) return;
      atualizarItemLote(chave, { fotoUrl: img.url });
      mostrarSnackbar(
        img.armazenamento === 'storage'
          ? 'Foto do item enviada.'
          : 'Foto do item anexada.',
        'sucesso'
      );
    } catch (e) {
      mostrarSnackbar(
        e instanceof Error ? e.message : 'Não foi possível selecionar a foto.',
        'erro'
      );
    } finally {
      setEnviandoFotoLoteChave(null);
    }
  };

  const removerItemLote = (chave: string) => {
    setItensLote((prev) => (prev.length <= 1 ? prev : prev.filter((it) => it.chave !== chave)));
  };

  const adicionarItemNoLote = (tipo: TipoItemCanonico, nome = '') => {
    setItensLote((prev) => [...prev, criarItemLote(tipo, nome)]);
  };

  const selecionarFotoItem = async (origem: 'galeria' | 'camera') => {
    setEnviandoFoto(true);
    try {
      const img = await escolherFotoItem(origem);
      if (img) {
        setFotoUrl(img.url);
        if (img.armazenamento === 'storage') {
          mostrarSnackbar('Foto enviada com sucesso.', 'sucesso');
        }
      }
    } catch (e) {
      mostrarSnackbar(
        e instanceof Error ? e.message : 'Não foi possível selecionar a foto.',
        'erro'
      );
    } finally {
      setEnviandoFoto(false);
    }
  };

  const aplicarDivisaoIgual = () => {
    if (valorTotalLoteNum <= 0) {
      mostrarSnackbar('Informe o valor total pago no lote primeiro.', 'aviso');
      return;
    }
    const valores = dividirValorIgualmente(valorTotalLoteNum, itensLote.length);
    setItensLote((prev) =>
      prev.map((it, idx) => ({
        ...it,
        valorStr: maskMoeda(String(Math.round(valores[idx] * 100))),
      }))
    );
  };

  const jogarRestanteNoPrincipal = () => {
    if (valorTotalLoteNum <= 0) {
      mostrarSnackbar('Informe o valor total pago no lote primeiro.', 'aviso');
      return;
    }
    const restante = calcularRestanteParaPrincipal(
      valorTotalLoteNum,
      itensLote.map((it) => desmaskMoeda(it.valorStr))
    );
    if (restante === null) {
      mostrarSnackbar('A soma dos outros itens já ultrapassa o valor total do lote.', 'aviso');
      return;
    }
    setItensLote((prev) =>
      prev.map((it, idx) =>
        idx === 0 ? { ...it, valorStr: maskMoeda(String(Math.round(restante * 100))) } : it
      )
    );
  };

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
      mostrarSnackbar('Campos preenchidos pela foto. Revise e confirme.', 'sucesso');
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
    setTipoUnico('console');
    setCategoria('');
    setStatusItem('disponível');
    setNomeProduto('');
    setValorCompraStr('');
    setPrecoAnunciadoStr('');
    setFotoUrl('');
    setDetalhes('');
    setObservacao('');
    setLoteNome('');
    setValorTotalLoteStr('');
    setItensLote([criarItemLote('console'), criarItemLote('acessorio')]);
  };

  const validarData = (): Date | null => {
    const dataObj = parseDataBr(dataStr);
    if (!dataObj) {
      mostrarSnackbar('Data inválida. Use o formato DD/MM/AAAA.', 'erro');
      return null;
    }
    const hoje = new Date();
    hoje.setHours(23, 59, 59, 999);
    if (dataObj > hoje) {
      mostrarSnackbar('A data da compra não pode estar no futuro.', 'erro');
      return null;
    }
    return dataObj;
  };

  const handleSalvar = async () => {
    const dataObj = validarData();
    if (!dataObj) return;

    // ─── Modo Lote Desmembrado ─────────────────────────────────────────────
    if (!emEdicao && modo === 'lote') {
      if (itensLote.length === 0) {
        mostrarSnackbar('Adicione pelo menos 1 item ao lote.', 'aviso');
        return;
      }
      for (let i = 0; i < itensLote.length; i++) {
        if (!itensLote[i].nomeProduto.trim()) {
          mostrarSnackbar(`Informe o nome do item #${i + 1} do lote.`, 'aviso');
          return;
        }
      }
      if (valorTotalLoteNum > 0 && !conferenciaLote.fechado) {
        mostrarSnackbar(
          `A soma dos itens (${formatarMoeda(conferenciaLote.somaItens)}) precisa bater com o total pago (${formatarMoeda(valorTotalLoteNum)}). Use "Jogar restante no 1º item".`,
          'aviso'
        );
        return;
      }
      if (valorTotalLoteNum <= 0 && conferenciaLote.somaItens <= 0) {
        mostrarSnackbar('Informe o valor total pago ou o custo dos itens.', 'aviso');
        return;
      }

      const nomeLoteFinal =
        loteNome.trim() || `Lote ${itensLote[0].nomeProduto.trim()}`;

      const payloadItens: NovaCompra[] = itensLote.map((it) => ({
        nomeProduto: it.nomeProduto.trim(),
        valorCompra: desmaskMoeda(it.valorStr),
        detalhes: it.detalhes.trim(),
        observacao: observacao.trim(),
        fotoUrl: it.fotoUrl.trim(),
        dataCompra: dataObj,
        status: 'disponível',
        tipo: it.tipo,
        loteNome: nomeLoteFinal,
      }));

      setSalvando(true);
      try {
        const { offline } = await adicionarLote(payloadItens);
        mostrarSnackbar(
          offline
            ? `Lote com ${payloadItens.length} itens salvo offline.`
            : `Lote desmembrado: ${payloadItens.length} itens adicionados ao estoque.`,
          'sucesso'
        );
        limparFormulario();
      } catch (e) {
        mostrarSnackbar(
          e instanceof Error ? e.message : 'Não foi possível salvar o lote.',
          'erro'
        );
      } finally {
        setSalvando(false);
      }
      return;
    }

    // ─── Modo Item Único / Edição ──────────────────────────────────────────
    if (!nomeProduto.trim()) {
      mostrarSnackbar('Informe o nome do produto.', 'aviso');
      return;
    }

    const valor = desmaskMoeda(valorCompraStr);
    if (valor < 0) {
      mostrarSnackbar('Informe um valor de compra válido.', 'aviso');
      return;
    }

    const precoAnunciadoNum = precoAnunciadoStr.trim()
      ? desmaskMoeda(precoAnunciadoStr)
      : null;

    setSalvando(true);
    try {
      const payload = {
        nomeProduto: nomeProduto.trim(),
        valorCompra: valor,
        precoAnunciado:
          precoAnunciadoNum !== null && precoAnunciadoNum > 0 ? precoAnunciadoNum : null,
        categoria: categoria.trim(),
        fotoUrl: fotoUrl.trim(),
        detalhes: detalhes.trim(),
        observacao: observacao.trim(),
        dataCompra: dataObj,
        tipo: tipoUnico,
        status: statusItem,
      };

      if (emEdicao) {
        const { offline } = await editarCompra(emEdicao.id, payload);
        mostrarSnackbar(
          offline ? 'Alteração salva offline.' : 'Item atualizado com sucesso.',
          'sucesso'
        );
        onConcluirEdicao();
        return;
      }

      const { offline } = await adicionarCompra(payload);
      mostrarSnackbar(
        offline
          ? 'Compra salva offline. Será sincronizada ao reconectar.'
          : 'Item adicionado ao estoque.',
        'sucesso'
      );
      limparFormulario();
    } catch (e) {
      mostrarSnackbar(
        e instanceof Error ? e.message : 'Não foi possível salvar a compra.',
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
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
      <View style={[styles.formWrapper, isDesktop && styles.formWrapperDesktop]}>
        <View style={styles.cabecalho}>
          <Text style={[styles.titulo, { color: cores.texto }]}>
            {emEdicao ? 'Editar item' : 'Registrar compra'}
          </Text>
          <Text style={[styles.subtitulo, { color: cores.textoSecundario }]}>
            {emEdicao
              ? emEdicao.loteNome
                ? `Origem: ${emEdicao.loteNome}`
                : 'Atualize os dados do item selecionado.'
              : modo === 'lote'
                ? 'Divida um pacote (ex.: console + controles + base) em itens separados com rateio de custo.'
                : 'Cadastre um produto ou acessório avulso no estoque.'}
          </Text>
        </View>

        {/* Alternador Item Único / Desmembrar Lote */}
        {!emEdicao && (
          <View
            style={[
              styles.modoSwitch,
              { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
            ]}
          >
            <Pressable
              style={(state) => {
                const { hovered } = estaInteragindo(state);
                return [
                  styles.modoBtn,
                  modo === 'unico'
                    ? { backgroundColor: hovered ? cores.primariaEscura : cores.primaria }
                    : hovered
                      ? { backgroundColor: cores.fundoPressionado }
                      : undefined,
                ];
              }}
              onPress={() => setModo('unico')}
              accessibilityRole="button"
              accessibilityState={{ selected: modo === 'unico' }}
            >
              <Text
                style={[
                  styles.modoTexto,
                  { color: modo === 'unico' ? cores.textoSobrePrimaria : cores.textoSecundario },
                ]}
              >
                Item único
              </Text>
            </Pressable>

            <Pressable
              style={(state) => {
                const { hovered } = estaInteragindo(state);
                return [
                  styles.modoBtn,
                  modo === 'lote'
                    ? { backgroundColor: hovered ? cores.primariaEscura : cores.primaria }
                    : hovered
                      ? { backgroundColor: cores.fundoPressionado }
                      : undefined,
                ];
              }}
              onPress={() => setModo('lote')}
              accessibilityRole="button"
              accessibilityState={{ selected: modo === 'lote' }}
            >
              <Text
                style={[
                  styles.modoTexto,
                  { color: modo === 'lote' ? cores.textoSobrePrimaria : cores.textoSecundario },
                ]}
              >
                Desmembrar lote
              </Text>
            </Pressable>
          </View>
        )}

        {!emEdicao && modo === 'unico' && RECURSOS.assistenteIA && (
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
                <AppIcon name="hardware-chip-outline" size={17} color={cores.primaria} />
                <Text style={[styles.museToggleTitulo, { color: cores.texto }]}>
                  Preencher por texto ou foto com Meta Muse
                </Text>
              </View>
              <AppIcon
                name={museAberto ? 'chevron-up' : 'chevron-down'}
                size={17}
                color={cores.textoSecundario}
              />
            </Pressable>

            {museAberto && (
              <Animated.View
                entering={
                  reduzirMovimento
                    ? undefined
                    : FadeInDown.duration(180).easing(Easing.bezier(0.33, 1, 0.68, 1))
                }
                style={[styles.museBody, { borderTopColor: cores.divisor }]}
              >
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
                    style={(state) => {
                      const { ativo } = estaInteragindo(state);
                      return [
                        styles.btnMuse,
                        {
                          flex: 1,
                          backgroundColor: ativo ? cores.primariaBorda : cores.primariaSuave,
                          borderColor: ativo ? cores.primaria : cores.primariaBorda,
                          opacity: extraindoMuse ? 0.7 : 1,
                        },
                      ];
                    }}
                    onPress={() => void handleExtrairMuse()}
                    disabled={extraindoMuse}
                    accessibilityRole="button"
                  >
                    {extraindoMuse ? (
                      <ActivityIndicator size="small" color={cores.primaria} />
                    ) : (
                      <>
                        <AppIcon name="flash-outline" size={16} color={cores.primariaTexto} />
                        <Text style={[styles.btnMuseTexto, { color: cores.primariaTexto }]}>
                          Extrair texto
                        </Text>
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    style={(state) => {
                      const { ativo } = estaInteragindo(state);
                      return [
                        styles.btnMuse,
                        {
                          flex: 1,
                          backgroundColor: ativo ? cores.fundoSutil : cores.fundoCard,
                          borderColor: ativo ? cores.primaria : cores.bordaForte,
                          opacity: extraindoMuse ? 0.7 : 1,
                        },
                      ];
                    }}
                    onPress={() => void handleExtrairFotoMuse()}
                    disabled={extraindoMuse}
                    accessibilityRole="button"
                  >
                    <AppIcon name="image-outline" size={16} color={cores.primaria} />
                    <Text style={[styles.btnMuseTexto, { color: cores.texto }]}>Usar foto</Text>
                  </Pressable>
                </View>
              </Animated.View>
            )}
          </View>
        )}

        {/* ─── FORMULÁRIO: ITEM ÚNICO / EDIÇÃO (4 SEÇÕES) ──────────────── */}
        {(emEdicao || modo === 'unico') && (
          <Animated.View
            key="modo-unico"
            entering={reduzirMovimento ? undefined : FadeIn.duration(200)}
            style={styles.loteContainer}
          >
            {/* Card 1: Dados do item */}
            <View
              style={[
                styles.card,
                SOMBRA_CARD,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <Text style={[styles.secaoCardTitulo, { color: cores.texto }]}>
                1. Dados do item
              </Text>

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: cores.texto }]}>Tipo</Text>
                <View style={styles.tiposGrid}>
                  {TIPOS_ITEM.map((op) => {
                    const ativo = tipoUnico === op.valor;
                    return (
                      <Pressable
                        key={op.valor}
                        style={[
                          styles.tipoChipItem,
                          {
                            backgroundColor: ativo ? cores.primariaSuave : cores.fundoInput,
                            borderColor: ativo ? cores.primaria : cores.bordaForte,
                          },
                        ]}
                        onPress={() => setTipoUnico(op.valor)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: ativo }}
                      >
                        <Text
                          style={[
                            styles.tipoChipTexto,
                            { color: ativo ? cores.primariaTexto : cores.textoSecundario },
                          ]}
                        >
                          {op.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={[styles.rowDupla, ehMobile && styles.colMobile]}>
                <View style={[styles.formGroup, !ehMobile && { flex: 1.3 }]}>
                  <Text style={[styles.label, { color: cores.texto }]}>Nome</Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: cores.fundoInput,
                        borderColor: cores.bordaForte,
                        color: cores.texto,
                      },
                    ]}
                    placeholder="Ex: PS4 Pro 1TB"
                    placeholderTextColor={cores.textoTerciario}
                    value={nomeProduto}
                    onChangeText={setNomeProduto}
                  />
                </View>

                <View style={[styles.formGroup, !ehMobile && { flex: 0.9 }]}>
                  <Text style={[styles.label, { color: cores.texto }]}>
                    Categoria (opcional)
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
                    placeholder="Ex: PS4"
                    placeholderTextColor={cores.textoTerciario}
                    value={categoria}
                    onChangeText={setCategoria}
                  />
                </View>
              </View>

              {/* Sugestões rápidas de categoria (evita fragmentação de nomes) */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.atalhosRow}
              >
                {sugestoesCategoria.map((cat) => {
                  const ativo = categoria.trim().toLowerCase() === cat.toLowerCase();
                  return (
                    <Pressable
                      key={cat}
                      style={[
                        styles.atalhoChip,
                        {
                          backgroundColor: ativo ? cores.primariaSuave : cores.fundoSutil,
                          borderColor: ativo ? cores.primariaBorda : cores.borda,
                        },
                      ]}
                      onPress={() => setCategoria(ativo ? '' : cat)}
                    >
                      <Text
                        style={[
                          styles.atalhoTexto,
                          { color: ativo ? cores.primariaTexto : cores.textoSecundario },
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Card 2: Valores, data e status */}
            <View
              style={[
                styles.card,
                SOMBRA_CARD,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <Text style={[styles.secaoCardTitulo, { color: cores.texto }]}>
                2. Valores e status
              </Text>

              <View style={[styles.rowDupla, ehMobile && styles.colMobile]}>
                <View style={[styles.formGroup, !ehMobile && { flex: 1 }]}>
                  <Text style={[styles.label, { color: cores.texto }]}>
                    Valor de compra (R$)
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
                    value={valorCompraStr}
                    onChangeText={(txt) => setValorCompraStr(maskMoeda(txt))}
                  />
                </View>

                <View style={[styles.formGroup, !ehMobile && { flex: 1 }]}>
                  <Text style={[styles.label, { color: cores.texto }]}>
                    Preço anunciado (R$)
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
                    placeholder="Opcional"
                    placeholderTextColor={cores.textoTerciario}
                    keyboardType="number-pad"
                    value={precoAnunciadoStr}
                    onChangeText={(txt) => setPrecoAnunciadoStr(maskMoeda(txt))}
                  />
                </View>
              </View>

              {precoAnunciadoStr.trim().length > 0 && (() => {
                const custoNum = desmaskMoeda(valorCompraStr);
                const anuncioNum = desmaskMoeda(precoAnunciadoStr);
                if (anuncioNum <= 0) return null;
                const proj = calcularLucro(custoNum, anuncioNum);
                const negativo = proj.lucro < 0;
                return (
                  <View
                    style={[
                      styles.projecaoBar,
                      {
                        backgroundColor: negativo ? cores.erroSuave : cores.primariaSuave,
                        borderColor: negativo ? cores.erroBorda : cores.primariaBorda,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.projecaoLabel,
                        { color: negativo ? cores.erro : cores.primariaTexto },
                      ]}
                    >
                      Potencial no anúncio
                    </Text>
                    <Text
                      style={[
                        styles.projecaoValor,
                        { color: negativo ? cores.erro : cores.primariaTexto },
                      ]}
                    >
                      {formatarMoeda(proj.lucro)}
                      {custoNum > 0 ? ` (${formatarPorcentagem(proj.margem, 1)})` : ' · custo zero'}
                    </Text>
                  </View>
                );
              })()}

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: cores.texto }]}>Data de compra</Text>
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
                <View style={[styles.atalhosRow, { marginTop: 4 }]}>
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
              </View>

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: cores.texto }]}>Status</Text>
                <View style={styles.statusInlineRow}>
                  {STATUS_ESTOQUE_ATIVOS.map((st) => {
                    const ativo = statusItem === st.valor;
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
                            styles.statusInlineBtn,
                            {
                              flexDirection: 'row',
                              gap: 7,
                              backgroundColor:
                                ativo || hovered ? bgAtivo : cores.fundoInput,
                              borderColor: ativo || hovered ? bdAtivo : cores.bordaForte,
                            },
                          ];
                        }}
                        onPress={() => setStatusItem(st.valor)}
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
                            styles.statusInlineTxt,
                            { color: ativo ? corStatus : cores.textoSecundario },
                          ]}
                          numberOfLines={1}
                        >
                          {st.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Card 3: Foto do item (opcional) */}
            <View
              style={[
                styles.card,
                SOMBRA_CARD,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <Text style={[styles.secaoCardTitulo, { color: cores.texto }]}>
                3. Foto do item (opcional)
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
                      {enviandoFoto ? 'Enviando foto...' : 'Foto anexada'}
                    </Text>
                    <View style={styles.fotoAcoesInline}>
                      <Pressable
                        disabled={enviandoFoto}
                        onPress={() => void selecionarFotoItem('galeria')}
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
                    style={[
                      styles.btnFoto,
                      {
                        backgroundColor: cores.fundoInput,
                        borderColor: cores.bordaForte,
                        opacity: enviandoFoto ? 0.6 : 1,
                      },
                    ]}
                    onPress={() => void selecionarFotoItem('galeria')}
                  >
                    {enviandoFoto && (
                      <ActivityIndicator size="small" color={cores.primaria} />
                    )}
                    <Text style={[styles.btnFotoTxt, { color: cores.texto }]}>
                      {enviandoFoto ? 'Enviando...' : 'Escolher foto'}
                    </Text>
                  </Pressable>
                  {Platform.OS !== 'web' && (
                    <Pressable
                      disabled={enviandoFoto}
                      style={[
                        styles.btnFoto,
                        {
                          backgroundColor: cores.fundoInput,
                          borderColor: cores.bordaForte,
                          opacity: enviandoFoto ? 0.6 : 1,
                        },
                      ]}
                      onPress={() => void selecionarFotoItem('camera')}
                    >
                      <Text style={[styles.btnFotoTxt, { color: cores.texto }]}>Câmera</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>

            {/* Card 4: Extras (detalhes e observação) */}
            <View
              style={[
                styles.card,
                SOMBRA_CARD,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <Text style={[styles.secaoCardTitulo, { color: cores.texto }]}>
                4. Extras (opcional)
              </Text>

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: cores.texto }]}>
                  Detalhes do item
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
                  placeholder="Ex: Com caixa original, sem arranhões, cabos originais"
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
                  Observação interna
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
          </Animated.View>
        )}

        {/* ─── FORMULÁRIO: DESMEMBRAR LOTE ─────────────────────────────── */}
        {!emEdicao && modo === 'lote' && (
          <Animated.View
            key="modo-lote"
            entering={reduzirMovimento ? undefined : FadeIn.duration(200)}
            style={styles.loteContainer}
          >
            {/* Bloco 1: Cabeçalho do lote */}
            <View
              style={[
                styles.card,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <Text style={[styles.secaoCardTitulo, { color: cores.texto }]}>
                1. Dados da compra do lote
              </Text>

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: cores.texto }]}>
                  Nome do lote (opcional)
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
                  placeholder="Ex: Lote PS4 Pro Completo"
                  placeholderTextColor={cores.textoTerciario}
                  value={loteNome}
                  onChangeText={setLoteNome}
                />
              </View>

              <View style={[styles.rowDupla, ehMobile && styles.colMobile]}>
                <View style={[styles.formGroup, !ehMobile && { flex: 1, minWidth: 0 }]}>
                  <Text style={[styles.label, { color: cores.texto }]}>
                    Total pago no lote (R$)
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
                    placeholder="Ex: 1.800,00"
                    placeholderTextColor={cores.textoTerciario}
                    keyboardType="number-pad"
                    value={valorTotalLoteStr}
                    onChangeText={(txt) => setValorTotalLoteStr(maskMoeda(txt))}
                  />
                </View>

                <View style={[styles.formGroup, !ehMobile && { flex: 1, minWidth: 0 }]}>
                  <Text style={[styles.label, { color: cores.texto }]}>Data</Text>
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
                  Observação interna do lote (opcional)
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
                  placeholder="Ex: Comprado no OLX via PIX"
                  placeholderTextColor={cores.textoTerciario}
                  value={observacao}
                  onChangeText={setObservacao}
                />
              </View>
            </View>

            {/* Bloco 2: Itens desmembrados */}
            <View
              style={[
                styles.card,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <View style={styles.loteItensHeader}>
                <Text style={[styles.secaoCardTitulo, { color: cores.texto }]}>
                  2. Itens desmembrados ({itensLote.length})
                </Text>
                <Text style={[styles.loteItensHint, { color: cores.textoSecundario }]}>
                  Cada item entra separado no estoque
                </Text>
              </View>

              {itensLote.map((item, idx) => (
                <Animated.View
                  key={item.chave}
                  entering={
                    reduzirMovimento
                      ? undefined
                      : FadeInDown.duration(190).easing(Easing.bezier(0.33, 1, 0.68, 1))
                  }
                  layout={reduzirMovimento ? undefined : LinearTransition.duration(180)}
                  style={[
                    styles.itemLoteCard,
                    { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                  ]}
                >
                  <View style={styles.itemLoteTopo}>
                    <Text style={[styles.itemLoteIndice, { color: cores.textoSecundario }]}>
                      Item #{idx + 1}
                    </Text>

                    {itensLote.length > 1 && (
                      <Pressable
                        style={styles.btnRemoverLoteItem}
                        onPress={() => removerItemLote(item.chave)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`Remover item ${idx + 1}`}
                      >
                        <AppIcon name="trash-outline" size={17} color={cores.erro} />
                      </Pressable>
                    )}
                  </View>

                  <View style={styles.itemLoteTipoGroup}>
                    {TIPOS_ITEM.slice(0, 4).map((tp) => (
                      <Pressable
                        key={tp.valor}
                        style={[
                          styles.miniTipoBtn,
                          {
                            backgroundColor:
                              item.tipo === tp.valor ? cores.primaria : cores.fundoCard,
                            borderColor:
                              item.tipo === tp.valor ? cores.primaria : cores.borda,
                          },
                        ]}
                        onPress={() => atualizarItemLote(item.chave, { tipo: tp.valor })}
                      >
                        <Text
                          style={[
                            styles.miniTipoTexto,
                            {
                              color:
                                item.tipo === tp.valor
                                  ? cores.textoSobrePrimaria
                                  : cores.textoSecundario,
                            },
                          ]}
                        >
                          {tp.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <View style={[styles.rowDupla, ehMobile && styles.colMobile]}>
                    <TextInput
                      style={[
                        styles.inputCompacto,
                        !ehMobile && { flex: 1.5, minWidth: 0 },
                        {
                          backgroundColor: cores.fundoInput,
                          borderColor: cores.bordaForte,
                          color: cores.texto,
                        },
                      ]}
                      placeholder={
                        item.tipo === 'acessorio'
                          ? 'Ex: Controle DualShock 4'
                          : 'Ex: PS4 Pro (c/ caixa)'
                      }
                      placeholderTextColor={cores.textoTerciario}
                      value={item.nomeProduto}
                      onChangeText={(txt) =>
                        atualizarItemLote(item.chave, { nomeProduto: txt })
                      }
                    />
                    <TextInput
                      style={[
                        styles.inputCompacto,
                        styles.inputNumero,
                        !ehMobile && { flex: 0.9, minWidth: 0 },
                        {
                          backgroundColor: cores.fundoInput,
                          borderColor: cores.bordaForte,
                          color: cores.texto,
                        },
                      ]}
                      placeholder="R$ 0,00"
                      placeholderTextColor={cores.textoTerciario}
                      keyboardType="number-pad"
                      value={item.valorStr}
                      onChangeText={(txt) =>
                        atualizarItemLote(item.chave, { valorStr: maskMoeda(txt) })
                      }
                    />
                  </View>

                  <TextInput
                    style={[
                      styles.inputCompacto,
                      {
                        backgroundColor: cores.fundoInput,
                        borderColor: cores.borda,
                        color: cores.texto,
                      },
                    ]}
                    placeholder="Detalhes (opcional: cor, estado, caixa...)"
                    placeholderTextColor={cores.textoTerciario}
                    value={item.detalhes}
                    onChangeText={(txt) => atualizarItemLote(item.chave, { detalhes: txt })}
                  />

                  {/* Foto opcional do item do lote */}
                  {item.fotoUrl ? (
                    <View
                      style={[
                        styles.fotoPreviewRow,
                        { backgroundColor: cores.fundoCard, borderColor: cores.borda },
                      ]}
                    >
                      <Image
                        source={{ uri: item.fotoUrl }}
                        style={[styles.fotoThumb, { borderColor: cores.borda }]}
                        resizeMode="cover"
                      />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={[styles.fotoTitulo, { color: cores.texto }]}>
                          {enviandoFotoLoteChave === item.chave
                            ? 'Enviando foto...'
                            : 'Foto anexada'}
                        </Text>
                        <View style={styles.fotoAcoesInline}>
                          <Pressable
                            disabled={enviandoFotoLoteChave !== null}
                            onPress={() =>
                              void selecionarFotoItemLote(item.chave, 'galeria')
                            }
                          >
                            <Text style={[styles.fotoLink, { color: cores.primaria }]}>
                              Trocar
                            </Text>
                          </Pressable>
                          <Pressable
                            disabled={enviandoFotoLoteChave !== null}
                            onPress={() =>
                              atualizarItemLote(item.chave, { fotoUrl: '' })
                            }
                          >
                            <Text style={[styles.fotoLink, { color: cores.erro }]}>
                              Remover
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.fotoBotoesRow}>
                      <Pressable
                        disabled={enviandoFotoLoteChave !== null}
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
                              opacity: enviandoFotoLoteChave === item.chave ? 0.6 : 1,
                            },
                          ];
                        }}
                        onPress={() =>
                          void selecionarFotoItemLote(item.chave, 'galeria')
                        }
                        accessibilityRole="button"
                      >
                        {enviandoFotoLoteChave === item.chave && (
                          <ActivityIndicator size="small" color={cores.primaria} />
                        )}
                        <Text style={[styles.btnFotoTxt, { color: cores.texto }]}>
                          {enviandoFotoLoteChave === item.chave
                            ? 'Enviando...'
                            : 'Escolher foto'}
                        </Text>
                      </Pressable>
                      {Platform.OS !== 'web' && (
                        <Pressable
                          disabled={enviandoFotoLoteChave !== null}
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
                                opacity: enviandoFotoLoteChave === item.chave ? 0.6 : 1,
                              },
                            ];
                          }}
                          onPress={() =>
                            void selecionarFotoItemLote(item.chave, 'camera')
                          }
                          accessibilityRole="button"
                        >
                          <Text style={[styles.btnFotoTxt, { color: cores.texto }]}>
                            Câmera
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  )}
                </Animated.View>
              ))}

              {/* Atalhos rápidos para adicionar acessórios */}
              <View style={styles.atalhosBloco}>
                <Text style={[styles.atalhosTitulo, { color: cores.textoSecundario }]}>
                  Adicionar rápido ao lote:
                </Text>
                <View style={styles.atalhosWrap}>
                  {ATALHOS_ACESSORIOS.map((at) => (
                    <Pressable
                      key={at.label}
                      style={(state) => {
                        const { ativo } = estaInteragindo(state);
                        return [
                          styles.atalhoChip,
                          {
                            backgroundColor: ativo ? cores.primariaBorda : cores.primariaSuave,
                            borderColor: ativo ? cores.primaria : cores.primariaBorda,
                          },
                        ];
                      }}
                      onPress={() =>
                        adicionarItemNoLote(
                          'tipo' in at && at.tipo ? at.tipo : 'acessorio',
                          at.nome
                        )
                      }
                      accessibilityRole="button"
                    >
                      <Text style={[styles.atalhoTexto, { color: cores.primariaTexto }]}>
                        + {at.label}
                      </Text>
                    </Pressable>
                  ))}

                  <Pressable
                    style={(state) => {
                      const { ativo } = estaInteragindo(state);
                      return [
                        styles.atalhoChip,
                        {
                          backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                          borderColor: ativo ? cores.primaria : cores.bordaForte,
                        },
                      ];
                    }}
                    onPress={() => adicionarItemNoLote('outro')}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.atalhoTexto, { color: cores.texto }]}>
                      + Outro item
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Conferência de rateio */}
              <View
                style={[
                  styles.rateioBox,
                  {
                    backgroundColor:
                      valorTotalLoteNum > 0
                        ? conferenciaLote.fechado
                          ? cores.sucessoSuave
                          : cores.avisoSuave
                        : cores.fundoSutil,
                    borderColor:
                      valorTotalLoteNum > 0
                        ? conferenciaLote.fechado
                          ? cores.sucessoBorda
                          : cores.avisoBorda
                        : cores.borda,
                  },
                ]}
              >
                <View style={styles.rateioLinha}>
                  <Text style={[styles.rateioLabel, { color: cores.textoSecundario }]}>
                    Soma dos itens
                  </Text>
                  <Text style={[styles.rateioValor, { color: cores.texto }]}>
                    {formatarMoeda(conferenciaLote.somaItens)}
                    {valorTotalLoteNum > 0 ? ` / ${formatarMoeda(valorTotalLoteNum)}` : ''}
                  </Text>
                </View>

                {valorTotalLoteNum > 0 && (
                  <Text
                    style={[
                      styles.rateioStatus,
                      {
                        color: conferenciaLote.fechado ? cores.sucesso : cores.aviso,
                      },
                    ]}
                  >
                    {conferenciaLote.fechado
                      ? 'Soma fechada corretamente com o valor pago no lote.'
                      : conferenciaLote.diferenca > 0
                        ? `Falta alocar ${formatarMoeda(conferenciaLote.diferenca)} entre os itens.`
                        : `Os itens excedem o lote em ${formatarMoeda(Math.abs(conferenciaLote.diferenca))}.`}
                  </Text>
                )}

                {valorTotalLoteNum > 0 && !conferenciaLote.fechado && (
                  <View style={styles.rateioAcoes}>
                    <Pressable
                      style={[
                        styles.btnRateio,
                        { backgroundColor: cores.fundoCard, borderColor: cores.bordaForte },
                      ]}
                      onPress={jogarRestanteNoPrincipal}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.btnRateioTexto, { color: cores.primaria }]}>
                        Jogar restante no 1º item
                      </Text>
                    </Pressable>

                    <Pressable
                      style={[
                        styles.btnRateio,
                        { backgroundColor: cores.fundoCard, borderColor: cores.bordaForte },
                      ]}
                      onPress={aplicarDivisaoIgual}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.btnRateioTexto, { color: cores.texto }]}>
                        Dividir igual
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            </View>
          </Animated.View>
        )}

      </View>
      </ScrollView>

      {/* Rodapé fixo (sticky) para o botão principal ficar sempre acessível */}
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
                {emEdicao
                  ? 'Salvar alterações'
                  : modo === 'lote'
                    ? `Confirmar lote (${itensLote.length} ${itensLote.length === 1 ? 'item' : 'itens'})`
                    : 'Confirmar compra'}
              </Text>
            )}
          </Pressable>

          {emEdicao && (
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
    </View>
  );
}

export default function NovaCompraScreen() {
  const { compras } = useEstoqueStore();
  const { id, origem } = useLocalSearchParams<{ id?: string; origem?: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const { cores } = useTheme();

  const emEdicao = id ? compras.find((c) => c.id === id) : undefined;

  useEffect(() => {
    navigation.setOptions({
      headerTitle: emEdicao ? 'Editar item' : 'Nova compra',
    });
  }, [navigation, emEdicao]);

  const concluirEdicao = () => {
    router.setParams({ id: undefined, origem: undefined });
    if (origem === 'estoque') {
      router.replace('/(drawer)/estoque');
    } else if (origem === 'inicio') {
      router.replace('/(drawer)');
    } else {
      router.replace('/(drawer)/historico');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <OfflineBanner />
      <ScreenTransition>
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
      </ScreenTransition>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loteContainer: { gap: ESPACAMENTO.md },
  tiposGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tipoChipItem: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  projecaoBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: RAIO.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  projecaoLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  projecaoValor: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  statusInlineRow: {
    flexDirection: 'row',
    gap: 6,
    minHeight: 46,
  },
  statusInlineBtn: {
    flex: 1,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  statusInlineTxt: {
    fontSize: 13,
    fontWeight: '600',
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
  fotoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: RAIO.md,
    borderWidth: 1,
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
    minHeight: 44,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnFotoTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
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
  modoSwitch: {
    flexDirection: 'row',
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  modoBtn: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RAIO.sm,
  },
  modoTexto: {
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.md,
    gap: ESPACAMENTO.md,
  },
  secaoCardTitulo: {
    fontSize: 15,
    fontWeight: '700',
  },
  formGroup: {
    gap: 6,
  },
  rowDupla: {
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
  },
  tipoRow: {
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
  },
  tipoChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipoChipTexto: {
    fontSize: 13,
    fontWeight: '600',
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
    minWidth: 0,
    width: '100%',
  },
  inputCompacto: {
    borderWidth: 1,
    borderRadius: RAIO.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 16,
    minHeight: 42,
    minWidth: 0,
    width: '100%',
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
    paddingVertical: 2,
  },
  atalhosBloco: {
    gap: 8,
  },
  atalhosTitulo: {
    fontSize: 12,
    fontWeight: '600',
  },
  atalhosWrap: {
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
    fontWeight: '600',
  },
  loteItensHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  loteItensHint: {
    fontSize: 12,
  },
  itemLoteCard: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 12,
    gap: 8,
    overflow: 'hidden',
  },
  itemLoteTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  btnRemoverLoteItem: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLoteIndice: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: FONTES.mono,
  },
  itemLoteTipoGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  miniTipoBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RAIO.xs,
    borderWidth: 1,
  },
  miniTipoTexto: {
    fontSize: 11,
    fontWeight: '700',
  },
  rateioBox: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  rateioLinha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rateioLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  rateioValor: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  rateioStatus: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  rateioAcoes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  btnRateio: {
    minHeight: 34,
    paddingHorizontal: 11,
    justifyContent: 'center',
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  btnRateioTexto: {
    fontSize: 12,
    fontWeight: '700',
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
