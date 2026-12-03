export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  // Kode pendaftaran perangkat, disimpan dengan: npx wrangler secret put SETUP_CODE
  SETUP_CODE: string;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Bandingkan lewat hash supaya lama prosesnya tidak membocorkan berapa huruf yang cocok.
async function sameSecret(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}

async function deviceFrom(req: Request, env: Env): Promise<{ id: string; name: string } | null> {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const row = await env.DB.prepare('SELECT id, name FROM devices WHERE token_hash = ?')
    .bind(await sha256Hex(token))
    .first<{ id: string; name: string }>();
  if (!row) return null;
  await env.DB.prepare('UPDATE devices SET last_seen = ? WHERE id = ?').bind(Date.now(), row.id).run();
  return row;
}

async function readBody<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname;

  if (path === '/api/health' && req.method === 'GET') {
    try {
      await env.DB.prepare('SELECT 1').first();
      return json({ ok: true, db: true });
    } catch {
      return json({ ok: true, db: false });
    }
  }

  if (path === '/api/devices' && req.method === 'POST') {
    if (!env.SETUP_CODE) return json({ error: 'Kode pendaftaran belum diatur di server.' }, 500);
    const body = await readBody<{ code?: string; name?: string }>(req);
    const code = (body?.code ?? '').trim();
    const name = (body?.name ?? '').trim().slice(0, 40);
    if (!code || !name) return json({ error: 'Kode dan nama perangkat wajib diisi.' }, 400);
    if (!(await sameSecret(code, env.SETUP_CODE))) return json({ error: 'Kode pendaftaran salah.' }, 401);
    const token = randomToken();
    const id = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO devices (id, name, token_hash, created_at, last_seen) VALUES (?, ?, ?, ?, ?)')
      .bind(id, name, await sha256Hex(token), Date.now(), Date.now())
      .run();
    return json({ token, device: { id, name } }, 201);
  }

  const device = await deviceFrom(req, env);
  if (!device) return json({ error: 'Perangkat belum terdaftar.' }, 401);

  if (path === '/api/me' && req.method === 'GET') return json({ device });

  if (path === '/api/state' && req.method === 'GET') {
    const row = await env.DB.prepare('SELECT data, version, updated_at FROM app_state WHERE id = 1')
      .first<{ data: string; version: number; updated_at: number }>();
    return json({ data: JSON.parse(row?.data ?? '{}'), version: row?.version ?? 0, updatedAt: row?.updated_at ?? 0 });
  }

  if (path === '/api/state' && req.method === 'PUT') {
    const body = await readBody<{ data?: unknown; baseVersion?: number }>(req);
    if (!body || typeof body.data !== 'object' || body.data === null || typeof body.baseVersion !== 'number') {
      return json({ error: 'Format data tidak sesuai.' }, 400);
    }
    const text = JSON.stringify(body.data);
    if (text.length > 900_000) return json({ error: 'Data terlalu besar.' }, 413);
    const now = Date.now();
    // Hanya tersimpan kalau versi di server masih sama dengan yang terakhir dibaca perangkat ini.
    const res = await env.DB.prepare(
      'UPDATE app_state SET data = ?, version = version + 1, updated_at = ? WHERE id = 1 AND version = ?'
    )
      .bind(text, now, body.baseVersion)
      .run();
    if (res.meta.changes === 0) {
      const cur = await env.DB.prepare('SELECT data, version, updated_at FROM app_state WHERE id = 1')
        .first<{ data: string; version: number; updated_at: number }>();
      return json({ error: 'conflict', data: JSON.parse(cur?.data ?? '{}'), version: cur?.version ?? 0, updatedAt: cur?.updated_at ?? 0 }, 409);
    }
    return json({ version: body.baseVersion + 1, updatedAt: now });
  }

  return json({ error: 'Tidak ditemukan.' }, 404);
}

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) return handleApi(req, env, url);
    return env.ASSETS.fetch(req);
  }
} satisfies ExportedHandler<Env>;
