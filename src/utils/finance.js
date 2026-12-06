export const CATEGORIES = ['fixed', 'bills', 'other', 'income', 'savings'];
export const PAYABLE_CATEGORIES = new Set(['fixed', 'bills']);

export const CATEGORY_CONFIG = {
  fixed: { label: 'Opłaty stałe', short: 'Stałe', hint: 'Raty, kredyt, leasing', placeholder: 'np. Rata kredytu', btnText: '+ Dodaj opłatę', dotClass: 'dot-fixed', btnClass: 'btn-fixed' },
  bills: { label: 'Rachunki', short: 'Rachunki', hint: 'Prąd, woda, internet, tel.', placeholder: 'np. Prąd / Internet', btnText: '+ Dodaj rachunek', dotClass: 'dot-bills', btnClass: 'btn-bills' },
  other: { label: 'Wydatki inne', short: 'Inne', hint: 'Zakupy, życie, rozrywka', placeholder: 'np. Zakupy #jedzenie', btnText: '+ Dodaj wydatek', dotClass: 'dot-other', btnClass: 'btn-other' },
  income: { label: 'Wpływy', short: 'Wpływy', hint: 'Wynagrodzenie, premie', placeholder: 'np. Wynagrodzenie', btnText: '+ Dodaj wpływ', dotClass: 'dot-income', btnClass: 'btn-income' },
  savings: { label: 'Inwestycje / Zaoszczędzono', short: 'Inwest.', hint: 'Instrument, konto, lokata', placeholder: 'np. ETF / Obligacje', btnText: '+ Dodaj kapitał', dotClass: 'dot-savings', btnClass: 'btn-savings' }
};

export const QUICK_TAGS = ['#jedzenie', '#auto', '#zdrowie', '#zakupy', '#rozrywka'];

export const MONTHS_PL = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'
];

export const MONTHS_SHORT_PL = [
  'Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze',
  'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru'
];

const plnFormatter = new Intl.NumberFormat('pl-PL', {
  style: 'currency',
  currency: 'PLN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const plnCompactFormatter = new Intl.NumberFormat('pl-PL', {
  maximumFractionDigits: 0
});

export function formatPLN(value, privacyMode = false) {
  if (privacyMode) return '•••• PLN';
  return plnFormatter.format(Number(value) || 0);
}

export function formatCompactPLN(value, privacyMode = false) {
  if (privacyMode) return '•••• PLN';
  return `${plnCompactFormatter.format(Math.round(Number(value) || 0))} zł`;
}

export function formatForeign(originalAmount, currency, privacyMode = false) {
  if (privacyMode) return `•••• ${currency}`;
  return `${Number(originalAmount).toLocaleString('pl-PL', { maximumFractionDigits: 2 })} ${currency}`;
}

