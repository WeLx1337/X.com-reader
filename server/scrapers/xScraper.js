const X_HOSTS = new Set([
  'x.com',
  'www.x.com',
  'mobile.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
  'fxtwitter.com',
  'vxtwitter.com',
  'fixupx.com',
]);

export const SAMPLE_ARTICLES = {
  'sample://calm-reading': {
    source: 'x',
    sourceId: 'sample-calm-reading',
    url: 'https://x.com/cadence_studio/status/sample-calm-reading',
    title: 'Why Calm Interfaces Make Ideas Stick Longer',
    authorName: 'Cadence Editorial',
    authorHandle: 'cadence_studio',
    authorAvatar: '',
    publishedAt: '2026-11-18T14:30:00.000Z',
    coverImage: null,
    blocks: [
      {
        id: 'b-0',
        type: 'heading',
        text: 'Why Calm Interfaces Make Ideas Stick Longer',
      },
      {
        id: 'b-1',
        type: 'paragraph',
        text: 'Most of the best ideas on the internet today live inside noisy feeds built to pull your eyes in five directions at once.',
      },
      {
        id: 'b-2',
        type: 'paragraph',
        text: 'You find a genuinely thoughtful essay on X—something worth sitting with for five quiet minutes—and before you finish the second paragraph, a sidebar notification, a reply count, and three trending topics are already tugging at your sleeve.',
      },
      {
        id: 'b-3',
        type: 'subheading',
        text: 'The Rhythm of One Idea at a Time',
      },
      {
        id: 'b-4',
        type: 'paragraph',
        text: 'Think about why lyrics view in a music player feels so effortlessly absorbing. Nothing competes with the line you are on right now.',
      },
      {
        id: 'b-5',
        type: 'paragraph',
        text: 'The lines behind you gently dim, acknowledging where you have been. The lines ahead stay softly visible, giving you a calm sense of momentum without rushing you.',
      },
      {
        id: 'b-6',
        type: 'quote',
        text: '“Attention is not something you force with willpower. It is something you invite with the right room.”',
      },
      {
        id: 'b-7',
        type: 'paragraph',
        text: 'When you strip away metrics, reply wars, and algorithmic clutter, reading stops feeling like scrolling and starts feeling like listening.',
      },
      {
        id: 'b-8',
        type: 'subheading',
        text: 'A Reading Journey You Actually Finish',
      },
      {
        id: 'b-9',
        type: 'paragraph',
        text: 'Every passage you move through here is saved to your personal journey. Leave halfway through a long X article on your commute, and pick up on the exact sentence tonight.',
      },
      {
        id: 'b-10',
        type: 'paragraph',
        text: 'Paste any public x.com post or article link above whenever you are ready—no X login required—and settle in.',
      },
    ],
  },
  'sample://craft-of-clarity': {
    source: 'x',
    sourceId: 'sample-craft-of-clarity',
    url: 'https://x.com/maya_lin_notes/status/sample-craft-of-clarity',
    title: 'Notes on Writing Clearly in an Age of Infinite Noise',
    authorName: 'Maya Lin',
    authorHandle: 'maya_lin_notes',
    authorAvatar: '',
    publishedAt: '2026-12-01T09:15:00.000Z',
    coverImage: null,
    blocks: [
      {
        id: 'b-0',
        type: 'heading',
        text: 'Notes on Writing Clearly in an Age of Infinite Noise',
      },
      {
        id: 'b-1',
        type: 'paragraph',
        text: 'Clarity is a form of hospitality. When you edit away three vague sentences to leave one honest one, you are giving a stranger back their peace of mind.',
      },
      {
        id: 'b-2',
        type: 'list-item',
        text: 'Start with the sharpest observation, not the warm-up throat clearing.',
      },
      {
        id: 'b-3',
        type: 'list-item',
        text: 'Use concrete images people can picture in half a second.',
      },
      {
        id: 'b-4',
        type: 'list-item',
        text: 'Let paragraphs breathe—short stanzas invite reflection between thoughts.',
      },
      {
        id: 'b-5',
        type: 'paragraph',
        text: 'The internet does not need louder voices. It needs quieter spaces where good thinking can unfold at human speed.',
      },
    ],
  },
};

