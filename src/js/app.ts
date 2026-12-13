// Точка входу 2 (src/api.html): прогноз погоди Open-Meteo на TypeScript 6.0
// Варіант 3: дискриміноване об'єднання 5 станів (idle, loading, ready, empty, error) із never + Page<T>

import {
  WEATHER_API_URL,
  HttpError,
  searchCity,
  fetchWeather,
  fetchBrokenWeather,
  corsSimpleGet,
  corsPreflightPost,
  corsBlockedRequest,
} from '@/js/api.ts';
import { getRequiredElement } from '@/js/dom.ts';
import { createPage, renderPage } from '@/js/pagination.ts';
import {
  CACHE_KEY,
  CACHE_TTL_MS,
  debounce,
  writeCache,
  readFreshCache,
  clearCache,
} from '@/js/utils.ts';
import {
  isWeatherPayload,
  type CityDraft,
  type CompareCity,
  type GeoCity,
  type HourlyForecastItem,
  type ReadonlyWeatherPayload,
  type SearchPreferences,
  type SearchPreferencesPatch,
  type WeatherCodeDictionary,
  type WeatherForecastResponse,
  type WeatherUiState,
} from '@/types/weather.ts';

const DEFAULT_PREFERENCES: SearchPreferences = {
  defaultCityName: 'Черкаси',
  pageSize: 24,
  timeoutMs: 5000,
};

function mergePreferences(patch: SearchPreferencesPatch): SearchPreferences {
  return { ...DEFAULT_PREFERENCES, ...patch };
}

const PREFS: SearchPreferences = mergePreferences({ pageSize: 24 });

function createCityFromDraft(draft: CityDraft, id: number): GeoCity {
  return { id, ...draft };
}

const DEFAULT_CITY: GeoCity = createCityFromDraft(
  {
    name: PREFS.defaultCityName,
    country: 'Україна',
    admin1: 'Черкаська область',
    latitude: 49.4444,
    longitude: 32.0598,
  },
  710791,
);

const COMPARE_CITIES: readonly CompareCity[] = [
  { name: 'Черкаси', latitude: 49.4444, longitude: 32.0598 },
  { name: 'Київ', latitude: 50.4501, longitude: 30.5234 },
  { name: 'Львів', latitude: 49.8397, longitude: 24.0297 },
];

const WEATHER_CODES: WeatherCodeDictionary = {
  0: 'Ясно',
  1: 'Переважно ясно',
  2: 'Мінлива хмарність',
  3: 'Похмуро',
  45: 'Туман',
  48: 'Паморозь',
  51: 'Легка мряка',
  53: 'Помірна мряка',
  55: 'Густа мряка',
  61: 'Невеликий дощ',
  63: 'Помірний дощ',
  65: 'Сильний дощ',
  71: 'Невеликий сніг',
  73: 'Помірний сніг',
  75: 'Сильний сніг',
  80: 'Зливовий дощ',
  95: 'Гроза',
};

interface AppRuntimeState {
  uiState: WeatherUiState;
  lastPayload: ReadonlyWeatherPayload | null;
  lastAction: (() => Promise<void>) | null;
}

const runtime: AppRuntimeState = {
  uiState: {
    status: 'idle',
    hint: 'Введіть назву населеного пункту або оберіть швидке місто ліворуч.',
  },
  lastPayload: null,
  lastAction: null,
};

let searchController: AbortController | null = null;

