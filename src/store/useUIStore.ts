/**
 * @file useUIStore.ts
 * @description Store global para estados de interface gráfica (Snackbar com timer limpo e ConfirmDialog).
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
  snackbarSeq: number;
  dialogo: DialogoEstado | null;
  mostrarSnackbar: (mensagem: string, tipo?: TipoSnackbar) => void;
  esconderSnackbar: () => void;
  abrirDialogo: (dialogo: DialogoEstado) => void;
  fecharDialogo: () => void;
}

let timerSnackbar: ReturnType<typeof setTimeout> | null = null;
let seqSnackbar = 0;

export const useUIStore = create<UIState>((set) => ({
  snackbarVisivel: false,
  snackbarMensagem: '',
  snackbarTipo: 'sucesso',
  snackbarSeq: 0,
  dialogo: null,

  mostrarSnackbar: (mensagem, tipo = 'sucesso') => {
    if (timerSnackbar) {
      clearTimeout(timerSnackbar);
      timerSnackbar = null;
    }
    seqSnackbar += 1;
    const idAtual = seqSnackbar;

    set({
      snackbarVisivel: true,
      snackbarMensagem: mensagem,
      snackbarTipo: tipo,
      snackbarSeq: idAtual,
    });

    timerSnackbar = setTimeout(() => {
      timerSnackbar = null;
      set((state) =>
        state.snackbarSeq === idAtual ? { snackbarVisivel: false } : state
      );
    }, 3200);
  },

  esconderSnackbar: () => {
    if (timerSnackbar) {
      clearTimeout(timerSnackbar);
      timerSnackbar = null;
    }
    set({ snackbarVisivel: false });
  },

  abrirDialogo: (dialogo) => set({ dialogo }),

  fecharDialogo: () => set({ dialogo: null }),
}));
