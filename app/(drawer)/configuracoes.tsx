/**
 * @file app/(drawer)/configuracoes.tsx
 * @description Configurações estilo suíço sólido: tema, meta mensal, alerta de estoque e sincronização.
 */

import { AppIcon } from '../../src/components/AppIcon';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenTransition } from '../../src/components/ScreenTransition';
import { ESPACAMENTO, estaInteragindo, FONTES, LARGURA_MAXIMA, LARGURA_MAXIMA_DESKTOP, MARCA, RAIO, SOMBRA_CARD } from '../../src/constants';
import { useIsDesktop } from '../../src/hooks/useIsDesktop';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useEstoqueStore } from '../../src/store/useEstoqueStore';
import { usePreferenciasStore } from '../../src/store/usePreferenciasStore';
import {
  extrairOrigemEvento,
  useTheme,
  type ModoTema,
} from '../../src/store/useThemeStore';
import { useUIStore } from '../../src/store/useUIStore';
import { confirmar } from '../../src/utils/alert';
import { formatarMoeda } from '../../src/utils/format';
import { desmaskMoeda, maskMoeda } from '../../src/utils/masks';

const OPCOES_TEMA: {
  valor: ModoTema;
  titulo: string;
  desc: string;
  icone: 'sunny-outline' | 'moon-outline' | 'phone-portrait-outline';
}[] = [
  { valor: 'claro', titulo: 'Claro', desc: 'Papel limpo', icone: 'sunny-outline' },
  { valor: 'escuro', titulo: 'Escuro', desc: 'Slate fosco', icone: 'moon-outline' },
  {
    valor: 'sistema',
    titulo: 'Automático',
    desc: 'Do sistema',
    icone: 'phone-portrait-outline',
  },
];

const OPCOES_DIAS = [15, 30, 45, 60];

