// Узагальнений тип Page<T> для списків із пагінацією та типізована функція відображення (варіант 3)

export interface Page<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
  readonly hasPrev: boolean;
}

export function createPage<T>(
  allItems: readonly T[],
  page: number = 1,
  pageSize: number = 24,
): Page<T> {
  const safeSize = Math.max(1, pageSize);
  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * safeSize;
  const items = allItems.slice(start, start + safeSize);

  return {
    items,
    page: currentPage,
    pageSize: safeSize,
    totalItems,
    totalPages,
    hasNext: currentPage < totalPages,
    hasPrev: currentPage > 1,
  };
}

export function renderPage<T>(
  page: Page<T>,
  container: HTMLElement,
  renderItem: (item: T, index: number) => HTMLElement,
): void {
  const fragment = document.createDocumentFragment();
  page.items.forEach((item, index) => {
    fragment.append(renderItem(item, index));
  });
  container.replaceChildren(fragment);
}