export function parseXUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('Please paste an x.com article or post URL.');
  }

  if (trimmed.startsWith('sample://')) {
    if (!SAMPLE_ARTICLES[trimmed]) {
      throw new Error('Unknown sample article.');
    }
    return { isSample: true, sampleKey: trimmed };
  }

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('That does not look like a valid URL. Try pasting a full x.com link.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!X_HOSTS.has(hostname)) {
    throw new Error(
      'For now, Cadence supports public x.com (and twitter.com) links only. More platforms are coming soon.'
    );
  }

  // Match /:user/status/:id or /i/web/status/:id or /i/status/:id
  const statusMatch = parsed.pathname.match(
    /^\/(?:i\/web|i|([A-Za-z0-9_]{1,30}))\/status(?:es)?\/(\d+)/i
  );

  if (statusMatch) {
    const username = statusMatch[1] || 'i';
    const statusId = statusMatch[2];
    return {
      isSample: false,
      username,
      statusId,
      canonicalUrl: `https://x.com/${username === 'i' ? 'i' : username}/status/${statusId}`,
    };
  }

  throw new Error(
    'Could not find a post or article ID in that X link. Paste a link like https://x.com/username/status/1234567890'
  );
}

function splitIntoLyricStanzas(text) {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const rawParagraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const stanzas = [];

  for (const para of rawParagraphs) {
    // Check if paragraph contains multiple bullet lines
    const lines = para.split('\n').map((l) => l.trim()).filter(Boolean);
    const bulletLines = lines.filter((l) => /^([-•*▪︎▸]|\d+[.)])\s+/.test(l));
    if (lines.length > 1 && bulletLines.length >= lines.length - 1) {
      for (const line of lines) {
        const isBullet = /^([-•*▪︎▸]|\d+[.)])\s+/.test(line);
        stanzas.push({
          type: isBullet ? 'list-item' : 'paragraph',
          text: isBullet ? line.replace(/^([-•*▪︎▸]|\d+[.)])\s+/, '') : line,
        });
      }
      continue;
    }

    const singleText = lines.join(' ');

    // Split very long dense paragraphs into calm 1-2 sentence stanzas
    if (singleText.length > 340) {
      const sentences = singleText.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [singleText];
      let buffer = '';
      for (const sentence of sentences) {
        const next = buffer ? `${buffer} ${sentence.trim()}` : sentence.trim();
        if (next.length > 260 && buffer) {
          stanzas.push({ type: 'paragraph', text: buffer.trim() });
          buffer = sentence.trim();
        } else {
          buffer = next;
        }
      }
      if (buffer.trim()) {
        stanzas.push({ type: 'paragraph', text: buffer.trim() });
      }
    } else {
      stanzas.push({ type: 'paragraph', text: singleText });
    }
  }

  return stanzas;
}

function normalizeEntityMap(rawEntityMap) {
  const map = new Map();
  if (!rawEntityMap) return map;

  if (Array.isArray(rawEntityMap)) {
    rawEntityMap.forEach((entry, idx) => {
      if (!entry) return;
      const key = entry.key !== undefined ? String(entry.key) : String(idx);
      const val = entry.value || entry;
      map.set(key, val);
    });
  } else if (typeof rawEntityMap === 'object') {
    for (const [k, v] of Object.entries(rawEntityMap)) {
      if (!v) continue;
      map.set(String(k), v.value || v);
    }
  }
  return map;
}

function extractMediaUrl(mediaObj) {
  if (!mediaObj) return null;
  return (
    mediaObj.media_info?.original_img_url ||
    mediaObj.media_info?.preview_image?.original_img_url ||
    mediaObj.media_info?.url ||
    mediaObj.original_img_url ||
    mediaObj.url ||
    mediaObj.media_url_https ||
    null
  );
}

