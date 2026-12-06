async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Błąd serwera (${res.status})`);
  }
  return data;
}

export const api = {
  me: () => request('/api/auth/me'),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  getState: () => request('/api/state'),
  addEntry: (payload) => request('/api/entries', { method: 'POST', body: JSON.stringify(payload) }),
  updateEntry: (id, payload) => request(`/api/entries/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteEntry: (id) => request(`/api/entries/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  bulkImport: (items) => request('/api/entries/bulk', { method: 'POST', body: JSON.stringify({ items }) }),
  updateFx: (rates) => request('/api/fx', { method: 'PUT', body: JSON.stringify(rates) }),
  setInitialBalance: (initialBalance, year, month) =>
    request('/api/networth/initial-balance', { method: 'PUT', body: JSON.stringify({ initialBalance, year, month }) }),
  addNetWorthItem: (payload) => request('/api/networth/items', { method: 'POST', body: JSON.stringify(payload) }),
  deleteNetWorthItem: (id, year, month) =>
    request(`/api/networth/items/${encodeURIComponent(id)}?year=${year}&month=${month}`, { method: 'DELETE' }),
  saveNetWorthSnapshot: (year, month) =>
    request('/api/networth/snapshot', { method: 'POST', body: JSON.stringify({ year, month }) }),
  restoreBackup: (payload) => request('/api/backup/restore', { method: 'POST', body: JSON.stringify(payload) }),
  resetAllData: () => request('/api/reset', { method: 'POST' })
};