export default function ConfiguracoesScreen() {
  const { cores, modo, definirModo } = useTheme();
  const isDesktop = useIsDesktop();
  const reduzirMovimento = useReducedMotion();

  // Destaque deslizante horizontal entre Claro / Escuro / Automático
  const [larguraTemaGrid, setLarguraTemaGrid] = useState(0);
  const idxTema = Math.max(
    0,
    OPCOES_TEMA.findIndex((op) => op.valor === modo)
  );
  const larguraCardTema =
    larguraTemaGrid > 0 ? (larguraTemaGrid - ESPACAMENTO.sm * (OPCOES_TEMA.length - 1)) / OPCOES_TEMA.length : 0;
  const temaCardX = useSharedValue(0);
  const temaGridMontadoRef = useRef(false);

  useEffect(() => {
    if (larguraCardTema <= 0) return;
    const alvoX = idxTema * (larguraCardTema + ESPACAMENTO.sm);
    if (!temaGridMontadoRef.current || reduzirMovimento) {
      temaGridMontadoRef.current = true;
      temaCardX.set(alvoX);
      return;
    }
    temaCardX.set(
      withTiming(alvoX, {
        duration: 220,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
      })
    );
  }, [idxTema, larguraCardTema, reduzirMovimento, temaCardX]);

  const estiloDestaqueTema = useAnimatedStyle(() => ({
    transform: [{ translateX: temaCardX.value }],
  }));
  const { session, sair } = useAuthStore();
  const { online, pendentes, sincronizando, ultimaSincronizacao, sincronizar, carregarDados } =
    useEstoqueStore();
  const { metaMensalLucro, alertaDiasEstoque, definirMetaMensal, definirAlertaDias } =
    usePreferenciasStore();
  const { mostrarSnackbar } = useUIStore();

  const [metaStr, setMetaStr] = useState(() =>
    metaMensalLucro > 0 ? maskMoeda(String(Math.round(metaMensalLucro * 100))) : ''
  );
  const [recarregando, setRecarregando] = useState(false);

  const salvarMeta = async () => {
    const valor = desmaskMoeda(metaStr);
    await definirMetaMensal(valor);
    mostrarSnackbar(
      valor > 0
        ? `Meta mensal definida em ${formatarMoeda(valor)}.`
        : 'Meta mensal removida.',
      'sucesso'
    );
  };

  const handleSincronizar = async () => {
    setRecarregando(true);
    try {
      if (pendentes > 0) {
        const ok = await sincronizar();
        mostrarSnackbar(
          ok
            ? 'Todas as alterações foram sincronizadas.'
            : 'Sem conexão para enviar agora.',
          ok ? 'sucesso' : 'aviso'
        );
      } else {
        await carregarDados({ silencioso: true });
        mostrarSnackbar('Dados atualizados do servidor.', 'sucesso');
      }
    } finally {
      setRecarregando(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]} edges={['bottom']}>
      <ScreenTransition>
        <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.wrapper, isDesktop && styles.wrapperDesktop]}>
          {/* Aparência */}
          <View
            style={[
              styles.card,
              SOMBRA_CARD,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.secaoTitulo, { color: cores.texto }]}>Aparência</Text>
              <Text style={[styles.secaoSub, { color: cores.textoSecundario }]}>
                Escolha o tema visual do aplicativo
              </Text>
            </View>

            <View
              style={styles.temaGrid}
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                if (w > 0 && Math.abs(w - larguraTemaGrid) > 0.5) {
                  setLarguraTemaGrid(w);
                }
              }}
            >
              {larguraCardTema > 0 && (
                <Animated.View
                  style={[
                    styles.temaDestaqueAtivo,
                    {
                      width: larguraCardTema,
                      backgroundColor: cores.primariaSuave,
                      borderColor: cores.primaria,
                      pointerEvents: 'none',
                    },
                    estiloDestaqueTema,
                  ]}
                />
              )}

              {OPCOES_TEMA.map((op) => {
                const ativo = modo === op.valor;
                return (
                  <Pressable
                    key={op.valor}
                    style={(state) => {
                      const { pressed, hovered } = estaInteragindo(state);
                      return [
                        styles.temaCard,
                        {
                          backgroundColor:
                            larguraCardTema > 0
                              ? ativo
                                ? 'transparent'
                                : pressed || hovered
                                  ? cores.fundoSutil
                                  : cores.fundoInput
                              : ativo
                                ? cores.primariaSuave
                                : pressed || hovered
                                  ? cores.fundoSutil
                                  : cores.fundoInput,
                          borderColor:
                            larguraCardTema > 0
                              ? ativo
                                ? 'transparent'
                                : hovered
                                  ? cores.primariaBorda
                                  : cores.borda
                              : ativo || hovered
                                ? cores.primaria
                                : cores.borda,
                        },
                      ];
                    }}
                    onPress={(e) => void definirModo(op.valor, extrairOrigemEvento(e))}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                  >
                    <AppIcon
                      name={op.icone}
                      size={20}
                      color={ativo ? cores.primaria : cores.textoSecundario}
                    />
                    <Text
                      style={[
                        styles.temaTitulo,
                        { color: ativo ? cores.primariaTexto : cores.texto },
                      ]}
                    >
                      {op.titulo}
                    </Text>
                    <Text
                      style={[styles.temaDesc, { color: cores.textoTerciario }]}
                      numberOfLines={1}
                    >
                      {op.desc}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Metas e alertas */}
          <View
            style={[
              styles.card,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.secaoTitulo, { color: cores.texto }]}>
                Metas e alertas
              </Text>
              <Text style={[styles.secaoSub, { color: cores.textoSecundario }]}>
                Acompanhe seu progresso diretamente no painel inicial
              </Text>
            </View>

            <View style={styles.campo}>
              <Text style={[styles.label, { color: cores.texto }]}>
                Meta mensal de lucro (R$)
              </Text>
              <View style={styles.metaRow}>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: cores.fundoInput,
                      borderColor: cores.bordaForte,
                      color: cores.texto,
                    },
                  ]}
                  placeholder="Ex: 5.000,00"
                  placeholderTextColor={cores.textoTerciario}
                  keyboardType="number-pad"
                  value={metaStr}
                  onChangeText={(txt) => setMetaStr(maskMoeda(txt))}
                />
                <Pressable
                  style={(state) => {
                    const { ativo } = estaInteragindo(state);
                    return [
                      styles.btnInline,
                      {
                        backgroundColor: ativo
                          ? cores.acaoPrimariaHover
                          : cores.acaoPrimaria,
                      },
                    ];
                  }}
                  onPress={() => void salvarMeta()}
                  accessibilityRole="button"
                >
                  <Text style={[styles.btnInlineTexto, { color: cores.textoSobreAcaoPrimaria }]}>
                    Salvar
                  </Text>
                </Pressable>
              </View>
              <Text style={[styles.secaoSub, { color: cores.textoTerciario }]}>
                Informe 0 para ocultar a barra de meta no Início.
              </Text>
            </View>

            <View style={styles.campo}>
              <Text style={[styles.label, { color: cores.texto }]}>
                Alertar item parado em estoque após
              </Text>
              <View style={styles.chipsRow}>
                {OPCOES_DIAS.map((dias) => {
                  const ativo = alertaDiasEstoque === dias;
                  return (
                    <Pressable
                      key={dias}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: ativo ? cores.primariaSuave : cores.fundoInput,
                          borderColor: ativo ? cores.primariaBorda : cores.borda,
                        },
                      ]}
                      onPress={() => {
                        void definirAlertaDias(dias);
                        mostrarSnackbar(`Alerta ajustado para ${dias} dias.`, 'sucesso');
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: ativo }}
                    >
                      <Text
                        style={[
                          styles.chipTexto,
                          { color: ativo ? cores.primariaTexto : cores.textoSecundario },
                        ]}
                      >
                        {dias} dias
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Sincronização */}
          <View
            style={[
              styles.card,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.secaoTitulo, { color: cores.texto }]}>
                Sincronização e modo offline
              </Text>
              <Text style={[styles.secaoSub, { color: cores.textoSecundario }]}>
                Alterações feitas sem internet ficam salvas e são enviadas automaticamente
              </Text>
            </View>

            <View style={styles.statusList}>
              <View style={styles.statusItem}>
                <Text style={[styles.statusLabel, { color: cores.textoSecundario }]}>
                  Conexão
                </Text>
                <View style={styles.statusBadgeRow}>
                  <View
                    style={[
                      styles.ponto,
                      { backgroundColor: online ? cores.sucesso : cores.aviso },
                    ]}
                  />
                  <Text style={[styles.statusValor, { color: cores.texto }]}>
                    {online ? 'Online' : 'Offline'}
                  </Text>
                </View>
              </View>

              <View style={[styles.divisor, { backgroundColor: cores.divisor }]} />

              <View style={styles.statusItem}>
                <Text style={[styles.statusLabel, { color: cores.textoSecundario }]}>
                  Alterações pendentes
                </Text>
                <Text style={[styles.statusValor, { color: cores.texto }]}>
                  {pendentes}
                </Text>
              </View>

              <View style={[styles.divisor, { backgroundColor: cores.divisor }]} />

              <View style={styles.statusItem}>
                <Text style={[styles.statusLabel, { color: cores.textoSecundario }]}>
                  Última atualização
                </Text>
                <Text style={[styles.statusValor, { color: cores.texto }]}>
                  {ultimaSincronizacao
                    ? ultimaSincronizacao.toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—'}
                </Text>
              </View>
            </View>

            <Pressable
              style={(state) => {
                const { ativo } = estaInteragindo(state);
                return [
                  styles.btnSync,
                  {
                    backgroundColor: ativo ? cores.primariaBorda : cores.primariaSuave,
                    borderColor: ativo ? cores.primaria : cores.primariaBorda,
                  },
                ];
              }}
              onPress={() => void handleSincronizar()}
              disabled={sincronizando || recarregando}
              accessibilityRole="button"
            >
              {sincronizando || recarregando ? (
                <ActivityIndicator size="small" color={cores.primaria} />
              ) : (
                <Text style={[styles.btnSyncTexto, { color: cores.primariaTexto }]}>
                  {pendentes > 0 ? 'Sincronizar pendências agora' : 'Atualizar dados agora'}
                </Text>
              )}
            </Pressable>
          </View>

          {/* Conta */}
          <View
            style={[
              styles.card,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <View style={styles.contaRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.secaoTitulo, { color: cores.texto }]}>Conta</Text>
                <Text style={[styles.secaoSub, { color: cores.textoSecundario }]}>
                  {session?.user.email}
                </Text>
              </View>
              <Pressable
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.btnSair,
                    {
                      backgroundColor: ativo ? cores.erroBorda : cores.erroSuave,
                      borderColor: ativo ? cores.erro : cores.erroBorda,
                    },
                  ];
                }}
                onPress={() =>
                  confirmar(
                    'Sair da conta',
                    'Deseja encerrar sua sessão neste dispositivo?',
                    () => void sair(),
                    'Sair'
                  )
                }
                accessibilityRole="button"
              >
                <Text style={[styles.btnSairTexto, { color: cores.erro }]}>Sair</Text>
              </Pressable>
            </View>
          </View>

          <Text style={[styles.versao, { color: cores.textoTerciario }]}>
            {MARCA.nome} · v{MARCA.versao}
          </Text>
        </View>
        </ScrollView>
      </ScreenTransition>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    padding: ESPACAMENTO.md,
    paddingBottom: ESPACAMENTO.xxl,
  },
  wrapper: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.formulario,
    alignSelf: 'center',
    gap: ESPACAMENTO.md,
  },
  wrapperDesktop: {
    maxWidth: LARGURA_MAXIMA_DESKTOP.conteudo,
  },
  card: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.md,
    gap: ESPACAMENTO.md,
  },
  cardHeader: {
    gap: 2,
  },
  secaoTitulo: {
    fontSize: 16,
    fontWeight: '700',
  },
  secaoSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  temaGrid: {
    position: 'relative',
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
  },
  temaDestaqueAtivo: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: RAIO.md,
    borderWidth: 1.5,
    zIndex: 1,
  },
  temaCard: {
    flex: 1,
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 5,
    zIndex: 2,
  },
  temaTitulo: {
    fontSize: 13,
    fontWeight: '700',
  },
  temaDesc: {
    fontSize: 11,
    textAlign: 'center',
  },
  campo: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    gap: ESPACAMENTO.sm,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 46,
    fontSize: 16,
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  btnInline: {
    borderRadius: RAIO.md,
    minHeight: 46,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnInlineTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  chipTexto: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  statusList: {
    gap: 10,
  },
  statusItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  statusBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ponto: {
    width: 8,
    height: 8,
    borderRadius: RAIO.full,
  },
  statusValor: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  divisor: {
    height: 1,
  },
  btnSync: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnSyncTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
  contaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ESPACAMENTO.md,
  },
  btnSair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnSairTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
  versao: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 4,
  },
});
