export function assignedDateFilterPatch(from, to) {
  return {
    assignedFrom: from || null,
    assignedTo: to || null,
    page: 0,
  };
}

export function leadListIsLoading(query) {
  return query.isLoading || query.isPlaceholderData;
}
