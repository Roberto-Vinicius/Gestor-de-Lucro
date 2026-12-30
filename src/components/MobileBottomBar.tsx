/**
 * @file components/MobileBottomBar.tsx
 * @description Barra inferior fixa exclusiva para mobile/tablet (< 1024px):
 * Início, Estoque, botão central azul [+] (Nova compra / Registrar venda), Histórico e Relatórios.
 */

import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ESPACAMENTO, FONTES, RAIO, SOMBRA_CARD } from '../constants';
import { useTheme } from '../store/useThemeStore';
import { AnimatedSheetModal } from './AnimatedSheetModal';

type RotaTab = '/' | '/estoque' | '/historico' | '/relatorios';

interface TabItem {
  rota: RotaTab;
  label: string;
  icone: React.ComponentProps<typeof Ionicons>['name'];
  iconeAtivo: React.ComponentProps<typeof Ionicons>['name'];
}

const TABS_ESQ: TabItem[] = [
  { rota: '/', label: 'Início', icone: 'grid-outline', iconeAtivo: 'grid' },
  { rota: '/estoque', label: 'Estoque', icone: 'cube-outline', iconeAtivo: 'cube' },
];

const TABS_DIR: TabItem[] = [
  { rota: '/historico', label: 'Histórico', icone: 'receipt-outline', iconeAtivo: 'receipt' },
  { rota: '/relatorios', label: 'Relatórios', icone: 'bar-chart-outline', iconeAtivo: 'bar-chart' },
];

function rotaEstaAtiva(pathname: string, rota: RotaTab): boolean {
  const limpo = pathname.replace(/\/+$/, '') || '/';
  if (rota === '/') return limpo === '/' || limpo === '/index';
  return limpo === rota || limpo.startsWith(`${rota}/`);
}

export function MobileBottomBar() {
  const { cores } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [menuAcaoAberto, setMenuAcaoAberto] = useState(false);

  // No desktop (sidebar permanente), não renderiza bottom bar
  const isDesktop = Platform.OS === 'web' && width >= 1024;
  if (isDesktop) return null;

  const emFormulario =
    pathname.includes('/compra/novo') || pathname.includes('/venda/nova');

  // Em formulários com botão sticky próprio, oculta a bottom bar para não competir com o teclado/Confirmar
  if (emFormulario) return null;

  const renderTab = (tab: TabItem) => {
    const ativo = rotaEstaAtiva(pathname, tab.rota);
    return (
      <Pressable
        key={tab.rota}
        style={({ pressed }) => [styles.tabBtn, pressed && styles.pressionado]}
        onPress={() => router.navigate(tab.rota as never)}
        accessibilityRole="tab"
        accessibilityState={{ selected: ativo }}
        accessibilityLabel={tab.label}
      >
        <Ionicons
          name={ativo ? tab.iconeAtivo : tab.icone}
          size={21}
          color={ativo ? cores.primaria : cores.textoSecundario}
        />
        <Text
          style={[
            styles.tabLabel,
            {
              color: ativo ? cores.primaria : cores.textoSecundario,
              fontWeight: ativo ? '700' : '500',
            },
          ]}
          numberOfLines={1}
        >
          {tab.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <>
      <View
        style={[
          styles.bar,
          SOMBRA_CARD,
          {
            backgroundColor: cores.fundoSecundario,
            borderTopColor: cores.borda,
            paddingBottom: Math.max(insets.bottom, 6),
          },
        ]}
      >
        {TABS_ESQ.map(renderTab)}

        <View style={styles.fabSlot}>
          <Pressable
            style={({ pressed }) => [
              styles.fabBtn,
              {
                backgroundColor: pressed ? cores.primariaEscura : cores.primaria,
              },
            ]}
            onPress={() => setMenuAcaoAberto(true)}
            accessibilityRole="button"
            accessibilityLabel="Nova ação rápida: compra ou venda"
          >
            <Ionicons name="add" size={26} color={cores.textoSobrePrimaria} />
          </Pressable>
        </View>

        {TABS_DIR.map(renderTab)}
      </View>

      {/* Sheet rápido do botão central [+] */}
      <AnimatedSheetModal
        visible={menuAcaoAberto}
        onClose={() => setMenuAcaoAberto(false)}
      >
        <View style={styles.sheet}>
          <Text style={[styles.sheetTitulo, { color: cores.texto }]}>Ação rápida</Text>

          <Pressable
            style={({ pressed }) => [
              styles.acaoCard,
              {
                backgroundColor: pressed ? cores.primariaSuave : cores.fundoCard,
                borderColor: cores.borda,
              },
            ]}
            onPress={() => {
              setMenuAcaoAberto(false);
              router.push('/(drawer)/compra/novo');
            }}
            accessibilityRole="button"
          >
            <View style={[styles.acaoIconBox, { backgroundColor: cores.primaria }]}>
              <Ionicons name="bag-add-outline" size={20} color={cores.textoSobrePrimaria} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.acaoTitulo, { color: cores.texto }]}>Nova compra</Text>
              <Text style={[styles.acaoSub, { color: cores.textoSecundario }]}>
                Adicionar item único ou desmembrar um lote
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={cores.textoSecundario} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.acaoCard,
              {
                backgroundColor: pressed ? cores.primariaSuave : cores.fundoCard,
                borderColor: cores.borda,
              },
            ]}
            onPress={() => {
              setMenuAcaoAberto(false);
              router.push('/(drawer)/venda/nova');
            }}
            accessibilityRole="button"
          >
            <View
              style={[
                styles.acaoIconBox,
                { backgroundColor: cores.primariaSuave, borderWidth: 1, borderColor: cores.primariaBorda },
              ]}
            >
              <Ionicons name="cash-outline" size={20} color={cores.primaria} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.acaoTitulo, { color: cores.texto }]}>Registrar venda</Text>
              <Text style={[styles.acaoSub, { color: cores.textoSecundario }]}>
                Vender item ou combo e gerar comprovante
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={cores.textoSecundario} />
          </Pressable>
        </View>
      </AnimatedSheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 6,
    paddingHorizontal: 4,
    minHeight: 62,
  },
  tabBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 2,
  },
  pressionado: {
    opacity: 0.72,
  },
  tabLabel: {
    fontSize: 11,
    fontFamily: FONTES.sans,
  },
  fabSlot: {
    width: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabBtn: {
    width: 48,
    height: 48,
    borderRadius: RAIO.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    padding: ESPACAMENTO.lg,
    paddingTop: ESPACAMENTO.sm,
    gap: 12,
  },
  sheetTitulo: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: FONTES.sans,
    marginBottom: 2,
  },
  acaoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RAIO.lg,
    borderWidth: 1,
    minHeight: 64,
  },
  acaoIconBox: {
    width: 40,
    height: 40,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acaoTitulo: {
    fontSize: 15,
    fontWeight: '600',
    fontFamily: FONTES.sans,
  },
  acaoSub: {
    fontSize: 12,
  },
});
