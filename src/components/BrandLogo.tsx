/**
 * @file components/BrandLogo.tsx
 * @description Assinatura tipográfica centralizada LootLedger em duas cores (sem ícone/logo).
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FONTES } from '../constants';
import { useTheme } from '../store/useThemeStore';

interface Props {
  tamanho?: 'sm' | 'md' | 'lg';
  sobreAzul?: boolean;
}

export function BrandLogo({ tamanho = 'md', sobreAzul = false }: Props) {
  const { cores, isDark } = useTheme();

  const fontSize = tamanho === 'lg' ? 32 : tamanho === 'sm' ? 18 : 22;

  const corLoot = sobreAzul
    ? '#FFFFFF'
    : isDark
      ? cores.primariaClara
      : cores.primaria;

  const corLedger = sobreAzul
    ? '#93C5FD'
    : isDark
      ? '#FFFFFF'
      : cores.texto;

  return (
    <View style={styles.container}>
      <Text style={[styles.texto, { fontSize }, sobreAzul && styles.textoSobreAzul]}>
        <Text style={{ color: corLoot }}>Loot</Text>
        <Text style={{ color: corLedger }}>Ledger</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  texto: {
    fontWeight: '800',
    fontFamily: FONTES.sans,
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  textoSobreAzul: {
    textShadowColor: 'rgba(9, 27, 66, 0.42)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
});
