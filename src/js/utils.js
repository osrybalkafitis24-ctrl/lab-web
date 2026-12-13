// Модуль утиліт ЛР4: повторне використання debounce і захищеного localStorage із ЛР3

export const CACHE_TTL_MS = 5 * 60 * 1000; // 5 хвилин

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
    } catch (error) {
        console.warn("Пошкоджені дані кешу в localStorage:", error.message);
        return null;
    }
}

export function writeCache(key, data) {
    try {
        const payload = {
            timestamp: Date.now(),
            data
        };
        window.localStorage.setItem(key, JSON.stringify(payload));
    } catch (error) {
        console.error("Не вдалося зберегти кеш у localStorage:", error.message);
    }
}

export function readFreshCache(key, ttlMs = CACHE_TTL_MS) {
    const cached = safeReadStorage(key);
    if (!cached || typeof cached.timestamp !== "number" || !cached.data) {
        return null;
    }
    const ageMs = Date.now() - cached.timestamp;
    return {
        data: cached.data,
        timestamp: cached.timestamp,
        ageMs,
        isFresh: ageMs <= ttlMs
    };
}

export function clearCache(key) {
    try {
        window.localStorage.removeItem(key);
    } catch (error) {
        console.error("Не вдалося очистити кеш у localStorage:", error.message);
    }
}
