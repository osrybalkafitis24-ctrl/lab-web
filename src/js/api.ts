// Типізований мережевий модуль: HttpError, Result<T, E>, requestJson<T> із захисником типу, Open-Meteo та CORS

import {
  isGeocodingResponse,
  isJsonPlaceholderPost,
  isRecord,
  isWeatherForecastResponse,
  type GeocodingResponse,
  type JsonPlaceholderPost,
  type WeatherForecastResponse,
} from '@/types/weather.ts';

export type HttpMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS';
export type TypeGuard<T> = (value: unknown) => value is T;

export type Result<T, E extends Error = Error> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export interface RequestOptions {
  readonly method?: HttpMethod;
  readonly body?: unknown;
  readonly signal?: AbortSignal | null;
  readonly headers?: Record<string, string>;
}

const IDEMPOTENT_METHODS: ReadonlySet<HttpMethod> = new Set([
  'GET',
  'HEAD',
  'PUT',
  'DELETE',
  'OPTIONS',
]);

export const WEATHER_API_URL: string =
  import.meta.env.VITE_API_URL || 'https://api.open-meteo.com/v1/forecast';

export class HttpError extends Error {
  public readonly status: number;
  public readonly details: unknown;

  constructor(status: number, message: string, details: unknown = null) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function fail<E extends Error>(error: E): Result<never, E> {
  return { ok: false, error };
}

async function requestRawJson(url: string, options: RequestOptions = {}): Promise<unknown> {
  const method: HttpMethod = options.method ?? 'GET';
  const finalHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  const fetchOptions: RequestInit = {
    method,
    headers: finalHeaders,
  };

  if (options.signal) {
    fetchOptions.signal = options.signal;
  }

  if (options.body !== null && options.body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(options.body);
  }

  const response = await fetch(url, fetchOptions);

  let data: unknown = null;
  const rawText = await response.text();
  if (rawText) {
    try {
      data = JSON.parse(rawText) as unknown;
    } catch (parseError: unknown) {
      throw new HttpError(
        response.status,
        `Некоректний JSON у відповіді сервера (HTTP ${String(response.status)})`,
        parseError,
      );
    }
  }

  if (!response.ok) {
    const reason =
      isRecord(data) && typeof data['reason'] === 'string'
        ? data['reason']
        : response.statusText || 'Помилка сервера';
    throw new HttpError(response.status, `HTTP ${String(response.status)}: ${reason}`, data);
  }

  return data;
}

export async function requestJson<T>(
  url: string,
  guard: TypeGuard<T>,
  options: RequestOptions = {},
): Promise<T> {
  const raw = await requestRawJson(url, options);
  if (!guard(raw)) {
    throw new HttpError(502, 'Неочікувана структура JSON-відповіді сервера', raw);
  }
  return raw;
}

function toAbortError(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  return new DOMException('Запит скасовано', 'AbortError');
}

function sleep(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(toAbortError(signal));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(toAbortError(signal));
      },
      { once: true },
    );
  });
}

export async function requestWithRetry<T>(
  url: string,
  guard: TypeGuard<T>,
  options: RequestOptions = {},
  maxAttempts: number = 3,
): Promise<T> {
  const method: HttpMethod = options.method ?? 'GET';
  const attempts = IDEMPOTENT_METHODS.has(method) ? maxAttempts : 1;

  let lastError: unknown = new Error('Невідома помилка запиту');
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await requestJson(url, guard, options);
    } catch (error: unknown) {
      lastError = error;

      const isAbortOrTimeout =
        error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError');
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

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export function searchCity(query: string, signal?: AbortSignal): Promise<GeocodingResponse> {
  const params = new URLSearchParams({
    name: query,
    count: '5',
    language: 'uk',
    format: 'json',
  });
  const options: RequestOptions = signal ? { signal } : {};
  return requestWithRetry(
    `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
    isGeocodingResponse,
    options,
  );
}

export function fetchWeather(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<WeatherForecastResponse> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code',
    hourly: 'temperature_2m,precipitation_probability,wind_speed_10m',
    forecast_days: '5',
    timezone: 'auto',
  });
  const options: RequestOptions = signal ? { signal } : {};
  return requestWithRetry(
    `${WEATHER_API_URL}?${params.toString()}`,
    isWeatherForecastResponse,
    options,
  );
}

export function fetchBrokenWeather(signal?: AbortSignal): Promise<WeatherForecastResponse> {
  return fetchWeather(200, 32.06, signal);
}

export interface CorsPostResult {
  readonly status: number;
  readonly data: JsonPlaceholderPost;
}

export async function corsSimpleGet(): Promise<Result<CorsPostResult, HttpError>> {
  try {
    const response = await fetch('https://jsonplaceholder.typicode.com/posts/1');
    if (!response.ok) {
      return fail(new HttpError(response.status, `HTTP ${String(response.status)}`));
    }
    const raw: unknown = await response.json();
    if (!isJsonPlaceholderPost(raw)) {
      return fail(new HttpError(502, 'Неочікувана структура відповіді /posts/1', raw));
    }
    return ok({ status: response.status, data: raw });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return fail(new HttpError(0, message, error));
  }
}

export async function corsPreflightPost(): Promise<Result<CorsPostResult, HttpError>> {
  try {
    const data = await requestJson(
      'https://jsonplaceholder.typicode.com/posts',
      isJsonPlaceholderPost,
      {
        method: 'POST',
        body: {
          title: 'Перевірка CORS preflight (ЛР6 TypeScript)',
          body: 'Надсилання JSON із Content-Type: application/json викликає попередній запит OPTIONS.',
          userId: 1,
        },
      },
    );
    return ok({ status: 201, data });
  } catch (error: unknown) {
    if (error instanceof HttpError) {
      return fail(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    return fail(new HttpError(0, message, error));
  }
}

export async function corsBlockedRequest(): Promise<string> {
  const response = await fetch('https://example.com/');
  return response.text();
}
