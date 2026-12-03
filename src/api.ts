const TOKEN_KEY = 'prodesk.token';
const NAME_KEY = 'prodesk.device';

export function savedToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function savedDeviceName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function remember(token: string, name: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Penyimpanan browser ditolak: perangkat harus didaftarkan ulang setiap kali dibuka.
  }
}

export function forget() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(NAME_KEY);
  } catch {
    /* tidak ada yang perlu dihapus */
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public body: any = null) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  const token = savedToken();
  if (token) headers.set('authorization', 'Bearer ' + token);
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError(0, 'Tidak bisa menghubungi server. Cek koneksi internet.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.error ?? 'Terjadi kesalahan di server.', body);
  return body as T;
}

export const api = {
  health: () => call<{ ok: boolean; db: boolean }>('/api/health'),
  me: () => call<{ device: { id: string; name: string } }>('/api/me'),
  async register(code: string, name: string) {
    const r = await call<{ token: string; device: { id: string; name: string } }>('/api/devices', {
      method: 'POST',
      body: JSON.stringify({ code, name })
    });
    remember(r.token, r.device.name);
    return r.device;
  },
  getState: () => call<{ data: Record<string, unknown>; version: number; updatedAt: number }>('/api/state'),
  putState: (data: Record<string, unknown>, baseVersion: number) =>
    call<{ version: number; updatedAt: number }>('/api/state', {
      method: 'PUT',
      body: JSON.stringify({ data, baseVersion })
    })
};