function parseDraftJsArticle(article, tweet) {
  const blocks = [];
  let idx = 0;

  if (article.title) {
    blocks.push({
      id: `b-${idx++}`,
      type: 'heading',
      text: article.title.trim(),
    });
  }

  const coverUrl = extractMediaUrl(article.cover_media);

  // Build media lookup from article.media_entities AND tweet.media
  const mediaById = new Map();
  const orderedMediaUrls = [];

  const addMediaEntry = (id, url, alt = '') => {
    if (!url) return;
    if (id !== undefined && id !== null && id !== '') {
      mediaById.set(String(id), { url, alt });
    }
    if (!orderedMediaUrls.some((m) => m.url === url)) {
      orderedMediaUrls.push({ id: id ? String(id) : null, url, alt });
    }
  };

  if (Array.isArray(article.media_entities)) {
    for (const m of article.media_entities) {
      const id = m.media_id ?? m.id ?? m.media_key;
      const url = extractMediaUrl(m);
      const alt = m.media_info?.alt_text || m.alt_text || m.altText || '';
      addMediaEntry(id, url, alt);
    }
  } else if (article.media_entities && typeof article.media_entities === 'object') {
    for (const [k, m] of Object.entries(article.media_entities)) {
      const id = m?.media_id ?? m?.id ?? k;
      const url = extractMediaUrl(m);
      const alt = m?.media_info?.alt_text || m?.alt_text || '';
      addMediaEntry(id, url, alt);
    }
  }

  // Also index any tweet-level photos/media
  const tweetPhotos = tweet?.media?.photos || tweet?.media?.all || [];
  for (const p of tweetPhotos) {
    if (p?.type && p.type !== 'photo' && p.type !== 'image') continue;
    addMediaEntry(p.id || p.media_id, p.url, p.altText || '');
  }

  const entityMap = normalizeEntityMap(article.content?.entityMap);
  const draftBlocks = article.content?.blocks || [];
  const usedUrls = new Set();
  if (coverUrl) usedUrls.add(coverUrl);

  const pushImageBlock = (url, caption = '') => {
    if (!url || usedUrls.has(url)) return;
    usedUrls.add(url);
    blocks.push({
      id: `b-${idx++}`,
      type: 'image',
      src: url,
      caption: caption || '',
      text: caption || 'Embedded image',
    });
  };

  for (const db of draftBlocks) {
    const text = (db.text || '').trim();
    const type = db.type || 'unstyled';

    // Extract any embedded media/code entities referenced by this block
    const ranges = db.entityRanges || [];
    let handledAtomicMedia = false;

    for (const r of ranges) {
      const entity = entityMap.get(String(r.key));
      if (!entity) continue;
      const entityType = String(entity.type || '').toUpperCase();
      const data = entity.data || {};

      if (entityType === 'MEDIA' || entityType === 'IMAGE' || data.mediaItems || data.media_items) {
        const items = data.mediaItems || data.media_items || [];
        if (items.length > 0) {
          for (const item of items) {
            const mId = item.mediaId ?? item.media_id ?? item.id;
            const found = mId !== undefined ? mediaById.get(String(mId)) : null;
            const url = found?.url || item.url || item.src || null;
            if (url) {
              pushImageBlock(url, data.caption || found?.alt || '');
              handledAtomicMedia = true;
            }
          }
        } else {
          const singleId = data.mediaId ?? data.media_id ?? data.id;
          const found = singleId !== undefined ? mediaById.get(String(singleId)) : null;
          const url = found?.url || data.url || data.src || null;
          if (url) {
            pushImageBlock(url, data.caption || found?.alt || '');
            handledAtomicMedia = true;
          }
        }
      } else if (entityType === 'MARKDOWN' && data.markdown) {
        blocks.push({
          id: `b-${idx++}`,
          type: 'code',
          text: String(data.markdown).trim(),
        });
        handledAtomicMedia = true;
      }
    }

    if (type === 'atomic') {
      if (!handledAtomicMedia && db.data?.url) {
        pushImageBlock(db.data.url, db.data.caption || '');
      }
      continue;
    }

    if (!text) continue;

    if (type === 'header-one') {
      blocks.push({ id: `b-${idx++}`, type: 'heading', text });
    } else if (type === 'header-two' || type === 'header-three') {
      blocks.push({ id: `b-${idx++}`, type: 'subheading', text });
    } else if (type === 'blockquote') {
      blocks.push({ id: `b-${idx++}`, type: 'quote', text });
    } else if (type === 'unordered-list-item' || type === 'ordered-list-item') {
      blocks.push({ id: `b-${idx++}`, type: 'list-item', text });
    } else if (type === 'code-block') {
      blocks.push({ id: `b-${idx++}`, type: 'code', text });
    } else {
      const split = splitIntoLyricStanzas(text);
      for (const s of split) {
        blocks.push({ id: `b-${idx++}`, ...s });
      }
    }
  }

  // Fallback: if any media_entities weren't referenced by atomic blocks, include them so no picture is lost
  for (const m of orderedMediaUrls) {
    if (!usedUrls.has(m.url)) {
      pushImageBlock(m.url, m.alt);
    }
  }

  return blocks;
}

