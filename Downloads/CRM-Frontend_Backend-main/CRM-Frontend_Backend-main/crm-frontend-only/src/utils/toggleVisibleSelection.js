export function toggleVisibleSelection(selectedIds, visibleIds, currentlyAllVisibleSelected) {
  const visible = new Set(visibleIds);
  const selected = new Set(selectedIds);
  if (currentlyAllVisibleSelected) {
    return [...selected].filter((id) => !visible.has(id));
  }
  return [...new Set([...selected, ...visible])];
}

export function toggleSelectedId(selectedIds, id) {
  const selected = new Set(selectedIds);
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  return [...selected];
}
