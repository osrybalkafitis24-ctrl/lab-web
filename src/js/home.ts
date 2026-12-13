// Точка входу 1 (src/index.html): демонстрація TypeScript 6.0, strictImportMetaEnv і спільного чанка utils.ts

import { isWeatherPayload } from '@/types/weather.ts';
import { CACHE_KEY, readFreshCache } from '@/js/utils.ts';

function initHomePage(): void {
  const modeEl = document.getElementById('home-env-mode');
  const apiEl = document.getElementById('home-env-api');
  const cityEl = document.getElementById('home-cached-city');

  if (modeEl) {
    modeEl.textContent = import.meta.env.MODE;
  }

  if (apiEl) {
    apiEl.textContent = import.meta.env.VITE_API_URL || 'не задано';
  }

  if (cityEl) {
    const cached = readFreshCache(CACHE_KEY, isWeatherPayload);
    cityEl.textContent = cached ? cached.data.city.name : 'ще немає';
  }
}

initHomePage();
