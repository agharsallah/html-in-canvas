export interface Session {
  readonly passenger: string;
  readonly sailingIndex: number;
  readonly held: boolean;
  setPassenger(value: string): void;
  setSailingIndex(index: number): void;
  setHeld(held: boolean): void;
  subscribe(listener: () => void): () => void;
}

export function createSession(): Session {
  let passenger = '';
  let sailingIndex = 0;
  let held = false;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  return {
    get passenger() {
      return passenger;
    },
    get sailingIndex() {
      return sailingIndex;
    },
    get held() {
      return held;
    },
    setPassenger(value: string) {
      if (value === passenger) return;
      passenger = value;
      emit();
    },
    setSailingIndex(index: number) {
      if (index === sailingIndex) return;
      sailingIndex = index;
      held = false;
      emit();
    },
    setHeld(next: boolean) {
      if (next === held) return;
      held = next;
      emit();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
