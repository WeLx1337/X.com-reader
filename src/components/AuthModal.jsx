import React, { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { api } from '../api.js';
import { TRANSLATIONS } from '../i18n.js';

function XLogo({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export default function AuthModal({
  initialMode = 'register',
  initialError = '',
  xAuthEnabled = true,
  t = TRANSLATIONS.en,
  onClose,
  onSuccess,
}) {
  const [mode, setMode] = useState(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);

  function handleContinueWithX() {
    if (!xAuthEnabled) {
      setError(t.errXNotConfigured);
      return;
    }
    window.location.href = '/api/auth/x';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data =
        mode === 'register'
          ? await api.register({ email, displayName, password })
          : await api.login({ email, password });
      onSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{mode === 'register' ? t.authCreateTitle : t.authWelcomeTitle}</h2>
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={onClose}
            aria-label={t.close}
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 0, marginBottom: 20 }}>
          {mode === 'register' ? t.authCreateDesc : t.authLoginDesc}
        </p>

        <button
          type="button"
          className="btn btn-x-oauth"
          onClick={handleContinueWithX}
          disabled={loading}
        >
          <XLogo size={15} />
          {t.continueWithX}
        </button>

        <div className="oauth-divider">
          <span>{t.orContinueWithEmail}</span>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">{t.yourName}</label>
              <input
                id="auth-name"
                type="text"
                placeholder={t.namePlaceholder}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                autoFocus
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">{t.email}</label>
            <input
              id="auth-email"
              type="email"
              dir="ltr"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus={mode === 'login'}
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">{t.password}</label>
            <input
              id="auth-password"
              type="password"
              placeholder={
                mode === 'register' ? t.passwordPlaceholderRegister : t.passwordPlaceholderLogin
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          {error && <div className="error-banner" style={{ marginBottom: 14 }}>{error}</div>}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px 18px' }}
            disabled={loading}
          >
            <Sparkles size={16} />
            {loading ? t.oneMoment : mode === 'register' ? t.createAccount : t.signIn}
          </button>
        </form>

        <div className="modal-switch">
          {mode === 'register' ? (
            <>
              {t.alreadyHaveAccount}{' '}
              <button type="button" onClick={() => { setMode('login'); setError(''); }}>
                {t.signIn}
              </button>
            </>
          ) : (
            <>
              {t.newToApp}{' '}
              <button type="button" onClick={() => { setMode('register'); setError(''); }}>
                {t.createAnAccount}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