function buildTitleFromBlocks(blocks, authorName) {
  const firstHeading = blocks.find((b) => b.type === 'heading' || b.type === 'subheading');
  if (firstHeading && firstHeading.text) {
    return firstHeading.text.slice(0, 120);
  }
  const firstText = blocks.find((b) => b.text && b.type !== 'image')?.text || '';
  if (!firstText) return `Post by ${authorName}`;
  const firstLine = firstText.split(/[.!?\n]/)[0].trim();
  if (firstLine.length >= 12 && firstLine.length <= 95) return firstLine;
  return firstText.length > 88 ? `${firstText.slice(0, 85).trim()}…` : firstText;
}

function computeStats(blocks) {
  const wordCount = blocks.reduce((acc, b) => {
    if (!b.text || b.type === 'image') return acc;
    return acc + b.text.trim().split(/\s+/).filter(Boolean).length;
  }, 0);
  const estReadMinutes = Math.max(1, Math.round(wordCount / 190));
  return { wordCount, estReadMinutes };
}

async function fetchJsonWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'CadenceReader/1.0 (+https://cadence.local)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function normalizeFxTweet(data, fallbackUrl, statusId) {
  const tweet = data?.tweet;
  if (!tweet) throw new Error('Empty response from FxTwitter');

  const authorName = tweet.author?.name || 'X Author';
  const authorHandle = tweet.author?.screen_name || 'unknown';
  const authorAvatar = tweet.author?.avatar_url || '';
  const publishedAt = tweet.created_at || new Date().toISOString();

  let blocks = [];
  let title = '';
  let coverImage = null;

  if (tweet.article && tweet.article.content?.blocks?.length > 0) {
    title = tweet.article.title || '';
    coverImage =
      extractMediaUrl(tweet.article.cover_media) ||
      tweet.author?.banner_url ||
      null;
    blocks = parseDraftJsArticle(tweet.article, tweet);
  } else {
    const rawText = tweet.text || tweet.raw_text?.text || '';
    const stanzas = splitIntoLyricStanzas(rawText);
    blocks = stanzas.map((s, i) => ({ id: `b-${i}`, ...s }));

    // Append photos if present
    const photos = tweet.media?.photos || [];
    for (const photo of photos) {
      if (photo.url) {
        blocks.push({
          id: `b-${blocks.length}`,
          type: 'image',
          src: photo.url,
          caption: photo.altText || '',
          text: photo.altText || 'Image from post',
        });
      }
    }

    // Use first photo as banner theme source if available
    if (photos.length > 0 && photos[0].url) {
      coverImage = null; // keep inline without duplicating as cover
    }

    // Append quoted post if present
    if (tweet.quote?.text) {
      const qAuthor = tweet.quote.author?.screen_name
        ? `@${tweet.quote.author.screen_name}`
        : tweet.quote.author?.name || 'Quoted post';
      blocks.push({
        id: `b-${blocks.length}`,
        type: 'quote',
        text: tweet.quote.text.trim(),
        caption: `Quoted from ${qAuthor}`,
      });
    }
  }

  if (blocks.length === 0) {
    throw new Error('This X post has no readable text content.');
  }

  const finalTitle = title || buildTitleFromBlocks(blocks, authorName);
  const { wordCount, estReadMinutes } = computeStats(blocks);

  return {
    source: 'x',
    sourceId: String(tweet.id || statusId),
    url: tweet.url || fallbackUrl,
    title: finalTitle,
    authorName,
    authorHandle,
    authorAvatar,
    publishedAt,
    coverImage,
    blocks,
    wordCount,
    estReadMinutes,
  };
}

