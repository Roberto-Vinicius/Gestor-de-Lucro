/**
 * @file app/(drawer)/relatorios/index.tsx
 * @description Relatórios: lucro por mês, melhores vendas e exportação CSV.
 */

import React, { useMemo } from 'react';
import { Platform, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatarMoeda } from '../../../src/components/CardCompra';
import { CORES, ESPACAMENTO, RAIO } from '../../../src/constants';
import { useEstoqueStore } from '../../../src/store/useEstoqueStore';
import { useUIStore } from '../../../src/store/useUIStore';
import { gerarCsv, lucroPorMes, topProdutos } from '../../../src/utils/relatorios';

export default function RelatoriosScreen() {
  const { compras, vendas } = useEstoqueStore();
  const { mostrarSnackbar } = useUIStore();

  const meses = useMemo(() => lucroPorMes(vendas, 6), [vendas]);
  const ranking = useMemo(() => topProdutos(compras, vendas, 5), [compras, vendas]);
  const maxAbs = Math.max(1, ...meses.map((m) => Math.abs(m.lucro)));
  const totalPeriodo = meses.reduce((a, m) => a + m.lucro, 0);

  const exportar = async () => {
    const csv = gerarCsv(compras, vendas);
    try {
      if (Platform.OS === 'web') {
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `gestor-lucro-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ title: 'Gestor de Lucro (CSV)', message: csv });
      }
    } catch {
      mostrarSnackbar('Não foi possível exportar.', 'erro');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.secao}>Lucro dos últimos 6 meses</Text>
        <Text style={styles.total}>Total: {formatarMoeda(totalPeriodo)}</Text>

        <View style={styles.grafico}>
          {meses.map((m) => (
            <View key={m.chave} style={styles.coluna}>
              <Text style={styles.valorBarra}>{m.lucro === 0 ? '' : Math.round(m.lucro)}</Text>
              <View
                style={[
                  styles.barra,
                  {
                    height: Math.max(4, (Math.abs(m.lucro) / maxAbs) * 120),
                    backgroundColor: m.lucro < 0 ? CORES.erro : CORES.sucesso,
                  },
                ]}
              />
              <Text style={styles.labelBarra}>{m.label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.secao}>Melhores vendas</Text>
        {ranking.length === 0 ? (
          <Text style={styles.vazio}>Nenhuma venda registrada ainda.</Text>
        ) : (
          ranking.map((r, i) => (
            <View key={i} style={styles.linha}>
              <Text style={styles.posicao}>{i + 1}º</Text>
              <Text style={styles.nome} numberOfLines={1}>
                {r.nome}
              </Text>
              <Text style={[styles.lucro, r.lucro < 0 && { color: CORES.erro }]}>
                {formatarMoeda(r.lucro)} ({r.margem.toFixed(1)}%)
              </Text>
            </View>
          ))
        )}

        <TouchableOpacity
          style={styles.btn}
          onPress={exportar}
          accessibilityRole="button"
          accessibilityLabel="Exportar dados em CSV"
        >
          <Text style={styles.btnTexto}>⬇ Exportar CSV</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: CORES.fundo },
  content: { padding: ESPACAMENTO.lg, gap: ESPACAMENTO.md },
  secao: { color: CORES.texto, fontSize: 18, fontWeight: '700' },
  total: { color: CORES.textoSecundario, fontSize: 14 },
  grafico: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    backgroundColor: CORES.fundoCard,
    borderRadius: RAIO.md,
    borderWidth: 1,
    borderColor: CORES.borda,
    padding: ESPACAMENTO.md,
    minHeight: 190,
  },
  coluna: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  barra: { width: 22, borderRadius: 4 },
  valorBarra: { color: CORES.textoSecundario, fontSize: 10 },
  labelBarra: { color: CORES.textoSecundario, fontSize: 11 },
  vazio: { color: CORES.textoSecundario },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACAMENTO.sm,
    backgroundColor: CORES.fundoCard,
    borderRadius: RAIO.sm,
    padding: ESPACAMENTO.md,
    borderWidth: 1,
    borderColor: CORES.borda,
  },
  posicao: { color: CORES.primaryLight, fontWeight: '800', width: 28 },
  nome: { color: CORES.texto, flex: 1, fontWeight: '600' },
  lucro: { color: CORES.sucesso, fontWeight: '700', fontSize: 13 },
  btn: {
    backgroundColor: CORES.primaria,
    borderRadius: RAIO.md,
    padding: ESPACAMENTO.md,
    alignItems: 'center',
    marginTop: ESPACAMENTO.md,
  },
  btnTexto: { color: CORES.texto, fontWeight: '700', fontSize: 16 },
});
