import React, { useEffect, useRef, useState, useCallback } from 'react';
import Avatar from './Avatar.jsx';
import { TRANSLATIONS } from '../i18n.js';
import { updateGuestProgress } from '../utils/guestLibrary.js';
import {
  ArrowLeft,
  ChevronUp,
  ChevronDown,
  Play,
  Pause,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  BookmarkCheck,
  Headphones,
  BookOpen,
  Volume2,
  ZoomIn,
  Sparkles,
  Check,
  Square,
  Globe,
  Share2,
} from 'lucide-react';
import { THEMES } from '../themes.js';
import { api } from '../api.js';
import ImageLightbox from './ImageLightbox.jsx';
import { extractBannerTheme, toDisplayImageUrl } from '../utils/extractBannerTheme.js';
import {
  detectArticleLanguage,
  curateVoicesForLanguage,
} from '../utils/voiceCurator.js';

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.3, 1.5];

export default function LyricsReader({
  article,
  user,
  theme,
  fontFamily,
  fontSize,
  onChangeTheme,
  onChangeFontFamily,
  onChangeFontSize,
  onToggleLang,
  onBack,
  onOpenAuth,
  onArticleUpdated,
  t = TRANSLATIONS.en,
}) {
  const blocks = article.blocks || [];
  const total = Math.max(1, blocks.length);
  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  // 'read' = relaxed editorial reading (default)
  // 'voice' = Spotify-lyrics spotlight view + voice narration
  const [mode, setMode] = useState('read');

  const [activeIndex, setActiveIndex] = useState(
    Math.min(article.currentBlockIndex || 0, total - 1)
  );
  const [maxIndex, setMaxIndex] = useState(
    Math.min(Math.max(article.maxBlockIndex || 0, article.currentBlockIndex || 0), total - 1)
  );
  const [savedNotice, setSavedNotice] = useState('');

  // Voice reader state
  const detectedLang = React.useMemo(
    () => detectArticleLanguage(blocks, article.title),
    [article.id, article.title, blocks.length]
  );

  const [allVoices, setAllVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const [samplingVoiceURI, setSamplingVoiceURI] = useState(null);
  const [speechRate, setSpeechRate] = useState(
    () => Number(localStorage.getItem('cadence_speech_rate')) || 1
  );
  const [isSpeaking, setIsSpeaking] = useState(false);

  const { actors: curatedActors, matchedLanguage } = React.useMemo(
    () => curateVoicesForLanguage(allVoices, detectedLang.code, 4),
    [allVoices, detectedLang.code]
  );

  const activeActor =
    curatedActors.find((a) => a.voiceURI === selectedVoiceURI) ||
    curatedActors[0] ||
    null;
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [bannerTheme, setBannerTheme] = useState(null);
  const [useBannerTheme, setUseBannerTheme] = useState(true);

  // Collect all zoomable images (cover image + embedded images) for the photo viewer
  const allImages = [];
  if (article.coverImage) {
    allImages.push({
      rawSrc: article.coverImage,
      src: toDisplayImageUrl(article.coverImage),
      caption: article.title,
    });
  }
  for (const b of blocks) {
    if (b.type === 'image' && b.src) {
      allImages.push({
        rawSrc: b.src,
        src: toDisplayImageUrl(b.src),
        caption: b.caption || '',
      });
    }
  }

  // Extract an adaptive ambient theme from the article's banner (or first image)
  const themeImageSource =
    article.coverImage || blocks.find((b) => b.type === 'image' && b.src)?.src || null;

  useEffect(() => {
    let cancelled = false;
    setBannerTheme(null);
    setUseBannerTheme(true);

    if (!themeImageSource) return undefined;

    extractBannerTheme(themeImageSource).then((extracted) => {
      if (!cancelled && extracted) {
        setBannerTheme(extracted);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [article.id, themeImageSource]);

  // Apply adaptive banner theme CSS variables to :root while active, and restore cleanly on unmount
  useEffect(() => {
    const root = document.documentElement;
    if (!bannerTheme || !useBannerTheme) {
      return undefined;
    }

    const entries = Object.entries(bannerTheme.vars);
    for (const [prop, val] of entries) {
      root.style.setProperty(prop, val);
    }

    return () => {
      for (const [prop] of entries) {
        root.style.removeProperty(prop);
      }
    };
  }, [bannerTheme, useBannerTheme]);

  function openPhotoZoom(rawSrc) {
    const idx = allImages.findIndex((img) => img.rawSrc === rawSrc);
    if (idx !== -1) setLightboxIndex(idx);
  }

  const passageRefs = useRef([]);
  const speechSessionRef = useRef(0);
  const isSpeakingRef = useRef(false);
  const modeRef = useRef(mode);
  const activeIndexRef = useRef(activeIndex);
  const hasRestoredScrollRef = useRef(false);
  const lastSavedRef = useRef({
    index: article.currentBlockIndex || 0,
    max: article.maxBlockIndex || 0,
    timestamp: Date.now(),
  });

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  // Load available browser/OS voices
  useEffect(() => {
    if (!speechSupported) return;
    function loadVoices() {
      const list = window.speechSynthesis.getVoices() || [];
      if (list.length > 0) setAllVoices(list);
    }
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [speechSupported]);

  // Select best curated actor for the detected article language (remembered per language)
  useEffect(() => {
    if (curatedActors.length === 0) return;
    const savedForLang = localStorage.getItem(`cadence_voice_${detectedLang.code}`);
    if (savedForLang && curatedActors.some((a) => a.voiceURI === savedForLang)) {
      setSelectedVoiceURI(savedForLang);
    } else {
      setSelectedVoiceURI(curatedActors[0].voiceURI);
    }
  }, [curatedActors, detectedLang.code]);

  // Sync when article changes
  useEffect(() => {
    const startIdx = Math.min(article.currentBlockIndex || 0, total - 1);
    const startMax = Math.min(
      Math.max(article.maxBlockIndex || 0, startIdx),
      total - 1
    );
    setActiveIndex(startIdx);
    setMaxIndex(startMax);
    hasRestoredScrollRef.current = false;
  }, [article.id, total]);

  // Restore scroll position once when opening an in-progress article in Read Mode
  useEffect(() => {
    if (hasRestoredScrollRef.current) return;
    hasRestoredScrollRef.current = true;
    const startIdx = Math.min(article.currentBlockIndex || 0, total - 1);
    if (startIdx > 0) {
      requestAnimationFrame(() => {
        const el = passageRefs.current[startIdx];
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }, [article.id, article.currentBlockIndex, total]);

  const stopSpeech = useCallback(() => {
    speechSessionRef.current += 1;
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSamplingVoiceURI(null);
  }, [speechSupported]);

  // Cleanup speech on unmount
  useEffect(() => {
    return () => {
      if (speechSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechSupported]);

  const speakFromIndex = useCallback(
    (startIndex) => {
      if (!speechSupported) return;
      const clamped = Math.max(0, Math.min(total - 1, startIndex));

      // Cancel any previous utterance cleanly
      speechSessionRef.current += 1;
      const sessionId = speechSessionRef.current;
      window.speechSynthesis.cancel();

      const block = blocks[clamped];
      setActiveIndex(clamped);
      setMaxIndex((prev) => Math.max(prev, clamped));

      // If this block is an image without caption text, skip gently to next
      const spokenText =
        block?.type === 'image'
          ? block.caption || ''
          : (block?.text || '').trim();

      if (!spokenText) {
        if (clamped < total - 1) {
          setTimeout(() => {
            if (speechSessionRef.current === sessionId && modeRef.current === 'voice') {
              speakFromIndex(clamped + 1);
            }
          }, 500);
        } else {
          setIsSpeaking(false);
        }
        return;
      }

      const utterance = new SpeechSynthesisUtterance(spokenText);
      const chosenVoice = activeActor?.voice || allVoices.find((v) => v.voiceURI === selectedVoiceURI);
      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang;
      } else {
        utterance.lang = detectedLang.code;
      }
      utterance.rate = speechRate;
      utterance.pitch = 1;

      utterance.onstart = () => {
        if (speechSessionRef.current === sessionId) {
          setIsSpeaking(true);
        }
      };

      utterance.onend = () => {
        if (speechSessionRef.current !== sessionId) return;
        if (clamped < total - 1 && modeRef.current === 'voice') {
          speakFromIndex(clamped + 1);
        } else {
          setIsSpeaking(false);
        }
      };

      utterance.onerror = () => {
        if (speechSessionRef.current === sessionId) {
          setIsSpeaking(false);
        }
      };

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [speechSupported, total, blocks, activeActor, allVoices, selectedVoiceURI, detectedLang.code, speechRate]
  );

  function playVoiceSample(actor, e) {
    if (e) e.stopPropagation();
    if (!speechSupported || !actor) return;

    // Toggle off if already sampling this actor
    if (samplingVoiceURI === actor.voiceURI) {
      stopSpeech();
      return;
    }

    speechSessionRef.current += 1;
    const sessionId = speechSessionRef.current;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setSamplingVoiceURI(actor.voiceURI);

    const utterance = new SpeechSynthesisUtterance(detectedLang.sample);
    utterance.voice = actor.voice;
    utterance.lang = actor.lang || detectedLang.code;
    utterance.rate = speechRate;

    utterance.onend = () => {
      if (speechSessionRef.current === sessionId) {
        setSamplingVoiceURI(null);
      }
    };
    utterance.onerror = () => {
      if (speechSessionRef.current === sessionId) {
        setSamplingVoiceURI(null);
      }
    };

    window.speechSynthesis.speak(utterance);
  }

  // Smoothly center the active passage ONLY in Voice Reader (lyrics) mode
  useEffect(() => {
    if (mode !== 'voice') return;
    const el = passageRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIndex, mode]);

  // Natural scroll-based progress tracking in Comfortable Read Mode
  useEffect(() => {
    if (mode !== 'read') return;

    const elements = passageRefs.current.filter(Boolean);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Find the furthest visible passage currently in the comfortable reading band
        const visibleIndices = entries
          .filter((e) => e.isIntersecting)
          .map((e) => Number(e.target.getAttribute('data-index')))
          .filter((n) => !Number.isNaN(n));

        if (visibleIndices.length > 0) {
          const highestVisible = Math.max(...visibleIndices);
          setActiveIndex(highestVisible);
          setMaxIndex((prev) => Math.max(prev, highestVisible));
        }
      },
      {
        rootMargin: '-18% 0px -32% 0px',
        threshold: 0.2,
      }
    );

    for (const el of elements) {
      observer.observe(el);
    }

    function handleScrollBottom() {
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80;
      if (nearBottom) {
        setActiveIndex(total - 1);
        setMaxIndex(total - 1);
      }
    }

    window.addEventListener('scroll', handleScrollBottom, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleScrollBottom);
    };
  }, [mode, total, blocks.length]);

  const goToIndex = useCallback(
    (nextIdx) => {
      const clamped = Math.max(0, Math.min(total - 1, nextIdx));
      setActiveIndex(clamped);
      setMaxIndex((prev) => Math.max(prev, clamped));

      if (modeRef.current === 'voice' && isSpeakingRef.current) {
        speakFromIndex(clamped);
      }
    },
    [total, speakFromIndex]
  );

  function enterVoiceMode(autoStart = true) {
    setMode('voice');
    if (autoStart && speechSupported) {
      // Small delay so the lyrics layout settles before scrolling & speaking
      setTimeout(() => {
        speakFromIndex(activeIndexRef.current);
      }, 120);
    }
  }

  function exitVoiceMode() {
    stopSpeech();
    setVoiceMenuOpen(false);
    setMode('read');
  }

  function toggleVoicePlay() {
    if (!speechSupported) return;
    if (isSpeaking) {
      stopSpeech();
    } else {
      const startAt = activeIndex >= total - 1 ? 0 : activeIndex;
      speakFromIndex(startAt);
    }
  }

  function handleChangeRate(nextRate) {
    setSpeechRate(nextRate);
    localStorage.setItem('cadence_speech_rate', String(nextRate));
    if (mode === 'voice' && isSpeaking) {
      // Restart current passage at the new speed
      setTimeout(() => speakFromIndex(activeIndexRef.current), 40);
    }
  }

  function handleChangeVoice(uri) {
    setSelectedVoiceURI(uri);
    localStorage.setItem(`cadence_voice_${detectedLang.code}`, uri);
    setSamplingVoiceURI(null);
    if (mode === 'voice' && isSpeaking) {
      setTimeout(() => speakFromIndex(activeIndexRef.current), 40);
    }
  }

  // Keyboard shortcuts (Voice Mode: arrows/space/J/K; both modes: Esc to go back)
  useEffect(() => {
    if (lightboxIndex !== null) return;
    function handleKeyDown(e) {
      if (
        e.target.tagName === 'INPUT' ||
        e.target.tagName === 'TEXTAREA' ||
        e.target.tagName === 'SELECT'
      ) {
        return;
      }

      if (e.key === 'Escape') {
        stopSpeech();
        onBack();
        return;
      }

      if (mode !== 'voice') return;

      if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        goToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        goToIndex(activeIndex - 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        toggleVoicePlay();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, activeIndex, goToIndex, onBack, stopSpeech, isSpeaking, lightboxIndex]);

  // Persist reading progress automatically in BOTH modes (cloud D1 for signed-in users, localStorage for guests)
  const persistProgress = useCallback(
    async (idx, maxIdx) => {
      const now = Date.now();
      const deltaSec = Math.max(0, Math.round((now - lastSavedRef.current.timestamp) / 1000));
      lastSavedRef.current = { index: idx, max: maxIdx, timestamp: now };

      if (!user) {
        if (!article.localSaved) return;
        const updated = updateGuestProgress(article.id, {
          currentBlockIndex: idx,
          maxBlockIndex: maxIdx,
          completed: maxIdx >= total - 1,
          timeSpentDelta: deltaSec,
        });
        if (updated) {
          onArticleUpdated(updated);
          setSavedNotice(t.savedLocallyShort);
          setTimeout(() => setSavedNotice(''), 1800);
        }
        return;
      }

      if (!article.saved) return;
      try {
        const { article: updated } = await api.updateProgress(article.id, {
          currentBlockIndex: idx,
          maxBlockIndex: maxIdx,
          completed: maxIdx >= total - 1,
          timeSpentDelta: deltaSec,
        });
        onArticleUpdated(updated);
        setSavedNotice(t.savedShort);
        setTimeout(() => setSavedNotice(''), 1800);
      } catch {
        // Silently ignore transient save errors
      }
    },
    [user, article.saved, article.localSaved, article.id, total, onArticleUpdated, t.savedShort, t.savedLocallyShort]
  );

  useEffect(() => {
    if ((!user || !article.saved) && !article.localSaved) return;
    const timer = setTimeout(() => {
      persistProgress(activeIndex, maxIndex);
    }, 650);
    return () => clearTimeout(timer);
  }, [activeIndex, maxIndex, user, article.saved, article.localSaved, persistProgress]);

  const progressPercent =
    total === 1 ? 100 : Math.min(100, Math.round(((maxIndex + 1) / total) * 100));
  const isFinished = maxIndex >= total - 1;

  const remainingWords = blocks.slice(activeIndex).reduce((sum, b) => {
    if (!b.text || b.type === 'image') return sum;
    return sum + b.text.trim().split(/\s+/).filter(Boolean).length;
  }, 0);
  const remainingMins = Math.max(1, Math.ceil(remainingWords / 190));

  function handleBackClick() {
    stopSpeech();
    onBack();
  }

  function handleCopyCalmLink() {
    const shareUrl =
      article.source === 'x' && article.sourceId && !String(article.sourceId).startsWith('sample-')
        ? `${window.location.origin}/${encodeURIComponent(article.authorHandle || 'i')}/status/${article.sourceId}`
        : window.location.href;

    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  }

  return (
    <div className={`reader-shell mode-${mode}`}>
      {/* Subtle top reading progress hairline in Read Mode */}
      {mode === 'read' && (
        <div className="read-progress-hairline">
          <div className="read-progress-hairline-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      )}

      <header className="reader-topbar">
        <div className="reader-top-left">
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={handleBackClick}
            title={t.backToLibrary}
          >
            <ArrowLeft size={19} className="rtl-flip" />
          </button>
          <div className="reader-top-meta">
            <div className="reader-top-title" dir={detectedLang.code === 'ar' ? 'rtl' : 'ltr'}>
              {article.title}
            </div>
            <div className="reader-top-author">
              {article.authorName} · @{article.authorHandle}
              {savedNotice && (
                <span style={{ marginInlineStart: 10, color: 'var(--accent)' }}>• {savedNotice}</span>
              )}
            </div>
          </div>
        </div>

        <div className="reader-controls">
          {onToggleLang && (
            <button
              type="button"
              className="btn btn-ghost lang-toggle-btn"
              onClick={onToggleLang}
              title={t.langSwitchTitle}
            >
              <Globe size={14} />
              <span>{t.langSwitchLabel}</span>
            </button>
          )}

          {/* Mode Switcher: Comfortable Read vs Voice Lyrics Reader */}
          <div className="segmented mode-toggle" title={t.switchReadingMode}>
            <button
              type="button"
              className={mode === 'read' ? 'active' : ''}
              onClick={exitVoiceMode}
            >
              <BookOpen size={14} /> {t.modeRead}
            </button>
            <button
              type="button"
              className={mode === 'voice' ? 'active' : ''}
              onClick={() => enterVoiceMode(true)}
              disabled={!speechSupported}
              title={speechSupported ? t.voiceSpotlightTitle : t.voiceUnsupported}
            >
              <Headphones size={14} /> {t.modeVoice}
            </button>
          </div>

          <div className="theme-dots" title={t.ambientMood}>
            {bannerTheme && (
              <button
                type="button"
                className={`theme-dot theme-dot-auto ${useBannerTheme ? 'active' : ''}`}
                style={{ backgroundColor: bannerTheme.swatch }}
                onClick={() => setUseBannerTheme(true)}
                title="Article Banner Theme (Auto)"
                aria-label="Article Banner Theme"
              >
                <Sparkles size={9} />
              </button>
            )}
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`theme-dot ${!useBannerTheme && theme === t.id ? 'active' : ''}`}
                style={{ backgroundColor: t.swatch }}
                onClick={() => {
                  setUseBannerTheme(false);
                  onChangeTheme(t.id);
                }}
                title={t.name}
                aria-label={t.name}
              />
            ))}
          </div>

          <div className="segmented" title={t.typography}>
            <button
              type="button"
              className={fontFamily === 'sans' ? 'active' : ''}
              onClick={() => onChangeFontFamily('sans')}
            >
              Sans
            </button>
            <button
              type="button"
              className={fontFamily === 'serif' ? 'active' : ''}
              onClick={() => onChangeFontFamily('serif')}
            >
              Serif
            </button>
          </div>

          <div className="segmented" title={t.textSize}>
            {['sm', 'md', 'lg'].map((sz) => (
              <button
                key={sz}
                type="button"
                className={fontSize === sz ? 'active' : ''}
                onClick={() => onChangeFontSize(sz)}
              >
                {sz === 'sm' ? 'A-' : sz === 'md' ? 'A' : 'A+'}
              </button>
            ))}
          </div>
        </div>
      </header>

      {!user && (
        <div className="guest-save-bar">
          <span>{t.guestSaveBar}</span>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '6px 14px', fontSize: '0.8rem' }}
            onClick={() => onOpenAuth('register')}
          >
            {t.saveJourney}
          </button>
        </div>
      )}

      <main className={mode === 'voice' ? 'lyrics-stage' : 'editorial-stage'}>
        <div className="reader-header-card">
          <div className="reader-author-info">
            <Avatar
              src={article.authorAvatar}
              name={article.authorName}
              className="reader-avatar-lg"
            />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{article.authorName}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                @{article.authorHandle}
                {article.threadCount > 1 && ` · ${t.threadBadge(article.threadCount)}`} ·{' '}
                {t.words(article.wordCount)} · {t.minReadLong(article.estReadMinutes)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {mode === 'read' && speechSupported && (
              <button
                type="button"
                className="btn btn-primary"
                style={{ fontSize: '0.82rem', padding: '8px 14px' }}
                onClick={() => enterVoiceMode(true)}
              >
                <Headphones size={15} /> {t.listen}
              </button>
            )}
            {article.url && !article.url.includes('sample-') && (
              <>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: '0.82rem', padding: '8px 14px' }}
                  onClick={handleCopyCalmLink}
                  title={t.copyShareLink}
                >
                  {copiedLink ? (
                    <>
                      <Check size={14} style={{ color: 'var(--accent)' }} /> {t.copied}
                    </>
                  ) : (
                    <>
                      <Share2 size={14} /> {t.share}
                    </>
                  )}
                </button>
                <a
                  href={article.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost"
                  style={{ fontSize: '0.82rem', padding: '8px 14px', textDecoration: 'none' }}
                >
                  {t.viewOnX} <ExternalLink size={14} />
                </a>
              </>
            )}
          </div>
        </div>

        {article.coverImage && (
          <div
            className="zoomable-img-container"
            onClick={() => openPhotoZoom(article.coverImage)}
            title={t.clickToZoom}
          >
            <img
              src={toDisplayImageUrl(article.coverImage)}
              alt={article.title}
              className="reader-cover"
              referrerPolicy="no-referrer"
            />
            <span className="zoom-chip">
              <ZoomIn size={14} /> {t.zoom}
            </span>
          </div>
        )}

        <div
          dir={detectedLang.code === 'ar' ? 'rtl' : 'ltr'}
          className={`${mode === 'voice' ? 'passages-list' : 'editorial-list'} font-${fontFamily} size-${fontSize}`}
        >
          {blocks.map((block, index) => {
            const stateClass =
              mode === 'voice'
                ? index === activeIndex
                  ? 'is-active'
                  : index < activeIndex
                    ? 'is-past'
                    : 'is-upcoming'
                : index === activeIndex
                  ? 'is-current-read'
                  : '';

            return (
              <div
                key={block.id || index}
                data-index={index}
                ref={(el) => {
                  passageRefs.current[index] = el;
                }}
                className={`${mode === 'voice' ? 'passage' : 'editorial-block'} ${stateClass}`}
                onClick={() => {
                  if (mode === 'voice') {
                    speakFromIndex(index);
                  } else {
                    setActiveIndex(index);
                    setMaxIndex((prev) => Math.max(prev, index));
                  }
                }}
              >
                {mode === 'voice' && index === activeIndex && isSpeaking && (
                  <div className="voice-wave" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                )}

                {block.type === 'heading' && (
                  <h1 className="passage-heading">{block.text}</h1>
                )}
                {block.type === 'subheading' && (
                  <h2 className="passage-subheading">{block.text}</h2>
                )}
                {block.type === 'paragraph' && (
                  <p className="passage-text">{block.text}</p>
                )}
                {block.type === 'quote' && (
                  <blockquote className="passage-quote">
                    {block.text}
                    {block.caption && (
                      <div className="passage-quote-caption">{block.caption}</div>
                    )}
                  </blockquote>
                )}
                {block.type === 'list-item' && (
                  <div className="passage-list-item">
                    <span className="passage-bullet" />
                    <span>{block.text}</span>
                  </div>
                )}
                {block.type === 'code' && (
                  <pre className="passage-code">{block.text}</pre>
                )}
                {block.type === 'image' && block.src && (
                  <div className="passage-image-wrap">
                    <div
                      className="zoomable-img-container"
                      onClick={(e) => {
                        e.stopPropagation();
                        openPhotoZoom(block.src);
                      }}
                      title="Click to inspect & zoom"
                    >
                      <img
                        src={toDisplayImageUrl(block.src)}
                        alt={block.caption || 'Article visual'}
                        className="passage-image"
                        referrerPolicy="no-referrer"
                      />
                      <span className="zoom-chip">
                        <ZoomIn size={14} /> Zoom
                      </span>
                    </div>
                    {block.caption && (
                      <span className="passage-image-caption">{block.caption}</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {(isFinished || mode === 'read') && (
          <div className="complete-card">
            <div className="complete-icon">
              <CheckCircle2 size={28} />
            </div>
            <h3>{isFinished ? 'Reading Journey Complete' : 'End of Article'}</h3>
            <p>
              {isFinished
                ? `You finished all ${total} passages (${article.wordCount} words) from @${article.authorHandle}.`
                : `${progressPercent}% through this piece from @${article.authorHandle}.`}
              {user
                ? ' Your progress is saved to your personal library.'
                : ' Create a free account to keep your reading history.'}
            </p>
            <div className="complete-actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setActiveIndex(0);
                  if (mode === 'voice') {
                    speakFromIndex(0);
                  } else {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
              >
                <RotateCcw size={16} /> Back to Top
              </button>
              {!user && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onOpenAuth('register')}
                >
                  <BookmarkCheck size={16} /> Save to Account
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={handleBackClick}>
                Back to Sanctuary
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Dock: Calm minimal pill in Read Mode, full Spotify-Lyrics Voice Player in Voice Mode */}
      {mode === 'read' ? (
        <div className="read-dock">
          <div className="read-dock-info">
            <span className="dock-percent">{progressPercent}%</span>
            <span>· {isFinished ? t.completed : t.minLeft(remainingMins)}</span>
            {user && <span className="read-dock-saved">· {t.progressSaved}</span>}
          </div>

          {speechSupported && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '8px 16px', fontSize: '0.84rem' }}
              onClick={() => enterVoiceMode(true)}
            >
              <Headphones size={15} /> {t.voiceReader}
            </button>
          )}
        </div>
      ) : (
        <div className="reading-dock">
          <div className="dock-scrubber">
            <input
              type="range"
              min={0}
              max={Math.max(0, total - 1)}
              value={activeIndex}
              onChange={(e) => {
                const idx = Number(e.target.value);
                if (isSpeaking) {
                  speakFromIndex(idx);
                } else {
                  goToIndex(idx);
                }
              }}
              aria-label="Voice reading progress"
            />
          </div>

          <div className="dock-row">
            <div className="dock-stats">
              <span className="dock-percent">{progressPercent}%</span>
              <span>
                {activeIndex + 1} / {total}
              </span>
              <span>· {isFinished && !isSpeaking ? t.done : t.mLeft(remainingMins)}</span>
            </div>

            <div className="dock-controls">
              <button
                type="button"
                className="btn btn-ghost icon-btn"
                onClick={() => goToIndex(activeIndex - 1)}
                disabled={activeIndex === 0}
                title={t.prevPassage}
              >
                <ChevronUp size={20} />
              </button>

              <button
                type="button"
                className="dock-play-btn"
                onClick={toggleVoicePlay}
                title={isSpeaking ? t.pauseVoice : t.playVoice}
              >
                {isSpeaking ? <Pause size={20} /> : <Play size={20} style={{ marginInlineStart: 2 }} />}
              </button>

              <button
                type="button"
                className="btn btn-ghost icon-btn"
                onClick={() => goToIndex(activeIndex + 1)}
                disabled={activeIndex >= total - 1}
                title={t.nextPassage}
              >
                <ChevronDown size={20} />
              </button>
            </div>

            <div className="voice-extras">
              <button
                type="button"
                className="speed-pill"
                onClick={() => {
                  const idx = SPEED_OPTIONS.indexOf(speechRate);
                  const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
                  handleChangeRate(next);
                }}
                title={t.changeSpeed}
              >
                {speechRate}×
              </button>

              {curatedActors.length > 0 && (
                <div className="voice-picker-anchor">
                  <button
                    type="button"
                    className={`voice-picker-btn ${voiceMenuOpen ? 'active' : ''}`}
                    onClick={() => setVoiceMenuOpen((v) => !v)}
                    title={t.voice}
                  >
                    <Volume2 size={14} />
                    <span>{activeActor?.name || t.voice}</span>
                  </button>

                  {voiceMenuOpen && (
                    <div className="voice-popover" onClick={(e) => e.stopPropagation()}>
                      <div className="voice-popover-head">
                        <span className="voice-lang-pill">
                          <Globe size={12} /> {detectedLang.label}
                        </span>
                        <span className="voice-popover-sub">
                          {matchedLanguage
                            ? t.topVoices(curatedActors.length)
                            : t.fallbackVoices}
                        </span>
                      </div>

                      <div className="voice-actor-list">
                        {curatedActors.map((actor) => {
                          const isSelected = actor.voiceURI === activeActor?.voiceURI;
                          const isSampling = samplingVoiceURI === actor.voiceURI;
                          return (
                            <div
                              key={actor.voiceURI}
                              className={`voice-actor-row ${isSelected ? 'selected' : ''}`}
                              onClick={() => handleChangeVoice(actor.voiceURI)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleChangeVoice(actor.voiceURI);
                              }}
                            >
                              <div className="voice-actor-info">
                                <div className="voice-actor-name">
                                  {actor.name}
                                  {isSelected && <Check size={14} style={{ color: 'var(--accent)' }} />}
                                </div>
                                <div className="voice-actor-tag">{actor.tag}</div>
                              </div>

                              <button
                                type="button"
                                className={`sample-btn ${isSampling ? 'is-sampling' : ''}`}
                                onClick={(e) => playVoiceSample(actor, e)}
                                title={t.sample}
                              >
                                {isSampling ? (
                                  <>
                                    <Square size={10} fill="currentColor" /> {t.stop}
                                  </>
                                ) : (
                                  <>
                                    <Play size={10} fill="currentColor" /> {t.sample}
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {lightboxIndex !== null && (
        <ImageLightbox
          images={allImages}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}
