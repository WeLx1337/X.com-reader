async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  me: () => request('/api/auth/me'),
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  updatePreferences: (prefs) =>
    request('/api/auth/preferences', { method: 'PATCH', body: JSON.stringify(prefs) }),
  scrape: (url) =>
    request('/api/scrape', { method: 'POST', body: JSON.stringify({ url }) }),
  trending: () => request('/api/trending'),
  saveGuestArticle: (article) =>
    request('/api/articles/save-guest', { method: 'POST', body: JSON.stringify({ article }) }),
  listArticles: () => request('/api/articles'),
  getArticle: (id) => request(`/api/articles/${encodeURIComponent(id)}`),
  updateProgress: (id, payload) =>
    request(`/api/articles/${encodeURIComponent(id)}/progress`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteArticle: (id) =>
    request(`/api/articles/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
