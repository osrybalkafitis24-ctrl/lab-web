// Спільний модуль утиліт: типізований debounce (ReturnType) та захищений кеш localStorage

import { isRecord } from '@/types/weather.ts';

export const CACHE_KEY = 'weather_lab06_cache_v1';
export const CACHE_TTL_MS = 5 * 60 * 1000;

export interface CacheEntry<T> {
  readonly data: T;
  readonly timestamp: number;
  readonly ageMs: number;
  readonly isFresh: boolean;
}

export function debounce<Args extends readonly unknown[]>(
  fn: (...args: Args) => void,
  delay: number = 400,
): (...args: Args) => void {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  return (...args: Args): void => {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
    timerId = setTimeout(() => {
      fn(...args);
    }, delay);
  };
}

export function safeReadStorage(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return parsed;
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, data: T): void {
  try {
    const payload = {
      timestamp: Date.now(),
      data,
    };
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ігноруємо помилку квоти або обмеженого доступу до сховища
  }
}

export function readFreshCache<T>(
  key: string,
  guard: (value: unknown) => value is T,
  ttlMs: number = CACHE_TTL_MS,
): CacheEntry<T> | null {
  const cached = safeReadStorage(key);
  if (!isRecord(cached)) {
    return null;
  }
  const timestamp = cached['timestamp'];
  const data = cached['data'];
  if (typeof timestamp !== 'number' || !guard(data)) {
    return null;
  }
  const ageMs = Date.now() - timestamp;
  return {
    data,
    timestamp,
    ageMs,
    isFresh: ageMs <= ttlMs,
  };
}

export function clearCache(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ігноруємо помилку доступу до сховища
  }
}
