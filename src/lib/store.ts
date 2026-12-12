import { useSyncExternalStore } from 'react';

/** Bağımlılıksız, küçük bir global durum deposu. */
export function createStore<T extends object>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(patch: Partial<T> | ((s: T) => Partial<T>)) {
      const next = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...next };
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    use<R>(selector: (s: T) => R): R {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      return useSyncExternalStore(this.subscribe, () => selector(state), () => selector(state));
    },
  };
}

export type JarvisStatus =
  | 'idle'
  | 'loading-model'
  | 'listening'
  | 'transcribing'
  | 'thinking'
  | 'speaking'
  | 'no-model';

export const STATUS_LABEL: Record<JarvisStatus, string> = {
  idle: 'Hazır',
  'loading-model': 'Model yükleniyor',
  listening: 'Dinliyor',
  transcribing: 'Sesi çözüyor',
  thinking: 'Düşünüyor',
  speaking: 'Konuşuyor',
  'no-model': 'Model gerekli',
};

export const appStore = createStore({
  status: 'no-model' as JarvisStatus,
  activeModelId: null as string | null,
  loadProgress: 0,
  gpu: false,
  gpuInfo: '',
  /** 0..1 — mikrofon / konuşma seviyesi, çekirdek animasyonu için. */
  level: 0,
  lastError: null as string | null,
});
