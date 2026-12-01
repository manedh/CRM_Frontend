export function mergeSearchParams(previous, patch, { resetPage = true } = {}) {
  const next = new URLSearchParams(previous);

  Object.entries(patch).forEach(([key, value]) => {
    if (value === '' || value == null) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
  });

  if (resetPage && !('page' in patch)) {
    next.delete('page');
  }

  return next;
}
