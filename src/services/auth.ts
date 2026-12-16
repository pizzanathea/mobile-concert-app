import {
  ApiConfigError,
  ApiError,
  ApiNetworkError,
  apiRequest,
  getAuthToken,
  setAuthToken,
} from '@/hooks/services/api';

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  fullName: string;
  email: string;
  password: string;
};

export type PasswordResetPayload = {
  email: string;
};

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: 'customer' | 'admin';
};

export type AuthSessionData = {
  user: AuthUser;
  access_token: string;
  token_type: string;
  expires_in: number;
};

const loginPath = process.env.EXPO_PUBLIC_AUTH_LOGIN_PATH || '/auth/login';
const registerPath = process.env.EXPO_PUBLIC_AUTH_REGISTER_PATH || '/auth/register';
const mePath = process.env.EXPO_PUBLIC_AUTH_ME_PATH || '/auth/me';
const forgotPasswordPath = process.env.EXPO_PUBLIC_AUTH_PASSWORD_RESET_PATH || '/auth/forgot-password';
const resetPasswordPath = '/auth/reset-password';

let cachedUser: AuthUser | null = null;

export class AuthIntegrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthIntegrationError';
  }
}

export function getCachedUser(): AuthUser | null {
  return cachedUser;
}

export function isSignedIn(): boolean {
  return getAuthToken() !== null;
}

export function signOut(): void {
  cachedUser = null;
  setAuthToken(null);
}

export async function signIn(payload: LoginPayload): Promise<AuthUser> {
  const envelope = await apiRequest<AuthSessionData>(loginPath, {
    method: 'POST',
    auth: false,
    body: {
      email: payload.email,
      password: payload.password,
    },
  });
  setAuthToken(envelope.data.access_token);
  cachedUser = envelope.data.user;
  return envelope.data.user;
}

export async function signInWithGoogle(firebaseToken: string): Promise<AuthUser> {
  const envelope = await apiRequest<AuthSessionData>('/auth/google', {
    method: 'POST',
    auth: false,
    body: {
      firebase_token: firebaseToken,
    },
  });
  setAuthToken(envelope.data.access_token);
  cachedUser = envelope.data.user;
  return envelope.data.user;
}

export async function register(payload: RegisterPayload): Promise<AuthUser> {
  const envelope = await apiRequest<AuthSessionData>(registerPath, {
    method: 'POST',
    auth: false,
    body: {
      name: payload.fullName,
      email: payload.email,
      password: payload.password,
    },
  });
  setAuthToken(envelope.data.access_token);
  cachedUser = envelope.data.user;
  return envelope.data.user;
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const envelope = await apiRequest<{ user: AuthUser }>(mePath, {
    method: 'GET',
    auth: true,
  });
  cachedUser = envelope.data.user;
  return envelope.data.user;
}

export async function updateProfile(payload: { name: string; email: string }): Promise<AuthUser> {
  const envelope = await apiRequest<{ user: AuthUser }>(mePath, {
    method: 'PATCH',
    auth: true,
    body: {
      name: payload.name,
      email: payload.email,
    },
  });
  cachedUser = envelope.data.user;
  return envelope.data.user;
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  await apiRequest<{ updated: boolean }>(`${mePath}/password`, {
    method: 'PUT',
    auth: true,
    body: {
      current_password: payload.currentPassword,
      new_password: payload.newPassword,
    },
  });
}

export type PasswordResetResponse = {
  sent: boolean;
  expires_in_minutes: number;
  dev_reset_code?: string;
};

export async function requestPasswordReset(payload: PasswordResetPayload): Promise<PasswordResetResponse> {
  const envelope = await apiRequest<PasswordResetResponse>(forgotPasswordPath, {
    method: 'POST',
    auth: false,
    body: { email: payload.email },
  });
  return envelope.data;
}

export async function confirmPasswordReset(payload: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<void> {
  await apiRequest<{ reset: boolean }>(resetPasswordPath, {
    method: 'POST',
    auth: false,
    body: {
      email: payload.email,
      code: payload.code,
      new_password: payload.newPassword,
    },
  });
}

export function getAuthErrorMessage(
  error: unknown,
  action: 'sign in' | 'create your account' | 'send reset instructions'
): string {
  if (error instanceof AuthIntegrationError || error instanceof ApiConfigError) {
    return error.message;
  }

  if (error instanceof ApiNetworkError) {
    return 'Unable to reach the backend server. Check EXPO_PUBLIC_API_URL and try again.';
  }

  if (error instanceof ApiError) {
    return error.message;
  }

  return `Something went wrong while trying to ${action}. Please try again.`;
}