const refs = {
  brandTitle: getRequiredElement('app-brand-title', HTMLSpanElement),
  envMode: getRequiredElement('env-mode', HTMLSpanElement),
  envApiUrl: getRequiredElement('env-api-url', HTMLSpanElement),
  searchForm: getRequiredElement('search-form', HTMLFormElement),
  cityInput: getRequiredElement('city-input', HTMLInputElement),
  searchBtn: getRequiredElement('search-btn', HTMLButtonElement),
  refreshBtn: getRequiredElement('refresh-btn', HTMLButtonElement),
  clearCacheBtn: getRequiredElement('clear-cache-btn', HTMLButtonElement),
  quickCities: getRequiredElement('quick-cities', HTMLDivElement),
  testIdleBtn: getRequiredElement('test-idle-btn', HTMLButtonElement),
  testEmptyBtn: getRequiredElement('test-empty-btn', HTMLButtonElement),
  testErrorBtn: getRequiredElement('test-error-btn', HTMLButtonElement),
  cacheSource: getRequiredElement('cache-source', HTMLSpanElement),
  cacheTime: getRequiredElement('cache-time', HTMLSpanElement),

  stateIdle: getRequiredElement('state-idle', HTMLElement),
  idleMessage: getRequiredElement('idle-message', HTMLParagraphElement),
  stateLoading: getRequiredElement('state-loading', HTMLElement),
  loadingText: getRequiredElement('loading-text', HTMLParagraphElement),
  stateError: getRequiredElement('state-error', HTMLElement),
  errorMessage: getRequiredElement('error-message', HTMLParagraphElement),
  retryBtn: getRequiredElement('retry-btn', HTMLButtonElement),
  stateEmpty: getRequiredElement('state-empty', HTMLElement),
  emptyMessage: getRequiredElement('empty-message', HTMLParagraphElement),
  stateSuccess: getRequiredElement('state-success', HTMLElement),

  currentWeather: getRequiredElement('current-weather', HTMLElement),
  hourlyMeta: getRequiredElement('hourly-meta', HTMLParagraphElement),
  hourlyList: getRequiredElement('hourly-list', HTMLDivElement),
  loadMoreBtn: getRequiredElement('load-more-btn', HTMLButtonElement),

  compareTiming: getRequiredElement('compare-timing', HTMLParagraphElement),
  compareBenchmarkBtn: getRequiredElement('compare-benchmark-btn', HTMLButtonElement),
  compareSettledBtn: getRequiredElement('compare-settled-btn', HTMLButtonElement),
  compareList: getRequiredElement('compare-list', HTMLDivElement),

  corsSimpleBtn: getRequiredElement('cors-simple-btn', HTMLButtonElement),
  corsPreflightBtn: getRequiredElement('cors-preflight-btn', HTMLButtonElement),
  corsBlockedBtn: getRequiredElement('cors-blocked-btn', HTMLButtonElement),
  corsLog: getRequiredElement('cors-log', HTMLUListElement),
};

function describeWeatherCode(code: number): string {
  return WEATHER_CODES[code] ?? `Код погоди ${String(code)}`;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function createAbortSignal(): AbortSignal {
  searchController?.abort();
  searchController = new AbortController();
  return AbortSignal.any([searchController.signal, AbortSignal.timeout(PREFS.timeoutMs)]);
}

function setControlsDisabled(disabled: boolean): void {
  refs.searchBtn.disabled = disabled;
  refs.refreshBtn.disabled = disabled;
  refs.testIdleBtn.disabled = disabled;
  refs.testEmptyBtn.disabled = disabled;
  refs.testErrorBtn.disabled = disabled;
  refs.quickCities.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
    btn.disabled = disabled;
  });
}

function updateCachePanel(sourceLabel: string, timestamp: number | null): void {
  refs.cacheSource.textContent = sourceLabel;
  refs.cacheTime.textContent = timestamp !== null ? formatTime(timestamp) : '—';
}

function mapHourlyItems(weather: WeatherForecastResponse): readonly HourlyForecastItem[] {
  const { time, temperature_2m, precipitation_probability, wind_speed_10m } = weather.hourly;
  const result: HourlyForecastItem[] = [];
  for (let i = 0; i < time.length; i++) {
    const timeIso = time[i];
    const temperature = temperature_2m[i];
    const windSpeed = wind_speed_10m[i];
    if (timeIso === undefined || temperature === undefined || windSpeed === undefined) {
      continue;
    }
    const precipitationProbability = precipitation_probability[i] ?? 0;
    result.push({
      index: i,
      timeIso,
      temperature,
      precipitationProbability,
      windSpeed,
    });
  }
  return result;
}

function createMetricBox(label: string, value: string): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'metric-box';

  const labelEl = document.createElement('span');
  labelEl.className = 'metric-box__label';
  labelEl.textContent = label;

  const valueEl = document.createElement('span');
  valueEl.className = 'metric-box__value';
  valueEl.textContent = value;

  box.append(labelEl, valueEl);
  return box;
}

