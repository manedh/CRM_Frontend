import c, { unwrap } from './axiosClient';

export const settingsApi = {
  available: true,
  getSystem: () => unwrap(c.get('/settings/system')),
  updateSystem: (body) => unwrap(c.put('/settings/system', body)),
  getReminders: () => unwrap(c.get('/settings/reminders')),
  updateReminders: (body) => unwrap(c.put('/settings/reminders', body)),
};