export function getPeriodKey(year, month) {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function sumItems(items) {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

export function extractTags(name) {
  if (!name) return [];
  const matches = String(name).match(/#[\p{L}\p{N}_-]+/gu);
  if (!matches) return [];
  return Array.from(new Set(matches.map((t) => t.toLowerCase())));
}

export function evaluateAmountExpression(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  const cleaned = String(raw || '').trim().replace(/,/g, '.').replace(/\s+/g, '');
  if (!cleaned || !/^[0-9+\-*/().]+$/.test(cleaned)) return NaN;

  let pos = 0;
  function parseExpression() {
    let left = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  function parseTerm() {
    let left = parseFactor();
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/')) {
      const op = cleaned[pos++];
      const right = parseFactor();
      if (op === '/' && right === 0) return NaN;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }
  function parseFactor() {
    if (cleaned[pos] === '+') { pos++; return parseFactor(); }
    if (cleaned[pos] === '-') { pos++; return -parseFactor(); }
    if (cleaned[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (cleaned[pos] !== ')') return NaN;
      pos++;
      return val;
    }
    const start = pos;
    let dots = 0;
    while (pos < cleaned.length && ((cleaned[pos] >= '0' && cleaned[pos] <= '9') || cleaned[pos] === '.')) {
      if (cleaned[pos] === '.') dots++;
      pos++;
    }
    if (start === pos || dots > 1) return NaN;
    return parseFloat(cleaned.slice(start, pos));
  }

  const result = parseExpression();
  if (pos !== cleaned.length || !Number.isFinite(result)) return NaN;
  return Math.round(result * 100) / 100;
}

export function getMonthTotals(data, year, month) {
  const bucket = data[getPeriodKey(year, month)];
  const fixedItems = Array.isArray(bucket?.fixed) ? bucket.fixed : [];
  const billsItems = Array.isArray(bucket?.bills) ? bucket.bills : [];

  const fixed = sumItems(fixedItems);
  const bills = sumItems(billsItems);
  const other = sumItems(bucket?.other);
  const income = sumItems(bucket?.income);
  const savings = sumItems(bucket?.savings);
  const expenses = fixed + bills + other;
  const balance = income - expenses;

  const unpaidTotal =
    fixedItems.filter((i) => !i.paid).reduce((s, i) => s + (Number(i.amount) || 0), 0) +
    billsItems.filter((i) => !i.paid).reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const payableCount = fixedItems.length + billsItems.length;

  return { fixed, bills, other, expenses, income, savings, balance, unpaidTotal, payableCount };
}

export function getCumulativeBalanceUpTo(data, year, month) {
  const targetKey = getPeriodKey(year, month);
  let total = 0;
  Object.keys(data || {}).forEach((key) => {
    if (key <= targetKey) {
      const b = data[key];
      total += sumItems(b?.income) - (sumItems(b?.fixed) + sumItems(b?.bills) + sumItems(b?.other));
    }
  });
  return total;
}

export function getCumulativeSavingsUpTo(data, year, month) {
  const targetKey = getPeriodKey(year, month);
  let total = 0;
  Object.keys(data || {}).forEach((key) => {
    if (key <= targetKey) total += sumItems(data[key]?.savings);
  });
  return total;
}

export function calculateRunway(data, netWorth, year, month) {
  const cumBalance = Math.max(0, getCumulativeBalanceUpTo(data, year, month));
  const assetsTotal = sumItems(netWorth?.assets);
  const cumSavings = getCumulativeSavingsUpTo(data, year, month);
  const buffer = assetsTotal > 0 ? cumBalance + assetsTotal : cumBalance + cumSavings;

  const essentialMonths = [];
  for (let m = 0; m < 12; m++) {
    const t = getMonthTotals(data, year, m);
    if (t.fixed + t.bills > 0) essentialMonths.push(t.fixed + t.bills);
  }
  const avgEssential =
    essentialMonths.length > 0
      ? essentialMonths.reduce((a, b) => a + b, 0) / essentialMonths.length
      : 0;
  return { buffer, avgEssential, monthsCovered: avgEssential > 0 ? buffer / avgEssential : 0 };
}

export function calculateYearEndForecast(data, year, fallbackMonth) {
  const activeMonths = [];
  let lastActiveMonth = -1;
  for (let m = 0; m < 12; m++) {
    const t = getMonthTotals(data, year, m);
    if (t.income > 0 || t.expenses > 0) {
      activeMonths.push(t.balance);
      lastActiveMonth = m;
    }
  }
  const refMonth = lastActiveMonth >= 0 ? lastActiveMonth : fallbackMonth;
  const currentSaldo = getCumulativeBalanceUpTo(data, year, refMonth);
  const remainingMonths = Math.max(0, 11 - refMonth);
  const avgMonthlyNet =
    activeMonths.length > 0
      ? activeMonths.reduce((a, b) => a + b, 0) / activeMonths.length
      : 0;
  return {
    projectedDecember: currentSaldo + avgMonthlyNet * remainingMonths,
    avgMonthlyNet,
    remainingMonths,
    activeCount: activeMonths.length
  };
}

export function describeArc(cx, cy, radius, startAngle, endAngle) {
  const rad = (deg) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(rad(endAngle));
  const y1 = cy + radius * Math.sin(rad(endAngle));
  const x2 = cx + radius * Math.cos(rad(startAngle));
  const y2 = cy + radius * Math.sin(rad(startAngle));
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${x2} ${y2}`;
}

export function triggerFileDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportYearToCSV(data, year) {
  const csvEscape = (v) => {
    const str = String(v ?? '');
    return /[;"\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const lines = [['Rok', 'Miesiąc', 'Kategoria', 'Nazwa', 'Kwota (PLN)', 'Waluta źródłowa', 'Opłacone', 'Cykliczne'].join(';')];
  for (let m = 0; m < 12; m++) {
    const bucket = data[getPeriodKey(year, m)];
    if (!bucket) continue;
    CATEGORIES.forEach((cat) => {
      (bucket[cat] || []).forEach((item) => {
        const amt = (Number(item.amount) || 0).toFixed(2).replace('.', ',');
        const orig = item.currency && item.currency !== 'PLN' ? `${item.originalAmount} ${item.currency}` : 'PLN';
        const paid = PAYABLE_CATEGORIES.has(cat) ? (item.paid ? 'Tak' : 'Nie') : '-';
        lines.push([year, MONTHS_PL[m], CATEGORY_CONFIG[cat].label, item.name, amt, orig, paid, item.recurring ? 'Tak' : 'Nie'].map(csvEscape).join(';'));
      });
    });
  }
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `finova_${year}.csv`);
}

export function parseCSVText(text) {
  const cleanText = text.replace(/^\uFEFF/, '');
  const rawLines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length < 2) return { headers: [], rows: [] };
  const sample = rawLines.slice(0, 10).join('\n');
  const delim = (sample.match(/;/g) || []).length >= (sample.match(/,/g) || []).length ? ';' : ',';

  const splitLine = (line) => {
    const cells = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === delim && !inQ) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };

  const matrix = rawLines.map(splitLine).filter((r) => r.length >= 3);
  if (matrix.length < 2) return { headers: [], rows: [] };
  let headerIdx = matrix.findIndex((row) => row.some((c) => /data|date|kwota|amount|opis|tytu/i.test(c)));
  if (headerIdx < 0) headerIdx = 0;
  return { headers: matrix[headerIdx], rows: matrix.slice(headerIdx + 1).filter((r) => r.some((c) => c !== '')) };
}

export function parseBankDate(raw, fallbackYear, fallbackMonth) {
  const str = String(raw || '').trim();
  let m = str.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m) return { year: Number(m[1]), month: Math.max(0, Math.min(11, Number(m[2]) - 1)), label: str.slice(0, 10) };
  m = str.match(/(\d{1,2})[-./](\d{1,2})[-./](\d{4})/);
  if (m) return { year: Number(m[3]), month: Math.max(0, Math.min(11, Number(m[2]) - 1)), label: str.slice(0, 10) };
  return { year: fallbackYear, month: fallbackMonth, label: str || `${fallbackYear}-${fallbackMonth + 1}` };
}

export function parseBankAmount(raw) {
  const num = parseFloat(String(raw || '').replace(/PLN|EUR|USD|CHF|zł|\s/gi, '').replace(',', '.'));
  return Number.isFinite(num) ? num : NaN;
}

export function guessBankCategory(desc, amount) {
  if (amount > 0) return 'income';
  const d = desc.toLowerCase();
  if (/rata|kredyt|leasing|hipotek/.test(d)) return 'fixed';
  if (/czynsz|prąd|prad|tauron|enea|energa|pge|pgnig|gaz|woda|orange|play|plus|t-mobile|vectra|upc|internet/.test(d)) return 'bills';
  if (/ikze|ike|obligac|xtb|bossa|etf|oszczęd|oszczed/.test(d)) return 'savings';
  return 'other';
}
