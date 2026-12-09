const READER_ORIGIN = 'https://xreader-app.pages.dev';

function toReaderUrl(rawUrl) {
  if (!rawUrl) return null;
  const match = String(rawUrl)
    .trim()
    .match(/^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)/i);
  if (!match) return null;
  return `${READER_ORIGIN}/${encodeURIComponent(match[1])}/status/${match[2]}`;
}

const openCurrentBtn = document.getElementById('open-current');
const openHomeBtn = document.getElementById('open-home');
const pasteForm = document.getElementById('paste-form');
const urlInput = document.getElementById('url-input');
const errEl = document.getElementById('err');

let currentReaderUrl = null;

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const activeUrl = tabs?.[0]?.url || '';
  currentReaderUrl = toReaderUrl(activeUrl);
  if (currentReaderUrl) {
    openCurrentBtn.style.display = 'block';
  }
});

openCurrentBtn.addEventListener('click', () => {
  if (currentReaderUrl) {
    chrome.tabs.create({ url: currentReaderUrl });
    window.close();
  }
});

openHomeBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: READER_ORIGIN });
  window.close();
});

pasteForm.addEventListener('submit', (e) => {
  e.preventDefault();
  errEl.style.display = 'none';
  const target = toReaderUrl(urlInput.value);
  if (!target) {
    errEl.style.display = 'block';
    return;
  }
  chrome.tabs.create({ url: target });
  window.close();
});
