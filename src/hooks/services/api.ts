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

export function getAuthToken(): string | null {
  if (memoryToken !== null) return memoryToken;
  const stored = readWebStorage();
  if (stored) memoryToken = stored;
  return memoryToken;
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
  writeWebStorage(token);
}

export function getApiBaseUrl(): string {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!baseUrl) {
    throw new ApiConfigError(
      'Backend is not connected yet. Configure EXPO_PUBLIC_API_URL in .env.local to continue.'
    );
  }
  const normalized = baseUrl.replace(/\/+$/, '');
  if (Platform.OS === 'web') {
    return normalized.replace('://10.0.2.2:', '://localhost:');
  }
  return normalized;
}

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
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
