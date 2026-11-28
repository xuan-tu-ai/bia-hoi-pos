export const APP_CONFIG = Object.freeze({
  name: 'Quầy Bia',
  currency: 'VND',
  locale: 'vi-VN',
  storagePrefix: 'quanlyquaybia'
});

const rawApiUrl = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '/api').trim();
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
