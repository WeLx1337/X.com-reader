const READER_ORIGIN = 'https://xreader-app.pages.dev';

function toReaderUrl(rawUrl) {
  if (!rawUrl) return null;
  const match = String(rawUrl).match(
    /^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)/i
  );
  if (!match) return null;
  return `${READER_ORIGIN}/${encodeURIComponent(match[1])}/status/${match[2]}`;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'open-in-xreader-link',
      title: 'Open link in X Reader',
      contexts: ['link'],
      targetUrlPatterns: [
        'https://x.com/*/status/*',
        'https://twitter.com/*/status/*',
        'https://mobile.twitter.com/*/status/*',
        'https://mobile.x.com/*/status/*',
      ],
    });

    chrome.contextMenus.create({
      id: 'open-in-xreader-page',
      title: 'Read this post/thread in X Reader',
      contexts: ['page'],
      documentUrlPatterns: [
        'https://x.com/*/status/*',
        'https://twitter.com/*/status/*',
      ],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const candidate =
    info.menuItemId === 'open-in-xreader-link' ? info.linkUrl : info.pageUrl || tab?.url;
  const target = toReaderUrl(candidate);
  if (target) {
    chrome.tabs.create({ url: target });
  }
});
