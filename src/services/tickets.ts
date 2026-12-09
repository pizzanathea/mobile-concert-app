import { ApiError, ApiNetworkError, apiRequest, buildApiUrl, getAuthToken } from '@/hooks/services/api';

export type ApiTicket = {
  id: number;
  code: string;
  seat_label?: string;
  status: 'valid' | 'used' | 'cancelled';
  created_at: string;
  category_name?: string;
  order_code?: string;
  event?: {
    id: number;
    title: string;
    event_date: string;
    location: string;
  };
};

export async function fetchTickets(): Promise<ApiTicket[]> {
  const envelope = await apiRequest<ApiTicket[]>('/tickets?per_page=50');
  return Array.isArray(envelope.data) ? envelope.data : [];
}

export async function fetchTicketDetail(ticketId: string | number): Promise<ApiTicket> {
  const envelope = await apiRequest<ApiTicket>(`/tickets/${ticketId}`);
  return envelope.data;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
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

export async function fetchTicketQrDataUri(ticketId: string | number): Promise<string> {
  const token = getAuthToken();
  const url = buildApiUrl(`/tickets/${ticketId}/qr`);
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
    throw new ApiError(`Failed to load QR code (${response.status}).`, response.status);
  }

  const buffer = await response.arrayBuffer();
  return `data:image/png;base64,${arrayBufferToBase64(buffer)}`;
}
