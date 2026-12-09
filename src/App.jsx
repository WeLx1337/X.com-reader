import React, { useEffect, useState, useCallback } from 'react';
import { BookHeart, LogOut, User, Globe } from 'lucide-react';
import { api } from './api.js';
import { THEMES } from './themes.js';
import { TRANSLATIONS, detectInitialLang } from './i18n.js';
import HomeView from './components/HomeView.jsx';
import LyricsReader from './components/LyricsReader.jsx';
import AuthModal from './components/AuthModal.jsx';
import Avatar from './components/Avatar.jsx';

const EMPTY_STATS = {
  totalArticles: 0,
  completedCount: 0,
  inProgressCount: 0,
  totalWordsRead: 0,
  totalMinutesSpent: 0,
};

export default function App() {
  const [lang, setLang] = useState(detectInitialLang);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const [user, setUser] = useState(null);
  const [xAuthEnabled, setXAuthEnabled] = useState(true);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [authModalMode, setAuthModalMode] = useState(null);
  const [authModalError, setAuthModalError] = useState('');

  const [theme, setTheme] = useState(
    () => localStorage.getItem('cadence_theme') || 'midnight-moss'
  );
  const [fontFamily, setFontFamily] = useState(
    () => localStorage.getItem('cadence_font') || 'sans'
  );
  const [fontSize, setFontSize] = useState(
    () => localStorage.getItem('cadence_size') || 'md'
  );

  const [articles, setArticles] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [activeArticle, setActiveArticle] = useState(null);
  const [trending, setTrending] = useState({ articles: [], threads: [], dayKey: '' });
  const [trendingLoading, setTrendingLoading] = useState(true);

  const [scraping, setScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState('');
  const initialDeepLinkHandled = React.useRef(false);

  const loadLibrary = useCallback(async () => {
    try {
      const data = await api.listArticles();
      setArticles(data.articles || []);
      setStats(data.stats || EMPTY_STATS);
    } catch {
      setArticles([]);
      setStats(EMPTY_STATS);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('xreader_lang', lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authErr = params.get('auth_error');
    if (authErr) {
      const errorMap = {
        x_not_configured: t.errXNotConfigured,
        x_denied: t.errXDenied,
        x_invalid_state: t.errXInvalidState,
        x_token_failed: t.errXTokenFailed,
        x_profile_failed: t.errXProfileFailed,
      };
      setAuthModalError(errorMap[authErr] || t.errXGeneric);
      setAuthModalMode('login');
      params.delete('auth_error');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.me();
        const me = data?.user || null;
        if (typeof data?.xAuthEnabled === 'boolean') {
          setXAuthEnabled(data.xAuthEnabled);
        }
        if (me) {
          setUser(me);
          if (me.theme) setTheme(me.theme);
          if (me.fontFamily) setFontFamily(me.fontFamily);
          if (me.fontSize) setFontSize(me.fontSize);
          await loadLibrary();
        }
      } finally {
        setAuthLoaded(true);
      }
    })();
  }, [loadLibrary]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api.trending();
        if (active && data) {
          setTrending({
            articles: Array.isArray(data.articles) ? data.articles : [],
            threads: Array.isArray(data.threads) ? data.threads : [],
            dayKey: data.dayKey || '',
          });
        }
      } catch {
        // Non-blocking
      } finally {
        if (active) setTrendingLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cadence_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('cadence_font', fontFamily);
  }, [fontFamily]);

  useEffect(() => {
    localStorage.setItem('cadence_size', fontSize);
  }, [fontSize]);

  async function savePrefs(next) {
    if (!user) return;
    try {
      await api.updatePreferences({
        theme: next.theme ?? theme,
        fontFamily: next.fontFamily ?? fontFamily,
        fontSize: next.fontSize ?? fontSize,
      });
    } catch {
      // Non-blocking
    }
  }

  function handleChangeTheme(nextTheme) {
    setTheme(nextTheme);
    savePrefs({ theme: nextTheme });
  }

  function handleChangeFontFamily(nextFont) {
    setFontFamily(nextFont);
    savePrefs({ fontFamily: nextFont });
  }

  function handleChangeFontSize(nextSize) {
    setFontSize(nextSize);
    savePrefs({ fontSize: nextSize });
  }

  const handleScrapeUrl = useCallback(
    async (url) => {
      setScrapeError('');
      setScraping(true);
      try {
        const { article } = await api.scrape(url);
        setActiveArticle(article);
        if (article.source === 'x' && article.sourceId && !String(article.sourceId).startsWith('sample-')) {
          const handle = article.authorHandle || 'i';
          window.history.replaceState(null, '', `/${encodeURIComponent(handle)}/status/${article.sourceId}`);
        }
        if (user) {
          loadLibrary();
        }
      } catch (err) {
        setScrapeError(err.message);
      } finally {
        setScraping(false);
      }
    },
    [user, loadLibrary]
  );

  // Auto-open shared direct links like /user/status/123456 or /?url=https://x.com/...
  useEffect(() => {
    if (!authLoaded || initialDeepLinkHandled.current) return;
    initialDeepLinkHandled.current = true;

    const params = new URLSearchParams(window.location.search);
    const queryUrl = params.get('url');
    if (queryUrl) {
      handleScrapeUrl(queryUrl);
      return;
    }

    const pathMatch = window.location.pathname.match(
      /^\/(?:i\/web|i|([A-Za-z0-9_]{1,30}))\/status(?:es)?\/(\d+)/i
    );
    if (pathMatch) {
      const handle = pathMatch[1] || 'i';
      const statusId = pathMatch[2];
      handleScrapeUrl(`https://x.com/${handle}/status/${statusId}`);
    }
  }, [authLoaded, handleScrapeUrl]);

  async function handleAuthSuccess(loggedInUser) {
    setUser(loggedInUser);
    setAuthModalMode(null);
    if (loggedInUser.theme) setTheme(loggedInUser.theme);
    if (loggedInUser.fontFamily) setFontFamily(loggedInUser.fontFamily);
    if (loggedInUser.fontSize) setFontSize(loggedInUser.fontSize);

    // If user was reading a guest article, save it immediately to their new/signed-in account
    if (activeArticle && !activeArticle.saved) {
      try {
        const { article: savedArticle } = await api.saveGuestArticle(activeArticle);
        setActiveArticle(savedArticle);
      } catch {
        // Ignore
      }
    }

    await loadLibrary();
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setArticles([]);
    setStats(EMPTY_STATS);
    setActiveArticle(null);
  }

  async function handleDeleteArticle(id) {
    try {
      await api.deleteArticle(id);
      setArticles((prev) => prev.filter((a) => a.id !== id));
      loadLibrary();
    } catch {
      // Ignore
    }
  }

  function handleArticleUpdated(updated) {
    setArticles((prev) => {
      const exists = prev.some((a) => a.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((a) => (a.id === updated.id ? updated : a));
    });
  }

  async function handleBackToHome() {
    setActiveArticle(null);
    if (window.location.pathname !== '/' || window.location.search) {
      window.history.replaceState(null, '', '/');
    }
    if (user) {
      await loadLibrary();
    }
  }

  if (!authLoaded) {
    return (
      <div className="app-shell" data-theme={theme}>
        <div className="ambient-bg" />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="ambient-bg" />
      <div className="app-content">
        {!activeArticle && (
          <header className="topbar">
            <button type="button" className="brand" onClick={() => setActiveArticle(null)}>
              <div className="brand-mark">
                <BookHeart size={18} />
              </div>
              <span className="brand-name">{t.brandName}</span>
              <span className="brand-badge">{t.brandBadge}</span>
            </button>

            <div className="topbar-actions">
              <button
                type="button"
                className="btn btn-ghost lang-toggle-btn"
                onClick={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
                title={t.langSwitchTitle}
              >
                <Globe size={15} />
                <span>{t.langSwitchLabel}</span>
              </button>

              <div className="theme-dots" title={t.ambientMood}>
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`theme-dot ${theme === t.id ? 'active' : ''}`}
                    style={{ backgroundColor: t.swatch }}
                    onClick={() => handleChangeTheme(t.id)}
                    title={t.name}
                    aria-label={t.name}
                  />
                ))}
              </div>

              {user ? (
                <>
                  <div
                    className="btn"
                    style={{ cursor: 'default', padding: '6px 14px', fontSize: '0.84rem' }}
                  >
                    <Avatar
                      src={user.xAvatar}
                      name={user.displayName}
                      className="user-avatar-chip"
                      fallbackIcon={<User size={15} />}
                    />
                    <span>{user.displayName}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost icon-btn"
                    onClick={handleLogout}
                    title={t.signOut}
                  >
                    <LogOut size={17} />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setAuthModalMode('login')}
                  >
                    {t.signIn}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setAuthModalMode('register')}
                  >
                    {t.createAccount}
                  </button>
                </>
              )}
            </div>
          </header>
        )}

        {activeArticle ? (
          <LyricsReader
            article={activeArticle}
            user={user}
            lang={lang}
            t={t}
            theme={theme}
            fontFamily={fontFamily}
            fontSize={fontSize}
            onChangeTheme={handleChangeTheme}
            onChangeFontFamily={handleChangeFontFamily}
            onChangeFontSize={handleChangeFontSize}
            onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
            onBack={handleBackToHome}
            onOpenAuth={(mode) => setAuthModalMode(mode)}
            onArticleUpdated={handleArticleUpdated}
          />
        ) : (
          <HomeView
            user={user}
            lang={lang}
            t={t}
            articles={articles}
            stats={stats}
            trending={trending}
            trendingLoading={trendingLoading}
            scraping={scraping}
            scrapeError={scrapeError}
            onScrapeUrl={handleScrapeUrl}
            onOpenArticle={(article) => {
              setActiveArticle(article);
              if (article.source === 'x' && article.sourceId && !String(article.sourceId).startsWith('sample-')) {
                const handle = article.authorHandle || 'i';
                window.history.replaceState(null, '', `/${encodeURIComponent(handle)}/status/${article.sourceId}`);
              }
            }}
            onDeleteArticle={handleDeleteArticle}
            onOpenAuth={(mode) => setAuthModalMode(mode)}
          />
        )}

        {authModalMode && (
          <AuthModal
            initialMode={authModalMode}
            initialError={authModalError}
            xAuthEnabled={xAuthEnabled}
            t={t}
            onClose={() => {
              setAuthModalMode(null);
              setAuthModalError('');
            }}
            onSuccess={(nextUser) => {
              setAuthModalError('');
              handleAuthSuccess(nextUser);
            }}
          />
        )}
      </div>
    </div>
  );
}
