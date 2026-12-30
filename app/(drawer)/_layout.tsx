/**
 * @file app/(drawer)/_layout.tsx
 * @description App Shell lateral (Drawer) estilo suíço sólido, com troca de tema 44pt+ e rodapé fixo.
 */

import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from 'expo-router';
import {
  Drawer,
  DrawerContentScrollView,
  DrawerItemList,
  useDrawerStatus,
  type DrawerContentComponentProps,
} from 'expo-router/drawer';
import React from 'react';
import { Image, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ESPACAMENTO, RAIO, RECURSOS } from '../../src/constants';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useEstoqueStore } from '../../src/store/useEstoqueStore';
import {
  extrairOrigemEvento,
  useTheme,
  type ModoTema,
} from '../../src/store/useThemeStore';

const LOGO_ROLO = require('../../assets/logo-rolo.png');

const OPCOES_TEMA: {
  valor: ModoTema;
  label: string;
  icone: 'sunny-outline' | 'moon-outline' | 'contrast-outline';
}[] = [
  { valor: 'claro', label: 'Claro', icone: 'sunny-outline' },
  { valor: 'escuro', label: 'Escuro', icone: 'moon-outline' },
  { valor: 'sistema', label: 'Auto', icone: 'contrast-outline' },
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
      style={({ pressed }) => [
        styles.headerBtnMenu,
        {
          backgroundColor: pressed ? cores.fundoPressionado : 'transparent',
        },
      ]}
      onPress={abrirMenu}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Abrir menu de navegação"
    >
      <Ionicons name="menu" size={22} color={cores.texto} />
    </Pressable>
  );
}

function renderHeaderLeft() {
  return <BotaoMenuHeader />;
}

function BotaoTemaHeader() {
  const { cores, isDark, alternarTema } = useTheme();

  return (
    <Pressable
      style={({ pressed }) => [
        styles.headerBtnTema,
        {
          backgroundColor: pressed ? cores.fundoPressionado : cores.fundoSutil,
          borderColor: cores.borda,
        },
      ]}
      onPress={(e) => void alternarTema(extrairOrigemEvento(e))}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
    >
      <Ionicons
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

function CustomDrawerContent(props: DrawerContentComponentProps) {
  const { session, sair } = useAuthStore();
  const { online, pendentes } = useEstoqueStore();
  const { cores, modo, definirModo } = useTheme();

  return (
    <View style={[styles.drawerRoot, { backgroundColor: cores.fundoSecundario }]}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={styles.drawerScrollContent}
      >
        {/* Marca */}
        <View style={styles.drawerHeader}>
          <View style={[styles.logoBadge, { backgroundColor: cores.primaria }]}>
            <Image
              source={LOGO_ROLO}
              style={styles.logoImg}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
          </View>
          <View style={styles.marcaTextos}>
            <Text style={[styles.drawerHeaderTitulo, { color: cores.texto }]}>
              Lucrando
            </Text>
            <Text style={[styles.drawerHeaderSubtitulo, { color: cores.textoSecundario }]}>
              Compra, venda e lucro
            </Text>
          </View>
        </View>

        <View style={[styles.divisor, { backgroundColor: cores.divisor }]} />

        <View style={styles.menuLista}>
          <DrawerItemList {...props} />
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
          {OPCOES_TEMA.map((op) => {
            const ativo = modo === op.valor;
            return (
              <Pressable
                key={op.valor}
                style={[
                  styles.temaOpcao,
                  ativo && { backgroundColor: cores.primaria },
                ]}
                onPress={(e) => void definirModo(op.valor, extrairOrigemEvento(e))}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
                accessibilityLabel={`Tema ${op.label}`}
              >
                <Ionicons
                  name={op.icone}
                  size={14}
                  color={ativo ? cores.textoSobrePrimaria : cores.textoSecundario}
                />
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

        <View style={styles.contaRow}>
          <View style={styles.contaInfo}>
            <View style={styles.statusLinha}>
              <View
                style={[
                  styles.statusPonto,
                  { backgroundColor: online ? cores.sucesso : cores.aviso },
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
            style={({ pressed }) => [
              styles.btnSair,
              {
                backgroundColor: pressed ? cores.erroBorda : cores.erroSuave,
                borderColor: cores.erroBorda,
              },
            ]}
            onPress={sair}
            accessibilityRole="button"
            accessibilityLabel="Sair da conta"
          >
            <Ionicons name="log-out-outline" size={16} color={cores.erro} />
            <Text style={[styles.sairTexto, { color: cores.erro }]}>Sair</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function DrawerLayout() {
  const { cores } = useTheme();

  return (
    <Drawer
      drawerContent={renderDrawerContent}
      screenOptions={{
        drawerType: Platform.OS === 'web' ? 'front' : 'slide',
        overlayColor: cores.overlay,
        swipeEnabled: Platform.OS !== 'web',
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
        headerLeft: renderHeaderLeft,
        headerRight: renderHeaderRight,
        drawerStyle: {
          backgroundColor: cores.fundoSecundario,
          borderRightWidth: 1,
          borderRightColor: cores.borda,
          width: 280,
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
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="grid-outline"
              size={size - 3}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Lucrando',
        }}
      />

      <Drawer.Screen
        name="compra/novo"
        options={{
          title: 'Nova Compra',
          drawerLabel: 'Nova Compra',
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="bag-add-outline"
              size={size - 3}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Nova Compra',
        }}
      />

      <Drawer.Screen
        name="venda/nova"
        options={{
          title: 'Nova Venda',
          drawerLabel: 'Nova Venda',
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="cash-outline"
              size={size - 3}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Nova Venda',
        }}
      />

      <Drawer.Screen
        name="historico/index"
        options={{
          title: 'Histórico',
          drawerLabel: 'Histórico',
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="receipt-outline"
              size={size - 3}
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
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="bar-chart-outline"
              size={size - 3}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Relatórios',
        }}
      />

      <Drawer.Screen
        name="assistente"
        options={{
          title: 'Assistente Muse',
          drawerLabel: 'Assistente Muse',
          drawerItemStyle: RECURSOS.assistenteIA
            ? {
                borderRadius: RAIO.md,
                marginHorizontal: ESPACAMENTO.sm,
                marginVertical: 2,
              }
            : { display: 'none' },
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="hardware-chip-outline"
              size={size - 3}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Assistente Muse',
        }}
      />

      <Drawer.Screen
        name="configuracoes"
        options={{
          title: 'Configurações',
          drawerLabel: 'Configurações',
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="settings-outline"
              size={size - 3}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
          headerTitle: 'Configurações',
        }}
      />
    </Drawer>
  );
}

const styles = StyleSheet.create({
  drawerRoot: {
    flex: 1,
  },
  drawerScrollContent: {
    paddingTop: ESPACAMENTO.xl,
    paddingBottom: ESPACAMENTO.md,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: ESPACAMENTO.lg,
    paddingBottom: ESPACAMENTO.md,
    gap: 12,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: {
    width: 24,
    height: 24,
  },
  marcaTextos: {
    flex: 1,
    gap: 1,
  },
  drawerHeaderTitulo: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  drawerHeaderSubtitulo: {
    fontSize: 12,
    fontWeight: '500',
  },
  divisor: {
    height: 1,
    marginHorizontal: ESPACAMENTO.md,
    marginBottom: ESPACAMENTO.sm,
  },
  menuLista: {
    gap: 2,
  },
  drawerRodape: {
    borderTopWidth: 1,
    padding: ESPACAMENTO.md,
    gap: 14,
  },
  temaSwitch: {
    flexDirection: 'row',
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 3,
    gap: 3,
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
