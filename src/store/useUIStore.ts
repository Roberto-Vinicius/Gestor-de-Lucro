/**
 * @file useUIStore.ts
 * @description Store global para estados de interface gráfica (Snackbar e Popup de Confirmação).
 */

import { create } from 'zustand';

export type TipoSnackbar = 'sucesso' | 'erro' | 'aviso';

export interface DialogoEstado {
  tipo: 'confirmar' | 'aviso';
  titulo: string;
  mensagem: string;
  textoConfirmar: string;
  textoCancelar?: string;
  destrutivo?: boolean;
  onConfirm?: () => void | Promise<void>;
}

interface UIState {
  snackbarVisivel: boolean;
  snackbarMensagem: string;
  snackbarTipo: TipoSnackbar;
  dialogo: DialogoEstado | null;
  mostrarSnackbar: (mensagem: string, tipo?: TipoSnackbar) => void;
  esconderSnackbar: () => void;
  abrirDialogo: (dialogo: DialogoEstado) => void;
  fecharDialogo: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  snackbarVisivel: false,
  snackbarMensagem: '',
  snackbarTipo: 'sucesso',
  dialogo: null,

  mostrarSnackbar: (mensagem, tipo = 'sucesso') => {
    set({ snackbarVisivel: true, snackbarMensagem: mensagem, snackbarTipo: tipo });

    // Auto-esconder após 3.5 segundos
    setTimeout(() => {
      set((state) => {
        if (state.snackbarMensagem === mensagem) {
          return { snackbarVisivel: false };
        }
        return state;
      });
    }, 3500);
  },

  esconderSnackbar: () => set({ snackbarVisivel: false }),

  abrirDialogo: (dialogo) => set({ dialogo }),

  fecharDialogo: () => set({ dialogo: null }),
}));
