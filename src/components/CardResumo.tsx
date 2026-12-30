/**
 * @file components/CardResumo.tsx
 * @description Bloco de KPI sólido estilo suíço, sem sombras ou efeitos translúcidos.
 */

import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ESPACAMENTO, FONTES, RAIO, SOMBRA_CARD } from '../constants';
import { useTheme } from '../store/useThemeStore';

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

interface Props {
  titulo: string;
  valor: string;
  subtitulo?: string;
  icone: NomeIcone;
  corDestaque?: string;
}

export function CardResumo({ titulo, valor, subtitulo, icone, corDestaque }: Props) {
  const { cores } = useTheme();
  const cor = corDestaque ?? cores.primaria;

  return (
    <View
      style={[
        styles.card,
        SOMBRA_CARD,
        {
          backgroundColor: cores.fundoCard,
          borderColor: cores.borda,
        },
      ]}
    >
      <View style={styles.topo}>
        <Text style={[styles.titulo, { color: cores.textoSecundario }]} numberOfLines={1}>
          {titulo}
        </Text>
        <Ionicons name={icone} size={20} color={cor} />
      </View>

      <Text
        style={[styles.valor, { color: cores.texto }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {valor}
      </Text>

      {subtitulo ? (
        <Text style={[styles.subtitulo, { color: cores.textoTerciario }]} numberOfLines={1}>
          {subtitulo}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: RAIO.lg,
    padding: ESPACAMENTO.md,
    borderWidth: 1,
    gap: 6,
    minWidth: 140,
  },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titulo: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  valor: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  subtitulo: {
    fontSize: 12,
  },
});
