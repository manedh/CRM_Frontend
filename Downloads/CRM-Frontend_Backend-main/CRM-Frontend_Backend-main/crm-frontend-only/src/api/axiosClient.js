import axios from 'axios';
import { tokenService } from '../services/tokenService';
import { normalizeError } from '../services/errorService';
import { shouldAttachAccessToken, shouldExpireSession } from '../utils/authRequestPolicy';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

const extractResponseData = (response) => response?.data?.data ?? response?.data ?? {};

let onExpired = () => {};
export const setSessionExpiredHandler = (fn) => { onExpired = fn; };

axiosClient.interceptors.request.use((config) => {
  const token = tokenService.getAccess();
  if (token && shouldAttachAccessToken(config)) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config || {};
    if (shouldExpireSession(error)) {
      original._retry = true;

      tokenService.clear();
      onExpired();
    }
    return Promise.reject(normalizeError(error));
  },
);

export const unwrap = (p) => p.then((r) => extractResponseData(r));
export const unwrapPage = (p) => p.then((r) => {
  const root = r?.data || {};
  const body = root.content || root.page != null || root.totalElements != null
    ? root
    : root.data ?? root;
  const content = Array.isArray(body) ? body : Array.isArray(body.content) ? body.content : Array.isArray(body.data) ? body.data : [];
  return {
    content,
    page: body.number ?? body.page ?? 0,
    size: body.size ?? 25,
    totalElements: body.totalElements ?? content.length,
    totalPages: body.totalPages ?? (content.length ? 1 : 0),
  };
});
export const downloadBlob = async (url, params, fallback) => {
  const r = await axiosClient.get(url, { params, responseType: 'blob' });
  const href = URL.createObjectURL(r.data);
  const a = document.createElement('a');
  const disposition = r.headers?.['content-disposition'] || '';
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const filename = disposition.match(/filename="([^"]+)"/i)?.[1];
  a.href = href; a.download = encoded ? decodeURIComponent(encoded) : filename || fallback; a.click();
  URL.revokeObjectURL(href);
};
export default axiosClient;


