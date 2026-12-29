/**
 * @file usePreferenciasStore.ts
 * @description Preferências de negócio do usuário (meta mensal de lucro e alerta de estoque parado).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const CHAVE_PREFERENCIAS = '@gestorlucro/preferencias';

interface PreferenciasPersistidas {
  metaMensalLucro: number;
  alertaDiasEstoque: number;
}

interface PreferenciasState extends PreferenciasPersistidas {
  carregado: boolean;
  inicializar: () => Promise<void>;
  definirMetaMensal: (valor: number) => Promise<void>;
  definirAlertaDias: (dias: number) => Promise<void>;
}

const PADRAO: PreferenciasPersistidas = {
  metaMensalLucro: 0,
  alertaDiasEstoque: 30,
};

async function persistir(dados: PreferenciasPersistidas) {
  try {
    await AsyncStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(dados));
  } catch {
    // Persistência best-effort
  }
}

export const usePreferenciasStore = create<PreferenciasState>((set, get) => ({
  ...PADRAO,
  carregado: false,

  inicializar: async () => {
    try {
      const raw = await AsyncStorage.getItem(CHAVE_PREFERENCIAS);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PreferenciasPersistidas>;
        set({
          metaMensalLucro:
            typeof parsed.metaMensalLucro === 'number' && parsed.metaMensalLucro >= 0
              ? parsed.metaMensalLucro
              : PADRAO.metaMensalLucro,
          alertaDiasEstoque:
            typeof parsed.alertaDiasEstoque === 'number' && parsed.alertaDiasEstoque > 0
              ? parsed.alertaDiasEstoque
              : PADRAO.alertaDiasEstoque,
          carregado: true,
        });
        return;
      }
    } catch {
      // Fallback para padrões
    }
    set({ carregado: true });
  },

  definirMetaMensal: async (valor) => {
    const seguro = Math.max(0, Number.isFinite(valor) ? valor : 0);
    set({ metaMensalLucro: seguro });
    await persistir({ metaMensalLucro: seguro, alertaDiasEstoque: get().alertaDiasEstoque });
  },

  definirAlertaDias: async (dias) => {
    const seguro = Math.max(1, Math.round(Number.isFinite(dias) ? dias : 30));
    set({ alertaDiasEstoque: seguro });
    await persistir({ metaMensalLucro: get().metaMensalLucro, alertaDiasEstoque: seguro });
  },
}));
