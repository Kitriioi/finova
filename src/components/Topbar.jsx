import React from 'react';
import { MONTHS_PL } from '../utils/finance';

export default function Topbar({
  user,
  view,
  onChangeView,
  year,
  month,
  years,
  onChangeYear,
  onChangeMonth,
  theme,
  onToggleTheme,
  privacyMode,
  onTogglePrivacy,
  onOpenFx,
  onOpenSearch,
  onOpenReset,
  onLogout
}) {
  const displayName = user.name || user.email;

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-row-main">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
            </div>
            <div>
              <h1 className="brand-title">Finova</h1>
              <p className="brand-subtitle">Cześć, {displayName}</p>
            </div>
          </div>

          <div className="topbar-actions">
            <button type="button" className="icon-pill-btn" onClick={onOpenFx} title="Kursy walut (PLN / EUR / USD / CHF)">
              <span aria-hidden="true">💱</span>
              <span className="hide-md">Waluty</span>
            </button>

            <button type="button" className="icon-pill-btn" onClick={onOpenSearch} title="Wyszukiwarka globalna (Cmd/Ctrl+K)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span className="hide-md">Szukaj</span>
            </button>

            <button
              type="button"
              id="privacy-toggle-btn"
              className={`icon-pill-btn ${privacyMode ? 'is-private' : ''}`}
              onClick={onTogglePrivacy}
              aria-pressed={privacyMode}
              title={privacyMode ? 'Wyłącz tryb dyskretny' : 'Tryb dyskretny (ukryj kwoty)'}
            >
              <svg className="icon-eye-open" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg className="icon-eye-off" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            </button>

            <button type="button" className="icon-pill-btn theme-toggle-btn" onClick={onToggleTheme} title="Przełącz tryb ciemny / jasny">
              <span className="theme-icon-dark" aria-hidden="true">☀️</span>
              <span className="theme-icon-light" aria-hidden="true">🌙</span>
              <span className="theme-label hide-md">{theme === 'dark' ? 'Tryb jasny' : 'Tryb ciemny'}</span>
            </button>

            <button
              type="button"
              className="icon-pill-btn btn-danger-outline"
              onClick={onOpenReset}
              title="Wyczyść wszystkie dane (Reset do zera)"
              aria-label="Wyczyść wszystkie dane"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
              <span className="hide-md">Reset</span>
            </button>

            <button type="button" className="icon-pill-btn btn-logout" onClick={onLogout} aria-label="Wyloguj się">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span className="hide-xs">Wyloguj</span>
            </button>
          </div>
        </div>

        <div className="topbar-row-controls">
          <nav className="view-switcher view-switcher-3" role="tablist" aria-label="Wybór widoku">
            {[
              ['monthly', 'Miesięczny'],
              ['annual', 'Roczny'],
              ['networth', 'Majątek Netto']
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`view-tab ${view === key ? 'active' : ''}`}
                onClick={() => onChangeView(key)}
                role="tab"
                aria-selected={view === key}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="period-controls">
            <div className={`select-group ${view === 'annual' ? 'is-disabled' : ''}`}>
              <select
                className="period-select"
                aria-label="Wybierz miesiąc"
                value={month}
                disabled={view === 'annual'}
                onChange={(e) => onChangeMonth(Number(e.target.value))}
              >
                {MONTHS_PL.map((mName, idx) => (
                  <option key={mName} value={idx}>{mName}</option>
                ))}
              </select>
            </div>
            <div className="select-group">
              <select
                className="period-select"
                aria-label="Wybierz rok"
                value={year}
                onChange={(e) => onChangeYear(Number(e.target.value))}
              >
                {years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
