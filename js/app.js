// Точка входу ЛР4: стани інтерфейсу, debounce, AbortController + AbortSignal.any/timeout,
// посторінковий погодинний прогноз, Promise.all / Promise.allSettled, кеш localStorage та CORS-лабораторія.

import {
    searchCity,
    fetchWeather,
    fetchBrokenWeather,
    corsSimpleGet,
    corsPreflightPost,
    corsBlockedRequest
} from "./api.js";
import {
    debounce,
    writeCache,
    readFreshCache,
    clearCache,
    CACHE_TTL_MS
} from "./utils.js";

const CACHE_KEY = "weather_lab04_cache_v1";
const PAGE_SIZE = 24;
const REQUEST_TIMEOUT_MS = 5000;

const DEFAULT_CITY = {
    name: "Черкаси",
    country: "Україна",
    admin1: "Черкаська область",
    latitude: 49.4444,
    longitude: 32.0598
};

const COMPARE_CITIES = [
    { name: "Черкаси", lat: 49.4444, lon: 32.0598 },
    { name: "Київ", lat: 50.4501, lon: 30.5234 },
    { name: "Львів", lat: 49.8397, lon: 24.0297 }
];

const WEATHER_CODES = {
    0: "Ясно",
    1: "Переважно ясно",
    2: "Мінлива хмарність",
    3: "Похмуро",
    45: "Туман",
    48: "Паморозь",
    51: "Легка мряка",
    53: "Помірна мряка",
    55: "Густа мряка",
    61: "Невеликий дощ",
    63: "Помірний дощ",
    65: "Сильний дощ",
    71: "Невеликий сніг",
    73: "Помірний сніг",
    75: "Сильний сніг",
    80: "Зливовий дощ",
    95: "Гроза"
};

const state = {
    currentPayload: null,
    visibleHours: PAGE_SIZE,
    lastAction: null
};

let searchController = null;

const refs = {
    searchForm: document.getElementById("search-form"),
    cityInput: document.getElementById("city-input"),
    searchBtn: document.getElementById("search-btn"),
    refreshBtn: document.getElementById("refresh-btn"),
    clearCacheBtn: document.getElementById("clear-cache-btn"),
    quickCities: document.getElementById("quick-cities"),
    testEmptyBtn: document.getElementById("test-empty-btn"),
    testErrorBtn: document.getElementById("test-error-btn"),
    cacheSource: document.getElementById("cache-source"),
    cacheTime: document.getElementById("cache-time"),

    stateLoading: document.getElementById("state-loading"),
    loadingText: document.getElementById("loading-text"),
    stateError: document.getElementById("state-error"),
    errorMessage: document.getElementById("error-message"),
    retryBtn: document.getElementById("retry-btn"),
    stateEmpty: document.getElementById("state-empty"),
    emptyMessage: document.getElementById("empty-message"),
    stateSuccess: document.getElementById("state-success"),

    currentWeather: document.getElementById("current-weather"),
    hourlyMeta: document.getElementById("hourly-meta"),
    hourlyList: document.getElementById("hourly-list"),
    loadMoreBtn: document.getElementById("load-more-btn"),

    compareTiming: document.getElementById("compare-timing"),
    compareBenchmarkBtn: document.getElementById("compare-benchmark-btn"),
    compareSettledBtn: document.getElementById("compare-settled-btn"),
    compareList: document.getElementById("compare-list"),

    corsSimpleBtn: document.getElementById("cors-simple-btn"),
    corsPreflightBtn: document.getElementById("cors-preflight-btn"),
    corsBlockedBtn: document.getElementById("cors-blocked-btn"),
    corsLog: document.getElementById("cors-log")
};

function describeWeatherCode(code) {
    return WEATHER_CODES[code] || `Код погоди ${code}`;
}

