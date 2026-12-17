import { apiRequest } from '@/hooks/services/api';
import type { ApiEvent } from '@/services/events';

export type ApiFavoritesPayload = {
  event_ids: number[];
  events: ApiEvent[];
};

export async function fetchFavorites(): Promise<ApiFavoritesPayload> {
  const envelope = await apiRequest<ApiFavoritesPayload>('/favorites', {
    method: 'GET',
    auth: true,
  });
  return {
    event_ids: Array.isArray(envelope.data?.event_ids) ? envelope.data.event_ids : [],
    events: Array.isArray(envelope.data?.events) ? envelope.data.events : [],
  };
}

export async function addFavorite(eventId: string | number): Promise<void> {
  await apiRequest<{ event_id: number; favorited: boolean }>(`/favorites/${eventId}`, {
    method: 'POST',
    auth: true,
  });
}

export async function removeFavorite(eventId: string | number): Promise<void> {
  await apiRequest<{ event_id: number; favorited: boolean }>(`/favorites/${eventId}`, {
    method: 'DELETE',
    auth: true,
  });
}
