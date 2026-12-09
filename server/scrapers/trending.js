// Free daily trending X Articles & X Threads discovery engine.
// Discovers fresh viral x.com links via public HN Algolia search, enriches each
// with live X engagement & thread/article structure via FxTwitter, and tops up
// from a rotating pool of verified public X threads/articles if needed.

const FALLBACK_THREAD_IDS = [
  '1002103360646823936', // Naval: How to Get Rich
  '1252995271001432064', // Paul Graham / tech thread
  '1384910150003707907', // Classic viral thread
  '1647352816322347009', // Viral engineering thread
];

const FALLBACK_ARTICLE_IDS = [
  '1882475617843691562',
  '1854203121412264301',
  '1799812606763053363',
];

async function fetchJson(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; XReader/1.0)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function extractStatusInfo(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const m = rawUrl.match(
    /^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)/i
  );
  if (!m) return null;
  return { handle: m[1], id: m[2] };
}

function cleanTitle(text, fallback = 'X Post') {
  const cleaned = String(text || '')
    .replace(/https?:\/\/t\.co\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  const firstLine = cleaned.split(/\n/)[0].trim();
  return firstLine.length > 96 ? `${firstLine.slice(0, 93).trim()}...` : firstLine;
}

async function inspectCandidate(statusId, hintTitle = '') {
  try {
    const data = await fetchJson(
      `https://api.fxtwitter.com/2/thread/${encodeURIComponent(statusId)}`,
      6000
    );
    const status = data?.status;
    if (!status?.id) return null;

    const rawThread = Array.isArray(data?.thread) ? data.thread : [status];
    const root = rawThread[0] || status;
    const author = root.author || data.author || status.author || {};
    const authorHandle = author.screen_name || 'unknown';
    const authorName = author.name || authorHandle;
    const authorAvatar = author.avatar_url
      ? String(author.avatar_url).replace(/^http:\/\//i, 'https://')
      : '';

    // Count same-author tweets in thread
    const seen = new Set();
    const authorLower = authorHandle.toLowerCase();
    const sameAuthorTweets = rawThread.filter((t) => {
      if (!t?.id || seen.has(String(t.id))) return false;
      seen.add(String(t.id));
      const h = (t.author?.screen_name || '').toLowerCase();
      return !h || h === authorLower;
    });

    const threadCount = sameAuthorTweets.length;
    const isXArticle = Boolean(root.article?.title || status.article?.title);
    const rootText = String(root.text || root.raw_text?.text || '');
    const isLongForm =
      isXArticle || Boolean(root.is_note_tweet || status.is_note_tweet) || rootText.length >= 260;

    const likes = Number(root.likes ?? status.likes ?? 0);
    const reposts = Number(root.reposts ?? root.retweets ?? status.reposts ?? 0);
    const bookmarks = Number(root.bookmarks ?? status.bookmarks ?? 0);
    const score = likes + bookmarks * 3 + reposts * 2;

    const rawTitle =
      root.article?.title ||
      status.article?.title ||
      (rootText.length >= 25 ? rootText : hintTitle) ||
      hintTitle;
    const title = cleanTitle(rawTitle, `Post by @${authorHandle}`);

    // Skip empty/link-only tweets with almost no readable content
    const totalChars = sameAuthorTweets.reduce(
      (sum, t) => sum + String(t.text || '').replace(/https?:\/\/\S+/g, '').trim().length,
      0
    );
    if (!isXArticle && totalChars < 80) return null;

    let kind = 'article';
    if (threadCount >= 2 && !isXArticle) {
      kind = 'thread';
    } else if (isLongForm) {
      kind = 'article';
    } else {
      kind = 'article';
    }

    return {
      sourceId: String(root.id),
      url: `https://x.com/${authorHandle}/status/${root.id}`,
      title,
      authorName,
      authorHandle,
      authorAvatar,
      kind,
      threadCount,
      isXArticle,
      likes,
      reposts,
      bookmarks,
      score,
      publishedAt: root.created_at || status.created_at || null,
    };
  } catch {
    return null;
  }
}

function dayHash(dayKey) {
  let h = 0;
  for (let i = 0; i < dayKey.length; i++) {
    h = (h * 31 + dayKey.charCodeAt(i)) >>> 0;
  }
  return h;
}

export async function buildDailyTrending(dayKey) {
  const candidateMap = new Map();

  // 1. Discover fresh viral X posts/articles/threads via HN Algolia (recent + popular)
  const queries = [
    'https://hn.algolia.com/api/v1/search_by_date?query=x.com%20status&tags=story&hitsPerPage=25',
    'https://hn.algolia.com/api/v1/search?query=x.com%20status&tags=story&numericFilters=points%3E20&hitsPerPage=20',
  ];

  const searchResults = await Promise.allSettled(queries.map((q) => fetchJson(q, 5500)));
  for (const res of searchResults) {
    if (res.status !== 'fulfilled') continue;
    const hits = Array.isArray(res.value?.hits) ? res.value.hits : [];
    for (const hit of hits) {
      const info = extractStatusInfo(hit.url);
      if (!info) continue;
      if (!candidateMap.has(info.id)) {
        candidateMap.set(info.id, {
          id: info.id,
          hintTitle: hit.title || '',
          hnPoints: Number(hit.points || 0),
        });
      }
    }
  }

  // Pick top candidates to inspect via FxTwitter (stay well within Worker subrequest budget)
  const sortedCandidates = Array.from(candidateMap.values())
    .sort((a, b) => b.hnPoints - a.hnPoints)
    .slice(0, 14);

  const inspected = await Promise.all(
    sortedCandidates.map((c) => inspectCandidate(c.id, c.hintTitle))
  );

  const articles = [];
  const threads = [];
  const usedIds = new Set();

  for (const item of inspected) {
    if (!item || usedIds.has(item.sourceId)) continue;
    usedIds.add(item.sourceId);
    if (item.kind === 'thread') {
      threads.push(item);
    } else {
      articles.push(item);
    }
  }

  // Top up threads from verified fallback pool if fewer than 3 found today
  if (threads.length < 3) {
    const offset = dayHash(dayKey) % FALLBACK_THREAD_IDS.length;
    const rotated = [
      ...FALLBACK_THREAD_IDS.slice(offset),
      ...FALLBACK_THREAD_IDS.slice(0, offset),
    ];
    const fallbackThreads = await Promise.all(
      rotated.filter((id) => !usedIds.has(id)).slice(0, 4).map((id) => inspectCandidate(id))
    );
    for (const item of fallbackThreads) {
      if (!item || usedIds.has(item.sourceId)) continue;
      usedIds.add(item.sourceId);
      if (item.threadCount >= 2) {
        threads.push({ ...item, kind: 'thread' });
      } else if (articles.length < 3) {
        articles.push({ ...item, kind: 'article' });
      }
    }
  }

  // Top up articles if fewer than 3 found today
  if (articles.length < 3) {
    const fallbackArticles = await Promise.all(
      FALLBACK_ARTICLE_IDS.filter((id) => !usedIds.has(id)).map((id) => inspectCandidate(id))
    );
    for (const item of fallbackArticles) {
      if (!item || usedIds.has(item.sourceId)) continue;
      usedIds.add(item.sourceId);
      articles.push({ ...item, kind: 'article' });
    }
  }

  articles.sort((a, b) => b.score - a.score);
  threads.sort((a, b) => b.score - a.score);

  return {
    dayKey,
    articles: articles.slice(0, 3),
    threads: threads.slice(0, 3),
    updatedAt: new Date().toISOString(),
  };
}
