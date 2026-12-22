import { auth } from './firebase.ts';

// Custom email/password JWT held strictly in JS memory (never persisted to localStorage)
let memoryJwtToken: string | null = null;

export function setMemoryToken(token: string | null) {
  memoryJwtToken = token;
}

export function getMemoryToken(): string | null {
  return memoryJwtToken;
}

async function resolveBearerToken(): Promise<string | null> {
  if (memoryJwtToken) return memoryJwtToken;
  await auth.authStateReady();
  const user = auth.currentUser;
  if (user) {
    return user.getIdToken();
  }
  return null;
}

export async function apiFetch<T = any>(
  url: string,
  init: RequestInit = {},
  options: { requireAuthHeader?: boolean } = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  const token = await resolveBearerToken();

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else if (options.requireAuthHeader) {
    throw new Error('Please sign in to continue.');
  }

  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      const payload = await res.json().catch(() => null);
      if (payload?.error) message = payload.error;
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export async function downloadAuthorizedCsv(url: string, filename: string): Promise<void> {
  const headers = new Headers();
  const token = await resolveBearerToken();
  if (!token) throw new Error('Authentication required to download reports.');
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error('Could not generate CSV report.');
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export function formatINR(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(input: string | Date | null | undefined): string {
  if (!input) return '—';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(input: string | Date | null | undefined): string {
  if (!input) return '—';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const GENERATED_STUDIO_IMAGES = [
  { label: 'Headphones Studio', url: '/src/assets/images/prod_electronics_audio_1797965305343.jpg' },
  { label: 'Laptop & Keyboard', url: '/src/assets/images/prod_electronics_laptop_1797965306938.jpg' },
  { label: 'Tailored Wool Apparel', url: '/src/assets/images/prod_fashion_apparel_1797965306063.jpg' },
  { label: 'Steel Chronograph Watch', url: '/src/assets/images/prod_accessories_watch_1797965306072.jpg' },
  { label: 'Espresso Appliance', url: '/src/assets/images/prod_home_espresso_1797965306366.jpg' },
];
