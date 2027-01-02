/**
 * @file components/RelatorioImprimirModal.tsx
 * @description Gaveta de configuração e impressão/PDF do Relatório Mensal do LootLedger:
 * permite escolher o mês de referência, aplicar filtros funcionais ao estoque (status, tipo, categoria),
 * visualizar o resumo ao vivo (lucro, faturamento, compras e estoque) e imprimir/salvar em PDF.
 */

import * as Print from 'expo-print';
import { AppIcon } from './AppIcon';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ESPACAMENTO, estaInteragindo, FONTES, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';
import { useUIStore } from '../store/useUIStore';
import type { Compra, Venda } from '../types';
import { formatarMoeda, formatarPorcentagem } from '../utils/format';
import { itemEmEstoque, TIPOS_ITEM } from '../utils/lote';
import {
  formatarMesAno,
  montarDadosRelatorioMensal,
  montarHtmlRelatorioMensal,
  type FiltroStatusRelatorio,
  type FiltroTipoRelatorio,
} from '../utils/relatorioImpressao';
import { AnimatedSheetModal } from './AnimatedSheetModal';

interface Props {
  visible: boolean;
  compras: Compra[];
  vendas: Venda[];
  /** Chave inicial opcional no formato "YYYY-MM" (ex.: mês selecionado no gráfico) */
  mesInicialChave?: string | null;
  onClose: () => void;
}

function parseChaveMes(chave?: string | null): { ano: number; mes: number } {
  const agora = new Date();
  if (chave && /^\d{4}-\d{2}$/.test(chave)) {
    const [anoStr, mesStr] = chave.split('-');
    const ano = Number(anoStr);
    const mes = Number(mesStr) - 1;
    if (Number.isInteger(ano) && mes >= 0 && mes <= 11) {
      return { ano, mes };
    }
  }
  return { ano: agora.getFullYear(), mes: agora.getMonth() };
}

export function RelatorioImprimirModal({
  visible,
  compras,
  vendas,
  mesInicialChave,
  onClose,
}: Props) {
  const [prevVisible, setPrevVisible] = useState(visible);
  const [sessao, setSessao] = useState(0);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setSessao((s) => s + 1);
    }
  }

  return (
    <AnimatedSheetModal visible={visible} onClose={onClose} sheetStyle={{ maxHeight: '92%' }}>
      <RelatorioImprimirConteudo
        key={sessao}
        compras={compras}
        vendas={vendas}
        mesInicialChave={mesInicialChave}
        onClose={onClose}
      />
    </AnimatedSheetModal>
  );
}

