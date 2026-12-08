import { scrapeXArticle } from '../server/scrapers/xScraper.js';

const SESSION_COOKIE = 'cadence_session';
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

// Simple per-isolate rate limiter for /api/scrape (protects your free quota)
const scrapeHits = new Map();
function checkRateLimit(ip, limit = 30, windowMs = 60_000) {
  const now = Date.now();
  const entry = scrapeHits.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  scrapeHits.set(ip, entry);
  return entry.count <= limit;
}

function toHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2:${toHex(salt)}:${toHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const salt = fromHex(parts[1]);
  const expected = parts[2];
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const actual = toHex(new Uint8Array(bits));
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) {
    diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

function parseCookies(req) {
  const header = req.headers.get('Cookie') || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function sessionCookieHeader(token, isHttps) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function clearCookieHeader(isHttps) {
  const parts = [
    `${SESSION_COOKIE}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    theme: row.theme,
    fontFamily: row.font_family,
    fontSize: row.font_size,
    createdAt: row.created_at,
  };
}

function formatArticleRow(row) {
  if (!row) return null;
  let blocks = [];
  try {
    blocks = JSON.parse(row.blocks_json);
  } catch {
    blocks = [];
  }
  return {
    id: row.id,
    source: row.source,
    sourceId: row.source_id,
    url: row.url,
    title: row.title,
    authorName: row.author_name,
    authorHandle: row.author_handle,
    authorAvatar: row.author_avatar || '',
    publishedAt: row.published_at,
    coverImage: row.cover_image || null,
    blocks,
    wordCount: row.word_count,
    estReadMinutes: row.est_read_minutes,
    currentBlockIndex: row.current_block_index,
    maxBlockIndex: row.max_block_index,
    progressPercent: row.progress_percent,
    completed: Boolean(row.completed),
    completedAt: row.completed_at,
    timeSpentSeconds: row.time_spent_seconds,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    saved: true,
  };
}

async function getSessionUser(request, env) {
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE];
  if (!token || !env.DB) return { user: null, token: null };

  const row = await env.DB.prepare(
    `SELECT u.* FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > datetime('now')`
  )
    .bind(token)
    .first();

  return { user: sanitizeUser(row), token: row ? token : null };
}

async function createSession(env, userId) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  await env.DB.prepare(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'
  )
    .bind(token, userId, expiresAt)
    .run();
  return token;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;
    const isHttps = url.protocol === 'https:';

    if (!pathname.startsWith('/api/')) {
      // Serve Vite static assets with SPA fallback
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) return assetRes;
      return env.ASSETS.fetch(new Request(new URL('/index.html', url.origin), request));
    }

    if (pathname === '/api/health' && method === 'GET') {
      return json({ ok: true, service: 'cadence-reader-worker' });
    }

    if (pathname === '/api/image-proxy' && method === 'GET') {
      const rawUrl = String(url.searchParams.get('url') || '').trim();
      if (!rawUrl) return new Response(null, { status: 400 });
      let parsed;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return new Response(null, { status: 400 });
      }
      const host = parsed.hostname.toLowerCase();
      const allowed =
        parsed.protocol === 'https:' &&
        (host === 'pbs.twimg.com' ||
          host === 'abs.twimg.com' ||
          host.endsWith('.twimg.com'));
      if (!allowed) return new Response(null, { status: 403 });

      try {
        const upstream = await fetch(parsed.toString(), {
          headers: {
            'User-Agent': 'CadenceReader/1.0',
            Accept: 'image/*,*/*;q=0.8',
          },
        });
        if (!upstream.ok) return new Response(null, { status: upstream.status });
        const contentType = upstream.headers.get('content-type') || 'image/jpeg';
        return new Response(upstream.body, {
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=86400',
            'Access-Control-Allow-Origin': '*',
          },
        });
      } catch {
        return new Response(null, { status: 502 });
      }
    }

    const { user, token: sessionToken } = await getSessionUser(request, env);

    // Auth endpoints
    if (pathname === '/api/auth/me' && method === 'GET') {
      return json({ user });
    }

    if (pathname === '/api/auth/register' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const email = String(body.email || '').trim().toLowerCase();
      const displayName = String(body.displayName || '').trim();
      const password = String(body.password || '');

      if (!email || !email.includes('@')) {
        return json({ error: 'Please enter a valid email address.' }, 400);
      }
      if (displayName.length < 2) {
        return json({ error: 'Please enter a display name (at least 2 characters).' }, 400);
      }
      if (password.length < 6) {
        return json({ error: 'Password must be at least 6 characters.' }, 400);
      }

      const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?')
        .bind(email)
        .first();
      if (existing) {
        return json({ error: 'An account with this email already exists.' }, 409);
      }

      const id = crypto.randomUUID();
      const passwordHash = await hashPassword(password);
      await env.DB.prepare(
        'INSERT INTO users (id, email, display_name, password_hash) VALUES (?, ?, ?, ?)'
      )
        .bind(id, email, displayName, passwordHash)
        .run();

      const userRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
        .bind(id)
        .first();
      const newToken = await createSession(env, id);

      return json({ user: sanitizeUser(userRow) }, 201, {
        'Set-Cookie': sessionCookieHeader(newToken, isHttps),
      });
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      const userRow = await env.DB.prepare('SELECT * FROM users WHERE email = ?')
        .bind(email)
        .first();
      if (!userRow || !(await verifyPassword(password, userRow.password_hash))) {
        return json({ error: 'Invalid email or password.' }, 401);
      }

      const newToken = await createSession(env, userRow.id);
      return json({ user: sanitizeUser(userRow) }, 200, {
        'Set-Cookie': sessionCookieHeader(newToken, isHttps),
      });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      if (sessionToken) {
        await env.DB.prepare('DELETE FROM sessions WHERE token = ?')
          .bind(sessionToken)
          .run();
      }
      return json({ ok: true }, 200, {
        'Set-Cookie': clearCookieHeader(isHttps),
      });
    }

    if (pathname === '/api/auth/preferences' && method === 'PATCH') {
      if (!user) return json({ error: 'Please sign in first.' }, 401);
      const body = await request.json().catch(() => ({}));
      const allowedThemes = new Set([
        'midnight-moss',
        'velvet-dusk',
        'warm-espresso',
        'nordic-slate',
        'soft-paper',
      ]);
      const allowedFonts = new Set(['sans', 'serif']);
      const allowedSizes = new Set(['sm', 'md', 'lg']);

      const theme = allowedThemes.has(body.theme) ? body.theme : user.theme;
      const fontFamily = allowedFonts.has(body.fontFamily) ? body.fontFamily : user.fontFamily;
      const fontSize = allowedSizes.has(body.fontSize) ? body.fontSize : user.fontSize;

      await env.DB.prepare(
        'UPDATE users SET theme = ?, font_family = ?, font_size = ? WHERE id = ?'
      )
        .bind(theme, fontFamily, fontSize, user.id)
        .run();

      const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
        .bind(user.id)
        .first();
      return json({ user: sanitizeUser(updated) });
    }

    // Scrape X.com URL
    if (pathname === '/api/scrape' && method === 'POST') {
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      if (!checkRateLimit(ip, 30, 60_000)) {
        return json({ error: 'Too many requests—please wait a moment and try again.' }, 429);
      }

      const body = await request.json().catch(() => ({}));
      const targetUrl = String(body.url || '').trim();
      try {
        const scraped = await scrapeXArticle(targetUrl);

        if (user) {
          const existing = await env.DB.prepare(
            'SELECT * FROM articles WHERE user_id = ? AND source = ? AND source_id = ?'
          )
            .bind(user.id, scraped.source, scraped.sourceId)
            .first();

          if (existing) {
            await env.DB.prepare(
              `UPDATE articles
               SET title = ?, author_name = ?, author_handle = ?, author_avatar = ?,
                   cover_image = ?, blocks_json = ?, word_count = ?, est_read_minutes = ?,
                   updated_at = datetime('now')
               WHERE id = ?`
            )
              .bind(
                scraped.title,
                scraped.authorName,
                scraped.authorHandle,
                scraped.authorAvatar,
                scraped.coverImage,
                JSON.stringify(scraped.blocks),
                scraped.wordCount,
                scraped.estReadMinutes,
                existing.id
              )
              .run();
            const refreshed = await env.DB.prepare('SELECT * FROM articles WHERE id = ?')
              .bind(existing.id)
              .first();
            return json({ article: formatArticleRow(refreshed), resumed: true });
          }

          const id = crypto.randomUUID();
          await env.DB.prepare(
            `INSERT INTO articles (
              id, user_id, source, source_id, url, title,
              author_name, author_handle, author_avatar, published_at,
              cover_image, blocks_json, word_count, est_read_minutes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              id,
              user.id,
              scraped.source,
              scraped.sourceId,
              scraped.url,
              scraped.title,
              scraped.authorName,
              scraped.authorHandle,
              scraped.authorAvatar,
              scraped.publishedAt,
              scraped.coverImage,
              JSON.stringify(scraped.blocks),
              scraped.wordCount,
              scraped.estReadMinutes
            )
            .run();

          const savedRow = await env.DB.prepare('SELECT * FROM articles WHERE id = ?')
            .bind(id)
            .first();
          return json({ article: formatArticleRow(savedRow), resumed: false }, 201);
        }

        return json({
          article: {
            id: `guest-${scraped.sourceId}`,
            ...scraped,
            currentBlockIndex: 0,
            maxBlockIndex: 0,
            progressPercent: 0,
            completed: false,
            completedAt: null,
            timeSpentSeconds: 0,
            saved: false,
          },
          resumed: false,
        });
      } catch (err) {
        return json({ error: err.message || 'Failed to scrape X.com URL.' }, 400);
      }
    }

    // Authenticated article endpoints
    if (pathname === '/api/articles/save-guest' && method === 'POST') {
      if (!user) return json({ error: 'Please sign in first.' }, 401);
      const body = await request.json().catch(() => ({}));
      const a = body.article;
      if (!a || !a.sourceId || !Array.isArray(a.blocks)) {
        return json({ error: 'Invalid article payload.' }, 400);
      }

      const existing = await env.DB.prepare(
        'SELECT * FROM articles WHERE user_id = ? AND source = ? AND source_id = ?'
      )
        .bind(user.id, a.source || 'x', String(a.sourceId))
        .first();
      if (existing) return json({ article: formatArticleRow(existing) });

      const id = crypto.randomUUID();
      const total = Math.max(1, a.blocks.length);
      const currentIdx = Math.min(Math.max(0, Number(a.currentBlockIndex || 0)), total - 1);
      const maxIdx = Math.min(Math.max(currentIdx, Number(a.maxBlockIndex || 0)), total - 1);
      const progress = Math.round(((maxIdx + 1) / total) * 100);
      const completed = progress >= 100 || Boolean(a.completed) ? 1 : 0;

      await env.DB.prepare(
        `INSERT INTO articles (
          id, user_id, source, source_id, url, title,
          author_name, author_handle, author_avatar, published_at,
          cover_image, blocks_json, word_count, est_read_minutes,
          current_block_index, max_block_index, progress_percent, completed, completed_at, time_spent_seconds
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          user.id,
          a.source || 'x',
          String(a.sourceId),
          a.url || '',
          a.title || 'Untitled',
          a.authorName || 'X Author',
          a.authorHandle || 'unknown',
          a.authorAvatar || '',
          a.publishedAt || new Date().toISOString(),
          a.coverImage || null,
          JSON.stringify(a.blocks),
          Number(a.wordCount || 0),
          Number(a.estReadMinutes || 1),
          currentIdx,
          maxIdx,
          progress,
          completed,
          completed ? new Date().toISOString() : null,
          Number(a.timeSpentSeconds || 0)
        )
        .run();

      const savedRow = await env.DB.prepare('SELECT * FROM articles WHERE id = ?')
        .bind(id)
        .first();
      return json({ article: formatArticleRow(savedRow) }, 201);
    }

    if (pathname === '/api/articles' && method === 'GET') {
      if (!user) return json({ error: 'Please sign in first.' }, 401);
      const { results } = await env.DB.prepare(
        'SELECT * FROM articles WHERE user_id = ? ORDER BY updated_at DESC'
      )
        .bind(user.id)
        .all();

      const articles = (results || []).map(formatArticleRow);
      const stats = {
        totalArticles: articles.length,
        completedCount: articles.filter((a) => a.completed).length,
        inProgressCount: articles.filter((a) => !a.completed && a.progressPercent > 0).length,
        totalWordsRead: articles.reduce(
          (sum, a) => sum + Math.round((a.wordCount * a.progressPercent) / 100),
          0
        ),
        totalMinutesSpent: Math.round(
          articles.reduce((sum, a) => sum + (a.timeSpentSeconds || 0), 0) / 60
        ),
      };
      return json({ articles, stats });
    }

    const progressMatch = pathname.match(/^\/api\/articles\/([^/]+)\/progress$/);
    if (progressMatch && method === 'PATCH') {
      if (!user) return json({ error: 'Please sign in first.' }, 401);
      const articleId = decodeURIComponent(progressMatch[1]);
      const row = await env.DB.prepare(
        'SELECT * FROM articles WHERE id = ? AND user_id = ?'
      )
        .bind(articleId, user.id)
        .first();
      if (!row) return json({ error: 'Article not found.' }, 404);

      const body = await request.json().catch(() => ({}));
      let blocks = [];
      try {
        blocks = JSON.parse(row.blocks_json);
      } catch {
        blocks = [];
      }
      const total = Math.max(1, blocks.length);
      const currentIdx = Math.min(
        Math.max(0, Number(body.currentBlockIndex ?? row.current_block_index)),
        total - 1
      );
      const maxIdx = Math.min(
        Math.max(row.max_block_index, currentIdx, Number(body.maxBlockIndex ?? 0)),
        total - 1
      );
      const computedPercent =
        total === 1 ? 100 : Math.min(100, Math.round(((maxIdx + 1) / total) * 100));
      const isCompleted =
        row.completed === 1 || computedPercent >= 100 || Boolean(body.completed);
      const completedAt =
        row.completed_at || (isCompleted ? new Date().toISOString() : null);
      const deltaSeconds = Math.min(
        300,
        Math.max(0, Math.round(Number(body.timeSpentDelta || 0)))
      );

      await env.DB.prepare(
        `UPDATE articles
         SET current_block_index = ?,
             max_block_index = ?,
             progress_percent = ?,
             completed = ?,
             completed_at = ?,
             time_spent_seconds = ?,
             updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      )
        .bind(
          currentIdx,
          maxIdx,
          isCompleted ? 100 : computedPercent,
          isCompleted ? 1 : 0,
          completedAt,
          row.time_spent_seconds + deltaSeconds,
          row.id,
          user.id
        )
        .run();

      const updated = await env.DB.prepare('SELECT * FROM articles WHERE id = ?')
        .bind(row.id)
        .first();
      return json({ article: formatArticleRow(updated) });
    }

    const articleMatch = pathname.match(/^\/api\/articles\/([^/]+)$/);
    if (articleMatch && method === 'DELETE') {
      if (!user) return json({ error: 'Please sign in first.' }, 401);
      const articleId = decodeURIComponent(articleMatch[1]);
      const result = await env.DB.prepare(
        'DELETE FROM articles WHERE id = ? AND user_id = ?'
      )
        .bind(articleId, user.id)
        .run();
      if (!result.meta?.changes) return json({ error: 'Article not found.' }, 404);
      return json({ ok: true });
    }

    return json({ error: 'Not found' }, 404);
  },
};
