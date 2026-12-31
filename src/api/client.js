import axios from 'axios';
import authStorage from '../auth/storage';

const DEFAULT_API_ROOT = 'https://teachers-management-89xt.onrender.com';

const getCleanBaseUrl = () => {
  const rawEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  const envUrl = rawEnv && rawEnv !== 'undefined' && rawEnv !== 'null' ? rawEnv : '';
  const rawUrl = envUrl || DEFAULT_API_ROOT;

  let clean = rawUrl.replace(/\/+$/, '');
  clean = clean.replace(/(?:\/api\/v1)+$/i, '/api/v1');
  if (!clean.endsWith('/api/v1')) {
    if (clean.endsWith('/api')) {
      clean += '/v1';
    } else {
      clean += '/api/v1';
    }
  }
  return clean;
};

export const BASE_URL = getCleanBaseUrl();
export const API_ROOT_URL = BASE_URL.replace(/\/api\/v1$/, '');

const normalizeRequestUrl = (rawUrl = '') => {
  const url = String(rawUrl || '').trim();
  if (!url) return '/';
  if (/^https?:\/\//i.test(url)) {
    return url.replace(/(?:\/api\/v1){2,}/gi, '/api/v1');
  }
  let clean = url.startsWith('/') ? url : `/${url}`;
  clean = clean.replace(/^\/api\/v1(?=\/|$)/i, '');
  return clean || '/';
};

