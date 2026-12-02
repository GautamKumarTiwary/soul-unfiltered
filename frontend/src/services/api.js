import axios from 'axios';
import { API_URL } from '../utils/constants';

export const api = axios.create({
  baseURL: API_URL,
  timeout: 20000,
});

export async function validateDisplayName(displayName) {
  const { data } = await api.post('/session/validate-name', { displayName });
  return data;
}

export async function fetchPresence() {
  const { data } = await api.get('/presence');
  return data;
}

export async function fetchS8ulChessVideos({ refresh = false } = {}) {
  const { data } = await api.get('/youtube/s8ul-chess', {
    params: refresh ? { refresh: '1' } : undefined,
  });
  return data;
}

export async function fetchMessages({ before, limit = 40 } = {}) {
  const params = { limit };
  if (before) params.before = before;
  const { data } = await api.get('/messages', { params });
  return data;
}

export async function uploadMediaFile({ file, visitorId, onProgress }) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('visitorId', visitorId);

  const { data } = await api.post('/media/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
      'x-visitor-id': visitorId,
    },
    timeout: 120000,
    onUploadProgress: (event) => {
      if (typeof onProgress === 'function' && event.total) {
        const pct = Math.min(99, Math.round((event.loaded * 100) / event.total));
        onProgress(pct);
      }
    },
  });

  if (typeof onProgress === 'function') onProgress(100);
  return data.media;
}

