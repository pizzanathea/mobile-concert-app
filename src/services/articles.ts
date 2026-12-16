import { apiRequest, resolveMediaUrl } from '@/hooks/services/api';

export type ApiArticle = {
  id: number;
  title: string;
  slug: string;
  category: string;
  excerpt: string | null;
  content: string;
  cover_image: string | null;
  author_name: string;
  status: 'draft' | 'published';
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

const FALLBACK_ARTICLE_IMAGE =
  'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=80';

export function getArticleCover(cover?: string | null): string {
  return resolveMediaUrl(cover) ?? FALLBACK_ARTICLE_IMAGE;
}

export function formatArticleDate(iso?: string | null): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function estimateReadMinutes(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export async function fetchArticles(): Promise<ApiArticle[]> {
  const envelope = await apiRequest<ApiArticle[]>('/articles?per_page=20', { auth: false });
  return Array.isArray(envelope.data) ? envelope.data : [];
}

export async function fetchArticleBySlug(slug: string): Promise<ApiArticle> {
  const envelope = await apiRequest<ApiArticle>(`/articles/${encodeURIComponent(slug)}`, {
    auth: false,
  });
  return envelope.data;
}
