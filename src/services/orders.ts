import { ApiError, ApiNetworkError, apiRequest, buildApiUrl, getAuthToken } from '@/hooks/services/api';

export type ApiOrderItem = {
  id: number;
  ticket_category_id: number;
  quantity: number;
  unit_price: string;
  subtotal: string;
  seat_labels?: string[];
  category_name?: string;
  event_id?: number;
  event_title?: string;
};

export type ApiOrder = {
  id: number;
  order_code: string;
  user_id: number;
  total_amount: string;
  status: 'pending' | 'paid' | 'cancelled' | 'expired';
  expires_at: string | null;
  created_at: string;
  event?: {
    id: number;
    title: string;
  };
  items: ApiOrderItem[];
};

export type ApiPaymentMethods = {
  bank_transfer: {
    available: boolean;
    bank_name: string;
    account_holder: string;
    account_number: string;
  };
  qris: {
    available: boolean;
  };
  midtrans?: {
    available: boolean;
    client_key: string;
    is_production: boolean;
  };
};

export type ApiPayment = {
  id: number;
  order_id: number;
  method: 'bank_transfer' | 'qris' | 'midtrans';
  amount: string;
  status: 'pending' | 'pending_verification' | 'verified' | 'rejected';
  rejection_reason: string | null;
  provider_reference?: string | null;
  snap_redirect_url?: string | null;
  verified_by?: number | null;
  verified_at?: string | null;
  created_at: string;
  updated_at?: string;
};

export async function createOrder(
  eventId: number,
  ticketCategoryId: number,
  quantity: number,
  seatLabels?: string[]
): Promise<ApiOrder> {
  const item: Record<string, unknown> = {
    ticket_category_id: ticketCategoryId,
    quantity,
  };
  if (seatLabels && seatLabels.length > 0) {
    item.seat_labels = seatLabels;
  }
  const envelope = await apiRequest<ApiOrder>('/orders', {
    method: 'POST',
    body: {
      event_id: eventId,
      items: [item],
    },
  });
  return envelope.data;
}

export async function fetchOrders(): Promise<ApiOrder[]> {
  const envelope = await apiRequest<ApiOrder[]>('/orders?per_page=50');
  return Array.isArray(envelope.data) ? envelope.data : [];
}

export async function fetchOrderDetail(orderId: string | number): Promise<ApiOrder> {
  const envelope = await apiRequest<ApiOrder>(`/orders/${orderId}`);
  return envelope.data;
}

export async function fetchPaymentMethods(): Promise<ApiPaymentMethods> {
  const envelope = await apiRequest<ApiPaymentMethods>('/payments/methods');
  return envelope.data;
}

export async function initiatePayment(
  orderId: string | number,
  method: 'bank_transfer' | 'qris' | 'midtrans'
): Promise<ApiPayment> {
  const envelope = await apiRequest<ApiPayment>(`/orders/${orderId}/payment`, {
    method: 'POST',
    body: { method },
  });
  return envelope.data;
}

export async function syncMidtransPayment(orderId: string | number): Promise<ApiPayment> {
  const envelope = await apiRequest<ApiPayment>(`/orders/${orderId}/payment/sync`, {
    method: 'POST',
  });
  return envelope.data;
}

export async function fetchOrderPayment(orderId: string | number): Promise<ApiPayment> {
  const envelope = await apiRequest<ApiPayment>(`/orders/${orderId}/payment`);
  return envelope.data;
}

export type ProofFileInput =
  | { kind: 'blob'; blob: Blob; name: string }
  | { kind: 'uri'; uri: string; name: string; type: string };

export async function uploadPaymentProof(
  orderId: string | number,
  file: ProofFileInput
): Promise<ApiPayment> {
  const form = new FormData();
  if (file.kind === 'blob') {
    form.append('proof', file.blob, file.name);
    const envelope = await apiRequest<ApiPayment>(`/orders/${orderId}/payment/proof`, {
      method: 'POST',
      body: form,
    });
    return envelope.data;
  }

  // On React Native 0.88 / Expo 58, global fetch rejects `{ uri, name, type }` FormData parts
  // with "Unsupported FormDataPart implementation", whereas XMLHttpRequest uses native RCTNetworking.
  form.append('proof', {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);

  const url = buildApiUrl(`/orders/${orderId}/payment/proof`);
  const token = getAuthToken();

  return new Promise<ApiPayment>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.setRequestHeader('Accept', 'application/json');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.onerror = () => {
      reject(new ApiNetworkError('Network error while uploading proof.'));
    };
    xhr.onload = () => {
      let payload: { success?: boolean; message?: string; data?: ApiPayment } | null = null;
      try {
        payload = JSON.parse(xhr.responseText) as {
          success?: boolean;
          message?: string;
          data?: ApiPayment;
        };
      } catch {
        payload = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload?.success !== false && payload?.data) {
        resolve(payload.data);
        return;
      }
      const message =
        typeof payload?.message === 'string' && payload.message.trim().length > 0
          ? payload.message
          : `Upload failed with status ${xhr.status}.`;
      reject(new ApiError(message, xhr.status));
    };
    xhr.send(form);
  });
}

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i] ?? 0;
    const b2 = bytes[i + 1] ?? 0;
    const b3 = bytes[i + 2] ?? 0;
    const triplet = (b1 << 16) | (b2 << 8) | b3;
    output += chars[(triplet >> 18) & 0x3f];
    output += chars[(triplet >> 12) & 0x3f];
    output += i + 1 < bytes.length ? chars[(triplet >> 6) & 0x3f] : '=';
    output += i + 2 < bytes.length ? chars[triplet & 0x3f] : '=';
  }
  return output;
}

export async function fetchPaymentQrDataUri(orderId: string | number): Promise<string> {
  const token = getAuthToken();
  const url = buildApiUrl(`/orders/${orderId}/payment/qr`);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiNetworkError();
    }
    throw error;
  }

  if (!response.ok) {
    throw new ApiError(`Failed to load QRIS image (${response.status}).`, response.status);
  }

  const buffer = await response.arrayBuffer();
  return `data:image/png;base64,${bufferToBase64(buffer)}`;
}
