/**
 * @file utils/imagem.ts
 * @description Seleção de imagem (galeria/arquivo ou câmera) com conversão segura para data URL base64.
 */

import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export interface ImagemSelecionada {
  uri: string;
  dataUrl: string;
}

const MAX_DATA_URL_BYTES = 4_500_000; // ~3.3MB em binário (seguro para Edge Function)

/** Na Web, redimensiona imagens grandes para no máximo 1400px e comprime em JPEG. */
async function otimizarImagemWeb(src: string): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return src;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 1400;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const escala = maxDim / Math.max(width, height);
        width = Math.round(width * escala);
        height = Math.round(height * escala);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(src);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      try {
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

/**
 * Abre galeria/seletor de arquivos ou câmera e retorna `{ uri, dataUrl }` pronto para envio ao Muse.
 * Retorna `null` se o usuário cancelar.
 */
export async function escolherImagemParaMuse(
  origem: 'galeria' | 'camera' = 'galeria'
): Promise<ImagemSelecionada | null> {
  if (origem === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Permissão de câmera negada. Autorize o acesso nas configurações.');
    }
  } else if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Permissão de galeria negada. Autorize o acesso nas configurações.');
    }
  }

  const opcoes: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.72,
    base64: true,
  };

  const resultado =
    origem === 'camera'
      ? await ImagePicker.launchCameraAsync(opcoes)
      : await ImagePicker.launchImageLibraryAsync(opcoes);

  if (resultado.canceled || !resultado.assets?.[0]) {
    return null;
  }

  const asset = resultado.assets[0];
  let dataUrl = '';

  if (Platform.OS === 'web') {
    const fonte =
      asset.uri.startsWith('data:image/')
        ? asset.uri
        : asset.base64
          ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`
          : asset.uri;
    dataUrl = await otimizarImagemWeb(fonte);
  } else if (asset.base64) {
    const mime = asset.mimeType && asset.mimeType.startsWith('image/')
      ? asset.mimeType
      : 'image/jpeg';
    dataUrl = `data:${mime};base64,${asset.base64}`;
  } else if (asset.uri.startsWith('data:image/')) {
    dataUrl = asset.uri;
  }

  if (!dataUrl.startsWith('data:image/')) {
    throw new Error('Não foi possível ler a imagem selecionada.');
  }

  if (dataUrl.length > MAX_DATA_URL_BYTES) {
    throw new Error('A imagem é muito grande. Tente uma foto menor ou recorte a área dos itens.');
  }

  return { uri: asset.uri, dataUrl };
}