function appendTweetBlocks(tweet, blocks) {
  if (tweet.article && tweet.article.content?.blocks?.length > 0) {
    const articleBlocks = parseDraftJsArticle(tweet.article, tweet);
    for (const b of articleBlocks) {
      blocks.push({ ...b, id: `b-${blocks.length}` });
    }
    return;
  }

  const rawText = tweet.text || tweet.raw_text?.text || '';
  if (rawText.trim()) {
    const stanzas = splitIntoLyricStanzas(rawText);
    for (const s of stanzas) {
      blocks.push({ id: `b-${blocks.length}`, ...s });
    }
  }

  const photos = tweet.media?.photos || [];
  for (const photo of photos) {
    if (photo?.url) {
      blocks.push({
        id: `b-${blocks.length}`,
        type: 'image',
        src: photo.url,
        caption: photo.altText || '',
        text: photo.altText || 'Image from post',
      });
    }
  }

  if (tweet.quote?.text) {
    const qAuthor = tweet.quote.author?.screen_name
      ? `@${tweet.quote.author.screen_name}`
      : tweet.quote.author?.name || 'Quoted post';
    blocks.push({
      id: `b-${blocks.length}`,
      type: 'quote',
      text: tweet.quote.text.trim(),
      caption: `Quoted from ${qAuthor}`,
    });
  }
}

function normalizeFxThread(data, fallbackUrl, statusId) {
  const rawThread = Array.isArray(data?.thread) ? data.thread : [];
  if (rawThread.length <= 1) {
    throw new Error('Not a multi-post thread');
  }

  // Deduplicate by tweet id while preserving chronological order
  const seen = new Set();
  const uniqueTweets = [];
  for (const item of rawThread) {
    if (!item?.id || seen.has(String(item.id))) continue;
    seen.add(String(item.id));
    uniqueTweets.push(item);
  }

  const rootTweet = uniqueTweets[0];
  const rootAuthor = rootTweet.author || data.author || {};
  const authorName = rootAuthor.name || 'X Author';
  const authorHandle = rootAuthor.screen_name || 'unknown';
  const authorAvatar = rootAuthor.avatar_url || '';
  const publishedAt = rootTweet.created_at || new Date().toISOString();

  // Keep only posts from the thread's author
  const authorLower = authorHandle.toLowerCase();
  const threadTweets = uniqueTweets.filter((t) => {
    const handle = (t.author?.screen_name || '').toLowerCase();
    return !handle || handle === authorLower;
  });

  if (threadTweets.length <= 1) {
    throw new Error('Single-author thread has only 1 post');
  }

  const blocks = [];
  for (const t of threadTweets) {
    appendTweetBlocks(t, blocks);
  }

  if (blocks.length === 0) {
    throw new Error('This X thread has no readable text content.');
  }

  const title =
    rootTweet.article?.title || buildTitleFromBlocks(blocks, authorName);
  const coverImage =
    extractMediaUrl(rootTweet.article?.cover_media) || null;
  const { wordCount, estReadMinutes } = computeStats(blocks);

  return {
    source: 'x',
    sourceId: String(rootTweet.id || statusId),
    url: rootTweet.url || fallbackUrl,
    title,
    authorName,
    authorHandle,
    authorAvatar,
    publishedAt,
    coverImage,
    blocks,
    wordCount,
    estReadMinutes,
    threadCount: threadTweets.length,
  };
}

function getSyndicationToken(id) {
  return ((Number(id) / 1e15) * Math.PI)
    .toString(36)
    .replace(/(0+|\.)/g, '');
}

function normalizeSyndicationTweet(tweet, fallbackUrl, statusId) {
  if (!tweet || (!tweet.text && !tweet.note_tweet)) {
    throw new Error('Empty response from X syndication');
  }

  const authorName = tweet.user?.name || 'X Author';
  const authorHandle = tweet.user?.screen_name || 'unknown';
  const authorAvatar = tweet.user?.profile_image_url_https || '';
  const publishedAt = tweet.created_at || new Date().toISOString();

  const rawText = tweet.note_tweet?.text || tweet.text || '';
  const stanzas = splitIntoLyricStanzas(rawText);
  const blocks = stanzas.map((s, i) => ({ id: `b-${i}`, ...s }));

  const photos = tweet.photos || [];
  for (const photo of photos) {
    if (photo.url) {
      blocks.push({
        id: `b-${blocks.length}`,
        type: 'image',
        src: photo.url,
        caption: '',
        text: 'Image from post',
      });
    }
  }

  if (tweet.quoted_tweet?.text) {
    blocks.push({
      id: `b-${blocks.length}`,
      type: 'quote',
      text: tweet.quoted_tweet.text.trim(),
      caption: tweet.quoted_tweet.user?.screen_name
        ? `Quoted from @${tweet.quoted_tweet.user.screen_name}`
        : 'Quoted post',
    });
  }

  if (blocks.length === 0) {
    throw new Error('No readable text found in this X post.');
  }

  const title = buildTitleFromBlocks(blocks, authorName);
  const { wordCount, estReadMinutes } = computeStats(blocks);

  return {
    source: 'x',
    sourceId: String(tweet.id_str || statusId),
    url: fallbackUrl,
    title,
    authorName,
    authorHandle,
    authorAvatar,
    publishedAt,
    coverImage: null,
    blocks,
    wordCount,
    estReadMinutes,
  };
}

