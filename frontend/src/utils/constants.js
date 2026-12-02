export const API_URL =
  import.meta.env.VITE_API_URL || 'https://soul-unfiltered.onrender.com/api';
export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || 'https://soul-unfiltered.onrender.com';

export const BACKEND_ORIGIN = API_URL.replace(/\/api\/?$/, '');

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_SIZE_BYTES = 30 * 1024 * 1024; // 30 MB
export const MAX_VIDEO_DURATION_SEC = 30;
export const MAX_MESSAGE_LENGTH = 1000;

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ALLOWED_VIDEO_TYPES = ['video/mp4'];

export const REACTION_EMOJIS = ['🔥', '❤️', '😂', '🏆', '👏', '💀'];

export const COMPOSER_EMOJIS = [
  '🔥', '❤️', '😂', '🏆', '👏', '💀', '🎯', '⚡',
  '💪', '🙌', '😎', '🎮', '🥇', '🚀', '👀', '💯',
];

