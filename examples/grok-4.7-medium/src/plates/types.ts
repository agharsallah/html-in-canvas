import type { Brand } from '../brand';
import type { Session } from '../session';

export interface Registry {
  slipCanvas: HTMLCanvasElement | null;
}

export interface PlateContext {
  brand: Brand;
  supported: boolean;
  session: Session;
  registry: Registry;
}

export interface Plate {
  id: string;
  nav: string;
  layout: 'split' | 'stack';
  tone: 'mist' | 'deep' | 'foam';
  mount(section: HTMLElement, ctx: PlateContext): () => void;
}
