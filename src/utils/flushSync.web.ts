/**
 * @file utils/flushSync.web.ts
 * @description Commit síncrono do React DOM na Web para snapshots instantâneos da View Transitions API.
 */

import { flushSync } from 'react-dom';

export function flushSyncCompat(fn: () => void): void {
  flushSync(fn);
}