function renderCurrentWeather(
  city: GeoCity,
  weather: WeatherForecastResponse,
  badgeText: string,
): void {
  refs.currentWeather.replaceChildren();

  const header = document.createElement('div');
  header.className = 'current-card__header';

  const title = document.createElement('h2');
  title.className = 'current-card__city';
  const locationParts = [city.name, city.admin1, city.country].filter(
    (part): part is string => typeof part === 'string' && part.length > 0,
  );
  title.textContent = locationParts.join(', ');

  const badge = document.createElement('span');
  badge.className = 'cache-badge';
  badge.textContent = badgeText;

  header.append(title, badge);

  const coords = document.createElement('p');
  coords.className = 'card__text';
  coords.textContent = `Координати: ${city.latitude.toFixed(4)}° пн. ш., ${city.longitude.toFixed(4)}° сх. д. • ${describeWeatherCode(weather.current.weather_code)}`;

  const metrics = document.createElement('div');
  metrics.className = 'current-card__metrics';
  metrics.append(
    createMetricBox('Температура', `${String(weather.current.temperature_2m)} °C`),
    createMetricBox('Відчувається як', `${String(weather.current.apparent_temperature)} °C`),
    createMetricBox('Вологість', `${String(weather.current.relative_humidity_2m)} %`),
    createMetricBox('Вітер', `${String(weather.current.wind_speed_10m)} км/год`),
  );

  refs.currentWeather.append(header, coords, metrics);
}

function createHourCard(item: HourlyForecastItem): HTMLElement {
  const card = document.createElement('article');
  card.className = 'card';

  const body = document.createElement('div');
  body.className = 'card__body';

  const title = document.createElement('h3');
  title.className = 'card__title';
  title.textContent = item.timeIso.replace('T', ' ');

  const tempEl = document.createElement('p');
  tempEl.className = 'card__text';
  tempEl.textContent = `Температура: ${String(item.temperature)} °C`;

  const precipEl = document.createElement('p');
  precipEl.className = 'card__text';
  precipEl.textContent = `Ймовірність опадів: ${String(item.precipitationProbability)}%`;

  const windEl = document.createElement('p');
  windEl.className = 'card__text';
  windEl.textContent = `Швидкість вітру: ${String(item.windSpeed)} км/год`;

  body.append(title, tempEl, precipEl, windEl);
  card.append(body);
  return card;
}

function assertNever(value: never): never {
  throw new Error(`Необроблений стан інтерфейсу: ${JSON.stringify(value)}`);
}

function setUiState(nextState: WeatherUiState): void {
  runtime.uiState = nextState;

  refs.stateIdle.hidden = nextState.status !== 'idle';
  refs.stateLoading.hidden = nextState.status !== 'loading';
  refs.stateError.hidden = nextState.status !== 'error';
  refs.stateEmpty.hidden = nextState.status !== 'empty';
  refs.stateSuccess.hidden = nextState.status !== 'ready';

  setControlsDisabled(nextState.status === 'loading');

  switch (nextState.status) {
    case 'idle':
      refs.idleMessage.textContent = nextState.hint;
      return;
    case 'loading':
      refs.loadingText.textContent = nextState.message;
      return;
    case 'empty':
      refs.emptyMessage.textContent = nextState.message;
      return;
    case 'error':
      refs.errorMessage.textContent =
        nextState.statusCode !== undefined
          ? `${nextState.message} (код стану: ${String(nextState.statusCode)})`
          : nextState.message;
      return;
    case 'ready': {
      renderCurrentWeather(nextState.payload.city, nextState.payload.weather, nextState.badgeText);
      const page = createPage(nextState.payload.hourlyItems, 1, nextState.visibleCount);
      renderPage(page, refs.hourlyList, createHourCard);
      refs.hourlyMeta.textContent = `Показано ${String(page.items.length)} із ${String(page.totalItems)} годин (стор. ${String(page.page)}/${String(page.totalPages)})`;
      refs.loadMoreBtn.hidden = !page.hasNext;
      return;
    }
    default: {
      const exhaustive: never = nextState;
      return assertNever(exhaustive);
    }
  }
}

