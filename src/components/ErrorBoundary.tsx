/**
 * @file ErrorBoundary.tsx
 * @description Tela de fallback sólida com recarregamento automático (1x) quando um deploy
 * novo invalida chunks antigos no navegador.
 */

import React, { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ESPACAMENTO, estaInteragindo, LARGURA_MAXIMA, RAIO } from '../constants';
import { useTheme } from '../store/useThemeStore';
import { AppIcon } from './AppIcon';

const CHAVE_RELOAD_CHUNK = 'lootledger_chunk_reload_at';

function ehErroDeModuloDesatualizado(error: Error): boolean {
  const msg = `${error?.name ?? ''} ${error?.message ?? ''}`;
  return /Loading module .* failed|ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    msg
  );
}

function recarregarPaginaWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function TelaErro({ error, retry }: { error: Error; retry: () => void }) {
  const { cores } = useTheme();
  const erroChunk = ehErroDeModuloDesatualizado(error);

  useEffect(() => {
    if (!erroChunk || Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      const ultimo = Number(window.sessionStorage.getItem(CHAVE_RELOAD_CHUNK) ?? '0');
      const agora = Date.now();
      if (!Number.isFinite(ultimo) || agora - ultimo > 15000) {
        window.sessionStorage.setItem(CHAVE_RELOAD_CHUNK, String(agora));
        window.location.reload();
      }
    } catch {
      // Fallback manual pelo botão
    }
  }, [erroChunk]);

  const handleTentarNovamente = () => {
    if (erroChunk && recarregarPaginaWeb()) return;
    retry();
  };

  return (
    <View style={[styles.container, { backgroundColor: cores.fundo }]}>
      <View
        style={[
          styles.card,
          { backgroundColor: cores.fundoCard, borderColor: cores.borda },
        ]}
      >
        <View
          style={[
            styles.iconBox,
            { backgroundColor: cores.erroSuave, borderColor: cores.erroBorda },
          ]}
        >
          <AppIcon name="alert-circle-outline" size={20} color={cores.erro} />
        </View>
        <Text style={[styles.titulo, { color: cores.texto }]}>
          {erroChunk ? 'Nova versão disponível' : 'Algo deu errado'}
        </Text>
        <Text style={[styles.msg, { color: cores.textoSecundario }]}>
          {erroChunk
            ? 'Uma atualização foi publicada enquanto esta aba estava aberta. Recarregue para continuar.'
            : error.message || 'Ocorreu um erro inesperado ao carregar esta tela.'}
        </Text>
        <Pressable
          style={(state) => {
            const { ativo } = estaInteragindo(state);
            return [
              styles.btn,
              { backgroundColor: ativo ? cores.acaoPrimariaHover : cores.acaoPrimaria },
            ];
          }}
          onPress={handleTentarNovamente}
          accessibilityRole="button"
        >
          <AppIcon name="refresh" size={16} color={cores.textoSobreAcaoPrimaria} />
          <Text style={[styles.btnTexto, { color: cores.textoSobreAcaoPrimaria }]}>
            {erroChunk ? 'Atualizar página' : 'Tentar novamente'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ESPACAMENTO.lg,
  },
  card: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.login,
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.xl,
    alignItems: 'center',
    gap: ESPACAMENTO.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: RAIO.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: { fontSize: 18, fontWeight: '500', textAlign: 'center' },
  msg: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    borderRadius: RAIO.md,
    paddingHorizontal: 20,
    marginTop: ESPACAMENTO.xs,
  },
  btnTexto: { fontWeight: '500', fontSize: 14 },
});
