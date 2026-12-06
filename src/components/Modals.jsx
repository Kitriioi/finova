import React, { useState, useEffect } from 'react';
import {
  CATEGORIES,
  CATEGORY_CONFIG,
  MONTHS_PL,
  formatPLN,
  parseCSVText,
  parseBankDate,
  parseBankAmount,
  guessBankCategory
} from '../utils/finance';

export function SearchModal({ open, onClose, data, year, privacyMode, onJump }) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('year');

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matches = [];
  if (q) {
    Object.keys(data)
      .sort()
      .reverse()
      .forEach((periodKey) => {
        const [yStr, mStr] = periodKey.split('-');
        const y = Number(yStr);
        const m = Number(mStr) - 1;
        if (scope === 'year' && y !== year) return;
        const bucket = data[periodKey];
        CATEGORIES.forEach((cat) => {
          (bucket?.[cat] || []).forEach((item) => {
            if (item?.name && item.name.toLowerCase().includes(q)) {
              matches.push({ year: y, month: m, category: cat, name: item.name, amount: Number(item.amount) || 0 });
            }
          });
        });
      });
  }

  const totalSum = matches.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Wyszukiwarka globalna</h2>
            <p className="modal-subtitle">Znajdź wydatki, wpływy i #tagi we wszystkich miesiącach</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Zamknij">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="search-controls">
          <input
            type="search"
            className="input-field input-lg"
            placeholder="Wpisz np. mechanik, #jedzenie, rata..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <select className="period-select" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="year">Wybrany rok ({year})</option>
            <option value="all">Wszystkie lata</option>
          </select>
        </div>

        {q && matches.length > 0 && (
          <div className="search-summary">
            <span>Znaleziono <strong>{matches.length}</strong> {matches.length === 1 ? 'wpis' : 'wpisów'}</span>
            <span>Łącznie: <strong>{formatPLN(totalSum, privacyMode)}</strong></span>
          </div>
        )}

        <ul className="search-results-list">
          {!q ? (
            <li className="entry-empty">Wpisz nazwę pozycji lub tag, aby przeszukać bazę SQLite.</li>
          ) : matches.length === 0 ? (
            <li className="entry-empty">Brak wyników dla „{query.trim()}”.</li>
          ) : (
            matches.map((m, idx) => (
              <li
                key={`${m.year}-${m.month}-${m.name}-${idx}`}
                className="search-result-item"
                onClick={() => { onJump(m.year, m.month, m.category); onClose(); }}
              >
                <div className="search-result-left">
                  <span className="search-result-name">{m.name}</span>
                  <span className="search-result-meta">{MONTHS_PL[m.month]} {m.year} • {CATEGORY_CONFIG[m.category].label}</span>
                </div>
                <span className="search-result-amount">{formatPLN(m.amount, privacyMode)}</span>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}

export function FxModal({ open, onClose, fxRates, onSaveFx, onToast }) {
  const [eur, setEur] = useState(fxRates.EUR);
  const [usd, setUsd] = useState(fxRates.USD);
  const [chf, setChf] = useState(fxRates.CHF);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    if (open) {
      setEur(fxRates.EUR);
      setUsd(fxRates.USD);
      setChf(fxRates.CHF);
    }
  }, [open, fxRates]);

  if (!open) return null;

  async function fetchNbp() {
    setFetching(true);
    try {
      const resp = await fetch('https://api.nbp.pl/api/exchangerates/tables/A/?format=json');
      const json = await resp.json();
      const rates = json?.[0]?.rates || [];
      const find = (code) => rates.find((r) => r.code === code)?.mid;
      if (find('EUR')) setEur(Number(find('EUR')).toFixed(4));
      if (find('USD')) setUsd(Number(find('USD')).toFixed(4));
      if (find('CHF')) setChf(Number(find('CHF')).toFixed(4));
      onToast('Pobrano aktualne kursy średnie NBP.');
    } catch {
      onToast('Nie udało się pobrać kursów NBP. Wpisz kursy ręcznie.');
    } finally {
      setFetching(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    await onSaveFx({ EUR: Number(eur), USD: Number(usd), CHF: Number(chf) });
    onClose();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card modal-card-sm">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Kursy walut (do PLN)</h2>
            <p className="modal-subtitle">Automatyczne przeliczanie wpisów i aktywów w SQLite</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Zamknij">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form className="fx-form" onSubmit={handleSubmit}>
          <div className="fx-row">
            <label className="form-label" htmlFor="fx-eur">1 EUR = (PLN)</label>
            <input id="fx-eur" type="number" step="0.0001" min="0.01" className="input-field" value={eur} onChange={(e) => setEur(e.target.value)} required />
          </div>
          <div className="fx-row">
            <label className="form-label" htmlFor="fx-usd">1 USD = (PLN)</label>
            <input id="fx-usd" type="number" step="0.0001" min="0.01" className="input-field" value={usd} onChange={(e) => setUsd(e.target.value)} required />
          </div>
          <div className="fx-row">
            <label className="form-label" htmlFor="fx-chf">1 CHF = (PLN)</label>
            <input id="fx-chf" type="number" step="0.0001" min="0.01" className="input-field" value={chf} onChange={(e) => setChf(e.target.value)} required />
          </div>
          <div className="fx-actions">
            <button type="button" className="tool-btn" disabled={fetching} onClick={fetchNbp}>
              {fetching ? 'Pobieranie...' : 'Pobierz kursy NBP'}
            </button>
            <button type="submit" className="btn-primary">Zapisz kursy</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function BankImportModal({ open, onClose, year, month, onBulkImport, onToast }) {
  const [fileName, setFileName] = useState('Nie wybrano pliku');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [colDate, setColDate] = useState(0);
  const [colDesc, setColDesc] = useState(1);
  const [colAmt, setColAmt] = useState(2);
  const [parsed, setParsed] = useState([]);

  function rebuildPreview(rows, dIdx, descIdx, amtIdx) {
    const out = [];
    rows.forEach((row, i) => {
      const rawAmt = parseBankAmount(row[amtIdx]);
      const desc = (row[descIdx] || '').trim();
      if (!desc || Number.isNaN(rawAmt) || rawAmt === 0) return;
      const dateInfo = parseBankDate(row[dIdx], year, month);
      out.push({
        id: i,
        selected: true,
        year: dateInfo.year,
        month: dateInfo.month,
        dateLabel: dateInfo.label,
        name: desc.slice(0, 60),
        rawAmount: rawAmt,
        amount: Math.round(Math.abs(rawAmt) * 100) / 100,
        category: guessBankCategory(desc, rawAmt)
      });
    });
    setParsed(out);
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const res = parseCSVText(String(reader.result || ''));
      if (res.headers.length === 0 || res.rows.length === 0) {
        onToast('Nie udało się odczytać transakcji z pliku CSV.');
        return;
      }
      const d = Math.max(0, res.headers.findIndex((h) => /data|date/i.test(h)));
      const desc = res.headers.findIndex((h) => /opis|tytu|odbiorc|kontrahent|description|merchant/i.test(h));
      const amt = res.headers.findIndex((h) => /kwota|amount|warto/i.test(h));
      const descIdx = desc >= 0 ? desc : Math.min(1, res.headers.length - 1);
      const amtIdx = amt >= 0 ? amt : Math.min(2, res.headers.length - 1);

      setHeaders(res.headers);
      setRawRows(res.rows);
      setColDate(d);
      setColDesc(descIdx);
      setColAmt(amtIdx);
      rebuildPreview(res.rows, d, descIdx, amtIdx);
    };
    reader.readAsText(file, 'UTF-8');
  }

  if (!open) return null;

  const selectedItems = parsed.filter((p) => p.selected);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card modal-card-lg">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Import z wyciągu bankowego (CSV)</h2>
            <p className="modal-subtitle">Obsługuje Pekao, mBank, ING, PKO, Revolut — wydatki domyślnie trafiają do „Wydatki bieżące”, a wpływy do „Wpływy”</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Zamknij">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="bank-upload-row">
          <label className="tool-btn tool-btn-pink" role="button" tabIndex={0}>
            Wybierz plik CSV z banku
            <input type="file" accept=".csv,text/csv,text/plain" hidden onChange={handleFile} />
          </label>
          <span className="bank-file-name">{fileName}</span>
        </div>

        {headers.length > 0 && (
          <div className="bank-mapper">
            <div className="bank-map-grid">
              {[
                ['Kolumna: Data', colDate, (v) => { setColDate(v); rebuildPreview(rawRows, v, colDesc, colAmt); }],
                ['Kolumna: Opis', colDesc, (v) => { setColDesc(v); rebuildPreview(rawRows, colDate, v, colAmt); }],
                ['Kolumna: Kwota', colAmt, (v) => { setColAmt(v); rebuildPreview(rawRows, colDate, colDesc, v); }]
              ].map(([label, val, onChange]) => (
                <div key={label} className="form-group">
                  <label className="form-label">{label}</label>
                  <select className="period-select" value={val} onChange={(e) => onChange(Number(e.target.value))}>
                    {headers.map((h, i) => <option key={i} value={i}>{h || `Kolumna ${i + 1}`}</option>)}
                  </select>
                </div>
              ))}
            </div>

            <div className="bank-preview-wrap">
              <table className="annual-table bank-preview-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        checked={parsed.length > 0 && selectedItems.length === parsed.length}
                        onChange={(e) => setParsed((prev) => prev.map((p) => ({ ...p, selected: e.target.checked })))}
                      />
                    </th>
                    <th>Data</th>
                    <th>Opis</th>
                    <th className="num-col">Kwota</th>
                    <th>Kategoria</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.map((item, idx) => (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) => setParsed((prev) => prev.map((p, i) => (i === idx ? { ...p, selected: e.target.checked } : p)))}
                        />
                      </td>
                      <td>{item.dateLabel}</td>
                      <td>{item.name}</td>
                      <td className={`num-col ${item.rawAmount > 0 ? 'balance-positive' : 'balance-negative'}`}>
                        {formatPLN(item.rawAmount, false)}
                      </td>
                      <td>
                        <select
                          className="bank-cat-select"
                          value={item.category}
                          onChange={(e) => setParsed((prev) => prev.map((p, i) => (i === idx ? { ...p, category: e.target.value } : p)))}
                        >
                          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_CONFIG[c].label}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bank-footer">
              <span className="card-subtitle">Zaznaczono: {selectedItems.length} z {parsed.length}</span>
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'auto', padding: '0 22px' }}
                onClick={async () => {
                  if (selectedItems.length === 0) return;
                  await onBulkImport(selectedItems);
                  onClose();
                }}
              >
                Importuj zaznaczone
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ResetDataModal({ open, onClose, onConfirmReset }) {
  const [step, setStep] = useState(1);
  const [confirmedCheck, setConfirmedCheck] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(1);
      setConfirmedCheck(false);
      setLoading(false);
    }
  }, [open]);

  if (!open) return null;

  async function handleFinalReset() {
    setLoading(true);
    try {
      await onConfirmReset();
      onClose();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card modal-card-sm">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Wyczyść wszystkie dane (Reset do zera)</h2>
            <p className="modal-subtitle">Twoje konto użytkownika zostanie zachowane</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Zamknij">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="reset-warning-box">
          <strong>Czy na pewno chcesz usunąć wszystkie wpisy i wyzerować aplikację?</strong>
          <br />
          Usunięte zostaną wszystkie wpisy miesięczne, zaimportowane transakcje CSV, szablony, aktywa, pasywa oraz saldo początkowe dla Twojego konta.
        </div>

        {step === 1 ? (
          <div className="fx-actions">
            <button type="button" className="tool-btn" onClick={onClose}>Anuluj</button>
            <button type="button" className="btn-danger-solid" onClick={() => setStep(2)}>
              Tak, przejdź do potwierdzenia
            </button>
          </div>
        ) : (
          <>
            <label className="reset-confirm-check">
              <input
                type="checkbox"
                checked={confirmedCheck}
                onChange={(e) => setConfirmedCheck(e.target.checked)}
              />
              <span>Potwierdzam, że chcę bezpowrotnie wyzerować wszystkie dane</span>
            </label>
            <div className="fx-actions">
              <button type="button" className="tool-btn" onClick={onClose}>Anuluj</button>
              <button
                type="button"
                className="btn-danger-solid"
                disabled={!confirmedCheck || loading}
                onClick={handleFinalReset}
              >
                {loading ? 'Czyszczenie...' : 'Wyzeruj wszystko teraz'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
