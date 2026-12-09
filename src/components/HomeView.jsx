import React, { useState } from 'react';
import Avatar from './Avatar.jsx';
import { TRANSLATIONS, isArabicText } from '../i18n.js';
import {
  Link2,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  BookOpen,
  Trash2,
  Clock,
  Loader2,
  Flame,
  Heart,
  Bookmark,
  Repeat2,
  FileText,
  MessagesSquare,
} from 'lucide-react';

function getGreeting(t) {
  const hour = new Date().getHours();
  if (hour < 12) return t.heroGreetingMorning;
  if (hour < 18) return t.heroGreetingAfternoon;
  return t.heroGreetingEvening;
}

function formatCompactCount(num) {
  const n = Number(num || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

export default function HomeView({
  user,
  lang = 'en',
  t = TRANSLATIONS.en,
  articles,
  stats,
  trending = { articles: [], threads: [] },
  trendingLoading = false,
  scraping,
  scrapeError,
  onScrapeUrl,
  onOpenArticle,
  onDeleteArticle,
  onOpenAuth,
}) {
  const [urlInput, setUrlInput] = useState('');
  const [filter, setFilter] = useState('all');

  function handleSubmit(e) {
    e.preventDefault();
    if (!urlInput.trim() || scraping) return;
    onScrapeUrl(urlInput.trim());
  }

  const filteredArticles = articles.filter((a) => {
    if (filter === 'reading') return !a.completed;
    if (filter === 'completed') return a.completed;
    return true;
  });

  return (
    <div className="home-container">
      <section className="hero">
        <div className="hero-eyebrow">
          <Sparkles size={14} />
          <span>{t.heroEyebrow}</span>
        </div>

        <h1 className="hero-title">
          {user ? `${getGreeting(t)}، ${user.displayName}.`.replace('،', lang === 'ar' ? '،' : ',') : t.heroTitleGuest}
        </h1>

        <p className="hero-subtitle">{t.heroSubtitle}</p>

        <form className="paste-form" onSubmit={handleSubmit}>
          <Link2 size={20} className="paste-icon" />
          <input
            type="text"
            dir="ltr"
            className="paste-input"
            placeholder={t.pastePlaceholder}
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            disabled={scraping}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={scraping || !urlInput.trim()}
          >
            {scraping ? (
              <>
                <Loader2 size={16} className="spin" /> {t.scraping}
              </>
            ) : (
              <>
                {t.startJourney} <ArrowRight size={16} className="rtl-flip" />
              </>
            )}
          </button>
        </form>

        {scrapeError && <div className="error-banner">{scrapeError}</div>}

        <div className="samples-row">
          <span>{t.samplesPrompt}</span>
          <button
            type="button"
            className="sample-chip"
            disabled={scraping}
            onClick={() => onScrapeUrl('sample://calm-reading')}
          >
            <BookOpen size={13} /> {t.sample1}
          </button>
          <button
            type="button"
            className="sample-chip"
            disabled={scraping}
            onClick={() => onScrapeUrl('sample://craft-of-clarity')}
          >
            <BookOpen size={13} /> {t.sample2}
          </button>
        </div>
      </section>

      {(trendingLoading ||
        trending.articles?.length > 0 ||
        trending.threads?.length > 0) && (
        <section className="trending-section">
          <div className="trending-header">
            <div className="trending-title-row">
              <Flame size={18} style={{ color: 'var(--accent)' }} />
              <h2>{t.trendingHeading}</h2>
            </div>
            <span className="trending-sub">{t.trendingSubtitle}</span>
          </div>

          {trendingLoading &&
          trending.articles?.length === 0 &&
          trending.threads?.length === 0 ? (
            <div className="trending-loading">
              <Loader2 size={16} className="spin" />
              <span>{t.trendingLoading}</span>
            </div>
          ) : (
            <div className="trending-groups">
              {trending.articles?.length > 0 && (
                <div className="trending-group">
                  <h3 className="trending-group-title">
                    <FileText size={15} /> {t.topArticlesTitle}
                  </h3>
                  <div className="trending-grid">
                    {trending.articles.slice(0, 3).map((item, idx) => (
                      <button
                        key={item.sourceId}
                        type="button"
                        className="trending-card"
                        disabled={scraping}
                        onClick={() => onScrapeUrl(item.url)}
                      >
                        <div className="trending-card-top">
                          <div className="author-pill">
                            <Avatar
                              src={item.authorAvatar}
                              name={item.authorName}
                              className="avatar"
                            />
                            <span className="author-handle">@{item.authorHandle}</span>
                          </div>
                          <span className="trending-rank">#{idx + 1}</span>
                        </div>

                        <div
                          className="trending-card-title"
                          dir={isArabicText(item.title) ? 'rtl' : 'ltr'}
                        >
                          {item.title}
                        </div>

                        <div className="trending-card-footer">
                          <span className="trending-type-pill">{t.articleTag}</span>
                          <div className="trending-metrics">
                            {item.likes > 0 && (
                              <span>
                                <Heart size={12} /> {formatCompactCount(item.likes)}
                              </span>
                            )}
                            {item.bookmarks > 0 && (
                              <span>
                                <Bookmark size={12} /> {formatCompactCount(item.bookmarks)}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {trending.threads?.length > 0 && (
                <div className="trending-group">
                  <h3 className="trending-group-title">
                    <MessagesSquare size={15} /> {t.topThreadsTitle}
                  </h3>
                  <div className="trending-grid">
                    {trending.threads.slice(0, 3).map((item, idx) => (
                      <button
                        key={item.sourceId}
                        type="button"
                        className="trending-card"
                        disabled={scraping}
                        onClick={() => onScrapeUrl(item.url)}
                      >
                        <div className="trending-card-top">
                          <div className="author-pill">
                            <Avatar
                              src={item.authorAvatar}
                              name={item.authorName}
                              className="avatar"
                            />
                            <span className="author-handle">@{item.authorHandle}</span>
                          </div>
                          <span className="trending-rank">#{idx + 1}</span>
                        </div>

                        <div
                          className="trending-card-title"
                          dir={isArabicText(item.title) ? 'rtl' : 'ltr'}
                        >
                          {item.title}
                        </div>

                        <div className="trending-card-footer">
                          <span className="trending-type-pill">
                            {t.threadTag(item.threadCount || 2)}
                          </span>
                          <div className="trending-metrics">
                            {item.likes > 0 && (
                              <span>
                                <Heart size={12} /> {formatCompactCount(item.likes)}
                              </span>
                            )}
                            {item.reposts > 0 && (
                              <span>
                                <Repeat2 size={12} /> {formatCompactCount(item.reposts)}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {user || articles.length > 0 ? (
        <>
          {!user && (
            <div className="guest-save-bar" style={{ marginTop: 22, marginBottom: 14, borderRadius: 14 }}>
              <span>{t.guestLocalSyncBanner}</span>
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '7px 14px', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                onClick={() => onOpenAuth('register')}
              >
                {t.syncNow}
              </button>
            </div>
          )}

          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">{t.statCompleted}</div>
              <div className="stat-value">{stats.completedCount}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">{t.statInProgress}</div>
              <div className="stat-value">{stats.inProgressCount}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">{t.statWordsRead}</div>
              <div className="stat-value">{stats.totalWordsRead.toLocaleString()}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">{t.statMinutesSpent}</div>
              <div className="stat-value">{stats.totalMinutesSpent}</div>
            </div>
          </section>

          <section>
            <div className="section-head">
              <h2 className="section-title">{t.yourReadingJourney}</h2>
              <div className="filter-tabs">
                {[
                  { id: 'all', label: t.filterAll(articles.length) },
                  { id: 'reading', label: t.filterReading },
                  { id: 'completed', label: t.filterCompleted },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`filter-tab ${filter === tab.id ? 'active' : ''}`}
                    onClick={() => setFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredArticles.length === 0 ? (
              <div className="empty-journey">
                <BookOpen size={30} style={{ color: 'var(--accent)' }} />
                <h3>{t.emptyShelfTitle}</h3>
                <p style={{ margin: 0 }}>{t.emptyShelfDesc}</p>
              </div>
            ) : (
              <div className="library-grid">
                {filteredArticles.map((article) => (
                  <article
                    key={article.id}
                    className="article-card"
                    onClick={() => onOpenArticle(article)}
                  >
                    <div>
                      <div className="article-card-top" style={{ marginBottom: 12 }}>
                        <div className="author-pill">
                          <Avatar
                            src={article.authorAvatar}
                            name={article.authorName}
                            className="avatar"
                          />
                          <span className="author-handle">@{article.authorHandle}</span>
                        </div>

                        <button
                          type="button"
                          className="card-delete"
                          title={t.removeFromLibrary}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteArticle(article.id);
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <h3
                        className="article-card-title"
                        dir={isArabicText(article.title) ? 'rtl' : 'ltr'}
                      >
                        {article.title}
                      </h3>
                    </div>

                    <div>
                      <div className="article-card-meta">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Clock size={13} /> {t.minRead(article.estReadMinutes)} ·{' '}
                          {t.passagesCount(article.blocks?.length || 0)}
                        </span>
                        {article.completed ? (
                          <span className="status-badge">
                            <CheckCircle2 size={13} /> {t.done}
                          </span>
                        ) : (
                          <span>{article.progressPercent}%</span>
                        )}
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${article.completed ? 100 : article.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        <section className="empty-journey" style={{ marginTop: 28 }}>
          <Sparkles size={28} style={{ color: 'var(--accent)' }} />
          <h3>{t.guestJourneyTitle}</h3>
          <p style={{ maxWidth: 460, margin: '0 auto 20px', lineHeight: 1.6 }}>
            {t.guestJourneyDesc}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onOpenAuth('register')}
            >
              {t.createAccount}
            </button>
            <button type="button" className="btn" onClick={() => onOpenAuth('login')}>
              {t.signIn}
            </button>
          </div>
        </section>
      )}

      <section className="seo-faq" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="seo-faq-title">
          {t.aboutHeading}
        </h2>
        <div className="seo-faq-list">
          <details className="seo-faq-item">
            <summary>{t.faq1Q}</summary>
            <p>{t.faq1A}</p>
          </details>
          <details className="seo-faq-item">
            <summary>{t.faq2Q}</summary>
            <p>{t.faq2A}</p>
          </details>
          <details className="seo-faq-item">
            <summary>{t.faq3Q}</summary>
            <p>{t.faq3A}</p>
          </details>
          <details className="seo-faq-item">
            <summary>{t.faq4Q}</summary>
            <p>{t.faq4A}</p>
          </details>
        </div>
      </section>

      <footer className="site-footer">
        <span>
          {t.builtBy}{' '}
          <a
            href="https://github.com/WeLx1337/"
            target="_blank"
            rel="noreferrer"
            className="footer-link"
          >
            Abdullah Salem (@WeLx1337)
          </a>
        </span>
        <span className="footer-sep" aria-hidden="true">·</span>
        <a
          href="https://github.com/WeLx1337/X.com-reader"
          target="_blank"
          rel="noreferrer"
          className="footer-link"
        >
          {t.openSourceOnGitHub} (WeLx1337/X.com-reader)
        </a>
      </footer>
    </div>
  );
}