function handleRequestError(error: unknown): void {
  if (error instanceof Error && error.name === 'AbortError') {
    return;
  }
  if (error instanceof Error && error.name === 'TimeoutError') {
    setUiState({
      status: 'error',
      message: 'Перевищено час очікування відповіді сервера (5 с). Перевірте з’єднання та повторіть запит.',
    });
    return;
  }
  if (error instanceof HttpError) {
    setUiState({
      status: 'error',
      message: error.message,
      statusCode: error.status,
    });
    return;
  }
  setUiState({
    status: 'error',
    message: error instanceof Error ? error.message : String(error),
  });
}

async function loadWeatherForCityObject(
  city: GeoCity,
  options: { readonly background?: boolean } = {},
): Promise<void> {
  runtime.lastAction = () => loadWeatherForCityObject(city);
  const signal = createAbortSignal();

  if (!options.background) {
    setUiState({ status: 'loading', message: `Завантаження прогнозу для: ${city.name}...` });
  }

  try {
    const weather = await fetchWeather(city.latitude, city.longitude, signal);
    const payload: ReadonlyWeatherPayload = {
      city,
      weather,
      hourlyItems: mapHourlyItems(weather),
    };
    const now = Date.now();
    runtime.lastPayload = payload;
    writeCache(CACHE_KEY, payload);
    updateCachePanel('Мережа (актуально)', now);
    setUiState({
      status: 'ready',
      payload,
      badgeText: `Оновлено з API о ${formatTime(now)}`,
      visibleCount: PREFS.pageSize,
    });
  } catch (error: unknown) {
    if (options.background && runtime.lastPayload) {
      return;
    }
    handleRequestError(error);
  }
}

async function handleCitySearch(query: string): Promise<void> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return;
  }

  runtime.lastAction = () => handleCitySearch(trimmed);
  const signal = createAbortSignal();
  setUiState({ status: 'loading', message: `Пошук населеного пункту «${trimmed}»...` });

  try {
    const geo = await searchCity(trimmed, signal);
    const results = geo.results ?? [];
    const city = results[0];
    if (!city) {
      setUiState({
        status: 'empty',
        query: trimmed,
        message: `За запитом «${trimmed}» населених пунктів не знайдено. Спробуйте іншу назву.`,
      });
      return;
    }

    const weather = await fetchWeather(city.latitude, city.longitude, signal);
    const payload: ReadonlyWeatherPayload = {
      city,
      weather,
      hourlyItems: mapHourlyItems(weather),
    };
    const now = Date.now();
    runtime.lastPayload = payload;
    writeCache(CACHE_KEY, payload);
    updateCachePanel('Мережа (актуально)', now);
    setUiState({
      status: 'ready',
      payload,
      badgeText: `Оновлено з API о ${formatTime(now)}`,
      visibleCount: PREFS.pageSize,
    });
  } catch (error: unknown) {
    handleRequestError(error);
  }
}

async function triggerError400Test(): Promise<void> {
  runtime.lastAction = () => triggerError400Test();
  const signal = createAbortSignal();
  setUiState({
    status: 'loading',
    message: 'Виконання тестового запиту з некоректними координатами (latitude=200)...',
  });

  try {
    await fetchBrokenWeather(signal);
  } catch (error: unknown) {
    handleRequestError(error);
  }
}

function createCompareCard(
  name: string,
  weatherData: WeatherForecastResponse | null,
  errorReason: string | null = null,
): HTMLElement {
  const card = document.createElement('article');
  card.className = errorReason !== null ? 'card card--rejected' : 'card';

  const body = document.createElement('div');
  body.className = 'card__body';

  const title = document.createElement('h3');
  title.className = 'card__title';
  title.textContent = name;

  const status = document.createElement('p');
  status.className = 'card__status';
  status.textContent = errorReason !== null ? 'Статус: rejected' : 'Статус: fulfilled';

  const details = document.createElement('p');
  details.className = 'card__text';
  details.textContent =
    errorReason !== null || weatherData === null
      ? `Помилка: ${errorReason ?? 'невідома помилка'}`
      : `${String(weatherData.current.temperature_2m)} °C • ${describeWeatherCode(weatherData.current.weather_code)} • Вітер ${String(weatherData.current.wind_speed_10m)} км/год`;

  body.append(title, status, details);
  card.append(body);
  return card;
}

