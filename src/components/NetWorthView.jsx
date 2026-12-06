import React, { useState, useEffect } from 'react';
import {
  MONTHS_PL,
  MONTHS_SHORT_PL,
  sumItems,
  evaluateAmountExpression,
  formatPLN,
  formatForeign
} from '../utils/finance';

export default function NetWorthView({
  netWorth,
  year,
  month,
  privacyMode,
  theme,
  onSaveInitialBalance,
  onAddItem,
  onDeleteItem,
  onSaveSnapshot,
  onShowTooltip,
  onHideTooltip,
  onToast
}) {
  const [initBalInput, setInitBalInput] = useState(String(netWorth.initialBalance || 0));

  const [assetName, setAssetName] = useState('');
  const [assetAmt, setAssetAmt] = useState('');
  const [assetCurr, setAssetCurr] = useState('PLN');

  const [liabName, setLiabName] = useState('');
  const [liabAmt, setLiabAmt] = useState('');
  const [liabCurr, setLiabCurr] = useState('PLN');

  useEffect(() => {
    setInitBalInput(String(netWorth.initialBalance || 0));
  }, [netWorth.initialBalance]);

  const initialBalance = Number(netWorth.initialBalance) || 0;
  const listAssetsTotal = sumItems(netWorth.assets);
  const assetsTotal = initialBalance + listAssetsTotal;
  const liabilitiesTotal = sumItems(netWorth.liabilities);
  const netTotal = assetsTotal - liabilitiesTotal;
  const debtRatio = assetsTotal > 0 ? Math.round((liabilitiesTotal / assetsTotal) * 100) : 0;

  async function submitInitialBalance(e) {
    e.preventDefault();
    const val = evaluateAmountExpression(initBalInput);
    if (Number.isNaN(val) || val < 0) {
      onToast('Podaj poprawną kwotę salda początkowego (≥ 0).');
      return;
    }
    await onSaveInitialBalance(val, year, month);
  }

  async function submitForm(e, type) {
    e.preventDefault();
    const isAsset = type === 'assets';
    const name = (isAsset ? assetName : liabName).trim();
    const val = evaluateAmountExpression(isAsset ? assetAmt : liabAmt);
    const currency = isAsset ? assetCurr : liabCurr;

    if (!name || Number.isNaN(val) || val <= 0) {
      onToast('Podaj nazwę oraz poprawną wartość.');
      return;
    }

    await onAddItem({ type, name, originalAmount: val, currency, year, month });
    if (isAsset) { setAssetName(''); setAssetAmt(''); setAssetCurr('PLN'); }
    else { setLiabName(''); setLiabAmt(''); setLiabCurr('PLN'); }
  }

  // Line Chart
  const historyKeys = Object.keys(netWorth.history || {}).sort();
  const points = historyKeys.map((key) => {
    const [y, m] = key.split('-');
    const snap = netWorth.history[key];
    return {
      key,
      label: `${MONTHS_SHORT_PL[Number(m) - 1]} ${String(y).slice(2)}`,
      assets: Number(snap.assets) || 0,
      liabilities: Number(snap.liabilities) || 0,
      net: Number(snap.net) || 0
    };
  });

  const width = 940;
  const height = 260;
  const padLeft = 72;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const minNet = Math.min(0, ...points.map((p) => p.net));
  const maxNet = Math.max(1000, ...points.map((p) => p.net));
  const range = maxNet - minNet || 1000;
  const gridColor = theme === 'light' ? '#f1d4e3' : '#262635';
  const axisColor = theme === 'light' ? '#71717a' : '#94a3b8';
  const pinkMain = theme === 'light' ? '#db2777' : '#ec4899';

  const yFor = (val) => padTop + plotH - ((val - minNet) / range) * plotH;
  const xFor = (idx) => (points.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (points.length - 1)) * plotW);
  const coords = points.map((p, i) => ({ ...p, x: xFor(i), y: yFor(p.net) }));
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${yFor(minNet)} L ${coords[0].x} ${yFor(minNet)} Z`
      : '';

  return (
    <section className="view-section active">
      {/* Karta salda początkowego */}
      <article className="card initial-balance-card">
        <div>
          <h2 className="card-title">Saldo początkowe środków (Stan startowy)</h2>
          <p className="card-subtitle">
            Wpisz aktualny stan konta oszczędnościowego / gotówki na start — bez konieczności uzupełniania starych miesięcy.
          </p>
        </div>
        <form className="initial-balance-form" onSubmit={submitInitialBalance}>
          <input
            type="text"
            inputMode="decimal"
            className="input-field"
            aria-label="Saldo początkowe w PLN"
            placeholder="np. 25000"
            value={initBalInput}
            onChange={(e) => setInitBalInput(e.target.value)}
          />
          <button type="submit" className="tool-btn tool-btn-pink">Zapisz saldo startowe</button>
        </form>
      </article>

      <div className="annual-kpi-grid">
        <article className="card annual-kpi-card annual-kpi-highlight">
          <span className="annual-kpi-label">Majątek Netto</span>
          <strong className={`annual-kpi-value ${netTotal > 0 ? 'text-positive' : netTotal < 0 ? 'text-negative' : ''}`}>
            {formatPLN(netTotal, privacyMode)}
          </strong>
          <span className="annual-kpi-meta">Aktywa (ze startowym) minus pasywa</span>
        </article>

        <article className="card annual-kpi-card">
          <span className="annual-kpi-label">Łączne Aktywa</span>
          <strong className="annual-kpi-value text-positive">{formatPLN(assetsTotal, privacyMode)}</strong>
          <span className="annual-kpi-meta">
            Startowe: {formatPLN(initialBalance, privacyMode)} + Portfel: {formatPLN(listAssetsTotal, privacyMode)}
          </span>
        </article>

        <article className="card annual-kpi-card">
          <span className="annual-kpi-label">Łączne Pasywa (Długi)</span>
          <strong className="annual-kpi-value text-negative">{formatPLN(liabilitiesTotal, privacyMode)}</strong>
          <span className="annual-kpi-meta">Kredyty, hipoteka, zobowiązania</span>
        </article>

        <article className="card annual-kpi-card">
          <span className="annual-kpi-label">Wskaźnik zadłużenia</span>
          <strong className="annual-kpi-value text-pink">{debtRatio}%</strong>
          <span className="annual-kpi-meta">Stan na: {MONTHS_PL[month]} {year}</span>
        </article>
      </div>

      <article className="card annual-chart-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Krzywa wzrostu majątku netto</h2>
            <p className="card-subtitle">Automatycznie aktualizowana przy wpłatach w kolumnie „Oszczędności / Inwestycje”</p>
          </div>
          <button type="button" className="tool-btn tool-btn-pink" onClick={() => onSaveSnapshot(year, month)}>
            Zapisz stan na wybrany miesiąc
          </button>
        </div>

        <div className="bar-chart-wrapper">
          {points.length === 0 ? (
            <div className="entry-empty" style={{ margin: '12px 0' }}>
              Wpisz saldo początkowe, dodaj aktywa lub odłóż środki w widoku miesięcznym, aby zbudować krzywą wzrostu.
            </div>
          ) : (
            <svg className="bar-chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Krzywa wzrostu majątku netto">
              <defs>
                <linearGradient id="nwAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={pinkMain} stopOpacity="0.34" />
                  <stop offset="100%" stopColor={pinkMain} stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 0.5, 1].map((t) => {
                const val = minNet + range * t;
                const y = yFor(val);
                return (
                  <g key={t}>
                    <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke={gridColor} strokeDasharray="4 4" />
                    <text x={padLeft - 10} y={y + 4} textAnchor="end" fontSize="11" fill={axisColor}>
                      {privacyMode ? '••••' : Math.round(val).toLocaleString('pl-PL')}
                    </text>
                  </g>
                );
              })}
              {areaPath && <path d={areaPath} fill="url(#nwAreaGrad)" />}
              {coords.length > 1 && <path d={linePath} fill="none" stroke={pinkMain} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
              {coords.map((c) => (
                <g key={c.key}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="6"
                    fill={pinkMain}
                    stroke="#ffffff"
                    strokeWidth="2"
                    style={{ cursor: 'pointer' }}
                    onMouseMove={(e) =>
                      onShowTooltip(
                        `<strong>${c.label}</strong><br>Majątek Netto: ${formatPLN(c.net, privacyMode)}<br>Aktywa: ${formatPLN(c.assets, privacyMode)}<br>Pasywa: ${formatPLN(c.liabilities, privacyMode)}`,
                        e.clientX,
                        e.clientY
                      )
                    }
                    onMouseLeave={onHideTooltip}
                  />
                  <text x={c.x} y={height - 10} textAnchor="middle" fontSize="11" fontWeight="600" fill={axisColor}>
                    {c.label}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>
      </article>

      <div className="networth-grid">
        {/* Aktywa (z automatyczną synchronizacją Oszczędności / Inwestycji) */}
        <article className="card column-card is-always-visible">
          <div className="column-header">
            <div className="column-title-wrap">
              <span className="category-dot dot-income" aria-hidden="true" />
              <div>
                <h3 className="column-title">Aktywa i Inwestycje</h3>
                <p className="column-hint">Automatycznie sumuje wpłaty z „Oszczędności / Inwestycje”</p>
              </div>
            </div>
            <div className="column-total-box">
              <span className="column-total-label">Portfel</span>
              <strong className="column-total-value text-positive">{formatPLN(listAssetsTotal, privacyMode)}</strong>
            </div>
          </div>

          <form className="nw-form" onSubmit={(e) => submitForm(e, 'assets')}>
            <input type="text" className="input-field" placeholder="np. ETF S&P 500 / Obligacje" maxLength={60} value={assetName} onChange={(e) => setAssetName(e.target.value)} required />
            <div className="amount-currency-row">
              <div className="amount-input-wrap">
                <input type="text" inputMode="decimal" className="input-field input-amount" placeholder="Stan początkowy aktywa" value={assetAmt} onChange={(e) => setAssetAmt(e.target.value)} required />
              </div>
              <select className="currency-select" value={assetCurr} onChange={(e) => setAssetCurr(e.target.value)}>
                <option value="PLN">PLN</option>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
                <option value="CHF">CHF</option>
              </select>
            </div>
            <button type="submit" className="btn-add btn-income">+ Dodaj aktywo (stan bazowy)</button>
          </form>

          <ul className="entry-list">
            {netWorth.assets.length === 0 ? (
              <li className="entry-empty">Dodaj aktywa bazowe albo wpisz inwestycję w widoku miesięcznym — pojawi się tu automatycznie.</li>
            ) : (
              netWorth.assets.map((item) => (
                <li key={item.id} className="entry-item">
                  <div className="entry-info">
                    <span className="entry-name">
                      {item.name}
                      {item.isSyncedOnly && (
                        <span className="sync-badge" title="Zasilane automatycznie z kolumny Oszczędności / Inwestycje">
                          Z budżetu
                        </span>
                      )}
                      {!item.isSyncedOnly && item.syncedAmount > 0 && (
                        <span className="sync-badge" title="Doliczone wpłaty z widoku miesięcznego">
                          +{formatPLN(item.syncedAmount, privacyMode)} z budżetu
                        </span>
                      )}
                      {!item.isSyncedOnly && item.currency !== 'PLN' && item.originalAmount > 0 && (
                        <span className="fx-badge">{formatForeign(item.originalAmount, item.currency, privacyMode)}</span>
                      )}
                    </span>
                  </div>
                  <div className="entry-right">
                    <span className="entry-amount">{formatPLN(item.amount, privacyMode)}</span>
                    {!item.isSyncedOnly && (
                      <button type="button" className="icon-btn btn-delete" title="Usuń stan bazowy" onClick={() => onDeleteItem(item.id, year, month)}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    )}
                  </div>
                </li>
              ))
            )}
          </ul>
        </article>

        {/* Pasywa */}
        <article className="card column-card is-always-visible">
          <div className="column-header">
            <div className="column-title-wrap">
              <span className="category-dot dot-fixed" aria-hidden="true" />
              <div>
                <h3 className="column-title">Pasywa (Kredyty i długi)</h3>
                <p className="column-hint">Kapitał kredytu hipotecznego, auto, karty</p>
              </div>
            </div>
            <div className="column-total-box">
              <span className="column-total-label">Razem</span>
              <strong className="column-total-value text-negative">{formatPLN(liabilitiesTotal, privacyMode)}</strong>
            </div>
          </div>

          <form className="nw-form" onSubmit={(e) => submitForm(e, 'liabilities')}>
            <input type="text" className="input-field" placeholder="np. Kredyt hipoteczny" maxLength={60} value={liabName} onChange={(e) => setLiabName(e.target.value)} required />
            <div className="amount-currency-row">
              <div className="amount-input-wrap">
                <input type="text" inputMode="decimal" className="input-field input-amount" placeholder="Pozostały kapitał" value={liabAmt} onChange={(e) => setLiabAmt(e.target.value)} required />
              </div>
              <select className="currency-select" value={liabCurr} onChange={(e) => setLiabCurr(e.target.value)}>
                <option value="PLN">PLN</option>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
                <option value="CHF">CHF</option>
              </select>
            </div>
            <button type="submit" className="btn-add btn-fixed">+ Dodaj zobowiązanie</button>
          </form>

          <ul className="entry-list">
            {netWorth.liabilities.length === 0 ? (
              <li className="entry-empty">Brak zobowiązań. Dodaj kredyty lub pożyczki, jeśli je posiadasz.</li>
            ) : (
              netWorth.liabilities.map((item) => (
                <li key={item.id} className="entry-item">
                  <div className="entry-info">
                    <span className="entry-name">
                      {item.name}
                      {item.currency !== 'PLN' && item.originalAmount > 0 && (
                        <span className="fx-badge">{formatForeign(item.originalAmount, item.currency, privacyMode)}</span>
                      )}
                    </span>
                  </div>
                  <div className="entry-right">
                    <span className="entry-amount">{formatPLN(item.amount, privacyMode)}</span>
                    <button type="button" className="icon-btn btn-delete" title="Usuń" onClick={() => onDeleteItem(item.id, year, month)}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                </li>
              ))
            )}
          </ul>
        </article>
      </div>
    </section>
  );
}
