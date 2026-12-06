import React, { useRef } from 'react';
import {
  MONTHS_PL,
  MONTHS_SHORT_PL,
  getPeriodKey,
  getMonthTotals,
  getCumulativeBalanceUpTo,
  calculateRunway,
  calculateYearEndForecast,
  extractTags,
  formatPLN,
  exportYearToCSV,
  triggerFileDownload
} from '../utils/finance';

export default function AnnualView({
  user,
  data,
  templates,
  fxRates,
  netWorth,
  year,
  month,
  privacyMode,
  theme,
  onSelectMonth,
  onOpenBankImport,
  onOpenReset,
  onRestoreBackup,
  onShowTooltip,
  onHideTooltip,
  onToast
}) {
  const fileInputRef = useRef(null);

  const rows = MONTHS_PL.map((name, idx) => ({
    monthIndex: idx,
    monthName: name,
    shortName: MONTHS_SHORT_PL[idx],
    ...getMonthTotals(data, year, idx)
  }));

  const totals = rows.reduce(
    (acc, r) => {
      acc.income += r.income;
      acc.fixed += r.fixed;
      acc.other += r.other;
      acc.expenses += r.expenses;
      acc.savings += r.savings;
      acc.netBeforeSavings += r.netBeforeSavings;
      return acc;
    },
    { income: 0, fixed: 0, other: 0, expenses: 0, savings: 0, netBeforeSavings: 0 }
  );

  const accountBalance = getCumulativeBalanceUpTo(data, year, 11, netWorth?.initialBalance || 0);
  const fc = calculateYearEndForecast(data, netWorth, year, month);
  const rw = calculateRunway(data, netWorth, year);
  const fmtRunway = rw.monthsCovered.toFixed(1).replace('.', ',');

  // TOP 5 tagów
  const tagTotals = {};
  const tagByMonth = {};
  for (let m = 0; m < 12; m++) {
    const bucket = data[getPeriodKey(year, m)];
    if (!bucket) continue;
    ['fixed', 'other'].forEach((cat) => {
      (bucket[cat] || []).forEach((item) => {
        extractTags(item.name).forEach((tag) => {
          tagTotals[tag] = (tagTotals[tag] || 0) + (Number(item.amount) || 0);
          if (!tagByMonth[tag]) tagByMonth[tag] = {};
          tagByMonth[tag][m] = (tagByMonth[tag][m] || 0) + (Number(item.amount) || 0);
        });
      });
    });
  }
  const topTags = Object.entries(tagTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxTagVal = topTags[0]?.[1] || 1;

  let momInsight = '';
  for (const [tag] of topTags) {
    const curVal = tagByMonth[tag]?.[month] || 0;
    if (curVal <= 0) continue;
    const prevVals = [];
    for (let back = 1; back <= 6; back++) {
      const pm = month - back;
      const py = pm < 0 ? year - 1 : year;
      const normM = (pm + 12) % 12;
      const b = data[getPeriodKey(py, normM)];
      if (!b) continue;
      let s = 0;
      ['fixed', 'other'].forEach((c) => {
        (b[c] || []).forEach((it) => {
          if (extractTags(it.name).includes(tag)) s += Number(it.amount) || 0;
        });
      });
      if (s > 0) prevVals.push(s);
    }
    if (prevVals.length > 0) {
      const avg6 = prevVals.reduce((a, b) => a + b, 0) / prevVals.length;
      const diffPct = Math.round(((curVal - avg6) / avg6) * 100);
      if (diffPct > 0) momInsight = `W miesiącu ${MONTHS_PL[month]} wydano na ${tag} o ${diffPct}% więcej niż wynosi średnia z ostatnich ${prevVals.length} mies.`;
      else if (diffPct < 0) momInsight = `W miesiącu ${MONTHS_PL[month]} wydano na ${tag} o ${Math.abs(diffPct)}% mniej niż wynosi średnia z ostatnich ${prevVals.length} mies.`;
      else momInsight = `Wydatki na ${tag} w miesiącu ${MONTHS_PL[month]} są na poziomie średniej z ostatnich ${prevVals.length} mies.`;
      break;
    }
  }

  // Bar Chart
  const width = 980;
  const height = 290;
  const padLeft = 64;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const maxVal = Math.max(1000, ...rows.map((r) => Math.max(r.income, r.expenses, r.savings)));
  const niceMax = Math.ceil(maxVal / 1000) * 1000;
  const gridColor = theme === 'light' ? '#f1d4e3' : '#262635';
  const axisColor = theme === 'light' ? '#71717a' : '#94a3b8';
  const colorIncome = theme === 'light' ? '#059669' : '#34d399';
  const colorExpense = theme === 'light' ? '#db2777' : '#ec4899';
  const colorSavings = theme === 'light' ? '#f472b6' : '#f9a8d4';
  const groupW = plotW / 12;
  const barW = Math.min(15, groupW * 0.23);
  const gap = 3;
  const totalGroupBarsW = barW * 3 + gap * 2;

  function handleExportJson() {
    const payload = {
      app: 'Finova',
      version: 3,
      exportedAt: new Date().toISOString(),
      user: { name: user.name || '', email: user.email || '' },
      data,
      templates,
      fxRates,
      netWorth
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerFileDownload(blob, `finova_backup_${new Date().toISOString().slice(0, 10)}.json`);
    onToast('Pobrano pełną kopię zapasową (JSON).');
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        await onRestoreBackup(parsed);
      } catch {
        onToast('Błąd odczytu pliku JSON.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  }

  return (
    <section className="view-section active">
      <div className="data-tools-bar">
        <div className="data-tools-info">
          <strong>Eksport, import i zarządzanie danymi (SQLite)</strong>
          <span>Importuj wyciągi z banku (np. Pekao), eksportuj CSV lub zrób backup JSON</span>
        </div>
        <div className="data-tools-actions">
          <button type="button" className="tool-btn tool-btn-pink" onClick={onOpenBankImport}>
            Import z banku (CSV)
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={() => { exportYearToCSV(data, year); onToast(`Wyeksportowano dane za ${year} rok do pliku CSV.`); }}
          >
            Eksportuj CSV
          </button>
          <button type="button" className="tool-btn" onClick={handleExportJson}>
            Pobierz backup
          </button>
          <button type="button" className="tool-btn" onClick={() => fileInputRef.current?.click()}>
            Wgraj backup
          </button>
          <button type="button" className="tool-btn btn-danger-outline" onClick={onOpenReset}>
            Wyczyść wszystkie dane
          </button>
          <input ref={fileInputRef} type="file" accept="application/json,.json" hidden onChange={handleImportFile} />
        </div>
      </div>

      {/* 4 karty KPI */}
      <div className="annual-kpi-grid">
        <article className="card annual-kpi-card">
          <span className="annual-kpi-label">Łączne wpływy w roku</span>
          <strong className="annual-kpi-value text-positive">{formatPLN(totals.income, privacyMode)}</strong>
          <span className="annual-kpi-meta">Rok {year}</span>
        </article>

        <article className="card annual-kpi-card">
          <span className="annual-kpi-label">Łączne wydatki w roku</span>
          <strong className="annual-kpi-value text-pink">{formatPLN(totals.expenses, privacyMode)}</strong>
          <span className="annual-kpi-meta">
            Stałe: {formatPLN(totals.fixed, privacyMode)} • Bieżące: {formatPLN(totals.other, privacyMode)}
          </span>
        </article>

        <article className="card annual-kpi-card">
          <span className="annual-kpi-label">Oszczędności / Inwestycje w roku</span>
          <strong className="annual-kpi-value text-savings">{formatPLN(totals.savings, privacyMode)}</strong>
          <span className="annual-kpi-meta">Zsynchronizowane z Majątkiem Netto</span>
        </article>

        <article className="card annual-kpi-card annual-kpi-highlight">
          <span className="annual-kpi-label">Skumulowany bilans konta</span>
          <strong className={`annual-kpi-value ${accountBalance > 0 ? 'text-positive' : accountBalance < 0 ? 'text-negative' : ''}`}>
            {formatPLN(accountBalance, privacyMode)}
          </strong>
          <span className="annual-kpi-meta">Z uwzględnieniem salda początkowego</span>
        </article>
      </div>

      {/* Symulator końca roku + TOP 5 tagów */}
      <div className="annual-analytics-grid">
        <article className="card forecast-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Symulator końca roku i Runway</h2>
              <p className="card-subtitle">Prognoza na grudzień {year}</p>
            </div>
            <span className="badge badge-pink">Runway: {fmtRunway} mies.</span>
          </div>
          <div className="forecast-hero">
            <span className="forecast-label">Prognozowany stan konta w grudniu {year}</span>
            <strong className={`forecast-value ${fc.projectedDecember > 0 ? 'text-positive' : fc.projectedDecember < 0 ? 'text-negative' : ''}`}>
              {formatPLN(fc.projectedDecember, privacyMode)}
            </strong>
            <span className="forecast-meta">
              {fc.activeCount > 0
                ? `Śr. bilans: ${!privacyMode && fc.avgMonthlyNet > 0 ? '+' : ''}${formatPLN(fc.avgMonthlyNet, privacyMode)}/mies. • Pozostało miesięcy do XII: ${fc.remainingMonths}`
                : 'Dodaj wpływy i wydatki, aby uruchomić symulator.'}
            </span>
          </div>
          <div className="forecast-runway-box">
            <div className="forecast-runway-text">
              {rw.avgEssential > 0
                ? `Twoja poduszka (${formatPLN(rw.buffer, privacyMode)}) wystarczy na ${fmtRunway} mies. bez wpływów.`
                : 'Dodaj wydatki stałe i aktywa, aby obliczyć poduszkę bezpieczeństwa.'}
            </div>
            <div className="runway-bar-track">
              <div className="runway-bar-fill" style={{ width: `${Math.min(100, (rw.monthsCovered / 12) * 100)}%` }} />
            </div>
          </div>
        </article>

        <article className="card tags-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Gdzie ucieka kasa — TOP 5 tagów</h2>
              <p className="card-subtitle">Ranking podkategorii (#tag) w {year} roku</p>
            </div>
          </div>
          {momInsight && <div className="tag-insight-banner">{momInsight}</div>}
          <div className="top-tags-list">
            {topTags.length === 0 ? (
              <div className="entry-empty">Dodawaj #tagi (np. #jedzenie, #auto) w Wydatkach bieżących, aby zobaczyć TOP 5.</div>
            ) : (
              topTags.map(([tag, sum], idx) => (
                <div key={tag} className="top-tag-row">
                  <div className="top-tag-meta">
                    <span>{idx + 1}. <span className="entry-tag-pill" style={{ marginLeft: 0 }}>{tag}</span></span>
                    <span>{formatPLN(sum, privacyMode)}</span>
                  </div>
                  <div className="top-tag-bar-track">
                    <div className="top-tag-bar-fill" style={{ width: `${Math.max(6, Math.round((sum / maxTagVal) * 100))}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </article>
      </div>

      {/* Wykres słupkowy */}
      <article className="card annual-chart-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Wpływy, Wydatki i Oszczędności — {year}</h2>
            <p className="card-subtitle">Porównanie miesiąc po miesiącu (najedź na słupek)</p>
          </div>
          <div className="bar-legend">
            <span className="bar-legend-item"><i className="legend-swatch swatch-income" />Wpływy</span>
            <span className="bar-legend-item"><i className="legend-swatch swatch-expense" />Wydatki</span>
            <span className="bar-legend-item"><i className="legend-swatch swatch-savings" />Oszczęd. / Inwest.</span>
          </div>
        </div>

        <div className="bar-chart-wrapper">
          <svg className="bar-chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Wykres roczny ${year}`}>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padTop + plotH - t * plotH;
              const val = Math.round(niceMax * t);
              return (
                <g key={t}>
                  <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke={gridColor} strokeDasharray={t === 0 ? '0' : '4 4'} />
                  <text x={padLeft - 10} y={y + 4} textAnchor="end" fontSize="11" fill={axisColor}>
                    {privacyMode ? '••••' : val.toLocaleString('pl-PL')}
                  </text>
                </g>
              );
            })}

            {rows.map((r, idx) => {
              const cx = padLeft + idx * groupW + groupW / 2;
              const startX = cx - totalGroupBarsW / 2;
              const incH = (r.income / niceMax) * plotH;
              const expH = (r.expenses / niceMax) * plotH;
              const savH = (r.savings / niceMax) * plotH;
              const sign = !privacyMode && r.netBeforeSavings > 0 ? '+' : '';
              const tipHtml = `<strong>${r.monthName} ${year}</strong><br>Wpływy: ${formatPLN(r.income, privacyMode)}<br>Wydatki: ${formatPLN(r.expenses, privacyMode)}<br>Oszczęd./Inwest.: ${formatPLN(r.savings, privacyMode)}<br>Bilans: ${sign}${formatPLN(r.netBeforeSavings, privacyMode)}`;
              return (
                <g key={r.monthName}>
                  <rect className="bar-rect" x={startX} y={padTop + plotH - incH} width={barW} height={Math.max(incH, 0)} rx="3" fill={colorIncome} onMouseMove={(e) => onShowTooltip(tipHtml, e.clientX, e.clientY)} onMouseLeave={onHideTooltip} />
                  <rect className="bar-rect" x={startX + barW + gap} y={padTop + plotH - expH} width={barW} height={Math.max(expH, 0)} rx="3" fill={colorExpense} onMouseMove={(e) => onShowTooltip(tipHtml, e.clientX, e.clientY)} onMouseLeave={onHideTooltip} />
                  <rect className="bar-rect" x={startX + (barW + gap) * 2} y={padTop + plotH - savH} width={barW} height={Math.max(savH, 0)} rx="3" fill={colorSavings} onMouseMove={(e) => onShowTooltip(tipHtml, e.clientX, e.clientY)} onMouseLeave={onHideTooltip} />
                  <text x={cx} y={height - 10} textAnchor="middle" fontSize="12" fontWeight="600" fill={axisColor}>{r.shortName}</text>
                </g>
              );
            })}
          </svg>
        </div>
      </article>

      {/* Tabela 12 miesięcy (6 kolumn) */}
      <article className="card annual-table-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Zestawienie 12 miesięcy — {year}</h2>
            <p className="card-subtitle">Kliknij wiersz miesiąca, aby przejść do jego szczegółów</p>
          </div>
        </div>
        <div className="table-responsive">
          <table className="annual-table">
            <thead>
              <tr>
                <th>Miesiąc</th>
                <th className="num-col">Wpływy</th>
                <th className="num-col">Wydatki stałe</th>
                <th className="num-col">Wydatki bieżące</th>
                <th className="num-col">Oszczęd. / Inwest.</th>
                <th className="num-col">Bilans</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.monthName} onClick={() => onSelectMonth(r.monthIndex)} title={`Przejdź do: ${r.monthName}`}>
                  <td className="month-cell">{r.monthName}</td>
                  <td className="num-col">{formatPLN(r.income, privacyMode)}</td>
                  <td className="num-col">{formatPLN(r.fixed, privacyMode)}</td>
                  <td className="num-col">{formatPLN(r.other, privacyMode)}</td>
                  <td className="num-col">{formatPLN(r.savings, privacyMode)}</td>
                  <td className={`num-col ${r.netBeforeSavings > 0 ? 'balance-positive' : r.netBeforeSavings < 0 ? 'balance-negative' : ''}`}>
                    {!privacyMode && r.netBeforeSavings > 0 ? `+${formatPLN(r.netBeforeSavings)}` : formatPLN(r.netBeforeSavings, privacyMode)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Suma roczna</td>
                <td className="num-col">{formatPLN(totals.income, privacyMode)}</td>
                <td className="num-col">{formatPLN(totals.fixed, privacyMode)}</td>
                <td className="num-col">{formatPLN(totals.other, privacyMode)}</td>
                <td className="num-col">{formatPLN(totals.savings, privacyMode)}</td>
                <td className={`num-col ${totals.netBeforeSavings > 0 ? 'balance-positive' : totals.netBeforeSavings < 0 ? 'balance-negative' : ''}`}>
                  {!privacyMode && totals.netBeforeSavings > 0 ? `+${formatPLN(totals.netBeforeSavings)}` : formatPLN(totals.netBeforeSavings, privacyMode)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </article>
    </section>
  );
}
