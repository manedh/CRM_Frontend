// Fallback list. The Call dialog first tries the backend master list (GET /master/call-outcomes).
export const CALL_OUTCOMES = [
  { value: 'INTERESTED', label: 'Interested' },
  { value: 'CALL_BACK', label: 'Asked to call back' },
  { value: 'ANSWERED', label: 'Spoke, no decision' },
  { value: 'NOT_INTERESTED', label: 'Not interested' },
  { value: 'NO_ANSWER', label: 'No answer' },
  { value: 'BUSY', label: 'Busy' },
  { value: 'COMPLETED', label: 'Completed' },
];