function formatTime(timestamp) {
    return new Date(timestamp).toLocaleTimeString("uk-UA", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

function createAbortSignal() {
    searchController?.abort();
    searchController = new AbortController();
    return AbortSignal.any([
        searchController.signal,
        AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    ]);
}

function setControlsDisabled(disabled) {
    refs.searchBtn.disabled = disabled;
    refs.refreshBtn.disabled = disabled;
    refs.testEmptyBtn.disabled = disabled;
    refs.testErrorBtn.disabled = disabled;
    refs.quickCities.querySelectorAll("button").forEach((btn) => {
        btn.disabled = disabled;
    });
}

/**
 * Забезпечує взаємне виключення чотирьох станів інтерфейсу:
 * loading | error | empty | success
 */
function setUiState(mode, message = "") {
    refs.stateLoading.hidden = mode !== "loading";
    refs.stateError.hidden = mode !== "error";
    refs.stateEmpty.hidden = mode !== "empty";
    refs.stateSuccess.hidden = mode !== "success";

    setControlsDisabled(mode === "loading");

    if (mode === "loading" && message) {
        refs.loadingText.textContent = message;
    } else if (mode === "error") {
        refs.errorMessage.textContent = message;
    } else if (mode === "empty") {
        refs.emptyMessage.textContent = message;
    }
}

function updateCachePanel(sourceLabel, timestamp) {
    refs.cacheSource.textContent = sourceLabel;
    refs.cacheTime.textContent = timestamp ? formatTime(timestamp) : "—";
}

function createMetricBox(label, value) {
    const box = document.createElement("div");
    box.className = "metric-box";

    const labelEl = document.createElement("span");
    labelEl.className = "metric-box__label";
    labelEl.textContent = label;

    const valueEl = document.createElement("span");
    valueEl.className = "metric-box__value";
    valueEl.textContent = value;

    box.append(labelEl, valueEl);
    return box;
}

function renderCurrentWeather(city, weather, badgeText) {
    refs.currentWeather.replaceChildren();

    const header = document.createElement("div");
    header.className = "current-card__header";

    const title = document.createElement("h2");
    title.className = "current-card__city";
    const locationParts = [city.name, city.admin1, city.country].filter(Boolean);
    title.textContent = locationParts.join(", ");

    const badge = document.createElement("span");
    badge.className = "cache-badge";
    badge.textContent = badgeText;

    header.append(title, badge);

    const coords = document.createElement("p");
    coords.className = "card__text";
    coords.textContent = `Координати: ${city.latitude.toFixed(4)}° пн. ш., ${city.longitude.toFixed(4)}° сх. д. • ${describeWeatherCode(weather.current.weather_code)}`;

    const metrics = document.createElement("div");
    metrics.className = "current-card__metrics";
    metrics.append(
        createMetricBox("Температура", `${weather.current.temperature_2m} °C`),
        createMetricBox("Відчувається як", `${weather.current.apparent_temperature} °C`),
        createMetricBox("Вологість", `${weather.current.relative_humidity_2m} %`),
        createMetricBox("Вітер", `${weather.current.wind_speed_10m} км/год`)
    );

    refs.currentWeather.append(header, coords, metrics);
}

function createHourCard(timeIso, temp, precip, wind) {
    const card = document.createElement("article");
    card.className = "card";

    const body = document.createElement("div");
    body.className = "card__body";

    const title = document.createElement("h3");
    title.className = "card__title";
    title.textContent = timeIso.replace("T", " ");

    const tempEl = document.createElement("p");
    tempEl.className = "card__text";
    tempEl.textContent = `Температура: ${temp} °C`;

    const precipEl = document.createElement("p");
    precipEl.className = "card__text";
    precipEl.textContent = `Ймовірність опадів: ${precip ?? 0}%`;

    const windEl = document.createElement("p");
    windEl.className = "card__text";
    windEl.textContent = `Швидкість вітру: ${wind} км/год`;

    body.append(title, tempEl, precipEl, windEl);
    card.append(body);
    return card;
}

function renderHourlyChunk(weather, startIdx, endIdx, replace = false) {
    const times = weather.hourly?.time || [];
    const temps = weather.hourly?.temperature_2m || [];
    const precips = weather.hourly?.precipitation_probability || [];
    const winds = weather.hourly?.wind_speed_10m || [];

    if (replace) {
        refs.hourlyList.replaceChildren();
    }

    const sliceEnd = Math.min(endIdx, times.length);
    const fragment = document.createDocumentFragment();
    for (let i = startIdx; i < sliceEnd; i++) {
        fragment.append(createHourCard(times[i], temps[i], precips[i], winds[i]));
    }
    refs.hourlyList.append(fragment);

    refs.hourlyMeta.textContent = `Показано ${sliceEnd} із ${times.length} годин`;
    refs.loadMoreBtn.hidden = sliceEnd >= times.length;
}

function renderFullWeather(payload, badgeText) {
    state.currentPayload = payload;
    state.visibleHours = PAGE_SIZE;
    renderCurrentWeather(payload.city, payload.weather, badgeText);
    renderHourlyChunk(payload.weather, 0, PAGE_SIZE, true);
    setUiState("success");
}

function handleRequestError(error) {
    if (error.name === "AbortError") {
        // Скасовано новішим запитом — не показуємо користувачеві як збій
        return;
    }
    if (error.name === "TimeoutError") {
        setUiState("error", "Перевищено час очікування відповіді сервера (5 с). Перевірте з’єднання та повторіть запит.");
        return;
    }
    const statusText = error.status ? ` (код стану: ${error.status})` : "";
    setUiState("error", `${error.message}${statusText}`);
}

async function loadWeatherForCityObject(city, { background = false } = {}) {
    state.lastAction = () => loadWeatherForCityObject(city);
    const signal = createAbortSignal();

    if (!background) {
        setUiState("loading", `Завантаження прогнозу для: ${city.name}...`);
    }

    try {
        const weather = await fetchWeather(city.latitude, city.longitude, signal);
        const payload = { city, weather };
        const now = Date.now();
        writeCache(CACHE_KEY, payload);
        updateCachePanel("Мережа (актуально)", now);
        renderFullWeather(payload, `Оновлено з API о ${formatTime(now)}`);
    } catch (error) {
        if (background && state.currentPayload) {
            console.warn("Фонове оновлення не вдалося, залишено дані з кешу:", error.message);
            return;
        }
        handleRequestError(error);
    }
}

async function handleCitySearch(query) {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
        return;
    }

    state.lastAction = () => handleCitySearch(trimmed);
    const signal = createAbortSignal();
    setUiState("loading", `Пошук населеного пункту «${trimmed}»...`);

    try {
        const geo = await searchCity(trimmed, signal);
        const results = geo?.results || [];
        if (results.length === 0) {
            setUiState("empty", `За запитом «${trimmed}» населених пунктів не знайдено. Спробуйте іншу назву.`);
            return;
        }

        const city = results[0];
        const weather = await fetchWeather(city.latitude, city.longitude, signal);
        const payload = { city, weather };
        const now = Date.now();

        writeCache(CACHE_KEY, payload);
        updateCachePanel("Мережа (актуально)", now);
        renderFullWeather(payload, `Оновлено з API о ${formatTime(now)}`);
    } catch (error) {
        handleRequestError(error);
    }
}

async function triggerError400Test() {
    state.lastAction = () => triggerError400Test();
    const signal = createAbortSignal();
    setUiState("loading", "Виконання тестового запиту з некоректними координатами (latitude=200)...");

    try {
        await fetchBrokenWeather(signal);
    } catch (error) {
        handleRequestError(error);
    }
}

// --- Порівняння послідовного та паралельного завантаження ---

function createCompareCard(name, weatherData, errorReason = null) {
    const card = document.createElement("article");
    card.className = errorReason ? "card card--rejected" : "card";

    const body = document.createElement("div");
    body.className = "card__body";

    const title = document.createElement("h3");
    title.className = "card__title";
    title.textContent = name;

    const status = document.createElement("p");
    status.className = "card__status";
    status.textContent = errorReason ? "Статус: rejected" : "Статус: fulfilled";

    const details = document.createElement("p");
    details.className = "card__text";
    details.textContent = errorReason
        ? `Помилка: ${errorReason}`
        : `${weatherData.current.temperature_2m} °C • ${describeWeatherCode(weatherData.current.weather_code)} • Вітер ${weatherData.current.wind_speed_10m} км/год`;

    body.append(title, status, details);
    card.append(body);
    return card;
}

async function runBenchmarkComparison() {
    refs.compareBenchmarkBtn.disabled = true;
    refs.compareSettledBtn.disabled = true;
    refs.compareTiming.textContent = "Вимірювання послідовного та паралельного завантаження...";
    refs.compareList.replaceChildren();

    try {
        // 1. Послідовне завантаження (for...of)
        const tSeqStart = performance.now();
        const seqResults = [];
        for (const city of COMPARE_CITIES) {
            seqResults.push(await fetchWeather(city.lat, city.lon));
        }
        const seqMs = Math.round(performance.now() - tSeqStart);

        // 2. Паралельне завантаження (Promise.all)
        const tParStart = performance.now();
        const parResults = await Promise.all(
            COMPARE_CITIES.map((city) => fetchWeather(city.lat, city.lon))
        );
        const parMs = Math.round(performance.now() - tParStart);

        const speedup = parMs > 0 ? (seqMs / parMs).toFixed(2) : "—";
        refs.compareTiming.textContent = `Послідовно: ${seqMs} мс | Promise.all: ${parMs} мс (прискорення ×${speedup})`;
        console.log(`[ЛР4 Порівняння] Послідовно: ${seqMs} мс | Promise.all: ${parMs} мс`);

        const fragment = document.createDocumentFragment();
        COMPARE_CITIES.forEach((city, idx) => {
            fragment.append(createCompareCard(city.name, parResults[idx]));
        });
        refs.compareList.append(fragment);
    } catch (error) {
        refs.compareTiming.textContent = `Помилка Promise.all: ${error.message}`;
    } finally {
        refs.compareBenchmarkBtn.disabled = false;
        refs.compareSettledBtn.disabled = false;
    }
}

async function runAllSettledTest() {
    refs.compareBenchmarkBtn.disabled = true;
    refs.compareSettledBtn.disabled = true;
    refs.compareTiming.textContent = "Виконання Promise.allSettled (3 валідних міста + 1 збій lat=200)...";
    refs.compareList.replaceChildren();

    const citiesWithBroken = [
        ...COMPARE_CITIES,
        { name: "Некоректні координати (lat=200)", lat: 200, lon: 32.06 }
    ];

    const tStart = performance.now();
    const settled = await Promise.allSettled(
        citiesWithBroken.map((city) => fetchWeather(city.lat, city.lon))
    );
    const ms = Math.round(performance.now() - tStart);

    const okCount = settled.filter((r) => r.status === "fulfilled").length;
    const failCount = settled.length - okCount;
    refs.compareTiming.textContent = `Promise.allSettled: ${ms} мс • успішно: ${okCount}, відхилено: ${failCount} (решта міст відображена попри збій)`;

    const fragment = document.createDocumentFragment();
    settled.forEach((entry, idx) => {
        const cityName = citiesWithBroken[idx].name;
        if (entry.status === "fulfilled") {
            fragment.append(createCompareCard(cityName, entry.value));
        } else {
            fragment.append(createCompareCard(cityName, null, entry.reason.message));
        }
    });
    refs.compareList.append(fragment);

    refs.compareBenchmarkBtn.disabled = false;
    refs.compareSettledBtn.disabled = false;
}

// --- Лабораторія CORS ---

function appendCorsLog(text, isError = false) {
    const li = document.createElement("li");
    li.className = isError ? "cors-log__item cors-log__item--error" : "cors-log__item";
    li.textContent = `[${formatTime(Date.now())}] ${text}`;
    refs.corsLog.prepend(li);
}

async function bindEvents() {
    const debouncedSearch = debounce((value) => {
        handleCitySearch(value);
    }, 400);

    refs.cityInput.addEventListener("input", (event) => {
        debouncedSearch(event.target.value);
    });

    refs.searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        handleCitySearch(refs.cityInput.value);
    });

    refs.quickCities.addEventListener("click", (event) => {
        const btn = event.target.closest("button[data-city]");
        if (!btn) return;
        const cityName = btn.dataset.city;
        refs.cityInput.value = cityName;
        handleCitySearch(cityName);
    });

    refs.refreshBtn.addEventListener("click", () => {
        if (state.currentPayload?.city) {
            loadWeatherForCityObject(state.currentPayload.city);
        } else {
            loadWeatherForCityObject(DEFAULT_CITY);
        }
    });

    refs.clearCacheBtn.addEventListener("click", () => {
        clearCache(CACHE_KEY);
        updateCachePanel("Кеш очищено", null);
    });

    refs.retryBtn.addEventListener("click", () => {
        if (typeof state.lastAction === "function") {
            state.lastAction();
        } else {
            loadWeatherForCityObject(DEFAULT_CITY);
        }
    });

    refs.loadMoreBtn.addEventListener("click", () => {
        if (!state.currentPayload) return;
        const prev = state.visibleHours;
        state.visibleHours += PAGE_SIZE;
        renderHourlyChunk(state.currentPayload.weather, prev, state.visibleHours, false);
    });

    refs.testEmptyBtn.addEventListener("click", () => {
        refs.cityInput.value = "НеіснуючеМісто12345";
        handleCitySearch("НеіснуючеМісто12345");
    });

    refs.testErrorBtn.addEventListener("click", () => {
        triggerError400Test();
    });

    refs.compareBenchmarkBtn.addEventListener("click", () => {
        runBenchmarkComparison();
    });

    refs.compareSettledBtn.addEventListener("click", () => {
        runAllSettledTest();
    });

    refs.corsSimpleBtn.addEventListener("click", async () => {
        try {
            const res = await corsSimpleGet();
            appendCorsLog(`Простий GET /posts/1 → HTTP ${res.status}, заголовок: "${res.data.title}" (1 запис у Network, без OPTIONS).`);
        } catch (error) {
            appendCorsLog(`Помилка простого GET: ${error.message}`, true);
        }
    });

    refs.corsPreflightBtn.addEventListener("click", async () => {
        try {
            const res = await corsPreflightPost();
            appendCorsLog(`Preflight OPTIONS + POST /posts → HTTP ${res.status}, створено id=${res.data.id} (у Network → All видно 2 записи: OPTIONS і POST).`);
        } catch (error) {
            appendCorsLog(`Помилка preflight POST: ${error.message}`, true);
        }
    });

    refs.corsBlockedBtn.addEventListener("click", async () => {
        try {
            await corsBlockedRequest();
            appendCorsLog("Несподіваний успіх example.com");
        } catch (error) {
            console.error("[CORS blocked demo]", error);
            appendCorsLog(`Заблоковано CORS (example.com) → ${error.name}: ${error.message}. Перевірте деталі у Console та Network.`, true);
        }
    });
}

function init() {
    bindEvents();

    // Кешування в localStorage: миттєвий показ збережених даних + оновлення запитом
    const cached = readFreshCache(CACHE_KEY, CACHE_TTL_MS);
    if (cached && cached.data?.city && cached.data?.weather) {
        const statusLabel = cached.isFresh ? "З кешу (свіжий)" : "З кешу (застарів > 5 хв)";
        updateCachePanel(statusLabel, cached.timestamp);
        renderFullWeather(cached.data, `${statusLabel}, збережено о ${formatTime(cached.timestamp)}`);
        loadWeatherForCityObject(cached.data.city, { background: true });
    } else {
        loadWeatherForCityObject(DEFAULT_CITY);
    }
}

init();
