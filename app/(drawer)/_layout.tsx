/**
 * @file app/(drawer)/_layout.tsx
 * @description App Shell lateral (Drawer) estilo suíço sólido, com troca de tema 44pt+ e rodapé fixo.
 */

import { AppIcon } from '../../src/components/AppIcon';
import { useNavigation } from 'expo-router';
import {
  Drawer,
  DrawerContentScrollView,
  useDrawerStatus,
  type DrawerContentComponentProps,
} from 'expo-router/drawer';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { BrandLogo } from '../../src/components/BrandLogo';
import { MobileBottomBar } from '../../src/components/MobileBottomBar';
import { ESPACAMENTO, estaInteragindo, FONTES, RAIO, RECURSOS } from '../../src/constants';
import { useIsDesktop } from '../../src/hooks/useIsDesktop';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useEstoqueStore } from '../../src/store/useEstoqueStore';
import {
  extrairOrigemEvento,
  useTheme,
  type ModoTema,
} from '../../src/store/useThemeStore';
import { itemEmEstoque } from '../../src/utils/lote';

const OPCOES_TEMA: {
  valor: ModoTema;
  label: string;
}[] = [
  { valor: 'claro', label: 'Claro' },
  { valor: 'escuro', label: 'Escuro' },
  { valor: 'sistema', label: 'Auto' },
];

function BotaoMenuHeader() {
  const { cores } = useTheme();
  const navigation = useNavigation();
  const drawerStatus = useDrawerStatus();

  const abrirMenu = () => {
    Keyboard.dismiss();
    if (drawerStatus === 'open') {
      navigation.dispatch({ type: 'CLOSE_DRAWER' });
      requestAnimationFrame(() => {
        navigation.dispatch({ type: 'OPEN_DRAWER' });
      });
      return;
    }
    navigation.dispatch({ type: 'OPEN_DRAWER' });
  };

  return (
    <Pressable
      style={(state) => {
        const { ativo } = estaInteragindo(state);
        return [
          styles.headerBtnMenu,
          {
            backgroundColor: ativo ? cores.fundoPressionado : 'transparent',
          },
        ];
      }}
      onPress={abrirMenu}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Abrir menu de navegação"
    >
      <AppIcon name="menu" size={22} color={cores.texto} />
    </Pressable>
  );
}

function renderHeaderLeft() {
  return <BotaoMenuHeader />;
}

function renderEmptyHeaderLeft() {
  return null;
}

function BotaoTemaHeader() {
  const { cores, isDark, alternarTema } = useTheme();

  return (
    <Pressable
      style={(state) => {
        const { ativo } = estaInteragindo(state);
        return [
          styles.headerBtnTema,
          {
            backgroundColor: ativo ? cores.fundoPressionado : cores.fundoSutil,
            borderColor: ativo ? cores.bordaForte : cores.borda,
          },
        ];
      }}
      onPress={(e) => void alternarTema(extrairOrigemEvento(e))}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
    >
      <AppIcon
        name={isDark ? 'sunny-outline' : 'moon-outline'}
        size={18}
        color={cores.primaria}
      />
    </Pressable>
  );
}

function renderHeaderRight() {
  return <BotaoTemaHeader />;
}

function renderDrawerContent(props: DrawerContentComponentProps) {
  return <CustomDrawerContent {...props} />;
}

const MENU_ITEM_ALTURA = 42;
const MENU_ITEM_GAP = 3;
const MENU_ITEM_PASSO = MENU_ITEM_ALTURA + MENU_ITEM_GAP;
const CURVA_DESLIZE = Easing.bezier(0.22, 1, 0.36, 1);

