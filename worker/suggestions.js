import { DurableObject } from 'cloudflare:workers';

const origins = new Set(['https://curio.mathsido.in', 'https://curio-student.pages.dev']);
const videoId = /^[\w-]{11}$/;
const playlistId = /^[\w-]{10,80}$/;
const channelId = /^UC[\w-]{22}$/;
const handle = /^@[\w.-]{3,30}$/;

function canonical(value) {
  if (typeof value !== 'string' || value.length > 1024) return;
  let url, parts;
  try {
    url = new URL(value);
    parts = decodeURIComponent(url.pathname).split('/').filter(Boolean);
  } catch { return; }
  const host = url.hostname;
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) return;
  const root = 'https://www.youtube.com';
  const list = url.searchParams.get('list');
  if (host !== 'youtu.be' && parts[0] === 'playlist' && parts.length === 1 && playlistId.test(list ?? ''))
    return { kind: 'playlist', url: root + '/playlist?list=' + list };
  const id = host === 'youtu.be' && parts.length === 1 ? parts[0]
    : parts.length === 2 && ['shorts', 'live', 'embed'].includes(parts[0]) ? parts[1]
    : url.pathname === '/watch' ? url.searchParams.get('v') : null;
  if (videoId.test(id ?? '')) return { kind: 'video', url: root + '/watch?v=' + id };
  if (host === 'youtu.be') return;
  if (['videos', 'shorts', 'featured'].includes(parts.at(-1))) parts.pop();
  if (parts.length === 1 && handle.test(parts[0]))
    return { kind: 'channel', url: root + '/' + parts[0].toLowerCase() };
  if (parts.length === 2 && parts[0] === 'channel' && channelId.test(parts[1]))
    return { kind: 'channel', url: root + '/channel/' + parts[1] };
}

const json = (value, status = 200, headers = {}) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

async function authorized(request, secret) {
  if (!secret) return false;
  const candidate = request.headers.get('Authorization');
  if (!candidate?.startsWith('Bearer ') || candidate.length > 512) return false;
  const encode = value => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return crypto.subtle.timingSafeEqual(await encode(candidate.slice(7)), await encode(secret));
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const queue = env.QUEUE.getByName('curio-v1');
    if (request.method === 'GET' && pathname === '/review') {
      if (!(await authorized(request, env.REVIEW_TOKEN))) return json({ error: 'Unauthorized' }, 401);
      return json(await queue.review());
    }
    if (pathname !== '/suggest') return json({ error: 'Not found' }, 404);
    const origin = request.headers.get('Origin');
    if (!origins.has(origin)) return json({ error: 'Origin not allowed' }, 403);
    const cors = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: {
      ...cors, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400',
    } });
    if (request.method !== 'POST') return json({ error: 'Use POST' }, 405, cors);
    if (Number(request.headers.get('Content-Length')) > 2048)
      return json({ error: 'Link is too long' }, 413, cors);
    try {
      const reader = request.body?.getReader();
      if (!reader) return json({ error: 'Send a YouTube URL' }, 400, cors);
      let bytes = 0;
      let body = '';
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 2048) {
          await reader.cancel();
          return json({ error: 'Link is too long' }, 413, cors);
        }
        body += decoder.decode(value, { stream: true });
      }
      const item = canonical(JSON.parse(body + decoder.decode())?.url);
      if (!item) return json({ error: 'Use a public YouTube video, playlist or channel URL' }, 400, cors);
      const result = await queue.suggest(item, request.headers.get('CF-Connecting-IP') || 'unknown');
      return json(result, result.error ? 429 : 200, cors);
    } catch (error) {
      if (error instanceof SyntaxError) return json({ error: 'Send a YouTube URL' }, 400, cors);
      return json({ error: 'Suggestions are temporarily unavailable' }, 503, cors);
    }
  },
};

export class SuggestionQueue extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS suggestions (url TEXT PRIMARY KEY, kind TEXT NOT NULL, votes INTEGER NOT NULL, last_seen TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS daily (day TEXT, source TEXT, url TEXT, PRIMARY KEY(day, source, url))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS config (name TEXT PRIMARY KEY, value TEXT NOT NULL)');
    this.sql.exec("INSERT OR IGNORE INTO config VALUES ('salt', ?)", crypto.randomUUID());
  }

  async suggest(item, ip) {
    const day = new Date().toISOString().slice(0, 10);
    const salt = this.sql.exec("SELECT value FROM config WHERE name='salt'").one().value;
    const hashed = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + day + ':' + ip));
    const key = Array.from(new Uint8Array(hashed), value => value.toString(16).padStart(2, '0')).join('');
    return this.ctx.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM daily WHERE day < ?', day);
      if (this.sql.exec('SELECT 1 FROM daily WHERE day=? AND source=? AND url=?', day, key, item.url).toArray().length)
        return { accepted: true, repeated: true };
      const count = this.sql.exec('SELECT count(*) AS n FROM daily WHERE day=? AND source=?', day, key).one().n;
      if (count >= 25) return { error: 'Suggestion limit reached for today' };
      this.sql.exec('INSERT INTO daily VALUES (?, ?, ?)', day, key, item.url);
      this.sql.exec('INSERT INTO suggestions VALUES (?, ?, 1, ?) ON CONFLICT(url) DO UPDATE SET votes=votes+1, last_seen=excluded.last_seen',
        item.url, item.kind, day);
      return { accepted: true, repeated: false };
    });
  }

  review() {
    return this.sql.exec('SELECT kind, url, votes, last_seen FROM suggestions ORDER BY votes DESC, last_seen DESC, url ASC').toArray();
  }
}
