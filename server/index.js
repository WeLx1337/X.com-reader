import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import db from './db.js';
import {
  attachUser,
  requireUser,
  hashPassword,
  verifyPassword,
  createSession,
  deleteSession,
  setSessionCookie,
  clearSessionCookie,
  sanitizeUser,
} from './auth.js';
import { scrapeXArticle } from './scrapers/xScraper.js';
import { buildDailyTrending } from './scrapers/trending.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3456);

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(attachUser);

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

function recordRecentRead(scraped) {
  if (
    !scraped ||
    scraped.source !== 'x' ||
    !scraped.sourceId ||
    String(scraped.sourceId).startsWith('sample-')
  ) {
    return;
  }
  try {
    db.prepare(
      `INSERT INTO recent_reads (
        source_id, url, title, author_name, author_handle,
        word_count, est_read_minutes, thread_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(source_id) DO UPDATE SET
        url = excluded.url,
        title = excluded.title,
        author_name = excluded.author_name,
        author_handle = excluded.author_handle,
        word_count = excluded.word_count,
        est_read_minutes = excluded.est_read_minutes,
        thread_count = excluded.thread_count,
        read_count = recent_reads.read_count + 1,
        last_read_at = datetime('now')`
    ).run(
      String(scraped.sourceId),
      scraped.url || '',
      scraped.title || 'Untitled',
      scraped.authorName || 'X Author',
      scraped.authorHandle || 'unknown',
      Number(scraped.wordCount || 0),
      Number(scraped.estReadMinutes || 1),
      Number(scraped.threadCount || 1)
    );
  } catch {
    // Non-fatal recent read log failure
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'cadence-reader' });
});

// Daily trending X articles & threads (cached per day in SQLite)
app.get('/api/trending', async (req, res) => {
  const dayKey = new Date().toISOString().slice(0, 10);
  const forceRefresh = req.query?.refresh === '1';

  if (!forceRefresh) {
    try {
      const cached = db
        .prepare('SELECT payload_json FROM daily_trending WHERE day_key = ?')
        .get(dayKey);
      if (cached?.payload_json) {
        const parsed = JSON.parse(cached.payload_json);
        if (parsed?.articles?.length || parsed?.threads?.length) {
          return res.json(parsed);
        }
      }
    } catch {
      // Rebuild below
    }
  }

  try {
    const fresh = await buildDailyTrending(dayKey);
    if (fresh.articles.length > 0 || fresh.threads.length > 0) {
      db.prepare(
        `INSERT INTO daily_trending (day_key, payload_json, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(day_key) DO UPDATE SET payload_json = excluded.payload_json, updated_at = datetime('now')`
      ).run(dayKey, JSON.stringify(fresh));
    }
    return res.json(fresh);
  } catch {
    return res.json({ dayKey, articles: [], threads: [] });
  }
});

// Recently opened public X reads
app.get('/api/recent-reads', (req, res) => {
  const rawLimit = Number(req.query?.limit || 30);
  const limit = Math.min(50, Math.max(1, Number.isFinite(rawLimit) ? Math.round(rawLimit) : 30));
  try {
    const rows = db
      .prepare(
        `SELECT source_id, url, title, author_name, author_handle,
                word_count, est_read_minutes, thread_count, read_count,
                first_read_at, last_read_at
         FROM recent_reads
         ORDER BY last_read_at DESC
         LIMIT ?`
      )
      .all(limit);
    const reads = rows.map((r) => ({
      sourceId: r.source_id,
      url: r.url,
      title: r.title,
      authorName: r.author_name,
      authorHandle: r.author_handle,
      wordCount: r.word_count,
      estReadMinutes: r.est_read_minutes,
      threadCount: r.thread_count,
      readCount: r.read_count,
      firstReadAt: r.first_read_at,
      lastReadAt: r.last_read_at,
    }));
    return res.json({ reads });
  } catch {
    return res.json({ reads: [] });
  }
});

