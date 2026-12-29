/**
 * @file useThemeStore.ts
 * @description Gerenciamento de tema (Claro, Escuro e Automático/Sistema) com persistência.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { CORES_CLARO, CORES_ESCURO, type TemaCores } from '../constants';

export type ModoTema = 'sistema' | 'claro' | 'escuro';
export type TemaEfetivo = 'claro' | 'escuro';

const CHAVE_TEMA = '@gestorlucro/tema';

interface ThemeState {
  modo: ModoTema;
  carregado: boolean;
  inicializar: () => Promise<void>;
  definirModo: (modo: ModoTema) => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set) => ({
  modo: 'sistema',
  carregado: false,

  inicializar: async () => {
    try {
      const salvo = await AsyncStorage.getItem(CHAVE_TEMA);
      if (salvo === 'claro' || salvo === 'escuro' || salvo === 'sistema') {
        set({ modo: salvo, carregado: true });
        return;
      }
    } catch {
      // Fallback silencioso para 'sistema'
    }
    set({ carregado: true });
  },

  definirModo: async (modo) => {
    set({ modo });
    try {
      await AsyncStorage.setItem(CHAVE_TEMA, modo);
    } catch {
      // Persistência best-effort
    }
  },
}));

export interface ThemeContextValue {
  modo: ModoTema;
  temaEfetivo: TemaEfetivo;
  isDark: boolean;
  cores: TemaCores;
  definirModo: (modo: ModoTema) => Promise<void>;
  alternarTema: () => Promise<void>;
}

/** Hook principal de tema para telas e componentes. */
export function useTheme(): ThemeContextValue {
  const esquemaSistema = useColorScheme();
  const modo = useThemeStore((s) => s.modo);
  const definirModo = useThemeStore((s) => s.definirModo);

  const temaEfetivo: TemaEfetivo =
    modo === 'sistema' ? (esquemaSistema === 'light' ? 'claro' : 'escuro') : modo;

  const isDark = temaEfetivo === 'escuro';
  const cores = isDark ? CORES_ESCURO : CORES_CLARO;

  const alternarTema = () => definirModo(isDark ? 'claro' : 'escuro');

  return { modo, temaEfetivo, isDark, cores, definirModo, alternarTema };
}