async function runBenchmarkComparison(): Promise<void> {
  refs.compareBenchmarkBtn.disabled = true;
  refs.compareSettledBtn.disabled = true;
  refs.compareTiming.textContent = 'Вимірювання послідовного та паралельного завантаження...';
  refs.compareList.replaceChildren();

  try {
    const tSeqStart = performance.now();
    for (const city of COMPARE_CITIES) {
      await fetchWeather(city.latitude, city.longitude);
    }
    const seqMs = Math.round(performance.now() - tSeqStart);

    const tParStart = performance.now();
    const parResults = await Promise.all(
      COMPARE_CITIES.map((city) => fetchWeather(city.latitude, city.longitude)),
    );
    const parMs = Math.round(performance.now() - tParStart);

    const speedup = parMs > 0 ? (seqMs / parMs).toFixed(2) : '—';
    refs.compareTiming.textContent = `Послідовно: ${String(seqMs)} мс | Promise.all: ${String(parMs)} мс (прискорення ×${speedup})`;

    const fragment = document.createDocumentFragment();
    COMPARE_CITIES.forEach((city, idx) => {
      const result = parResults[idx];
      if (result) {
        fragment.append(createCompareCard(city.name, result));
      }
    });
    refs.compareList.append(fragment);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    refs.compareTiming.textContent = `Помилка Promise.all: ${message}`;
  } finally {
    refs.compareBenchmarkBtn.disabled = false;
    refs.compareSettledBtn.disabled = false;
  }
}

async function runAllSettledTest(): Promise<void> {
  refs.compareBenchmarkBtn.disabled = true;
  refs.compareSettledBtn.disabled = true;
  refs.compareTiming.textContent =
    'Виконання Promise.allSettled (3 валідних міста + 1 збій lat=200)...';
  refs.compareList.replaceChildren();

  const citiesWithBroken: readonly CompareCity[] = [
    ...COMPARE_CITIES,
    { name: 'Некоректні координати (lat=200)', latitude: 200, longitude: 32.06 },
  ];

  const tStart = performance.now();
  const settled = await Promise.allSettled(
    citiesWithBroken.map((city) => fetchWeather(city.latitude, city.longitude)),
  );
  const ms = Math.round(performance.now() - tStart);

  const okCount = settled.filter((r) => r.status === 'fulfilled').length;
  const failCount = settled.length - okCount;
  refs.compareTiming.textContent = `Promise.allSettled: ${String(ms)} мс • успішно: ${String(okCount)}, відхилено: ${String(failCount)}`;

  const fragment = document.createDocumentFragment();
  settled.forEach((entry, idx) => {
    const cityEntry = citiesWithBroken[idx];
    if (!cityEntry) {
      return;
    }
    if (entry.status === 'fulfilled') {
      fragment.append(createCompareCard(cityEntry.name, entry.value));
    } else {
      const reasonText =
        entry.reason instanceof Error ? entry.reason.message : String(entry.reason);
      fragment.append(createCompareCard(cityEntry.name, null, reasonText));
    }
  });
  refs.compareList.append(fragment);

  refs.compareBenchmarkBtn.disabled = false;
  refs.compareSettledBtn.disabled = false;
}

function appendCorsLog(text: string, isError: boolean = false): void {
  const li = document.createElement('li');
  li.className = isError ? 'cors-log__item cors-log__item--error' : 'cors-log__item';
  li.textContent = `[${formatTime(Date.now())}] ${text}`;
  refs.corsLog.prepend(li);
}

async function handleCorsSimple(): Promise<void> {
  const result = await corsSimpleGet();
  if (result.ok) {
    appendCorsLog(
      `Простий GET /posts/1 → HTTP ${String(result.value.status)}, заголовок: "${result.value.data.title}" (1 запис у Network, без OPTIONS).`,
    );
  } else {
    appendCorsLog(`Помилка простого GET: ${result.error.message}`, true);
  }
}

async function handleCorsPreflight(): Promise<void> {
  const result = await corsPreflightPost();
  if (result.ok) {
    appendCorsLog(
      `Preflight OPTIONS + POST /posts → HTTP ${String(result.value.status)}, створено id=${String(result.value.data.id)} (у Network → All видно 2 записи: OPTIONS і POST).`,
    );
  } else {
    appendCorsLog(`Помилка preflight POST: ${result.error.message}`, true);
  }
}