// Safe image proxy for X/Twitter media (enables CORS-free banner color extraction & reliable loading)
app.get('/api/image-proxy', async (req, res) => {
  const rawUrl = String(req.query?.url || '').trim();
  if (!rawUrl) return res.status(400).end();

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).end();
  }

  if (parsed.protocol === 'http:') {
    parsed.protocol = 'https:';
  }
  const host = parsed.hostname.toLowerCase();
  const allowed =
    parsed.protocol === 'https:' &&
    (host === 'pbs.twimg.com' ||
      host === 'abs.twimg.com' ||
      host.endsWith('.twimg.com'));

  if (!allowed) {
    return res.status(403).end();
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; XReader/1.0)',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });
    if (!upstream.ok) {
      return res.status(upstream.status).end();
    }
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.send(buf);
  } catch {
    return res.status(502).end();
  }
});

// Auth routes
app.post('/api/auth/register', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const displayName = String(req.body?.displayName || '').trim();
  const password = String(req.body?.password || '');

  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (displayName.length < 2) {
    return res.status(400).json({ error: 'Please enter a display name (at least 2 characters).' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const id = crypto.randomUUID();
  const passwordHash = hashPassword(password);

  db.prepare(
    `INSERT INTO users (id, email, display_name, password_hash)
     VALUES (?, ?, ?, ?)`
  ).run(id, email, displayName, passwordHash);

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const { token } = createSession(id);
  setSessionCookie(res, token);

  return res.status(201).json({ user: sanitizeUser(userRow) });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const { token } = createSession(userRow.id);
  setSessionCookie(res, token);
  return res.json({ user: sanitizeUser(userRow) });
});

app.post('/api/auth/logout', (req, res) => {
  if (req.sessionToken) {
    deleteSession(req.sessionToken);
  }
  clearSessionCookie(res);
  return res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  return res.json({
    user: req.user || null,
    xAuthEnabled: Boolean(process.env.X_CLIENT_ID),
  });
});

app.get('/api/auth/x', (req, res) => {
  const clientId = String(process.env.X_CLIENT_ID || '').trim();
  if (!clientId) {
    return res.redirect('/?auth_error=x_not_configured');
  }

  const state = crypto.randomBytes(16).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  const origin = `${req.protocol}://${req.get('host')}`;
  const redirectUri = `${origin}/api/auth/x/callback`;

  const authUrl = new URL('https://x.com/i/oauth2/authorize');
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'users.read tweet.read');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  res.cookie('x_oauth_state', JSON.stringify({ state, codeVerifier }), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/auth/x',
    maxAge: 10 * 60 * 1000,
  });
  return res.redirect(authUrl.toString());
});

