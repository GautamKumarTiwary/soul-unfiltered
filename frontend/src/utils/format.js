import { BACKEND_ORIGIN } from './constants';

export function formatTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateDivider(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMsg = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday - startOfMsg) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const AVATAR_TONES = [
  'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
  'bg-teal-500/15 text-teal-300 border-teal-500/25',
  'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
  'bg-lime-500/15 text-lime-300 border-lime-500/25',
  'bg-zinc-700/60 text-zinc-200 border-zinc-600/50',
];

export function getAvatarTone(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function resolveMediaUrl(media) {
  if (!media?.url) return '';
  if (media.url.startsWith('http://') || media.url.startsWith('https://')) {
    return media.url;
  }
  return `${BACKEND_ORIGIN}${media.url}`;
}

export function formatFileSize(bytes = 0) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getVideoDuration(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    video.onloadedmetadata = () => {
      const duration = video.duration;
      cleanup();
      resolve(Number.isFinite(duration) ? duration : 0);
    };

    video.onerror = () => {
      cleanup();
      reject(new Error('Could not read video metadata. Please select a valid MP4 video.'));
    };

    video.src = objectUrl;
  });
}