export const resolveRequestUrl = (config = {}) => {
  const base = String(config.baseURL || BASE_URL).replace(/\/+$/, '');
  const reqPath = normalizeRequestUrl(config.url || '');
  try {
    return axios.getUri({ ...config, baseURL: base, url: reqPath });
  } catch {
    if (/^https?:\/\//i.test(reqPath)) return reqPath;
    return `${base}${reqPath}`;
  }
};

const inFlightMutations = new Map();
let refreshPromise = null;

let activeRoutePath = '/login';
let onUnauthorizedCallback = null;

export const setActiveNavigationPath = (pathname = '') => {
  activeRoutePath = String(pathname || '/');
};

export const getActiveNavigationPath = () => activeRoutePath;

export const registerUnauthorizedHandler = (handler) => {
  onUnauthorizedCallback = typeof handler === 'function' ? handler : null;
  return () => {
    if (onUnauthorizedCallback === handler) {
      onUnauthorizedCallback = null;
    }
  };
};

const getMutationKey = (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (!['post', 'put', 'patch', 'delete'].includes(method)) return null;
  const bodyStr =
    typeof config.data === 'string'
      ? config.data
      : typeof FormData !== 'undefined' && config.data instanceof FormData
      ? 'form-data'
      : JSON.stringify(config.data || {});
  return `${method}:${config.url}:${bodyStr}`;
};

const PUBLIC_AUTH_PATHS = ['/login', '/register', '/forgot-password', '/unauthorized'];

const isPublicAuthPath = () => {
  const path = activeRoutePath || '';
  return PUBLIC_AUTH_PATHS.some((p) => path.startsWith(p));
};

const readStoredToken = (key) => authStorage.getItemSync(key);

const writeStoredToken = (key, value) => {
  if (!value) return;
  authStorage.setItemSync(key, value);
};

// Pure-JS Base64 decoder safe in Hermes/JSC without relying on global atob
const decodeBase64 = (input) => {
  if (typeof globalThis.atob === 'function') {
    return globalThis.atob(input);
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let str = String(input).replace(/=+$/, '');
  let output = '';
  for (
    let bc = 0, bs = 0, buffer, idx = 0;
    (buffer = str.charAt(idx++));
    ~buffer && ((bs = bc % 4 ? bs * 64 + buffer : buffer), bc++ % 4)
      ? (output += String.fromCharCode(255 & (bs >> ((-2 * bc) & 6))))
      : 0
  ) {
    buffer = chars.indexOf(buffer);
  }
  return output;
};

const isJwtExpiringSoon = (token, bufferSeconds = 20) => {
  if (!token || typeof token !== 'string') return true;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 ? base64 + '='.repeat(4 - (base64.length % 4)) : base64;
    const raw = decodeBase64(pad);
    const jsonPayload = decodeURIComponent(
      raw
        .split('')
        .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join('')
    );
    const decoded = JSON.parse(jsonPayload);
    if (!decoded?.exp) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    return Number(decoded.exp) <= nowSec + bufferSeconds;
  } catch {
    return false;
  }
};

let activePrincipalDeptId = null;
let activePrincipalStream = '';

export const clearClientSession = ({ includeTokens = true } = {}) => {
  activePrincipalDeptId = null;
  activePrincipalStream = '';
  authStorage.clearAllSessionSync({ includeTokens });
};

const clearSessionAndRedirect = () => {
  clearClientSession({ includeTokens: true });
  if (!isPublicAuthPath() && typeof onUnauthorizedCallback === 'function') {
    onUnauthorizedCallback();
  }
};

const refreshAccessToken = async () => {
  if (refreshPromise) {
    return refreshPromise;
  }

  const refreshToken = readStoredToken('refresh_token');
  if (!refreshToken) {
    clearSessionAndRedirect();
    throw new Error('Missing refresh token');
  }

  refreshPromise = axios
    .post(
      `${BASE_URL}/auth/refresh/`,
      { refresh: refreshToken },
      { timeout: 60000 }
    )
    .then((res) => {
      const newAccessToken = res.data?.access;
      if (!newAccessToken) {
        throw new Error('No access token returned on refresh');
      }
      writeStoredToken('access_token', newAccessToken);
      if (res.data?.refresh) {
        writeStoredToken('refresh_token', res.data.refresh);
      }
      return newAccessToken;
    })
    .catch((refreshErr) => {
      clearSessionAndRedirect();
      throw refreshErr;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
};

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const setRequestHeader = (headers, key, value) => {
  if (!headers) return;
  if (typeof headers.set === 'function') {
    headers.set(key, value);
  } else {
    headers[key] = value;
  }
};

const hasExplicitHeader = (headers, key) => {
  if (!headers) return false;
  if (typeof headers.has === 'function') {
    return Boolean(headers.has(key));
  }
  const target = key.toLowerCase();
  return Object.keys(headers).some(
    (k) => k.toLowerCase() === target && headers[k] !== undefined && headers[k] !== null && headers[k] !== ''
  );
};

const isPrincipalDeptScopedRoute = (pathname = '') =>
  /^\/principal\/(departments|hods|faculty|students)/.test(pathname);

const isHodPortalRoute = (pathname = '') =>
  pathname.startsWith('/hod') && !pathname.startsWith('/hod/role-chooser');

export const setPrincipalScopedDepartment = (departmentId, stream = '') => {
  activePrincipalDeptId = departmentId ? String(departmentId) : null;
  activePrincipalStream = stream ? String(stream) : '';
  if (activePrincipalDeptId) {
    authStorage.setItemSync('principal_scoped_department_id', activePrincipalDeptId);
  } else {
    authStorage.removeItemSync('principal_scoped_department_id');
  }
  if (activePrincipalStream) {
    authStorage.setItemSync('principal_hod_english_stream', activePrincipalStream);
  } else {
    authStorage.removeItemSync('principal_hod_english_stream');
  }
};

export const clearPrincipalScopedDepartment = () => {
  activePrincipalDeptId = null;
  activePrincipalStream = '';
  authStorage.removeItemSync('principal_scoped_department_id');
  authStorage.removeItemSync('principal_hod_english_stream');
};

apiClient.interceptors.request.use(
  async (config) => {
    await authStorage.hydrate();

    if (config.url) {
      config.url = normalizeRequestUrl(config.url);
    }
    config._resolvedUrl = resolveRequestUrl(config);

    const mutationKey = getMutationKey(config);
    if (mutationKey && !config._allowDuplicate) {
      if (inFlightMutations.has(mutationKey)) {
        const dupError = new Error('DUPLICATE_REQUEST_BLOCKED');
        dupError.isDuplicate = true;
        dupError.userMessage =
          'This save request is already in progress. Please wait for it to finish.';
        return Promise.reject(dupError);
      }
      inFlightMutations.set(mutationKey, Date.now());
      config._mutationKey = mutationKey;
    }

    const reqUrl = String(config.url || '');
    const isAuthRequest =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/refresh') ||
      reqUrl.includes('/auth/logout') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/password-reset');

    let accessToken = readStoredToken('access_token');
    const refreshToken = readStoredToken('refresh_token');
    if (!isAuthRequest && refreshToken && (!accessToken || isJwtExpiringSoon(accessToken))) {
      try {
        accessToken = await refreshAccessToken();
      } catch {
        accessToken = readStoredToken('access_token');
      }
    }

    if (accessToken && !isAuthRequest) {
      config.headers = config.headers || {};
      config._sentAccessToken = accessToken;
      setRequestHeader(config.headers, 'Authorization', `Bearer ${accessToken}`);
      try {
        const rawUser = authStorage.getItemSync('user');
        const parsedUser = rawUser ? JSON.parse(rawUser) : null;
        const role = parsedUser?.role;
        const activePath = activeRoutePath || '';

        if (role === 'HOD') {
          const inHodContext =
            isHodPortalRoute(activePath) &&
            authStorage.getItemSync('hod_active_mode') !== 'FACULTY';
          if (inHodContext && !hasExplicitHeader(config.headers, 'X-HOD-Stream')) {
            const streamPref = authStorage.getItemSync('hod_english_stream');
            if (streamPref) {
              setRequestHeader(config.headers, 'X-HOD-Stream', streamPref);
            }
          }
          if (inHodContext && !hasExplicitHeader(config.headers, 'X-Department-Id')) {
            const pgDeptId = config.departmentId || authStorage.getItemSync('hod_pg_department_id');
            if (pgDeptId) {
              setRequestHeader(config.headers, 'X-Department-Id', String(pgDeptId));
            }
          }
        } else if (role === 'PRINCIPAL') {
          const inPrincipalDeptScope = isPrincipalDeptScopedRoute(activePath);
          if (!inPrincipalDeptScope && !config.departmentId) {
            authStorage.removeItemSync('principal_scoped_department_id');
            authStorage.removeItemSync('principal_hod_english_stream');
          }
          const scopedDept =
            config.departmentId ||
            (inPrincipalDeptScope
              ? activePrincipalDeptId || authStorage.getItemSync('principal_scoped_department_id')
              : null);
          if (scopedDept && !hasExplicitHeader(config.headers, 'X-Department-Id')) {
            setRequestHeader(config.headers, 'X-Department-Id', String(scopedDept));
          }
          const scopedStream = inPrincipalDeptScope
            ? activePrincipalStream || authStorage.getItemSync('principal_hod_english_stream')
            : '';
          if (scopedStream && !hasExplicitHeader(config.headers, 'X-HOD-Stream')) {
            setRequestHeader(config.headers, 'X-HOD-Stream', scopedStream);
          }
        } else if (config.departmentId && !hasExplicitHeader(config.headers, 'X-Department-Id')) {
          setRequestHeader(config.headers, 'X-Department-Id', String(config.departmentId));
        }
      } catch {
        // Ignore malformed user storage cleanly
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => {
    if (response.config?._mutationKey) {
      inFlightMutations.delete(response.config._mutationKey);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config || {};

    if (originalRequest._mutationKey) {
      inFlightMutations.delete(originalRequest._mutationKey);
    }

    if (
      error.isOffline ||
      error.code === 'ERR_NETWORK' ||
      error.message === 'Network Error'
    ) {
      const resolvedUrl = originalRequest._resolvedUrl || resolveRequestUrl(originalRequest);
      error.resolvedUrl = resolvedUrl;
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn(
          `[API Network Error] ${(originalRequest.method || 'GET').toUpperCase()} ${resolvedUrl}`,
          error.code || error.message
        );
      }
      error.userMessage =
        'Network connection lost. Changes were NOT saved to the server.';
      return Promise.reject(error);
    }

    if (error.code === 'ECONNABORTED') {
      const resolvedUrl = originalRequest._resolvedUrl || resolveRequestUrl(originalRequest);
      error.resolvedUrl = resolvedUrl;
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn(
          `[API Timeout Error] ${(originalRequest.method || 'GET').toUpperCase()} ${resolvedUrl}`,
          error.code || error.message
        );
      }
      error.userMessage =
        'Server took too long to respond (Timeout). Refresh to check if your action completed before retrying.';
      return Promise.reject(error);
    }

    const reqUrl = String(originalRequest.url || '');
    const isAuthEndpoint =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/refresh') ||
      reqUrl.includes('/auth/logout') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/password-reset');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      const latestAccess = readStoredToken('access_token');
      if (isPublicAuthPath() && !readStoredToken('refresh_token')) {
        return Promise.reject(error);
      }
      originalRequest._retry = true;
      try {
        const newAccessToken =
          latestAccess && originalRequest._sentAccessToken && latestAccess !== originalRequest._sentAccessToken
            ? latestAccess
            : await refreshAccessToken();
        originalRequest.headers = originalRequest.headers || {};
        setRequestHeader(originalRequest.headers, 'Authorization', `Bearer ${newAccessToken}`);
        return apiClient(originalRequest);
      } catch (refreshErr) {
        return Promise.reject(refreshErr);
      }
    }

    if (!error.userMessage) {
      error.userMessage =
        error.response?.data?.detail ||
        error.response?.data?.message ||
        'An unexpected server error occurred.';
    }

    return Promise.reject(error);
  }
);

export default apiClient;
