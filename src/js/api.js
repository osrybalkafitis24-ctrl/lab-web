// Мережевий модуль: Fetch API, HttpError, retry для ідемпотентних методів, Open-Meteo та CORS

const IDEMPOTENT_METHODS = new Set(['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS']);

export const WEATHER_API_URL =
  import.meta.env.VITE_API_URL || 'https://api.open-meteo.com/v1/forecast';

export class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

export async function request(
  url,
  { method = 'GET', body = null, signal = null, headers = {} } = {},
) {
  const normalizedMethod = method.toUpperCase();
  const finalHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  const fetchOptions = {
    method: normalizedMethod,
    headers: finalHeaders,
  };

  if (signal) {
    fetchOptions.signal = signal;
  }

  if (body !== null && body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
  }

  const response = await fetch(url, fetchOptions);

  let data = null;
  const rawText = await response.text();
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch (parseError) {
      throw new HttpError(
        response.status,
        `Некоректний JSON у відповіді сервера (HTTP ${response.status})`,
        parseError,
      );
    }
  }

  if (!response.ok) {
    const reason =
      data && typeof data.reason === 'string'
        ? data.reason
        : response.statusText || 'Помилка сервера';
    throw new HttpError(response.status, `HTTP ${response.status}: ${reason}`, data);
  }

  return data;
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

export async function requestWithRetry(url, options = {}, maxAttempts = 3) {
  const method = (options.method || 'GET').toUpperCase();
  const canRetry = IDEMPOTENT_METHODS.has(method);
  const attempts = canRetry ? maxAttempts : 1;

  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await request(url, options);
    } catch (error) {
      lastError = error;

      const isAbortOrTimeout = error.name === 'AbortError' || error.name === 'TimeoutError';
      const isClientError =
        error instanceof HttpError &&
        error.status >= 400 &&
        error.status < 500 &&
        error.status !== 429;

      if (isAbortOrTimeout || isClientError || attempt === attempts) {
        throw error;
      }

      const delayMs = 500 * Math.pow(2, attempt - 1);
      await sleep(delayMs, options.signal);
    }
  }

  throw lastError;
}

export function searchCity(query, signal) {
  const params = new URLSearchParams({
    name: query,
    count: '5',
    language: 'uk',
    format: 'json',
  });
  return requestWithRetry(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal });
}

export function fetchWeather(lat, lon, signal) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code',
    hourly: 'temperature_2m,precipitation_probability,wind_speed_10m',
    forecast_days: '5',
    timezone: 'auto',
  });
  return requestWithRetry(`${WEATHER_API_URL}?${params}`, { signal });
}

export function fetchBrokenWeather(signal) {
  return fetchWeather(200, 32.06, signal);
}

export async function corsSimpleGet() {
  const response = await fetch('https://jsonplaceholder.typicode.com/posts/1');
  if (!response.ok) {
    throw new HttpError(response.status, `HTTP ${response.status}`);
  }
  return {
    status: response.status,
    data: await response.json(),
  };
}

export async function corsPreflightPost() {
  const data = await request('https://jsonplaceholder.typicode.com/posts', {
    method: 'POST',
    body: {
      title: 'Перевірка CORS preflight (ЛР5)',
      body: 'Надсилання JSON із Content-Type: application/json викликає попередній запит OPTIONS.',
      userId: 1,
    },
  });
  return { status: 201, data };
}

export async function corsBlockedRequest() {
  const response = await fetch('https://example.com/');
  return response.text();
}
