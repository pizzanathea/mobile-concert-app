import { apiRequest } from '@/hooks/services/api';

export type ApiOrderItem = {
  id: number;
  ticket_category_id: number;
  quantity: number;
  unit_price: string;
  subtotal: string;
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
};

export type ApiPayment = {
  id: number;
  order_id: number;
  method: 'bank_transfer' | 'qris';
  amount: string;
  status: 'pending' | 'pending_verification' | 'verified' | 'rejected';
  rejection_reason: string | null;
  verified_by: number | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export async function createOrder(
  eventId: number,
  ticketCategoryId: number,
  quantity: number
): Promise<ApiOrder> {
  const envelope = await apiRequest<ApiOrder>('/orders', {
    method: 'POST',
    body: {
      event_id: eventId,
      items: [{ ticket_category_id: ticketCategoryId, quantity }],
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
  method: 'bank_transfer' | 'qris'
): Promise<ApiPayment> {
  const envelope = await apiRequest<ApiPayment>(`/orders/${orderId}/payment`, {
    method: 'POST',
    body: { method },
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
  } else {
    form.append('proof', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as unknown as Blob);
  }
  const envelope = await apiRequest<ApiPayment>(`/orders/${orderId}/payment/proof`, {
    method: 'POST',
    body: form,
  });
  return envelope.data;
}
