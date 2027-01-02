/**
 * @file components/BrandLogo.tsx
 * @description Wordmark tipográfico plano LootLedger em Geist (sem gradiente, brilho ou sombra).
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FONTES } from '../constants';
import { useTheme } from '../store/useThemeStore';

interface Props {
  tamanho?: 'sm' | 'md' | 'lg';
  sobreAzul?: boolean;
}

export function BrandLogo({ tamanho = 'md' }: Props) {
  const { cores } = useTheme();
  const fontSize = tamanho === 'lg' ? 28 : tamanho === 'sm' ? 16 : 18;
  const letterSpacing = tamanho === 'lg' ? -0.4 : 0;

  return (
    <View style={styles.container}>
      <Text style={[styles.texto, { fontSize, letterSpacing }]}>
        <Text style={{ color: cores.texto }}>Loot</Text>
        <Text style={{ color: cores.primaria }}>Ledger</Text>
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
    fontWeight: '600',
    fontFamily: FONTES.sans,
    textAlign: 'center',
  },
});
