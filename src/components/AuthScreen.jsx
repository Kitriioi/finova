import React, { useState } from 'react';
import { api } from '../utils/api';

export default function AuthScreen({ theme, onToggleTheme, onAuthSuccess }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({ name, email, password });
      onAuthSuccess(result.user, result.state);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="auth-screen">
      <div className="auth-topbar">
        <button
          type="button"
          className="icon-pill-btn theme-toggle-btn"
          onClick={onToggleTheme}
          aria-label="Przełącz motyw kolorystyczny"
        >
          <span className="theme-icon-dark" aria-hidden="true">☀️</span>
          <span className="theme-icon-light" aria-hidden="true">🌙</span>
          <span className="theme-label">{theme === 'dark' ? 'Tryb jasny' : 'Tryb ciemny'}</span>
        </button>
      </div>

      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-icon brand-icon-lg" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>
          <h1 className="auth-title">Finova</h1>
          <p className="auth-subtitle">Nowoczesne zarządzanie finansami osobistymi (React + SQLite)</p>
        </div>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setError(''); }}
            role="tab"
            aria-selected={mode === 'login'}
          >
            Logowanie
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => { setMode('register'); setError(''); }}
            role="tab"
            aria-selected={mode === 'register'}
          >
            Rejestracja
          </button>
        </div>

        {error && <div className="auth-alert" role="alert">{error}</div>}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="auth-name" className="form-label">
                Imię <span className="label-optional">(opcjonalnie)</span>
              </label>
              <input
                id="auth-name"
                type="text"
                className="input-field input-lg"
                placeholder="np. Anna"
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="given-name"
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email" className="form-label">Adres e-mail</label>
            <input
              id="auth-email"
              type="email"
              className="input-field input-lg"
              placeholder="anna@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="auth-password" className="form-label">
              Hasło {mode === 'register' && <span className="label-optional">(min. 6 znaków)</span>}
            </label>
            <input
              id="auth-password"
              type="password"
              className="input-field input-lg"
              placeholder={mode === 'register' ? 'Wpisz bezpieczne hasło' : '••••••••'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </div>

          <button type="submit" className="btn-primary btn-lg" disabled={loading}>
            {loading ? 'Proszę czekać...' : mode === 'login' ? 'Zaloguj się' : 'Załóż konto'}
          </button>
        </form>

        <p className="auth-privacy-note">
          Każde konto posiada odizolowaną przestrzeń danych zapisywaną w relacyjnej bazie SQLite.
        </p>
      </div>
    </section>
  );
}
