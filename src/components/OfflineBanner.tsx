/**
 * @file components/OfflineBanner.tsx
 * @description Banner sólido (sem transparência) que indica modo offline ou pendências de sincronização.
 */

import { AppIcon } from './AppIcon';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ESPACAMENTO, estaInteragindo, LARGURA_MAXIMA, RAIO } from '../constants';
import { useEstoqueStore } from '../store/useEstoqueStore';
import { useTheme } from '../store/useThemeStore';

export function OfflineBanner() {
  const { online, pendentes, sincronizando, sincronizar } = useEstoqueStore();
  const { cores } = useTheme();

  if (online && pendentes === 0 && !sincronizando) {
    return null;
  }

  const ehOffline = !online;
  const corFundo = ehOffline ? cores.avisoSuave : cores.primariaSuave;
  const corBorda = ehOffline ? cores.avisoBorda : cores.primariaBorda;
  const corTexto = ehOffline ? cores.aviso : cores.primariaTexto;

  const mensagem = sincronizando
    ? 'Sincronizando alterações...'
    : ehOffline
      ? pendentes > 0
        ? `Sem conexão · ${pendentes} ${pendentes === 1 ? 'alteração salva' : 'alterações salvas'} no dispositivo`
        : 'Sem conexão · exibindo dados salvos localmente'
      : `${pendentes} ${pendentes === 1 ? 'alteração aguardando' : 'alterações aguardando'} envio`;

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.banner,
          {
            backgroundColor: corFundo,
            borderColor: corBorda,
          },
        ]}
      >
        <View style={styles.esquerda}>
          {sincronizando ? (
            <ActivityIndicator size="small" color={corTexto} />
          ) : (
            <AppIcon
              name={ehOffline ? 'cloud-offline-outline' : 'cloud-upload-outline'}
              size={18}
              color={corTexto}
            />
          )}
          <Text style={[styles.texto, { color: corTexto }]} numberOfLines={2}>
            {mensagem}
          </Text>
        </View>

        {online && pendentes > 0 && !sincronizando && (
          <Pressable
            style={(state) => {
              const { ativo } = estaInteragindo(state);
              return [
                styles.btn,
                { backgroundColor: ativo ? cores.acaoPrimariaHover : cores.acaoPrimaria },
              ];
            }}
            onPress={() => void sincronizar()}
            accessibilityRole="button"
            accessibilityLabel="Sincronizar alterações pendentes"
          >
            <Text style={[styles.btnTexto, { color: cores.textoSobreAcaoPrimaria }]}>
              Sincronizar
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.conteudo,
    alignSelf: 'center',
    paddingHorizontal: ESPACAMENTO.md,
    paddingTop: ESPACAMENTO.sm,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ESPACAMENTO.sm,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: ESPACAMENTO.md,
    paddingVertical: 10,
  },
  esquerda: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACAMENTO.sm,
  },
  texto: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  btn: {
    minHeight: 36,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: RAIO.sm,
  },
  btnTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
});