async function handleCorsBlocked(): Promise<void> {
  try {
    await corsBlockedRequest();
    appendCorsLog('Несподіваний успіх example.com');
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : 'Error';
    const message = error instanceof Error ? error.message : String(error);
    appendCorsLog(
      `Заблоковано CORS (example.com) → ${name}: ${message}. Перевірте деталі у Console та Network.`,
      true,
    );
  }
}

function bindEvents(): void {
  const debouncedSearch = debounce((value: string) => {
    void handleCitySearch(value);
  }, 400);

  refs.cityInput.addEventListener('input', (event: Event) => {
    const field = event.currentTarget;
    if (!(field instanceof HTMLInputElement)) {
      return;
    }
    debouncedSearch(field.value);
  });

  refs.searchForm.addEventListener('submit', (event: SubmitEvent) => {
    event.preventDefault();
    void handleCitySearch(refs.cityInput.value);
  });

  refs.quickCities.addEventListener('click', (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const btn = target.closest<HTMLButtonElement>('button[data-city]');
    const cityName = btn?.dataset['city'];
    if (!cityName) {
      return;
    }
    refs.cityInput.value = cityName;
    void handleCitySearch(cityName);
  });

  refs.refreshBtn.addEventListener('click', () => {
    const targetCity = runtime.lastPayload ? runtime.lastPayload.city : DEFAULT_CITY;
    void loadWeatherForCityObject(targetCity);
  });

  refs.clearCacheBtn.addEventListener('click', () => {
    clearCache(CACHE_KEY);
    updateCachePanel('Кеш очищено', null);
  });

  refs.retryBtn.addEventListener('click', () => {
    if (runtime.lastAction) {
      void runtime.lastAction();
    } else {
      void loadWeatherForCityObject(DEFAULT_CITY);
    }
  });

  refs.loadMoreBtn.addEventListener('click', () => {
    if (runtime.uiState.status !== 'ready') {
      return;
    }
    setUiState({
      ...runtime.uiState,
      visibleCount: runtime.uiState.visibleCount + PREFS.pageSize,
    });
  });

  refs.testIdleBtn.addEventListener('click', () => {
    searchController?.abort();
    setUiState({
      status: 'idle',
      hint: 'Стан очікування (idle): введіть місто в поле пошуку або натисніть «Оновити».',
    });
  });

  refs.testEmptyBtn.addEventListener('click', () => {
    refs.cityInput.value = 'НеіснуючеМісто12345';
    void handleCitySearch('НеіснуючеМісто12345');
  });

  refs.testErrorBtn.addEventListener('click', () => {
    void triggerError400Test();
  });

  refs.compareBenchmarkBtn.addEventListener('click', () => {
    void runBenchmarkComparison();
  });

  refs.compareSettledBtn.addEventListener('click', () => {
    void runAllSettledTest();
  });

  refs.corsSimpleBtn.addEventListener('click', () => {
    void handleCorsSimple();
  });

  refs.corsPreflightBtn.addEventListener('click', () => {
    void handleCorsPreflight();
  });

  refs.corsBlockedBtn.addEventListener('click', () => {
    void handleCorsBlocked();
  });
}

function init(): void {
  if (import.meta.env.VITE_APP_TITLE) {
    document.title = import.meta.env.VITE_APP_TITLE;
    refs.brandTitle.textContent = import.meta.env.VITE_APP_TITLE;
  }
  refs.envMode.textContent = import.meta.env.MODE;
  refs.envApiUrl.textContent = WEATHER_API_URL;

  bindEvents();

  const cached = readFreshCache(CACHE_KEY, isWeatherPayload, CACHE_TTL_MS);
  if (cached) {
    const statusLabel = cached.isFresh ? 'З кешу (свіжий)' : 'З кешу (застарів > 5 хв)';
    runtime.lastPayload = cached.data;
    updateCachePanel(statusLabel, cached.timestamp);
    setUiState({
      status: 'ready',
      payload: cached.data,
      badgeText: `${statusLabel}, збережено о ${formatTime(cached.timestamp)}`,
      visibleCount: PREFS.pageSize,
    });
    void loadWeatherForCityObject(cached.data.city, { background: true });
  } else {
    setUiState(runtime.uiState);
    void loadWeatherForCityObject(DEFAULT_CITY);
  }
}

init();