function CustomDrawerContent(props: DrawerContentComponentProps) {
  const { session, sair } = useAuthStore();
  const { compras, online, pendentes } = useEstoqueStore();
  const { cores, modo, definirModo } = useTheme();
  const isDesktop = useIsDesktop();
  const reduzirMovimento = useReducedMotion();

  const qtdEmEstoque = useMemo(() => compras.filter(itemEmEstoque).length, [compras]);

  const rotasVisiveis = useMemo(
    () =>
      props.state.routes
        .map((route, originalIndex) => ({ route, originalIndex }))
        .filter(({ route }) => !(route.name === 'assistente' && !RECURSOS.assistenteIA)),
    [props.state.routes]
  );

  const indiceMenuAtivo = Math.max(
    0,
    rotasVisiveis.findIndex(({ originalIndex }) => originalIndex === props.state.index)
  );

  // Indicador deslizante vertical do menu lateral
  const menuY = useSharedValue(indiceMenuAtivo * MENU_ITEM_PASSO);
  const menuMontadoRef = useRef(false);

  useEffect(() => {
    const alvoY = indiceMenuAtivo * MENU_ITEM_PASSO;
    if (!menuMontadoRef.current || reduzirMovimento) {
      menuMontadoRef.current = true;
      menuY.value = alvoY;
      return;
    }
    menuY.value = withTiming(alvoY, { duration: 240, easing: CURVA_DESLIZE });
  }, [indiceMenuAtivo, reduzirMovimento, menuY]);

  const estiloIndicadorMenu = useAnimatedStyle(() => ({
    transform: [{ translateY: menuY.value }],
  }));

  // Pílula deslizante horizontal do seletor de tema (Claro / Escuro / Auto)
  const [larguraTemaInner, setLarguraTemaInner] = useState(0);
  const idxTema = Math.max(
    0,
    OPCOES_TEMA.findIndex((op) => op.valor === modo)
  );
  const larguraPilulaTema = larguraTemaInner > 0 ? (larguraTemaInner - 6) / OPCOES_TEMA.length : 0;
  const temaX = useSharedValue(0);
  const temaMontadoRef = useRef(false);

  useEffect(() => {
    if (larguraPilulaTema <= 0) return;
    const alvoX = idxTema * (larguraPilulaTema + 3);
    if (!temaMontadoRef.current || reduzirMovimento) {
      temaMontadoRef.current = true;
      temaX.value = alvoX;
      return;
    }
    temaX.value = withTiming(alvoX, { duration: 260, easing: CURVA_DESLIZE });
  }, [idxTema, larguraPilulaTema, reduzirMovimento, temaX]);

  const estiloPilulaTema = useAnimatedStyle(() => ({
    transform: [{ translateX: temaX.value }],
  }));

  return (
    <View style={[styles.drawerRoot, { backgroundColor: cores.fundoSecundario }]}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={styles.drawerScrollContent}
      >
        {/* Nome LootLedger centralizado */}
        <View style={styles.drawerHeader}>
          <BrandLogo tamanho="md" />
        </View>

        <View style={[styles.divisor, { backgroundColor: cores.divisor }]} />

        <View style={styles.menuLista}>
          <Animated.View
            style={[
              styles.menuIndicadorAtivo,
              {
                backgroundColor: cores.primariaSuave,
                borderColor: cores.primariaBorda,
                pointerEvents: 'none',
              },
              estiloIndicadorMenu,
            ]}
          >
            <View
              style={[
                styles.menuIndicadorBarra,
                { backgroundColor: cores.primaria },
              ]}
            />
          </Animated.View>

          {rotasVisiveis.map(({ route, originalIndex }) => {
            const descriptor = props.descriptors[route.key];
            const options = descriptor?.options ?? {};
            const focado = props.state.index === originalIndex;
            const label =
              typeof options.drawerLabel === 'string'
                ? options.drawerLabel
                : options.title ?? route.name;
            const corItem = focado ? cores.primariaTexto : cores.textoSecundario;
            const mostrarContagem = route.name === 'estoque' && qtdEmEstoque > 0;

            return (
              <Pressable
                key={route.key}
                style={(state) => {
                  const { ativo } = estaInteragindo(state);
                  return [
                    styles.menuItemBtn,
                    ativo && !focado && { backgroundColor: cores.fundoSutil },
                  ];
                }}
                onPress={() => {
                  Keyboard.dismiss();
                  if (!focado) {
                    props.navigation.navigate(route.name as never);
                  }
                  props.navigation.closeDrawer();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: focado }}
              >
                {options.drawerIcon?.({
                  focused: focado,
                  color: corItem,
                  size: 18,
                })}
                <Text
                  style={[
                    styles.menuItemTexto,
                    isDesktop && styles.menuItemTextoDesktop,
                    { color: corItem, fontWeight: focado ? '600' : '500' },
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
                {mostrarContagem && (
                  <View
                    style={[
                      styles.menuContagemPill,
                      {
                        backgroundColor: focado ? cores.primaria : cores.fundoSutil,
                        borderColor: focado ? cores.primaria : cores.borda,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.menuContagemTxt,
                        { color: focado ? cores.textoSobrePrimaria : cores.textoSecundario },
                      ]}
                    >
                      {qtdEmEstoque}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </DrawerContentScrollView>

      {/* Rodapé sólido */}
      <View
        style={[
          styles.drawerRodape,
          { borderTopColor: cores.divisor, backgroundColor: cores.fundoSecundario },
        ]}
      >
        <View
          style={[
            styles.temaSwitch,
            { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
          ]}
        >
          <View
            style={styles.temaSwitchInner}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0 && Math.abs(w - larguraTemaInner) > 0.5) {
                setLarguraTemaInner(w);
              }
            }}
          >
            {larguraPilulaTema > 0 && (
              <Animated.View
                style={[
                  styles.temaPilulaAtiva,
                  {
                    width: larguraPilulaTema,
                    backgroundColor: cores.primaria,
                    pointerEvents: 'none',
                  },
                  estiloPilulaTema,
                ]}
              />
            )}

            {OPCOES_TEMA.map((op) => {
              const ativo = modo === op.valor;
              return (
                <Pressable
                  key={op.valor}
                  style={(state) => {
                    const { hovered } = estaInteragindo(state);
                    return [
                      styles.temaOpcao,
                      larguraPilulaTema === 0 && ativo && { backgroundColor: cores.primaria },
                      !ativo && hovered && { backgroundColor: cores.fundoPressionado },
                    ];
                  }}
                  onPress={(e) => void definirModo(op.valor, extrairOrigemEvento(e))}
                  accessibilityRole="button"
                  accessibilityState={{ selected: ativo }}
                  accessibilityLabel={`Tema ${op.label}`}
                >
                  <Text
                    style={[
                      styles.temaOpcaoTexto,
                      { color: ativo ? cores.textoSobrePrimaria : cores.textoSecundario },
                    ]}
                  >
                    {op.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.contaRow}>
          <View style={styles.contaInfo}>
            <View style={styles.statusLinha}>
              <View
                style={[
                  styles.statusPonto,
                  { backgroundColor: online ? cores.primaria : cores.aviso },
                ]}
              />
              <Text style={[styles.statusTexto, { color: cores.textoSecundario }]}>
                {online
                  ? pendentes > 0
                    ? `${pendentes} pendente(s)`
                    : 'Sincronizado'
                  : 'Offline'}
              </Text>
            </View>
            <Text
              style={[styles.emailTexto, { color: cores.textoTerciario }]}
              numberOfLines={1}
            >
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
            onPress={sair}
            accessibilityRole="button"
            accessibilityLabel="Sair da conta"
          >
            <Text style={[styles.sairTexto, { color: cores.erro }]}>Sair</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function DrawerLayout() {
  const { cores } = useTheme();
  const isDesktop = useIsDesktop();

  return (
    <View style={{ flex: 1 }}>
      <Drawer
        drawerContent={renderDrawerContent}
      screenOptions={{
        headerShown: !isDesktop,
        drawerType: isDesktop ? 'permanent' : Platform.OS === 'web' ? 'front' : 'slide',
        overlayColor: cores.overlay,
        swipeEnabled: !isDesktop && Platform.OS !== 'web',
        swipeEdgeWidth: 20,
        keyboardDismissMode: 'on-drag',
        sceneStyle: {
          backgroundColor: cores.fundo,
        },
        headerStyle: {
          backgroundColor: cores.fundoSecundario,
          borderBottomWidth: 1,
          borderBottomColor: cores.borda,
        },
        headerTintColor: cores.texto,
        headerTitleStyle: { fontWeight: '700', fontSize: 16, letterSpacing: -0.2 },
        headerShadowVisible: false,
        headerLeft: isDesktop ? renderEmptyHeaderLeft : renderHeaderLeft,
        headerRight: renderHeaderRight,
        drawerStyle: {
          backgroundColor: cores.fundoSecundario,
          borderRightWidth: 1,
          borderRightColor: cores.borda,
          width: isDesktop ? 248 : 272,
        },
        drawerActiveTintColor: cores.primariaTexto,
        drawerInactiveTintColor: cores.textoSecundario,
        drawerActiveBackgroundColor: cores.primariaSuave,
        drawerItemStyle: {
          borderRadius: RAIO.md,
          marginHorizontal: ESPACAMENTO.sm,
          marginVertical: 2,
        },
        drawerLabelStyle: {
          fontSize: 14,
          fontWeight: '600',
          marginLeft: -4,
        },
      }}
    >
      <Drawer.Screen
        name="index"
        options={{
          title: 'Início',
          drawerLabel: 'Início',
          drawerIcon: ({ color }) => (
            <AppIcon
              name="grid-outline"
              size={20}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: () => <BrandLogo tamanho="sm" />,
        }}
      />

      <Drawer.Screen
        name="estoque"
        options={{
          title: 'Estoque',
          drawerLabel: 'Estoque',
          drawerIcon: ({ color }) => (
            <AppIcon
              name="cube-outline"
              size={20}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Estoque',
        }}
      />

      <Drawer.Screen
        name="compra/novo"
        options={{
          title: 'Nova compra',
          drawerLabel: 'Nova compra',
          drawerIcon: ({ color }) => (
            <AppIcon
              name="bag-add-outline"
              size={20}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Nova compra',
        }}
      />

      <Drawer.Screen
        name="venda/nova"
        options={{
          title: 'Registrar venda',
          drawerLabel: 'Registrar venda',
          drawerIcon: ({ color }) => (
            <AppIcon
              name="cash-outline"
              size={20}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Registrar venda',
        }}
      />

      <Drawer.Screen
        name="historico/index"
        options={{
          title: 'Histórico',
          drawerLabel: 'Histórico',
          drawerIcon: ({ color }) => (
            <AppIcon
              name="receipt-outline"
              size={20}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Histórico',
        }}
      />

      <Drawer.Screen
        name="relatorios/index"
        options={{
          title: 'Relatórios',
          drawerLabel: 'Relatórios',
          drawerIcon: ({ color }) => (
            <AppIcon
              name="bar-chart-outline"
              size={20}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Relatórios',
        }}
      />

      <Drawer.Screen
        name="assistente"
        options={{
          title: 'Assistente',
          drawerLabel: 'Assistente',
          drawerItemStyle: RECURSOS.assistenteIA
            ? {
                borderRadius: RAIO.md,
                marginHorizontal: ESPACAMENTO.sm,
                marginVertical: 2,
              }
            : { display: 'none' },
          drawerIcon: ({ color }) => (
            <AppIcon
              name="hardware-chip-outline"
              size={20}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Assistente',
        }}
      />

      <Drawer.Screen
        name="configuracoes"
        options={{
          title: 'Ajustes',
          drawerLabel: 'Ajustes',
          drawerIcon: ({ color }) => (
            <AppIcon
              name="settings-outline"
              size={20}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Ajustes',
        }}
      />
      </Drawer>
      <MobileBottomBar />
    </View>
  );
}

const styles = StyleSheet.create({
  drawerRoot: {
    flex: 1,
  },
  drawerScrollContent: {
    paddingTop: ESPACAMENTO.lg,
    paddingBottom: ESPACAMENTO.md,
  },
  drawerHeader: {
    paddingHorizontal: ESPACAMENTO.md,
    paddingBottom: ESPACAMENTO.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divisor: {
    height: 1,
    marginHorizontal: ESPACAMENTO.md,
    marginBottom: ESPACAMENTO.md,
  },
  menuLista: {
    position: 'relative',
    gap: MENU_ITEM_GAP,
    paddingHorizontal: 10,
  },
  menuIndicadorAtivo: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: MENU_ITEM_ALTURA,
    borderRadius: RAIO.md,
    borderWidth: 1,
    justifyContent: 'center',
  },
  menuIndicadorBarra: {
    width: 3,
    height: 20,
    borderRadius: RAIO.full,
    marginLeft: 3,
  },
  menuItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    height: MENU_ITEM_ALTURA,
    paddingHorizontal: 12,
    borderRadius: RAIO.md,
  },
  menuItemTexto: {
    flex: 1,
    fontSize: 14,
    letterSpacing: -0.1,
  },
  menuItemTextoDesktop: {
    fontSize: 14,
  },
  menuContagemPill: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: RAIO.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuContagemTxt: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  drawerRodape: {
    borderTopWidth: 1,
    padding: ESPACAMENTO.md,
    gap: 14,
  },
  temaSwitch: {
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 3,
  },
  temaSwitchInner: {
    position: 'relative',
    flexDirection: 'row',
    gap: 3,
  },
  temaPilulaAtiva: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: RAIO.sm,
  },
  temaOpcao: {
    flex: 1,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: RAIO.sm,
  },
  temaOpcaoTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  contaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ESPACAMENTO.sm,
  },
  contaInfo: {
    flex: 1,
    gap: 2,
  },
  statusLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusPonto: {
    width: 7,
    height: 7,
    borderRadius: RAIO.full,
  },
  statusTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  emailTexto: {
    fontSize: 12,
  },
  btnSair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: RAIO.sm,
    borderWidth: 1,
  },
  sairTexto: {
    fontSize: 13,
    fontWeight: '700',
  },
  headerBtnMenu: {
    width: 40,
    height: 40,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: ESPACAMENTO.sm,
  },
  headerBtnTema: {
    width: 40,
    height: 40,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: ESPACAMENTO.md,
  },
});
