import React, { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { api } from '../api.js';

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
      setError('Sign in with X is not configured yet. Add X_CLIENT_ID to your Cloudflare Pages secrets.');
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
          <h2>{mode === 'register' ? 'Create your sanctuary' : 'Welcome back'}</h2>
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 0, marginBottom: 20 }}>
          {mode === 'register'
            ? 'Save your X.com reading journey, exact passage progress, and ambient theme preferences.'
            : 'Sign in to pick up your reading journey right where you left off.'}
        </p>

        <button
          type="button"
          className="btn btn-x-oauth"
          onClick={handleContinueWithX}
          disabled={loading}
        >
          <XLogo size={15} />
          Continue with X
        </button>

        <div className="oauth-divider">
          <span>or continue with email</span>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">Your name</label>
              <input
                id="auth-name"
                type="text"
                placeholder="Alex"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                autoFocus
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus={mode === 'login'}
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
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
            {loading
              ? 'One moment...'
              : mode === 'register'
                ? 'Create Account'
                : 'Sign In'}
          </button>
        </form>

        <div className="modal-switch">
          {mode === 'register' ? (
            <>
              Already have an account?{' '}
              <button type="button" onClick={() => { setMode('login'); setError(''); }}>
                Sign in
              </button>
            </>
          ) : (
            <>
              New to X Reader?{' '}
              <button type="button" onClick={() => { setMode('register'); setError(''); }}>
                Create an account
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
