/**
 * @file components/CardResumo.tsx
 * @description Card estatístico unslop: apenas rótulo, número tabular em Geist Mono e legenda.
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

export function CardResumo({ titulo, valor, subtitulo, corDestaque }: Props) {
  const { cores, isDark } = useTheme();

  return (
    <View
      {...WEB_CARD_PROPS}
      style={[
        styles.card,
        !isDark && SOMBRA_CARD,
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
        style={[styles.valor, { color: corDestaque ?? cores.texto }]}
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
    padding: 20,
    borderWidth: 1,
    gap: 8,
    minWidth: 148,
  },
  titulo: {
    fontSize: 13,
    fontWeight: '400',
  },
  valor: {
    fontSize: 24,
    fontWeight: '500',
    fontFamily: FONTES.mono,
    fontVariant: ['tabular-nums'],
  },
  subtitulo: {
    fontSize: 12,
    fontWeight: '400',
    fontFamily: FONTES.mono,
  },
});
