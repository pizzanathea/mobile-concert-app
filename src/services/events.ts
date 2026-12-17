import { apiRequest, resolveMediaUrl } from '@/hooks/services/api';

export type ApiArtist = {
  id: number;
  name: string;
  description?: string | null;
  photo?: string | null;
  genre?: string | null;
  origin?: string | null;
  instagram_url?: string | null;
  spotify_url?: string | null;
  events?: {
    id: number;
    title: string;
    event_date?: string;
    location?: string;
    status?: string;
  }[] | null;
};

export type ApiTicketCategory = {
  id: number;
  event_id: number;
  name: string;
  price: string;
  quota: number;
};

export type ApiEvent = {
  id: number;
  title: string;
  description: string;
  location: string;
  event_date: string;
  start_time?: string | null;
  image?: string | null;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  sales_status: 'not_started' | 'open' | 'closed';
  artists?: ApiArtist[] | null;
  ticket_categories?: ApiTicketCategory[] | null;
};

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80';

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function formatIdr(value: number | string): string {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return 'Rp0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(numeric);
}

export function formatEventDate(isoDate: string): { label: string; day: string; month: string } {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return { label: isoDate, day: '--', month: 'ALL' };
  }
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = MONTH_NAMES[parsed.getUTCMonth()] ?? 'ALL';
  const year = parsed.getUTCFullYear();
  return { label: `${day} ${month} ${year}`, day, month };
}

export function formatStartTime(isoTime?: string | null): string | null {
  if (!isoTime) return null;
  const parsed = new Date(isoTime);
  if (Number.isNaN(parsed.getTime())) return null;
  const hh = String(parsed.getUTCHours()).padStart(2, '0');
  const mm = String(parsed.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getEventImage(image?: string | null): string {
  return resolveMediaUrl(image) ?? FALLBACK_IMAGE;
}

export function getArtistPhoto(photo?: string | null): string | null {
  return resolveMediaUrl(photo);
}

export async function fetchEvents(search?: string): Promise<ApiEvent[]> {
  const query = search?.trim() ? `?q=${encodeURIComponent(search.trim())}&per_page=50` : '?per_page=50';
  const envelope = await apiRequest<ApiEvent[]>(`/events${query}`, { auth: false });
  return Array.isArray(envelope.data) ? envelope.data : [];
}

export async function fetchArtists(): Promise<ApiArtist[]> {
  const envelope = await apiRequest<ApiArtist[]>('/artists?per_page=20', { auth: false });
  return Array.isArray(envelope.data) ? envelope.data : [];
}

export async function fetchEventDetail(eventId: string | number): Promise<ApiEvent> {
  const envelope = await apiRequest<ApiEvent>(`/events/${eventId}`, { auth: false });
  return envelope.data;
}

export type ApiOccupiedSeats = {
  ticket_category_id: number;
  occupied_seats: string[];
};

export async function fetchEventCategories(eventId: string | number): Promise<ApiTicketCategory[]> {
  const envelope = await apiRequest<ApiTicketCategory[]>(`/events/${eventId}/ticket-categories?per_page=50`, {
    auth: false,
  });
  return Array.isArray(envelope.data) ? envelope.data : [];
}

export async function fetchEventOccupiedSeats(eventId: string | number): Promise<ApiOccupiedSeats[]> {
  const envelope = await apiRequest<ApiOccupiedSeats[]>(`/events/${eventId}/seats`, {
    auth: false,
  });
  return Array.isArray(envelope.data) ? envelope.data : [];
}
