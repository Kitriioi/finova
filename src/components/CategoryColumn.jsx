import React, { useState } from 'react';
import {
  CATEGORY_CONFIG,
  PAYABLE_CATEGORIES,
  QUICK_TAGS,
  evaluateAmountExpression,
  formatPLN,
  formatForeign
} from '../utils/finance';

function NameWithTags({ name }) {
  const parts = String(name).split(/(#[\p{L}\p{N}_-]+)/gu);
  return parts.map((part, idx) =>
    part.startsWith('#') ? (
      <span key={idx} className="entry-tag-pill">{part}</span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export default function CategoryColumn({
  category,
  items,
  total,
  templates,
  privacyMode,
  isMobileActive,
  onAdd,
  onUpdate,
  onDelete,
  onToast
}) {
  const cfg = CATEGORY_CONFIG[category];
  const isPayable = PAYABLE_CATEGORIES.has(category);

  const [name, setName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [currency, setCurrency] = useState('PLN');
  const [recurring, setRecurring] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');

  function handleSavedSelect(e) {
    const idx = e.target.value;
    if (idx === '') return;
    const tpl = templates[Number(idx)];
    if (tpl) {
      setName(tpl.name);
      setAmountText(String(tpl.amount));
      setCurrency('PLN');
    }
    e.target.value = '';
  }

  function handleNameBlurOrChange(val) {
    setName(val);
    if (!amountText) {
      const match = templates.find((t) => t.name.trim().toLowerCase() === val.trim().toLowerCase());
      if (match && match.amount > 0) setAmountText(String(match.amount));
    }
  }

  function handleAmountBlur() {
    const raw = amountText.trim();
    if (!raw || !/[+\-*/()]/.test(raw)) return;
    const computed = evaluateAmountExpression(raw);
    if (!Number.isNaN(computed) && computed > 0) {
      setAmountText(computed.toFixed(2).replace(/\.00$/, ''));
    }
  }

  function appendTag(tag) {
    const cur = name.trim();
    if (!cur.toLowerCase().includes(tag.toLowerCase())) {
      setName(cur ? `${cur} ${tag}` : `${tag} `);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanName = name.trim();
    const val = evaluateAmountExpression(amountText);
    if (!cleanName || Number.isNaN(val) || val <= 0) {
      onToast('Wpisz poprawną nazwę oraz kwotę lub działanie (np. 120 + 45.50).');
      return;
    }
    await onAdd({ category, name: cleanName, originalAmount: val, currency, recurring });
    setName('');
    setAmountText('');
    setCurrency('PLN');
    setRecurring(false);
  }

  function startEdit(item) {
    setEditingId(item.id);
    setEditName(item.name);
    setEditAmount(String(item.originalAmount || item.amount));
  }

  async function submitEdit(e, item) {
    e.preventDefault();
    const cleanName = editName.trim();
    const val = evaluateAmountExpression(editAmount);
    if (!cleanName || Number.isNaN(val) || val <= 0) return;
    await onUpdate(item.id, { name: cleanName, originalAmount: val });
    setEditingId(null);
  }

  return (
    <article className={`card column-card ${isMobileActive ? 'is-mobile-active' : ''}`} data-category={category}>
      <div className="column-header">
        <div className="column-title-wrap">
          <span className={`category-dot ${cfg.dotClass}`} aria-hidden="true" />
          <div>
            <h3 className="column-title">{cfg.label}</h3>
            <p className="column-hint">{cfg.hint}</p>
          </div>
        </div>
        <div className="column-total-box">
          <span className="column-total-label">Suma</span>
          <strong className="column-total-value">{formatPLN(total, privacyMode)}</strong>
        </div>
      </div>

      <form className="entry-form" onSubmit={handleSubmit} autoComplete="off">
        <select
          className="saved-select"
          defaultValue=""
          disabled={templates.length === 0}
          onChange={handleSavedSelect}
          aria-label={`Wybierz z zapisanych: ${cfg.label}`}
        >
          <option value="">
            {templates.length === 0
              ? 'Brak zapisanych pozycji'
              : `Wybierz z zapisanych (${templates.length})...`}
          </option>
          {templates.map((t, idx) => (
            <option key={`${t.name}-${idx}`} value={idx}>
              {t.name} — {formatPLN(t.amount, privacyMode)}
            </option>
          ))}
        </select>

        <input
          type="text"
          list={`datalist-${category}`}
          className="input-field"
          placeholder={cfg.placeholder}
          maxLength={60}
          value={name}
          onChange={(e) => handleNameBlurOrChange(e.target.value)}
          required
        />
        <datalist id={`datalist-${category}`}>
          {templates.map((t, idx) => (
            <option key={`${t.name}-${idx}`} value={t.name}>
              {formatPLN(t.amount, privacyMode)}
            </option>
          ))}
        </datalist>

        {category === 'other' && (
          <div className="tag-chips-row" aria-label="Szybkie tagi">
            {QUICK_TAGS.map((tag) => (
              <button key={tag} type="button" className="tag-chip" onClick={() => appendTag(tag)}>
                {tag}
              </button>
            ))}
          </div>
        )}

        <div className="amount-currency-row">
          <div className="amount-input-wrap">
            <input
              type="text"
              inputMode="decimal"
              className="input-field input-amount"
              placeholder="0,00 lub 120+45.5"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              onBlur={handleAmountBlur}
              required
            />
          </div>
          <select
            className="currency-select"
            aria-label="Waluta"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            <option value="PLN">PLN</option>
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
            <option value="CHF">CHF</option>
          </select>
        </div>

        <label className="recurring-toggle">
          <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} />
          <span>Powtarzaj co miesiąc</span>
        </label>

        <button type="submit" className={`btn-add ${cfg.btnClass}`}>
          {cfg.btnText}
        </button>
      </form>

      <ul className="entry-list" aria-label={`Lista: ${cfg.label}`}>
        {items.length === 0 ? (
          <li className="entry-empty">Brak wpisów w tym miesiącu.</li>
        ) : (
          items.map((item) => {
            if (editingId === item.id) {
              return (
                <li key={item.id} className="entry-item">
                  <form
                    className="entry-edit-form"
                    onSubmit={(e) => submitEdit(e, item)}
                    onKeyDown={(e) => { if (e.key === 'Escape') setEditingId(null); }}
                  >
                    <input
                      type="text"
                      className="input-field"
                      value={editName}
                      maxLength={60}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                      autoFocus
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      className="input-field edit-amount-input"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      required
                    />
                    <button type="submit" className="icon-btn btn-save" title="Zapisz">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </button>
                    <button type="button" className="icon-btn btn-cancel" title="Anuluj" onClick={() => setEditingId(null)}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </form>
                </li>
              );
            }

            return (
              <li key={item.id} className={`entry-item ${isPayable && item.paid ? 'is-paid' : ''}`}>
                {isPayable && (
                  <label className="paid-check-wrap" title="Oznacz jako opłacone">
                    <input
                      type="checkbox"
                      className="paid-checkbox"
                      checked={Boolean(item.paid)}
                      onChange={(e) => onUpdate(item.id, { paid: e.target.checked })}
                      aria-label={`Opłacone: ${item.name}`}
                    />
                  </label>
                )}

                <div className="entry-info">
                  <span className="entry-name" title={item.name}>
                    <NameWithTags name={item.name} />
                    {item.recurring && <span className="recurring-badge" title="Pozycja cykliczna">↻</span>}
                    {item.currency && item.currency !== 'PLN' && item.originalAmount > 0 && (
                      <span className="fx-badge">{formatForeign(item.originalAmount, item.currency, privacyMode)}</span>
                    )}
                  </span>
                </div>

                <div className="entry-right">
                  <span className="entry-amount">{formatPLN(item.amount, privacyMode)}</span>
                  <div className="entry-actions">
                    <button type="button" className="icon-btn btn-edit" title="Edytuj" onClick={() => startEdit(item)}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button type="button" className="icon-btn btn-delete" title="Usuń" onClick={() => onDelete(item.id)}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </article>
  );
}
