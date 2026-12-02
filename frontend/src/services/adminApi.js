import { api } from './api';

const authHeader = (token) => ({
  headers: {
    Authorization: `Bearer ${token}`,
  },
});

export async function adminLogin(password) {
  const { data } = await api.post('/admin/login', { password });
  return data;
}

export async function verifyAdminSession(token) {
  const { data } = await api.get('/admin/session', authHeader(token));
  return data;
}

export async function fetchAdminStats(token) {
  const tzOffsetMinutes = new Date().getTimezoneOffset();
  const { data } = await api.get('/admin/stats', {
    ...authHeader(token),
    params: { tzOffsetMinutes },
  });
  return data;
}

export async function cleanupTodayChat(token) {
  const tzOffsetMinutes = new Date().getTimezoneOffset();
  const { data } = await api.post(
    '/admin/cleanup/today',
    { tzOffsetMinutes },
    authHeader(token)
  );
  return data;
}

export async function cleanupDateChat(token, date) {
  const tzOffsetMinutes = new Date().getTimezoneOffset();
  const { data } = await api.post(
    '/admin/cleanup/date',
    { date, tzOffsetMinutes },
    authHeader(token)
  );
  return data;
}

export async function cleanupAllChat(token, confirmText) {
  const { data } = await api.post(
    '/admin/cleanup/all',
    { confirmText },
    authHeader(token)
  );
  return data;
}
