// Узагальнений хелпер безпечного пошуку DOM-елементів із перевіркою null та instanceof

export function getRequiredElement<T extends HTMLElement>(
  id: string,
  ctor: new () => T,
): T {
  const el = document.getElementById(id);
  if (!(el instanceof ctor)) {
    throw new Error(`Обов'язковий DOM-елемент #${id} не знайдено або має інший тип`);
  }
  return el;
}
