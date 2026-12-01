export function paginateList(rows, filters = {}) {
  const items = Array.isArray(rows) ? rows : [];
  const page = Math.max(Number(filters.page) || 0, 0);
  const size = Math.min(Math.max(Number(filters.size) || 25, 1), 100);
  const start = page * size;

  return {
    content: items.slice(start, start + size),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.ceil(items.length / size),
  };
}