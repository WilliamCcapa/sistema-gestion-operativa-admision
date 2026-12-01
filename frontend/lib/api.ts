export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });

  if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/auth/login')) {
    // Sesión vencida: se limpia la cookie y se vuelve al login
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => undefined);
    window.location.href = '/login';
    throw new ApiError('Sesión vencida', 401);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const msg = body?.message ? (Array.isArray(body.message) ? body.message.join(', ') : String(body.message)) : res.statusText;
    throw new ApiError(msg || 'Error inesperado', res.status);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const fmt = (n: number) => n.toLocaleString('es-PE');
