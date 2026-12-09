const STORAGE_KEY = 'xreader_guest_articles_v1';
const MAX_GUEST_ARTICLES = 35;

export function loadGuestArticles() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) =>
      String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
    );
  } catch {
    return [];
  }
}

function persistGuestArticles(list) {
  try {
    const trimmed = list.slice(0, MAX_GUEST_ARTICLES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // If quota exceeded, keep the 12 most recent articles
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 12)));
    } catch {
      // Ignore storage failure
    }
  }
}

export function computeLibraryStats(articles) {
  const list = Array.isArray(articles) ? articles : [];
  let completedCount = 0;
  let inProgressCount = 0;
  let totalWordsRead = 0;
  let totalSeconds = 0;

  for (const a of list) {
    if (a.completed) {
      completedCount += 1;
      totalWordsRead += Number(a.wordCount || 0);
    } else {
      inProgressCount += 1;
      totalWordsRead += Math.round(
        (Number(a.wordCount || 0) * Number(a.progressPercent || 0)) / 100
      );
    }
    totalSeconds += Number(a.timeSpentSeconds || 0);
  }

  return {
    totalArticles: list.length,
    completedCount,
    inProgressCount,
    totalWordsRead,
    totalMinutesSpent: Math.round(totalSeconds / 60),
  };
}

export function upsertGuestArticle(scraped) {
  if (!scraped || !scraped.sourceId) return scraped;
  const list = loadGuestArticles();
  const id = `guest-${scraped.sourceId}`;
  const now = new Date().toISOString();
  const existingIdx = list.findIndex(
    (a) => a.id === id || (a.source === scraped.source && a.sourceId === scraped.sourceId)
  );

  let merged;
  if (existingIdx !== -1) {
    const prev = list[existingIdx];
    merged = {
      ...scraped,
      id,
      currentBlockIndex: prev.currentBlockIndex || 0,
      maxBlockIndex: prev.maxBlockIndex || 0,
      progressPercent: prev.progressPercent || 0,
      completed: Boolean(prev.completed),
      completedAt: prev.completedAt || null,
      timeSpentSeconds: prev.timeSpentSeconds || 0,
      createdAt: prev.createdAt || now,
      updatedAt: now,
      saved: false,
      localSaved: true,
    };
    list.splice(existingIdx, 1);
  } else {
    merged = {
      ...scraped,
      id,
      currentBlockIndex: scraped.currentBlockIndex || 0,
      maxBlockIndex: scraped.maxBlockIndex || 0,
      progressPercent: scraped.progressPercent || 0,
      completed: Boolean(scraped.completed),
      completedAt: scraped.completedAt || null,
      timeSpentSeconds: scraped.timeSpentSeconds || 0,
      createdAt: now,
      updatedAt: now,
      saved: false,
      localSaved: true,
    };
  }

  const next = [merged, ...list];
  persistGuestArticles(next);
  return merged;
}

export function updateGuestProgress(id, { currentBlockIndex, maxBlockIndex, completed, timeSpentDelta = 0 }) {
  const list = loadGuestArticles();
  const idx = list.findIndex((a) => a.id === id);
  if (idx === -1) return null;

  const prev = list[idx];
  const total = Math.max(1, prev.blocks?.length || 1);
  const nextMax = Math.max(prev.maxBlockIndex || 0, maxBlockIndex || 0);
  const nextCompleted = Boolean(prev.completed || completed || nextMax >= total - 1);
  const progressPercent =
    total === 1 ? 100 : Math.min(100, Math.round(((nextMax + 1) / total) * 100));
  const now = new Date().toISOString();

  const updated = {
    ...prev,
    currentBlockIndex: currentBlockIndex ?? prev.currentBlockIndex ?? 0,
    maxBlockIndex: nextMax,
    progressPercent: nextCompleted ? 100 : progressPercent,
    completed: nextCompleted,
    completedAt: nextCompleted ? prev.completedAt || now : null,
    timeSpentSeconds: (prev.timeSpentSeconds || 0) + Math.max(0, Number(timeSpentDelta || 0)),
    updatedAt: now,
  };

  list.splice(idx, 1);
  persistGuestArticles([updated, ...list]);
  return updated;
}

export function deleteGuestArticle(id) {
  const list = loadGuestArticles().filter((a) => a.id !== id);
  persistGuestArticles(list);
  return list;
}

export function clearGuestArticles() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
