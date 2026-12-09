(() => {
  const READER_ORIGIN = 'https://xreader-app.pages.dev';
  const BTN_CLASS = 'xreader-inline-btn';

  function extractStatusFromArticle(articleEl) {
    // Prefer the canonical timestamp link inside the tweet/article
    const links = articleEl.querySelectorAll('a[href*="/status/"]');
    for (const a of links) {
      const href = a.getAttribute('href') || '';
      const m = href.match(/^\/([A-Za-z0-9_]+)\/status\/(\d+)(?:$|\?|\/)/);
      if (m && a.querySelector('time')) {
        return { handle: m[1], id: m[2] };
      }
    }
    for (const a of links) {
      const href = a.getAttribute('href') || '';
      const m = href.match(/^\/([A-Za-z0-9_]+)\/status\/(\d+)(?:$|\?|\/)/);
      if (m) return { handle: m[1], id: m[2] };
    }
    return null;
  }

  function injectButton(articleEl) {
    if (!articleEl || articleEl.querySelector(`.${BTN_CLASS}`)) return;

    const info = extractStatusFromArticle(articleEl);
    if (!info) return;

    const actionBar = articleEl.querySelector('[role="group"]');
    if (!actionBar) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BTN_CLASS;
    btn.title = 'Read & listen in X Reader (unrolls full thread)';
    btn.setAttribute('aria-label', 'Open in X Reader');
    btn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg><span>X Reader</span>';

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const targetUrl = `${READER_ORIGIN}/${encodeURIComponent(info.handle)}/status/${info.id}`;
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    });

    actionBar.appendChild(btn);
  }

  function scan() {
    const articles = document.querySelectorAll('article[data-testid="tweet"]');
    for (const el of articles) {
      injectButton(el);
    }
  }

  scan();

  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      scan();
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
})();