function normalizeVxTweet(tweet, fallbackUrl, statusId) {
  if (!tweet || !tweet.text) {
    throw new Error('Empty response from VxTwitter');
  }

  const authorName = tweet.user_name || 'X Author';
  const authorHandle = tweet.user_screen_name || 'unknown';
  const authorAvatar = tweet.user_profile_image_url || '';
  const publishedAt = tweet.date || new Date().toISOString();

  const stanzas = splitIntoLyricStanzas(tweet.text);
  const blocks = stanzas.map((s, i) => ({ id: `b-${i}`, ...s }));

  if (Array.isArray(tweet.media_extended)) {
    for (const m of tweet.media_extended) {
      if (m.type === 'image' && m.url) {
        blocks.push({
          id: `b-${blocks.length}`,
          type: 'image',
          src: m.url,
          caption: m.altText || '',
          text: m.altText || 'Image from post',
        });
      }
    }
  }

  const title = buildTitleFromBlocks(blocks, authorName);
  const { wordCount, estReadMinutes } = computeStats(blocks);

  return {
    source: 'x',
    sourceId: String(tweet.tweetID || statusId),
    url: tweet.tweetURL || fallbackUrl,
    title,
    authorName,
    authorHandle,
    authorAvatar,
    publishedAt,
    coverImage: null,
    blocks,
    wordCount,
    estReadMinutes,
  };
}

export async function scrapeXArticle(rawUrl) {
  const parsed = parseXUrl(rawUrl);

  if (parsed.isSample) {
    const sample = SAMPLE_ARTICLES[parsed.sampleKey];
    const { wordCount, estReadMinutes } = computeStats(sample.blocks);
    return {
      ...sample,
      wordCount,
      estReadMinutes,
    };
  }

  const { username, statusId, canonicalUrl } = parsed;
  const errors = [];

  // Strategy 1a: FxTwitter Thread API (unrolls multi-post threads into one unified reading view)
  try {
    const threadData = await fetchJsonWithTimeout(
      `https://api.fxtwitter.com/2/thread/${statusId}`,
      10000
    );
    if (Array.isArray(threadData?.thread) && threadData.thread.length > 1) {
      return normalizeFxThread(threadData, canonicalUrl, statusId);
    }
  } catch {
    // Not a thread or thread endpoint unavailable — fall through to single-post / article scrapers
  }

  // Strategy 1b: FxTwitter Status API (supports full X Articles + long-form notes without login)
  try {
    const fxData = await fetchJsonWithTimeout(
      `https://api.fxtwitter.com/${encodeURIComponent(username)}/status/${statusId}`
    );
    return normalizeFxTweet(fxData, canonicalUrl, statusId);
  } catch (err) {
    errors.push(`FxTwitter: ${err.message}`);
  }

  // Strategy 2: Official X Syndication public embed endpoint (no login)
  try {
    const token = getSyndicationToken(statusId);
    const synData = await fetchJsonWithTimeout(
      `https://cdn.syndication.twimg.com/tweet-result?id=${statusId}&lang=en&token=${token}`
    );
    return normalizeSyndicationTweet(synData, canonicalUrl, statusId);
  } catch (err) {
    errors.push(`Syndication: ${err.message}`);
  }

  // Strategy 3: VxTwitter public API (no login)
  try {
    const vxData = await fetchJsonWithTimeout(
      `https://api.vxtwitter.com/Twitter/status/${statusId}`
    );
    return normalizeVxTweet(vxData, canonicalUrl, statusId);
  } catch (err) {
    errors.push(`VxTwitter: ${err.message}`);
  }

  throw new Error(
    `Could not fetch that public X post right now. Make sure the post is public and not deleted. (${errors[0]})`
  );
}
