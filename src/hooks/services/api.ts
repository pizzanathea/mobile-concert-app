import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
  meta?: {
    page: number;
    per_page: number;
    total: number;
  };
};

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export class ApiNetworkError extends Error {
  constructor(message = 'Unable to reach the backend service.') {
    super(message);
    this.name = 'ApiNetworkError';
  }
}

export class ApiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiConfigError';
  }
}

const TOKEN_STORAGE_KEY = 'concert_mobile_access_token';
let memoryToken: string | null = null;
let tokenHydrated = Platform.OS === 'web';
let tokenExplicitlySet = false;
let hydrationPromise: Promise<string | null> | null = null;

function readWebStorage(): string | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage.getItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  return null;
}

function writeWebStorage(token: string | null): void {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      if (token === null) {
        globalThis.localStorage.removeItem(TOKEN_STORAGE_KEY);
      } else {
        globalThis.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      }
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
}

export async function hydrateAuthToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    tokenHydrated = true;
    return getAuthToken();
  }
  if (tokenHydrated) {
    return memoryToken;
  }
  if (!hydrationPromise) {
    hydrationPromise = SecureStore.getItemAsync(TOKEN_STORAGE_KEY)
      .then((stored) => {
        if (!tokenExplicitlySet && stored) {
          memoryToken = stored;
        }
        return memoryToken;
      })
      .catch(() => memoryToken)
      .finally(() => {
        tokenHydrated = true;
      });
  }
  return hydrationPromise;
}

export function isAuthTokenHydrated(): boolean {
  return tokenHydrated;
}

export function getAuthToken(): string | null {
  if (memoryToken !== null) return memoryToken;
  if (Platform.OS === 'web') {
    const stored = readWebStorage();
    if (stored) memoryToken = stored;
  }
  return memoryToken;
}

export function setAuthToken(token: string | null): void {
  tokenExplicitlySet = true;
  tokenHydrated = true;
  memoryToken = token;
  if (Platform.OS === 'web') {
    writeWebStorage(token);
  } else if (token === null) {
    void SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY).catch(() => {});
  } else {
    void SecureStore.setItemAsync(TOKEN_STORAGE_KEY, token).catch(() => {});
  }
}

function getExpoHostIp(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;
  if (!hostUri) return null;
  const host = hostUri.split(':')[0]?.trim();
  if (!host || host === 'localhost' || host === '127.0.0.1') return null;
  return host;
}

function isPrivateIpv4(hostname: string): boolean {
  return (
    /^192\.168\.\d+\.\d+$/.test(hostname) ||
    /^10\.\d+\.\d+\.\d+$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(hostname)
  );
}

export function getApiBaseUrl(): string {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!baseUrl) {
    throw new ApiConfigError(
      'Backend is not connected yet. Configure EXPO_PUBLIC_API_URL in .env.local to continue.'
    );
  }
  const normalized = baseUrl.replace(/\/+$/, '');
  if (process.env.EXPO_PUBLIC_API_LOCK_HOST?.trim().toLowerCase() === 'true') {
    return normalized;
  }
  try {
    const parsed = new URL(normalized);
    if (Platform.OS === 'web') {
      if (parsed.hostname === '10.0.2.2' || isPrivateIpv4(parsed.hostname)) {
        const webHost =
          typeof window !== 'undefined' && window.location?.hostname
            ? window.location.hostname
            : 'localhost';
        parsed.hostname = webHost;
        return parsed.toString().replace(/\/+$/, '');
      }
      return normalized;
    }

    // In Expo Go on a physical phone, auto-sync LAN IP with the active Metro host
    // so changing Wi-Fi / DHCP never breaks API connectivity.
    if (isPrivateIpv4(parsed.hostname) || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      const metroHost = getExpoHostIp();
      if (metroHost) {
        parsed.hostname = metroHost;
        return parsed.toString().replace(/\/+$/, '');
      }
    }
  } catch {
    // Fallback to raw normalized string if URL parsing fails.
  }
  return normalized;
}

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

export function resolveMediaUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/api/v1/media/')) {
    try {
      const origin = new URL(getApiBaseUrl()).origin;
      return `${origin}${trimmed}`;
    } catch {
      return null;
    }
  }
  return null;
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  headers?: Record<string, string>;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const { method = 'GET', body, auth = true, headers = {} } = options;
  const url = buildApiUrl(path);
  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  let serializedBody: BodyInit | undefined;
  if (body !== undefined) {
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      serializedBody = body;
    } else {
      requestHeaders['Content-Type'] = 'application/json';
      serializedBody = JSON.stringify(body);
    }
  }

  if (auth) {
    const token = getAuthToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      ...(serializedBody === undefined ? {} : { body: serializedBody }),
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiNetworkError();
    }
    throw error;
  }

  let payload: Partial<ApiEnvelope<T>> | null = null;
  try {
    payload = (await response.json()) as Partial<ApiEnvelope<T>>;
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    const message =
      typeof payload?.message === 'string' && payload.message.trim().length > 0
        ? payload.message
        : `Request failed with status ${response.status}.`;
    throw new ApiError(message, response.status);
  }

  return payload as ApiEnvelope<T>;
}
