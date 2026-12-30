/**
 * @file utils/imagem.ts
 * @description Seleção de imagem (galeria/arquivo ou câmera), compressão e upload seguro
 * para o Supabase Storage (com fallback automático para data URL comprimida).
 */

import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { novoId } from '../services/offline';

export interface ImagemSelecionada {
  uri: string;
  dataUrl: string;
}

export interface FotoItemSelecionada {
  uri: string;
  url: string;
  armazenamento: 'storage' | 'inline';
}

const BUCKET_FOTOS = 'fotos-itens';
const MAX_DATA_URL_BYTES = 4_500_000; // ~3.3MB em binário (para leitura com IA)
const MAX_INLINE_FOTO_BYTES = 1_400_000; // ~1MB para fallback inline no banco
const MIMES_PERMITIDOS = new Set(['image/jpeg', 'image/png', 'image/webp']);
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Decodifica base64 para Uint8Array sem depender de Buffer ou atob (compatível com Web + Hermes). */
function base64ParaBytes(b64: string): Uint8Array {
  const limpo = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = limpo.length;
  const padding = limpo.endsWith('==') ? 2 : limpo.endsWith('=') ? 1 : 0;
  const outLen = Math.floor((len * 3) / 4) - padding;
  const bytes = new Uint8Array(Math.max(0, outLen));

  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const a = BASE64_CHARS.indexOf(limpo[i]);
    const b = BASE64_CHARS.indexOf(limpo[i + 1]);
    const c = BASE64_CHARS.indexOf(limpo[i + 2]);
    const d = BASE64_CHARS.indexOf(limpo[i + 3]);

    if (a < 0 || b < 0) break;
    bytes[p++] = (a << 2) | (b >> 4);
    if (c >= 0 && p < outLen) bytes[p++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0 && p < outLen) bytes[p++] = ((c & 3) << 6) | d;
  }
  return bytes;
}

/** Na Web, redimensiona imagens grandes e comprime em JPEG via canvas. */
async function otimizarImagemWeb(src: string, maxDim = 1400, qualidade = 0.78): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return src;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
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
        resolve(canvas.toDataURL('image/jpeg', qualidade));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

async function abrirSeletor(
  origem: 'galeria' | 'camera',
  qualidade: number
): Promise<ImagePicker.ImagePickerAsset | null> {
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
    quality: qualidade,
    base64: true,
  };

  const resultado =
    origem === 'camera'
      ? await ImagePicker.launchCameraAsync(opcoes)
      : await ImagePicker.launchImageLibraryAsync(opcoes);

  if (resultado.canceled || !resultado.assets?.[0]) {
    return null;
  }

  return resultado.assets[0];
}

function extrairMimeEBase64(dataUrl: string): { mime: string; base64: string } | null {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl);
  if (!m) return null;
  const mime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
  if (!MIMES_PERMITIDOS.has(mime)) return null;
  return { mime, base64: m[2] };
}

function extensaoDoMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

async function enviarFotoParaStorage(dataUrl: string): Promise<string | null> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData?.user?.id;
    if (!userId) return null;

    const parsed = extrairMimeEBase64(dataUrl);
    if (!parsed) return null;

    const bytes = base64ParaBytes(parsed.base64);
    if (bytes.byteLength === 0 || bytes.byteLength > 5_000_000) return null;

    const caminho = `${userId}/${novoId()}.${extensaoDoMime(parsed.mime)}`;
    const { error } = await supabase.storage.from(BUCKET_FOTOS).upload(caminho, bytes, {
      contentType: parsed.mime,
      upsert: false,
    });

    if (error) {
      return null;
    }

    const { data } = supabase.storage.from(BUCKET_FOTOS).getPublicUrl(caminho);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

/**
 * Seleciona a foto de um item (galeria ou câmera), otimiza e tenta enviar para o Supabase Storage.
 * Se o bucket ainda não existir ou estiver offline, salva como imagem comprimida (data URL).
 */
export async function escolherFotoItem(
  origem: 'galeria' | 'camera' = 'galeria'
): Promise<FotoItemSelecionada | null> {
  const asset = await abrirSeletor(origem, Platform.OS === 'web' ? 0.72 : 0.55);
  if (!asset) return null;

  let dataUrl = '';
  if (Platform.OS === 'web') {
    const fonte = asset.uri.startsWith('data:image/')
      ? asset.uri
      : asset.base64
        ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;
    dataUrl = await otimizarImagemWeb(fonte, 960, 0.76);
  } else if (asset.base64) {
    const mimeRaw = asset.mimeType?.toLowerCase() ?? 'image/jpeg';
    const mime = MIMES_PERMITIDOS.has(mimeRaw) ? mimeRaw : 'image/jpeg';
    dataUrl = `data:${mime};base64,${asset.base64}`;
  } else if (asset.uri.startsWith('data:image/')) {
    dataUrl = asset.uri;
  }

  if (!dataUrl.startsWith('data:image/')) {
    throw new Error('Não foi possível ler a imagem selecionada.');
  }

  // Tenta subir para o Supabase Storage (URL leve e CDN rápida)
  const publicUrl = await enviarFotoParaStorage(dataUrl);
  if (publicUrl) {
    return { uri: asset.uri, url: publicUrl, armazenamento: 'storage' };
  }

  // Fallback seguro (offline ou bucket ainda não configurado): garante tamanho leve
  if (dataUrl.length > MAX_INLINE_FOTO_BYTES) {
    if (Platform.OS === 'web') {
      dataUrl = await otimizarImagemWeb(dataUrl, 640, 0.65);
    }
    if (dataUrl.length > MAX_INLINE_FOTO_BYTES) {
      throw new Error(
        'Foto muito grande para salvar sem o Storage. Rode 0008_storage_fotos.sql no Supabase ou escolha uma foto menor.'
      );
    }
  }

  return { uri: asset.uri, url: dataUrl, armazenamento: 'inline' };
}

/**
 * Abre galeria/seletor de arquivos ou câmera e retorna `{ uri, dataUrl }` pronto para envio ao Muse.
 * Retorna `null` se o usuário cancelar.
 */
export async function escolherImagemParaMuse(
  origem: 'galeria' | 'camera' = 'galeria'
): Promise<ImagemSelecionada | null> {
  const asset = await abrirSeletor(origem, 0.72);
  if (!asset) return null;

  let dataUrl = '';

  if (Platform.OS === 'web') {
    const fonte = asset.uri.startsWith('data:image/')
      ? asset.uri
      : asset.base64
        ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;
    dataUrl = await otimizarImagemWeb(fonte, 1400, 0.78);
  } else if (asset.base64) {
    const mime =
      asset.mimeType && asset.mimeType.startsWith('image/')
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
