import React, { useState } from 'react';
import {
  Link2,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  BookOpen,
  Trash2,
  Clock,
  Loader2,
} from 'lucide-react';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeView({
  user,
  articles,
  stats,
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
          <span>X.com Public Reader · No X Login Needed</span>
        </div>

        <h1 className="hero-title">
          {user ? `${getGreeting()}, ${user.displayName}.` : 'Read X.com ideas in total calm.'}
        </h1>

        <p className="hero-subtitle">
          Paste any public X post or article link. We strip away the noise and turn it into a
          warm, lyrics-style reading journey saved to your account.
        </p>

        <form className="paste-form" onSubmit={handleSubmit}>
          <Link2 size={20} className="paste-icon" />
          <input
            type="text"
            className="paste-input"
            placeholder="Paste an x.com post or article URL (e.g. https://x.com/user/status/...)"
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
                <Loader2 size={16} className="spin" /> Scraping...
              </>
            ) : (
              <>
                Start Journey <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        {scrapeError && <div className="error-banner">{scrapeError}</div>}

        <div className="samples-row">
          <span>Or try the experience immediately:</span>
          <button
            type="button"
            className="sample-chip"
            disabled={scraping}
            onClick={() => onScrapeUrl('sample://calm-reading')}
          >
            <BookOpen size={13} /> Why Calm Interfaces Make Ideas Stick
          </button>
          <button
            type="button"
            className="sample-chip"
            disabled={scraping}
            onClick={() => onScrapeUrl('sample://craft-of-clarity')}
          >
            <BookOpen size={13} /> Notes on Writing Clearly
          </button>
        </div>
      </section>

      {user ? (
        <>
          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Completed</div>
              <div className="stat-value">{stats.completedCount}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">In Progress</div>
              <div className="stat-value">{stats.inProgressCount}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Words Read</div>
              <div className="stat-value">{stats.totalWordsRead.toLocaleString()}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Minutes Spent</div>
              <div className="stat-value">{stats.totalMinutesSpent}</div>
            </div>
          </section>

          <section>
            <div className="section-head">
              <h2 className="section-title">Your Reading Journey</h2>
              <div className="filter-tabs">
                {[
                  { id: 'all', label: `All (${articles.length})` },
                  { id: 'reading', label: 'In Progress' },
                  { id: 'completed', label: 'Completed' },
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
                <h3>Your quiet shelf is waiting</h3>
                <p style={{ margin: 0 }}>
                  Paste any public x.com link above or open one of the sample pieces to begin your
                  reading journey.
                </p>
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
                          {article.authorAvatar ? (
                            <img
                              src={article.authorAvatar}
                              alt={article.authorName}
                              className="avatar"
                            />
                          ) : (
                            <div className="avatar">
                              {(article.authorName || 'X').slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <span className="author-handle">@{article.authorHandle}</span>
                        </div>

                        <button
                          type="button"
                          className="card-delete"
                          title="Remove from library"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteArticle(article.id);
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <h3 className="article-card-title">{article.title}</h3>
                    </div>

                    <div>
                      <div className="article-card-meta">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Clock size={13} /> {article.estReadMinutes} min · {article.blocks?.length || 0} passages
                        </span>
                        {article.completed ? (
                          <span className="status-badge">
                            <CheckCircle2 size={13} /> Done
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
          <h3>Save your reading completion &amp; journey</h3>
          <p style={{ maxWidth: 460, margin: '0 auto 20px', lineHeight: 1.6 }}>
            You can paste and read any x.com post right away. Create a free local account to
            remember your exact passage, track completed articles, and save your favorite mood.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onOpenAuth('register')}
            >
              Create Account
            </button>
            <button type="button" className="btn" onClick={() => onOpenAuth('login')}>
              Sign In
            </button>
          </div>
        </section>
      )}

      <section className="seo-faq" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="seo-faq-title">
          About X Reader
        </h2>
        <div className="seo-faq-list">
          <details className="seo-faq-item">
            <summary>How do I read X.com articles without logging in?</summary>
            <p>
              Copy any public X.com post or article link, paste it into X Reader above, and click
              Start Journey. X Reader extracts the full article text and images into a clean
              reading view without requiring an X login.
            </p>
          </details>
          <details className="seo-faq-item">
            <summary>Can I listen to X.com articles with voice narration?</summary>
            <p>
              Yes. Switch to Listen mode inside any article to hear it read aloud with synchronized
              spotlight highlighting, automatic language detection, and adjustable playback speed.
            </p>
          </details>
          <details className="seo-faq-item">
            <summary>Is X Reader free to use?</summary>
            <p>
              Yes. X Reader is completely free to use for reading public X posts and articles,
              listening in voice mode, and saving your reading journey.
            </p>
          </details>
          <details className="seo-faq-item">
            <summary>How do I share a clean reader link for an X post?</summary>
            <p>
              Click the Share button inside any opened article, or replace <code>x.com</code> with{' '}
              <code>xreader-app.pages.dev</code> in any public X status URL to open it directly in
              reader mode.
            </p>
          </details>
        </div>
      </section>
    </div>
  );
}
