/**
 * @file alert.ts
 * @description Popups cross-platform (iOS, Android e Web).
 */

import { Alert, Platform } from 'react-native';

export function exibirPopup(titulo: string, mensagem: string, onConfirm?: () => void) {
  if (Platform.OS === 'web') {
    window.alert(`${titulo}\n\n${mensagem}`);
    onConfirm?.();
  } else if (onConfirm) {
    Alert.alert(titulo, mensagem, [{ text: 'OK', onPress: onConfirm }]);
  } else {
    Alert.alert(titulo, mensagem);
  }
}

/** Pede confirmação (Cancelar / Confirmar) antes de uma ação destrutiva. */
export function confirmar(
  titulo: string,
  mensagem: string,
  onConfirm: () => void,
  textoConfirmar = 'Confirmar'
) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${titulo}\n\n${mensagem}`)) onConfirm();
    return;
  }
  Alert.alert(titulo, mensagem, [
    { text: 'Cancelar', style: 'cancel' },
    { text: textoConfirmar, style: 'destructive', onPress: onConfirm },
  ]);
}
