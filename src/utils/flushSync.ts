/**
 * @file utils/flushSync.ts
 * @description Fallback nativo (iOS/Android) para flushSync (executa imediatamente).
 */

export function flushSyncCompat(fn: () => void): void {
  fn();
}
