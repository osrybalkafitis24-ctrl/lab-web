// Точка входу 1 (src/index.html): демонстрація псевдоніма @, змінних оточення та спільного чанка utils.js

import { CACHE_KEY, readFreshCache } from '@/js/utils.js';

function initHomePage() {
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
    const cached = readFreshCache(CACHE_KEY);
    cityEl.textContent = cached?.data?.city?.name || 'ще немає';
  }
}

initHomePage();
