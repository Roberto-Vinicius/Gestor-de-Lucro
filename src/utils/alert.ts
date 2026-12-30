/**
 * @file alert.ts
 * @description Popups de aviso e confirmação unificados (iOS, Android e Web) via ConfirmDialog.
 */

import { useUIStore } from '../store/useUIStore';

export function exibirPopup(titulo: string, mensagem: string, onConfirm?: () => void) {
  useUIStore.getState().abrirDialogo({
    tipo: 'aviso',
    titulo,
    mensagem,
    textoConfirmar: 'Entendi',
    destrutivo: false,
    onConfirm,
  });
}

/** Abre um popup de confirmação (Cancelar / Confirmar) antes de uma ação destrutiva. */
export function confirmar(
  titulo: string,
  mensagem: string,
  onConfirm: () => void | Promise<void>,
  textoConfirmar = 'Confirmar'
) {
  useUIStore.getState().abrirDialogo({
    tipo: 'confirmar',
    titulo,
    mensagem,
    textoConfirmar,
    textoCancelar: 'Cancelar',
    destrutivo: true,
    onConfirm,
  });
}
