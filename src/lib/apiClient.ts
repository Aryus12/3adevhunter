import { auth } from './firebase';

export async function apiRequest<T>(
  url: string,
  options: RequestInit & { requireAuth?: boolean } = {}
): Promise<T> {
  const { requireAuth = true, headers: extraHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extraHeaders as Record<string, string> | undefined),
  };

  if (requireAuth) {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Session administrateur requise.');
    }
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }

  const resp = await fetch(url, {
    ...rest,
    headers,
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Erreur serveur (${resp.status})`);
  }
  return data as T;
}
