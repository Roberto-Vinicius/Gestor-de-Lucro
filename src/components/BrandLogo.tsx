/**
 * @file components/BrandLogo.tsx
 * @description Assinatura oficial LootLedger: "Loot" em azul principal (#2563EB) + "Ledger"
 * em azul escuro (#1E40AF) no modo claro ou branco (#FFFFFF) no modo escuro, fonte Sora Bold.
 */

import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { FONTES, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';

const LOGO_ICONE = require('../../assets/logo-lootledger.png');

interface Props {
  tamanho?: 'sm' | 'md' | 'lg';
  mostrarIcone?: boolean;
  sobreAzul?: boolean;
}

export function BrandLogo({
  tamanho = 'md',
  mostrarIcone = true,
  sobreAzul = false,
}: Props) {
  const { cores, isDark } = useTheme();

  const fontSize = tamanho === 'lg' ? 24 : tamanho === 'sm' ? 16 : 18;
  const boxSize = tamanho === 'lg' ? 48 : tamanho === 'sm' ? 30 : 38;
  const imgSize = tamanho === 'lg' ? 32 : tamanho === 'sm' ? 20 : 25;

  const corLoot = sobreAzul ? '#FFFFFF' : cores.primaria;
  const corLedger = sobreAzul
    ? 'rgba(255, 255, 255, 0.92)'
    : isDark
      ? '#FFFFFF'
      : cores.primariaEscura;

  return (
    <View style={styles.row}>
      {mostrarIcone && (
        <View
          style={[
            styles.iconBox,
            {
              width: boxSize,
              height: boxSize,
              backgroundColor: sobreAzul ? 'rgba(255, 255, 255, 0.20)' : cores.primaria,
              borderWidth: sobreAzul ? 1 : 0,
              borderColor: sobreAzul ? 'rgba(255, 255, 255, 0.36)' : 'transparent',
            },
          ]}
        >
          <Image
            source={LOGO_ICONE}
            style={{ width: imgSize, height: imgSize }}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        </View>
      )}
      <Text style={[styles.texto, { fontSize }, sobreAzul && styles.textoSobreAzul]}>
        <Text style={{ color: corLoot }}>Loot</Text>
        <Text style={{ color: corLedger, fontWeight: sobreAzul ? '600' : '700' }}>Ledger</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texto: {
    fontWeight: '700',
    fontFamily: FONTES.sans,
    letterSpacing: -0.4,
  },
  textoSobreAzul: {
    textShadowColor: 'rgba(9, 27, 66, 0.42)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
});
