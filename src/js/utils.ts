// Спільний модуль утиліт: debounce та захищене кешування у localStorage

export const CACHE_KEY = 'weather_lab04_cache_v1';
export const CACHE_TTL_MS = 5 * 60 * 1000;

export function debounce(fn, delay = 400) {
  let timerId = null;
  return function (...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => {
      fn.apply(this, args);
    }, delay);
  };
}

export function safeReadStorage(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeCache(key, data) {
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

export function readFreshCache(key, ttlMs = CACHE_TTL_MS) {
  const cached = safeReadStorage(key);
  if (!cached || typeof cached.timestamp !== 'number' || !cached.data) {
    return null;
  }
  const ageMs = Date.now() - cached.timestamp;
  return {
    data: cached.data,
    timestamp: cached.timestamp,
    ageMs,
    isFresh: ageMs <= ttlMs,
  };
}

export function clearCache(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ігноруємо помилку доступу до сховища
  }
}
