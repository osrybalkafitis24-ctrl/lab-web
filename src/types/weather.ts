// Типи предметної області Open-Meteo, дискриміноване об'єднання станів (варіант 3),
// утилітарні типи та захисники типу (unknown -> is)

export interface GeoCity {
  readonly id: number;
  readonly name: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly country?: string;
  readonly admin1?: string;
  readonly elevation?: number;
}

export interface CurrentWeather {
  readonly temperature_2m: number;
  readonly relative_humidity_2m: number;
  readonly apparent_temperature: number;
  readonly wind_speed_10m: number;
  readonly weather_code: number;
  readonly time?: string;
}

export interface HourlyWeatherSeries {
  readonly time: readonly string[];
  readonly temperature_2m: readonly number[];
  readonly precipitation_probability: readonly number[];
  readonly wind_speed_10m: readonly number[];
}

export interface WeatherForecastResponse {
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly current: CurrentWeather;
  readonly hourly: HourlyWeatherSeries;
}

export interface GeocodingResponse {
  readonly results?: readonly GeoCity[];
}

export interface HourlyForecastItem {
  readonly index: number;
  readonly timeIso: string;
  readonly temperature: number;
  readonly precipitationProbability: number;
  readonly windSpeed: number;
}

export interface WeatherPayload {
  readonly city: GeoCity;
  readonly weather: WeatherForecastResponse;
  readonly hourlyItems: readonly HourlyForecastItem[];
}

export interface JsonPlaceholderPost {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly userId: number;
}

export interface SearchPreferences {
  readonly defaultCityName: string;
  readonly pageSize: number;
  readonly timeoutMs: number;
}

// --- Утилітарні типи (Pick, Omit, Partial, Readonly, Record) ---

export type CompareCity = Pick<GeoCity, 'name' | 'latitude' | 'longitude'>;
export type CityDraft = Omit<GeoCity, 'id'>;
export type SearchPreferencesPatch = Partial<SearchPreferences>;
export type ReadonlyWeatherPayload = Readonly<WeatherPayload>;
export type WeatherCodeDictionary = Readonly<Record<number, string>>;

// --- Дискриміноване об'єднання 5 станів інтерфейсу (варіант 3) ---

export type WeatherUiState =
  | { readonly status: 'idle'; readonly hint: string }
  | { readonly status: 'loading'; readonly message: string }
  | {
      readonly status: 'ready';
      readonly payload: ReadonlyWeatherPayload;
      readonly badgeText: string;
      readonly visibleCount: number;
    }
  | { readonly status: 'empty'; readonly query: string; readonly message: string }
  | { readonly status: 'error'; readonly message: string; readonly statusCode?: number };

// --- Власні захисники типу (Type Guards з предикатом is) ---

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item): item is string => typeof item === 'string');
}

function isNumberArray(value: unknown): value is readonly number[] {
  return Array.isArray(value) && value.every((item): item is number => typeof item === 'number');
}

export function isGeoCity(value: unknown): value is GeoCity {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value['id'] === 'number' &&
    typeof value['name'] === 'string' &&
    typeof value['latitude'] === 'number' &&
    typeof value['longitude'] === 'number' &&
    (value['country'] === undefined || typeof value['country'] === 'string') &&
    (value['admin1'] === undefined || typeof value['admin1'] === 'string') &&
    (value['elevation'] === undefined || typeof value['elevation'] === 'number')
  );
}

export function isGeocodingResponse(value: unknown): value is GeocodingResponse {
  if (!isRecord(value)) {
    return false;
  }
  const results = value['results'];
  return results === undefined || (Array.isArray(results) && results.every(isGeoCity));
}

export function isCurrentWeather(value: unknown): value is CurrentWeather {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value['temperature_2m'] === 'number' &&
    typeof value['relative_humidity_2m'] === 'number' &&
    typeof value['apparent_temperature'] === 'number' &&
    typeof value['wind_speed_10m'] === 'number' &&
    typeof value['weather_code'] === 'number' &&
    (value['time'] === undefined || typeof value['time'] === 'string')
  );
}

export function isHourlyWeatherSeries(value: unknown): value is HourlyWeatherSeries {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isStringArray(value['time']) &&
    isNumberArray(value['temperature_2m']) &&
    isNumberArray(value['precipitation_probability']) &&
    isNumberArray(value['wind_speed_10m'])
  );
}

export function isWeatherForecastResponse(value: unknown): value is WeatherForecastResponse {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value['latitude'] === 'number' &&
    typeof value['longitude'] === 'number' &&
    typeof value['timezone'] === 'string' &&
    isCurrentWeather(value['current']) &&
    isHourlyWeatherSeries(value['hourly'])
  );
}

export function isHourlyForecastItem(value: unknown): value is HourlyForecastItem {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value['index'] === 'number' &&
    typeof value['timeIso'] === 'string' &&
    typeof value['temperature'] === 'number' &&
    typeof value['precipitationProbability'] === 'number' &&
    typeof value['windSpeed'] === 'number'
  );
}

export function isWeatherPayload(value: unknown): value is WeatherPayload {
  if (!isRecord(value)) {
    return false;
  }
  const items = value['hourlyItems'];
  return (
    isGeoCity(value['city']) &&
    isWeatherForecastResponse(value['weather']) &&
    Array.isArray(items) &&
    items.every(isHourlyForecastItem)
  );
}

export function isJsonPlaceholderPost(value: unknown): value is JsonPlaceholderPost {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value['id'] === 'number' &&
    typeof value['title'] === 'string' &&
    typeof value['body'] === 'string' &&
    typeof value['userId'] === 'number'
  );
}
