import React from 'react';
import CategoryColumn from './CategoryColumn';
import {
  CATEGORIES,
  CATEGORY_CONFIG,
  MONTHS_PL,
  getPeriodKey,
  getMonthTotals,
  calculateRunway,
  describeArc,
  formatPLN,
  formatCompactPLN
} from '../utils/finance';

export default function MonthlyView({
  data,
  templates,
  netWorth,
  year,
  month,
  privacyMode,
  theme,
  mobileCategory,
  onChangeMobileCategory,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onShowTooltip,
  onHideTooltip,
  onToast
}) {
  const totals = getMonthTotals(data, year, month);
  const runway = calculateRunway(data, netWorth, year);
  const periodLabel = `${MONTHS_PL[month]} ${year}`;
  const bucket = data[getPeriodKey(year, month)] || { fixed: [], other: [], income: [], savings: [] };

  const isDeficit = totals.expenses + totals.savings > totals.income && (totals.expenses > 0 || totals.savings > 0);
  const allPaid = totals.payableCount > 0 && totals.unpaidTotal === 0;

  // 50/30/20 (Wydatki stałe ≤50%, Wydatki bieżące ≤30%, Oszczędności / Inwestycje ≥20%)
  const hasIncome = totals.income > 0;
  const needsPct = hasIncome ? Math.round((totals.fixed / totals.income) * 100) : 0;
  const wantsPct = hasIncome ? Math.round((totals.other / totals.income) * 100) : 0;
  const savePct = hasIncome ? Math.round((totals.savings / totals.income) * 100) : 0;
  const sumPct = needsPct + wantsPct + savePct;
  const scale = sumPct > 100 ? 100 / sumPct : 1;

  let ruleStatusText = 'Dodaj wpływy, aby obliczyć';
  let ruleStatusClass = '';
  if (hasIncome) {
    if (totals.expenses > totals.income) {
      ruleStatusText = 'Wydatki przekraczają wpływy!';
      ruleStatusClass = 'is-warning';
    } else if (needsPct <= 50 && wantsPct <= 30 && savePct >= 20) {
      ruleStatusText = 'Świetna kondycja finansowa ✓';
      ruleStatusClass = 'is-healthy';
    } else {
      ruleStatusText = 'Warto skorygować proporcje';
    }
  }

  // Donut Chart: 3 kategorie (Wydatki stałe, Wydatki bieżące, Oszczędności / Inwestycje)
  const colorFixed = theme === 'light' ? '#db2777' : '#ec4899';
  const colorOther = theme === 'light' ? '#f472b6' : '#f9a8d4';
  const colorSavings = theme === 'light' ? '#831843' : '#9d174d';
  const trackColor = theme === 'light' ? '#f3dce8' : '#262635';

  const allocatedTotal = totals.fixed + totals.other + totals.savings;
  const pctOf = (v) => (allocatedTotal > 0 ? Math.round((v / allocatedTotal) * 100) : 0);
  const fixedPct = pctOf(totals.fixed);
  const otherPct = pctOf(totals.other);
  const savingsPct = allocatedTotal > 0 ? Math.max(0, 100 - fixedPct - otherPct) : 0;

  const slices = [
    { label: 'Wydatki stałe', value: totals.fixed, pct: fixedPct, color: colorFixed },
    { label: 'Wydatki bieżące', value: totals.other, pct: otherPct, color: colorOther },
    { label: 'Oszczędności / Inwestycje', value: totals.savings, pct: savingsPct, color: colorSavings }
  ].filter((s) => s.value > 0);

  let currentAngle = 0;

  return (
    <section className="view-section active">
      <div className="bento-top-grid">
        {/* Wykres pierścieniowy */}
        <article className="card chart-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Rozdysponowanie środków</h2>
              <p className="card-subtitle">{periodLabel}</p>
            </div>
            <span className="badge badge-pink">
              {allocatedTotal > 0 ? `${savingsPct}% oszczędności` : 'Brak danych'}
            </span>
          </div>

          <div className="donut-layout">
            <div className="donut-wrapper">
              <svg className="donut-svg" viewBox="0 0 200 200" role="img" aria-label="Struktura rozdysponowania środków">
                {allocatedTotal <= 0 ? (
                  <circle cx="100" cy="100" r="72" fill="none" stroke={trackColor} strokeWidth="26" />
                ) : slices.length === 1 ? (
                  <circle
                    className="donut-slice"
                    cx="100"
                    cy="100"
                    r="72"
                    fill="none"
                    stroke={slices[0].color}
                    strokeWidth="26"
                    onMouseMove={(e) =>
                      onShowTooltip(`<strong>${slices[0].label}</strong><br>${formatPLN(slices[0].value, privacyMode)} (100%)`, e.clientX, e.clientY)
                    }
                    onMouseLeave={onHideTooltip}
                  />
                ) : (
                  slices.map((s) => {
                    const sweep = (s.value / allocatedTotal) * 360;
                    const path = describeArc(100, 100, 72, currentAngle, currentAngle + sweep);
                    currentAngle += sweep;
                    return (
                      <path
                        key={s.label}
                        className="donut-slice"
                        d={path}
                        fill="none"
                        stroke={s.color}
                        strokeWidth="26"
                        onMouseMove={(e) =>
                          onShowTooltip(`<strong>${s.label}</strong><br>${formatPLN(s.value, privacyMode)} (${s.pct}%)`, e.clientX, e.clientY)
                        }
                        onMouseLeave={onHideTooltip}
                      />
                    );
                  })
                )}
                <text x="100" y="93" textAnchor="middle" className="donut-center-label">Rozdysponowano</text>
                <text x="100" y="115" textAnchor="middle" className="donut-center-value">
                  {formatCompactPLN(allocatedTotal, privacyMode)}
                </text>
              </svg>
            </div>

            <div className="donut-legend">
              {[
                { name: 'Wydatki stałe', pct: fixedPct, val: totals.fixed, color: colorFixed },
                { name: 'Wydatki bieżące', pct: otherPct, val: totals.other, color: colorOther },
                { name: 'Oszczędności / Inwestycje', pct: savingsPct, val: totals.savings, color: colorSavings }
              ].map((row) => (
                <div key={row.name} className="legend-item">
                  <div className="legend-left">
                    <span className="legend-dot" style={{ background: row.color }} />
                    <div>
                      <div className="legend-name">{row.name}</div>
                      <div className="legend-pct">{row.pct}% całości</div>
                    </div>
                  </div>
                  <div className="legend-amount">{formatPLN(row.val, privacyMode)}</div>
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* Karta podsumowania KPI — wyłącznie dla wybranego miesiąca (reset miesięczny) */}
        <article className={`card kpi-card ${isDeficit ? 'is-deficit-alert' : ''}`}>
          <div className="card-header">
            <div>
              <h2 className="card-title">Podsumowanie miesiąca</h2>
              <p className="card-subtitle">Niezależny bilans za {periodLabel.toLowerCase()} (start od 0 zł)</p>
            </div>
            <div className={`status-pill ${totals.balance > 0 ? 'is-positive' : totals.balance < 0 ? 'is-negative' : 'is-neutral'}`}>
              {totals.balance > 0 ? 'Nadwyżka w miesiącu' : totals.balance < 0 ? 'Alert: Deficyt!' : 'Bilans zerowy'}
            </div>
          </div>

          <div className="kpi-balance-hero">
            <div className="kpi-balance-top">
              <div>
                <span className="kpi-balance-label">Wolna gotówka w tym miesiącu (Wpływy − Wydatki − Inwestycje)</span>
                <strong className={`kpi-balance-value ${totals.balance > 0 ? 'text-positive' : totals.balance < 0 ? 'text-negative' : ''}`}>
                  {!privacyMode && totals.balance > 0 ? `+${formatPLN(totals.balance)}` : formatPLN(totals.balance, privacyMode)}
                </strong>
              </div>
              <div className={`unpaid-pill ${allPaid ? 'is-all-paid' : ''}`}>
                <span className="unpaid-pill-label">Do zapłaty (stałe)</span>
                <strong className="unpaid-pill-value">
                  {allPaid ? 'Opłacone ✓' : formatPLN(totals.unpaidTotal, privacyMode)}
                </strong>
              </div>
            </div>
            <span className="kpi-balance-sub">
              Każdy miesiąc rozliczany jest osobno. Skumulowane środki sprawdzisz w „Roczny” i „Majątek Netto”.
            </span>
          </div>

          <div className="kpi-grid-4">
            <div className="kpi-tile">
              <span className="kpi-tile-label">Wpływy</span>
              <strong className="kpi-tile-value text-positive">{formatPLN(totals.income, privacyMode)}</strong>
            </div>
            <div className="kpi-tile">
              <span className="kpi-tile-label">Wydatki łącznie</span>
              <strong className="kpi-tile-value text-pink">{formatPLN(totals.expenses, privacyMode)}</strong>
            </div>
            <div className="kpi-tile">
              <span className="kpi-tile-label">Oszczęd. / Inwest.</span>
              <strong className="kpi-tile-value text-savings">{formatPLN(totals.savings, privacyMode)}</strong>
            </div>
            <div className="kpi-tile">
              <span className="kpi-tile-label">Bilans przed inwest.</span>
              <strong className={`kpi-tile-value ${totals.netBeforeSavings > 0 ? 'text-positive' : totals.netBeforeSavings < 0 ? 'text-negative' : ''}`}>
                {!privacyMode && totals.netBeforeSavings > 0 ? `+${formatPLN(totals.netBeforeSavings)}` : formatPLN(totals.netBeforeSavings, privacyMode)}
              </strong>
            </div>
          </div>

          {/* 50/30/20 */}
          <div className="rule-box">
            <div className="rule-header">
              <span className="rule-title">Wskaźnik 50 / 30 / 20</span>
              <span className={`rule-status ${ruleStatusClass}`}>{ruleStatusText}</span>
            </div>
            <div className="rule-bar-track" aria-hidden="true">
              <div className="rule-seg seg-needs" style={{ width: `${Math.max(0, needsPct * scale)}%` }} />
              <div className="rule-seg seg-wants" style={{ width: `${Math.max(0, wantsPct * scale)}%` }} />
              <div className="rule-seg seg-save" style={{ width: `${Math.max(0, savePct * scale)}%` }} />
            </div>
            <div className="rule-metrics">
              <div className={`rule-metric ${hasIncome ? (needsPct <= 50 ? 'is-ok' : 'is-warning') : ''}`}>
                <span className="rule-dot dot-bills" />
                <span>Stałe: <strong>{needsPct}%</strong> <small>(cel ≤50%)</small></span>
              </div>
              <div className={`rule-metric ${hasIncome ? (wantsPct <= 30 ? 'is-ok' : 'is-warning') : ''}`}>
                <span className="rule-dot dot-other" />
                <span>Bieżące: <strong>{wantsPct}%</strong> <small>(cel ≤30%)</small></span>
              </div>
              <div className={`rule-metric ${hasIncome ? (savePct >= 20 ? 'is-ok' : 'is-warning') : ''}`}>
                <span className="rule-dot dot-savings" />
                <span>Inwest.: <strong>{savePct}%</strong> <small>(cel ≥20%)</small></span>
              </div>
            </div>
          </div>
        </article>
      </div>

      {/* Pasek Runway */}
      <div className="insights-strip">
        <article className="card insight-card">
          <div className="insight-head">
            <span className="insight-kicker">Poduszka bezpieczeństwa (Runway)</span>
            <span className="badge badge-pink">
              {runway.avgEssential > 0 ? `${runway.monthsCovered.toFixed(1).replace('.', ',')} mies.` : '—'}
            </span>
          </div>
          <div className="insight-main">
            {runway.avgEssential > 0
              ? `Twoja poduszka wystarczy na ${runway.monthsCovered.toFixed(1).replace('.', ',')} mies.`
              : 'Dodaj wydatki stałe oraz aktywa/saldo początkowe w Majątku Netto'}
          </div>
          <div className="insight-sub">
            {runway.avgEssential > 0
              ? `Aktywa i saldo początkowe: ${formatPLN(runway.buffer, privacyMode)} • Śr. wydatki stałe: ${formatPLN(runway.avgEssential, privacyMode)}/mies.`
              : `Aktualna poduszka z Majątku Netto: ${formatPLN(runway.buffer, privacyMode)}`}
          </div>
        </article>
      </div>

      {/* Mobilne zakładki 4 kategorii */}
      <div className="mobile-category-tabs" role="tablist" aria-label="Kategorie budżetu">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`mobile-cat-tab ${mobileCategory === cat ? 'active' : ''}`}
            onClick={() => onChangeMobileCategory(cat)}
            role="tab"
            aria-selected={mobileCategory === cat}
          >
            <span className="cat-tab-name">{CATEGORY_CONFIG[cat].short}</span>
            <span className="cat-tab-sum">{formatCompactPLN(totals[cat], privacyMode)}</span>
          </button>
        ))}
      </div>

      {/* 4 kolumny */}
      <div className="bento-columns-grid">
        {CATEGORIES.map((cat) => (
          <CategoryColumn
            key={cat}
            category={cat}
            items={bucket[cat] || []}
            total={totals[cat]}
            templates={templates[cat] || []}
            privacyMode={privacyMode}
            isMobileActive={mobileCategory === cat}
            onAdd={(payload) => onAddEntry({ ...payload, year, month })}
            onUpdate={onUpdateEntry}
            onDelete={onDeleteEntry}
            onToast={onToast}
          />
        ))}
      </div>
    </section>
  );
}
