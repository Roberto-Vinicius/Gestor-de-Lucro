/**
 * @file components/CardResumo.tsx
 * @description Bloco de KPI sólido estilo suíço, tipografia tabular limpa sem ícones decorativos.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FONTES, RAIO, SOMBRA_CARD, WEB_CARD_PROPS } from '../constants';
import { useTheme } from '../store/useThemeStore';
import type { NomeIcone } from './AppIcon';

interface Props {
  titulo: string;
  valor: string;
  subtitulo?: string;
  icone?: NomeIcone;
  corDestaque?: string;
}

export function CardResumo({ titulo, valor, subtitulo }: Props) {
  const { cores } = useTheme();

  return (
    <View
      {...WEB_CARD_PROPS}
      style={[
        styles.card,
        SOMBRA_CARD,
        {
          backgroundColor: cores.fundoCard,
          borderColor: cores.borda,
        },
      ]}
    >
      <Text style={[styles.titulo, { color: cores.textoSecundario }]} numberOfLines={1}>
        {titulo}
      </Text>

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
    padding: 18,
    borderWidth: 1,
    gap: 8,
    minWidth: 150,
  },
  titulo: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
  valor: {
    fontSize: 22,
    fontWeight: '700',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  subtitulo: {
    fontSize: 12,
    fontWeight: '500',
  },
});