function RelatorioImprimirConteudo({
  compras,
  vendas,
  mesInicialChave,
  onClose,
}: Omit<Props, 'visible'>) {
  const { cores } = useTheme();
  const { mostrarSnackbar } = useUIStore();

  const inicial = parseChaveMes(mesInicialChave);
  const [ano, setAno] = useState(inicial.ano);
  const [mes, setMes] = useState(inicial.mes);
  const [statusEstoque, setStatusEstoque] = useState<FiltroStatusRelatorio>('todos');
  const [tipoEstoque, setTipoEstoque] = useState<FiltroTipoRelatorio>('todos');
  const [categoriaEstoque, setCategoriaEstoque] = useState('');

  const categoriasDisponiveis = useMemo(() => {
    const set = new Set<string>();
    for (const c of compras) {
      if (itemEmEstoque(c) && c.categoria?.trim()) {
        set.add(c.categoria.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [compras]);

  const dados = useMemo(
    () =>
      montarDadosRelatorioMensal({
        compras,
        vendas,
        ano,
        mes,
        filtrosEstoque: {
          status: statusEstoque,
          tipo: tipoEstoque,
          categoria: categoriaEstoque,
        },
      }),
    [compras, vendas, ano, mes, statusEstoque, tipoEstoque, categoriaEstoque]
  );

  const alterarMes = (delta: number) => {
    const d = new Date(ano, mes + delta, 1);
    setAno(d.getFullYear());
    setMes(d.getMonth());
  };

  const agora = new Date();
  const ehMesAtual = ano === agora.getFullYear() && mes === agora.getMonth();

  const temFiltroEstoque =
    statusEstoque !== 'todos' || tipoEstoque !== 'todos' || categoriaEstoque.length > 0;

  const limparFiltrosEstoque = () => {
    setStatusEstoque('todos');
    setTipoEstoque('todos');
    setCategoriaEstoque('');
  };

  const imprimir = async () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const html = montarHtmlRelatorioMensal(dados, compras);
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        iframe.setAttribute('aria-hidden', 'true');
        iframe.srcdoc = html;

        const limpar = () => {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 1200);
        };

        iframe.onload = () => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } catch {
            mostrarSnackbar('Não foi possível abrir a janela de impressão.', 'erro');
          } finally {
            limpar();
          }
        };

        document.body.appendChild(iframe);
      } catch {
        mostrarSnackbar('Não foi possível preparar o relatório para impressão.', 'erro');
      }
      return;
    }

    try {
      const html = montarHtmlRelatorioMensal(dados, compras);
      await Print.printAsync({ html });
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (/cancel/i.test(msg)) return;
      mostrarSnackbar('Não foi possível abrir a impressão no dispositivo.', 'erro');
    }
  };

  return (
    <View style={styles.sheet}>
      {/* Cabeçalho */}
      <View style={[styles.header, { borderBottomColor: cores.borda }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.titulo, { color: cores.texto }]}>Imprimir relatório</Text>
          <Text style={[styles.subtitulo, { color: cores.textoSecundario }]}>
            Compras e vendas do mês, faturamento, lucro e estoque filtrado.
          </Text>
        </View>
        <Pressable
          onPress={onClose}
          style={(state) => {
            const { ativo } = estaInteragindo(state);
            return [
              styles.btnFechar,
              {
                backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
                borderColor: ativo ? cores.bordaForte : cores.borda,
              },
            ];
          }}
          accessibilityRole="button"
          accessibilityLabel="Fechar impressão de relatório"
        >
          <AppIcon name="close" size={20} color={cores.textoSecundario} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Seletor de mês */}
        <View style={styles.bloco}>
          <Text style={[styles.secaoLabel, { color: cores.textoSecundario }]}>
            Mês de referência
          </Text>
          <View
            style={[
              styles.mesSelector,
              { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
            ]}
          >
            <Pressable
              style={(state) => {
                const { pressed, hovered } = estaInteragindo(state);
                return [
                  styles.mesSeta,
                  {
                    backgroundColor: pressed
                      ? cores.fundoPressionado
                      : hovered
                        ? cores.primariaSuave
                        : cores.fundoCard,
                    borderColor: hovered ? cores.primaria : cores.borda,
                  },
                ];
              }}
              onPress={() => alterarMes(-1)}
              accessibilityRole="button"
              accessibilityLabel="Mês anterior"
            >
              <AppIcon name="chevron-back" size={18} color={cores.texto} />
            </Pressable>

            <Text style={[styles.mesTexto, { color: cores.texto }]}>
              {formatarMesAno(ano, mes)}
            </Text>

            <Pressable
              disabled={ehMesAtual}
              style={(state) => {
                const { pressed, hovered } = estaInteragindo(state);
                return [
                  styles.mesSeta,
                  {
                    backgroundColor:
                      !ehMesAtual && pressed
                        ? cores.fundoPressionado
                        : !ehMesAtual && hovered
                          ? cores.primariaSuave
                          : cores.fundoCard,
                    borderColor: !ehMesAtual && hovered ? cores.primaria : cores.borda,
                    opacity: ehMesAtual ? 0.4 : 1,
                  },
                ];
              }}
              onPress={() => alterarMes(1)}
              accessibilityRole="button"
              accessibilityLabel="Próximo mês"
            >
              <AppIcon name="chevron-forward" size={18} color={cores.texto} />
            </Pressable>
          </View>
        </View>

        {/* Prévia ao vivo do que vai sair no relatório */}
        <View style={styles.previewGrid}>
          <View
            style={[
              styles.previewCard,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <Text style={[styles.previewLabel, { color: cores.textoSecundario }]}>
              Faturamento do mês
            </Text>
            <Text style={[styles.previewValor, { color: cores.primaria }]}>
              {formatarMoeda(dados.faturamentoMes)}
            </Text>
            <Text style={[styles.previewSub, { color: cores.textoSecundario }]}>
              {dados.vendasMes.length} {dados.vendasMes.length === 1 ? 'venda' : 'vendas'}
            </Text>
          </View>

          <View
            style={[
              styles.previewCard,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <Text style={[styles.previewLabel, { color: cores.textoSecundario }]}>
              Lucro do mês
            </Text>
            <Text
              style={[
                styles.previewValor,
                { color: dados.lucroMes >= 0 ? cores.sucesso : cores.erro },
              ]}
            >
              {formatarMoeda(dados.lucroMes)}
            </Text>
            <Text style={[styles.previewSub, { color: cores.textoSecundario }]}>
              {dados.margemMediaMes !== null
                ? `Margem s/ fat. ${formatarPorcentagem(dados.margemMediaMes, 1)}`
                : 'Sem vendas'}
            </Text>
          </View>

          <View
            style={[
              styles.previewCard,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <Text style={[styles.previewLabel, { color: cores.textoSecundario }]}>
              Compras do mês
            </Text>
            <Text style={[styles.previewValor, { color: cores.texto }]}>
              {formatarMoeda(dados.totalComprasMes)}
            </Text>
            <Text style={[styles.previewSub, { color: cores.textoSecundario }]}>
              {dados.comprasMes.length} {dados.comprasMes.length === 1 ? 'item' : 'itens'}
            </Text>
          </View>

          <View
            style={[
              styles.previewCard,
              { backgroundColor: cores.fundoCard, borderColor: cores.borda },
            ]}
          >
            <Text style={[styles.previewLabel, { color: cores.textoSecundario }]}>
              Estoque no relatório
            </Text>
            <Text style={[styles.previewValor, { color: cores.texto }]}>
              {formatarMoeda(dados.capitalEstoqueFiltrado)}
            </Text>
            <Text style={[styles.previewSub, { color: cores.textoSecundario }]}>
              {dados.estoqueFiltrado.length}{' '}
              {dados.estoqueFiltrado.length === 1 ? 'item filtrado' : 'itens filtrados'}
            </Text>
          </View>
        </View>

        {/* Filtros funcionais da seção de Estoque */}
        <View
          style={[
            styles.filtrosCard,
            { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
          ]}
        >
          <View style={styles.filtrosTopo}>
            <Text style={[styles.filtrosTitulo, { color: cores.texto }]}>
              Filtrar itens do estoque no relatório
            </Text>
            {temFiltroEstoque && (
              <Pressable onPress={limparFiltrosEstoque} hitSlop={8}>
                <Text style={[styles.limparTxt, { color: cores.primaria }]}>Limpar</Text>
              </Pressable>
            )}
          </View>

          {/* Filtro Status */}
          <View style={styles.filtroGrupo}>
            <Text style={[styles.filtroLabel, { color: cores.textoSecundario }]}>Status</Text>
            <View style={styles.chipsWrap}>
              {(
                [
                  { valor: 'todos', label: 'Todos ativos' },
                  { valor: 'disponível', label: 'Em estoque' },
                  { valor: 'anunciado', label: 'Anunciado' },
                ] as const
              ).map((op) => {
                const ativo = statusEstoque === op.valor;
                const ehAnunciado = op.valor === 'anunciado';
                const ehEstoque = op.valor === 'disponível';
                const bgAtivo = ehAnunciado
                  ? cores.avisoSuave
                  : ehEstoque
                    ? cores.estoqueSuave
                    : cores.primariaSuave;
                const bdAtivo = ehAnunciado
                  ? cores.avisoBorda
                  : ehEstoque
                    ? cores.estoqueBorda
                    : cores.primaria;
                const corAtivo = ehAnunciado
                  ? cores.aviso
                  : ehEstoque
                    ? cores.estoque
                    : cores.primariaTexto;
                return (
                  <Pressable
                    key={op.valor}
                    style={(state) => {
                      const { hovered } = estaInteragindo(state);
                      return [
                        styles.chip,
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          backgroundColor: ativo || hovered ? bgAtivo : cores.fundoCard,
                          borderColor: ativo || hovered ? bdAtivo : cores.borda,
                        },
                      ];
                    }}
                    onPress={() => setStatusEstoque(op.valor)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                  >
                    {(ehAnunciado || ehEstoque) && (
                      <View
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: RAIO.full,
                          backgroundColor: corAtivo,
                        }}
                      />
                    )}
                    <Text
                      style={[
                        styles.chipTxt,
                        { color: ativo ? corAtivo : cores.textoSecundario },
                      ]}
                    >
                      {op.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Filtro Tipo */}
          <View style={styles.filtroGrupo}>
            <Text style={[styles.filtroLabel, { color: cores.textoSecundario }]}>Tipo</Text>
            <View style={styles.chipsWrap}>
              <Pressable
                style={[
                  styles.chip,
                  {
                    backgroundColor: tipoEstoque === 'todos' ? cores.primariaSuave : cores.fundoCard,
                    borderColor: tipoEstoque === 'todos' ? cores.primaria : cores.borda,
                  },
                ]}
                onPress={() => setTipoEstoque('todos')}
              >
                <Text
                  style={[
                    styles.chipTxt,
                    { color: tipoEstoque === 'todos' ? cores.primariaTexto : cores.textoSecundario },
                  ]}
                >
                  Todos
                </Text>
              </Pressable>
              {TIPOS_ITEM.map((t) => {
                const ativo = tipoEstoque === t.valor;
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
                    onPress={() => setTipoEstoque(t.valor)}
                  >
                    <Text
                      style={[
                        styles.chipTxt,
                        { color: ativo ? cores.primariaTexto : cores.textoSecundario },
                      ]}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Filtro Categoria (se houver categorias cadastradas) */}
          {categoriasDisponiveis.length > 0 && (
            <View style={styles.filtroGrupo}>
              <Text style={[styles.filtroLabel, { color: cores.textoSecundario }]}>
                Categoria
              </Text>
              <View style={styles.chipsWrap}>
                <Pressable
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        categoriaEstoque === '' ? cores.primariaSuave : cores.fundoCard,
                      borderColor: categoriaEstoque === '' ? cores.primaria : cores.borda,
                    },
                  ]}
                  onPress={() => setCategoriaEstoque('')}
                >
                  <Text
                    style={[
                      styles.chipTxt,
                      {
                        color:
                          categoriaEstoque === '' ? cores.primariaTexto : cores.textoSecundario,
                      },
                    ]}
                  >
                    Todas
                  </Text>
                </Pressable>
                {categoriasDisponiveis.map((cat) => {
                  const ativo = categoriaEstoque === cat;
                  return (
                    <Pressable
                      key={cat}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: ativo ? cores.primariaSuave : cores.fundoCard,
                          borderColor: ativo ? cores.primaria : cores.borda,
                        },
                      ]}
                      onPress={() => setCategoriaEstoque(ativo ? '' : cat)}
                    >
                      <Text
                        style={[
                          styles.chipTxt,
                          { color: ativo ? cores.primariaTexto : cores.textoSecundario },
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Rodapé com ação principal de impressão */}
      <View
        style={[
          styles.footer,
          { backgroundColor: cores.fundoCard, borderTopColor: cores.borda },
        ]}
      >
        <Pressable
          style={(state) => {
            const { pressed, hovered, ativo } = estaInteragindo(state);
            return [
              styles.btnSec,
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
          onPress={onClose}
          accessibilityRole="button"
        >
          <Text style={[styles.btnSecTxt, { color: cores.texto }]}>Fechar</Text>
        </Pressable>

        <Pressable
          style={(state) => {
            const hovered = (state as { pressed: boolean; hovered?: boolean }).hovered;
            return [
              styles.btnPrimario,
              {
                flex: 1,
                backgroundColor:
                  state.pressed || hovered ? cores.primariaEscura : cores.primaria,
              },
            ];
          }}
          onPress={() => void imprimir()}
          accessibilityRole="button"
        >
          <Text style={[styles.btnPrimarioTxt, { color: cores.textoSobrePrimaria }]}>
            Imprimir / Salvar PDF
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flexShrink: 1,
    maxHeight: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: ESPACAMENTO.lg,
    paddingTop: ESPACAMENTO.xs,
    paddingBottom: ESPACAMENTO.md,
    borderBottomWidth: 1,
  },
  titulo: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
  subtitulo: {
    fontSize: 13,
    lineHeight: 18,
  },
  btnFechar: {
    width: 38,
    height: 38,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    padding: ESPACAMENTO.lg,
    gap: 14,
    paddingBottom: 20,
  },
  bloco: {
    gap: 6,
  },
  secaoLabel: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  mesSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 6,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  mesSeta: {
    width: 38,
    height: 38,
    borderRadius: RAIO.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mesTexto: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
  previewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  previewCard: {
    flexBasis: '48%',
    flexGrow: 1,
    padding: 12,
    borderRadius: RAIO.lg,
    borderWidth: 1,
    gap: 2,
  },
  previewLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  previewValor: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  previewSub: {
    fontSize: 11,
  },
  filtrosCard: {
    padding: 12,
    borderRadius: RAIO.lg,
    borderWidth: 1,
    gap: 12,
  },
  filtrosTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  filtrosTitulo: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
  limparTxt: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  filtroGrupo: {
    gap: 6,
  },
  filtroLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTxt: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: ESPACAMENTO.md,
    paddingHorizontal: ESPACAMENTO.lg,
    borderTopWidth: 1,
  },
  btnSec: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecTxt: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  btnPrimario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: RAIO.md,
  },
  btnPrimarioTxt: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTES.sans,
  },
});
