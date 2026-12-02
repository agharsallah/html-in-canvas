import type { ElementImage, HicOffscreen } from './api';
import type { Size } from './runtime';
export type ToWorker =
  | { type: 'init'; canvas: HicOffscreen }
  | { type: 'draw'; image: ElementImage; badge: ElementImage; size: Size; elementWidth: number; elementHeight: number; showBadge: boolean }
  | { type: 'export' }
  | { type: 'dispose' };
export type FromWorker =
  | { type: 'ready'; supported: boolean }
  | { type: 'drawn' }
  | { type: 'exported'; blob: Blob }
  | { type: 'error'; message: string }
  | { type: 'disposed' };
