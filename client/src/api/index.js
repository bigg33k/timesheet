async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  // Clients
  getClients: () => request('/api/clients'),
  getClient: (id) => request(`/api/clients/${id}`),
  createClient: (data) => request('/api/clients', { method: 'POST', body: data }),
  updateClient: (id, data) => request(`/api/clients/${id}`, { method: 'PUT', body: data }),
  deleteClient: (id) => request(`/api/clients/${id}`, { method: 'DELETE' }),

  // Time entries
  getEntries: (params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString();
    return request(`/api/time-entries${q ? '?' + q : ''}`);
  },
  createEntry: (data) => request('/api/time-entries', { method: 'POST', body: data }),
  updateEntry: (id, data) => request(`/api/time-entries/${id}`, { method: 'PUT', body: data }),
  deleteEntry: (id) => request(`/api/time-entries/${id}`, { method: 'DELETE' }),

  // Invoices
  getInvoices: (params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString();
    return request(`/api/invoices${q ? '?' + q : ''}`);
  },
  getInvoice: (id) => request(`/api/invoices/${id}`),
  getNextInvoiceNumber: () => request('/api/invoices/next-number'),
  createInvoice: (data) => request('/api/invoices', { method: 'POST', body: data }),
  updateInvoice: (id, data) => request(`/api/invoices/${id}`, { method: 'PUT', body: data }),
  updateInvoiceStatus: (id, status, paid_date) =>
    request(`/api/invoices/${id}/status`, { method: 'PATCH', body: { status, paid_date } }),
  deleteInvoice: (id) => request(`/api/invoices/${id}`, { method: 'DELETE' }),

  // Backup
  restoreBackup: (backup) => request('/api/backup/restore', { method: 'POST', body: backup }),

  // Stats
  getStats: () => request('/api/stats'),
};