app.get('/api/auth/x/callback', async (req, res) => {
  const redirectError = (code) => {
    res.clearCookie('x_oauth_state', { path: '/api/auth/x' });
    return res.redirect(`/?auth_error=${encodeURIComponent(code)}`);
  };

  const clientId = String(process.env.X_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.X_CLIENT_SECRET || '').trim();
  if (!clientId) return redirectError('x_not_configured');
  if (req.query?.error) return redirectError('x_denied');

  const code = String(req.query?.code || '').trim();
  const returnedState = String(req.query?.state || '').trim();
  let stored = null;
  try {
    stored = JSON.parse(req.cookies?.x_oauth_state || 'null');
  } catch {
    stored = null;
  }

  if (!code || !returnedState || !stored || stored.state !== returnedState || !stored.codeVerifier) {
    return redirectError('x_invalid_state');
  }

  const origin = `${req.protocol}://${req.get('host')}`;
  const redirectUri = `${origin}/api/auth/x/callback`;
  const tokenHeaders = {
    'Content-Type': 'application/x-www-form-urlencoded',
  };
  if (clientSecret) {
    tokenHeaders.Authorization = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`;
  }

  try {
    const tokenRes = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: tokenHeaders,
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        code_verifier: stored.codeVerifier,
        client_id: clientId,
      }).toString(),
    });
    if (!tokenRes.ok) return redirectError('x_token_failed');
    const tokenData = await tokenRes.json();
    const accessToken = tokenData?.access_token;
    if (!accessToken) return redirectError('x_token_failed');

    const meRes = await fetch(
      'https://api.x.com/2/users/me?user.fields=profile_image_url,name,username',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!meRes.ok) return redirectError('x_profile_failed');
    const meData = await meRes.json();
    const xUser = meData?.data;
    if (!xUser?.id) return redirectError('x_profile_failed');

    const xId = String(xUser.id);
    const xUsername = String(xUser.username || '').trim();
    const displayName = String(xUser.name || (xUsername ? `@${xUsername}` : 'X Reader')).trim();
    const xAvatar = xUser.profile_image_url
      ? String(xUser.profile_image_url)
          .replace(/^http:\/\//i, 'https://')
          .replace('_normal.', '_bigger.')
      : null;

    const existing = db.prepare('SELECT * FROM users WHERE x_id = ?').get(xId);
    let userId;
    if (existing) {
      userId = existing.id;
      db.prepare(
        'UPDATE users SET display_name = ?, x_username = ?, x_avatar = ? WHERE id = ?'
      ).run(displayName, xUsername || null, xAvatar, userId);
    } else {
      userId = crypto.randomUUID();
      db.prepare(
        'INSERT INTO users (id, email, display_name, password_hash, x_id, x_username, x_avatar) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(userId, `x_${xId}@x.local`, displayName, '', xId, xUsername || null, xAvatar);
    }

    const { token } = createSession(userId);
    setSessionCookie(res, token);
    res.clearCookie('x_oauth_state', { path: '/api/auth/x' });
    return res.redirect('/');
  } catch {
    return redirectError('x_token_failed');
  }
});

app.patch('/api/auth/preferences', requireUser, (req, res) => {
  const allowedThemes = new Set([
    'midnight-moss',
    'velvet-dusk',
    'warm-espresso',
    'nordic-slate',
    'soft-paper',
  ]);
  const allowedFonts = new Set(['sans', 'serif']);
  const allowedSizes = new Set(['sm', 'md', 'lg']);

  const theme = allowedThemes.has(req.body?.theme) ? req.body.theme : req.user.theme;
  const fontFamily = allowedFonts.has(req.body?.fontFamily)
    ? req.body.fontFamily
    : req.user.fontFamily;
  const fontSize = allowedSizes.has(req.body?.fontSize)
    ? req.body.fontSize
    : req.user.fontSize;

  db.prepare(
    'UPDATE users SET theme = ?, font_family = ?, font_size = ? WHERE id = ?'
  ).run(theme, fontFamily, fontSize, req.user.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  return res.json({ user: sanitizeUser(updated) });
});

// Scrape an X.com URL (works for both signed-in users and guests; saves automatically if signed in)
app.post('/api/scrape', async (req, res) => {
  const url = String(req.body?.url || '').trim();
  try {
    const scraped = await scrapeXArticle(url);
    recordRecentRead(scraped);

    if (req.user) {
      const existing = db
        .prepare(
          'SELECT * FROM articles WHERE user_id = ? AND source = ? AND source_id = ?'
        )
        .get(req.user.id, scraped.source, scraped.sourceId);

      if (existing) {
        // Refresh content if updated, preserve reading journey progress
        db.prepare(
          `UPDATE articles
           SET title = ?, author_name = ?, author_handle = ?, author_avatar = ?,
               cover_image = ?, blocks_json = ?, word_count = ?, est_read_minutes = ?,
               updated_at = datetime('now')
           WHERE id = ?`
        ).run(
          scraped.title,
          scraped.authorName,
          scraped.authorHandle,
          scraped.authorAvatar,
          scraped.coverImage,
          JSON.stringify(scraped.blocks),
          scraped.wordCount,
          scraped.estReadMinutes,
          existing.id
        );
        const refreshed = db.prepare('SELECT * FROM articles WHERE id = ?').get(existing.id);
        return res.json({ article: formatArticleRow(refreshed), resumed: true });
      }

      const id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO articles (
          id, user_id, source, source_id, url, title,
          author_name, author_handle, author_avatar, published_at,
          cover_image, blocks_json, word_count, est_read_minutes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        req.user.id,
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
      );

      const savedRow = db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
      return res.status(201).json({ article: formatArticleRow(savedRow), resumed: false });
    }

    // Guest reading session (unsaved until user signs in)
    return res.json({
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
    return res.status(400).json({ error: err.message || 'Failed to scrape X.com URL.' });
  }
});

// Save a guest-scraped article once user signs in
app.post('/api/articles/save-guest', requireUser, (req, res) => {
  const a = req.body?.article;
  if (!a || !a.sourceId || !Array.isArray(a.blocks)) {
    return res.status(400).json({ error: 'Invalid article payload.' });
  }

  const existing = db
    .prepare('SELECT * FROM articles WHERE user_id = ? AND source = ? AND source_id = ?')
    .get(req.user.id, a.source || 'x', String(a.sourceId));

  if (existing) {
    return res.json({ article: formatArticleRow(existing) });
  }

  const id = crypto.randomUUID();
  const total = Math.max(1, a.blocks.length);
  const currentIdx = Math.min(Math.max(0, Number(a.currentBlockIndex || 0)), total - 1);
  const maxIdx = Math.min(Math.max(currentIdx, Number(a.maxBlockIndex || 0)), total - 1);
  const progress = Math.round(((maxIdx + 1) / total) * 100);
  const completed = progress >= 100 || Boolean(a.completed) ? 1 : 0;

  db.prepare(
    `INSERT INTO articles (
      id, user_id, source, source_id, url, title,
      author_name, author_handle, author_avatar, published_at,
      cover_image, blocks_json, word_count, est_read_minutes,
      current_block_index, max_block_index, progress_percent, completed, completed_at, time_spent_seconds
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user.id,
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
  );

  const savedRow = db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
  return res.status(201).json({ article: formatArticleRow(savedRow) });
});

// List user's reading journey library & stats
app.get('/api/articles', requireUser, (req, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM articles
       WHERE user_id = ?
       ORDER BY updated_at DESC`
    )
    .all(req.user.id);

  const articles = rows.map(formatArticleRow);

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

  return res.json({ articles, stats });
});

app.get('/api/articles/:id', requireUser, (req, res) => {
  const row = db
    .prepare('SELECT * FROM articles WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!row) {
    return res.status(404).json({ error: 'Article not found.' });
  }
  return res.json({ article: formatArticleRow(row) });
});

app.patch('/api/articles/:id/progress', requireUser, (req, res) => {
  const row = db
    .prepare('SELECT * FROM articles WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);

  if (!row) {
    return res.status(404).json({ error: 'Article not found.' });
  }

  let blocks = [];
  try {
    blocks = JSON.parse(row.blocks_json);
  } catch {
    blocks = [];
  }
  const total = Math.max(1, blocks.length);

  const currentIdx = Math.min(
    Math.max(0, Number(req.body?.currentBlockIndex ?? row.current_block_index)),
    total - 1
  );
  const maxIdx = Math.min(
    Math.max(row.max_block_index, currentIdx, Number(req.body?.maxBlockIndex ?? 0)),
    total - 1
  );

  const computedPercent =
    total === 1 ? 100 : Math.min(100, Math.round(((maxIdx + 1) / total) * 100));
  const isCompleted =
    row.completed === 1 || computedPercent >= 100 || Boolean(req.body?.completed);
  const completedAt =
    row.completed_at || (isCompleted ? new Date().toISOString() : null);

  const deltaSeconds = Math.min(
    300,
    Math.max(0, Math.round(Number(req.body?.timeSpentDelta || 0)))
  );
  const nextTimeSpent = row.time_spent_seconds + deltaSeconds;

  db.prepare(
    `UPDATE articles
     SET current_block_index = ?,
         max_block_index = ?,
         progress_percent = ?,
         completed = ?,
         completed_at = ?,
         time_spent_seconds = ?,
         updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(
    currentIdx,
    maxIdx,
    isCompleted ? 100 : computedPercent,
    isCompleted ? 1 : 0,
    completedAt,
    nextTimeSpent,
    row.id,
    req.user.id
  );

  const updated = db.prepare('SELECT * FROM articles WHERE id = ?').get(row.id);
  return res.json({ article: formatArticleRow(updated) });
});

app.delete('/api/articles/:id', requireUser, (req, res) => {
  const result = db
    .prepare('DELETE FROM articles WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Article not found.' });
  }
  return res.json({ ok: true });
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Cadence Reader running at http://localhost:${PORT}`);
});
