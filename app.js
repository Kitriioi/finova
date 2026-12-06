(() => {
  'use strict';

  const USERS_KEY = 'pinkflow_users_v1';
  const SESSION_KEY = 'pinkflow_session_v1';
  const THEME_KEY = 'pinkflow_theme_v1';
  const PRIVACY_KEY = 'finova_privacy_v1';
  const DATA_PREFIX = 'pinkflow_data_v1_';
  const TEMPLATES_PREFIX = 'finova_templates_v1_';
  const FX_PREFIX = 'finova_fx_v1_';
  const NETWORTH_PREFIX = 'finova_networth_v1_';

  const CATEGORIES = ['fixed', 'bills', 'other', 'income', 'savings'];
  const PAYABLE_CATEGORIES = new Set(['fixed', 'bills']);
  const DEFAULT_FX = { PLN: 1, EUR: 4.30, USD: 4.00, CHF: 4.55 };

  const CATEGORY_LABELS = {
    fixed: 'Opłaty stałe',
    bills: 'Rachunki',
    other: 'Wydatki inne',
    income: 'Wpływy',
    savings: 'Inwestycje / Zaoszcz.'
  };

  const MONTHS_PL = [
    'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
    'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'
  ];

  const MONTHS_SHORT_PL = [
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

  const now = new Date();
  let toastTimer = null;

  const state = {
    theme: 'dark',
    privacyMode: false,
    user: null,
    view: 'monthly', // 'monthly' | 'annual' | 'networth'
    mobileCategory: 'fixed',
    year: now.getFullYear(),
    month: now.getMonth(),
    editing: null,
    data: {},
    templates: {},
    fxRates: { ...DEFAULT_FX },
    netWorth: { assets: [], liabilities: [], history: {} },
    bankImport: { headers: [], rows: [], parsed: [] }
  };

  // DOM
  const authScreen = document.getElementById('auth-screen');
  const appShell = document.getElementById('app-shell');
  const authTabs = document.querySelectorAll('.auth-tab');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const authError = document.getElementById('auth-error');
  const logoutBtn = document.getElementById('logout-btn');
  const userGreeting = document.getElementById('user-greeting');
  const themeToggleBtns = document.querySelectorAll('.theme-toggle-btn');
  const privacyToggleBtn = document.getElementById('privacy-toggle-btn');

  const monthSelect = document.getElementById('month-select');
  const yearSelect = document.getElementById('year-select');
  const monthSelectorGroup = document.getElementById('month-selector-group');
  const viewTabs = document.querySelectorAll('.view-tab');
  const mobileCatTabs = document.querySelectorAll('.mobile-cat-tab');
  const monthlyView = document.getElementById('monthly-view');
  const annualView = document.getElementById('annual-view');
  const networthView = document.getElementById('networth-view');
  const tooltipEl = document.getElementById('chart-tooltip');
  const toastEl = document.getElementById('toast');

  // Search Modal
  const searchOpenBtn = document.getElementById('search-open-btn');
  const searchCloseBtn = document.getElementById('search-close-btn');
  const searchModal = document.getElementById('search-modal');
  const globalSearchInput = document.getElementById('global-search-input');
  const searchScopeSelect = document.getElementById('search-scope-select');
  const searchSummaryEl = document.getElementById('search-summary');
  const searchResultsList = document.getElementById('search-results-list');

  // FX Modal
  const fxOpenBtn = document.getElementById('fx-open-btn');
  const fxCloseBtn = document.getElementById('fx-close-btn');
  const fxModal = document.getElementById('fx-modal');
  const fxForm = document.getElementById('fx-form');
  const fxEurInput = document.getElementById('fx-eur');
  const fxUsdInput = document.getElementById('fx-usd');
  const fxChfInput = document.getElementById('fx-chf');
  const fxFetchNbpBtn = document.getElementById('fx-fetch-nbp-btn');

  // Bank CSV Modal
  const bankImportOpenBtn = document.getElementById('bank-import-open-btn');
  const bankCloseBtn = document.getElementById('bank-close-btn');
  const bankModal = document.getElementById('bank-modal');
  const bankCsvFileInput = document.getElementById('bank-csv-file');
  const bankFileNameEl = document.getElementById('bank-file-name');
  const bankMapperEl = document.getElementById('bank-mapper');
  const bankColDate = document.getElementById('bank-col-date');
  const bankColDesc = document.getElementById('bank-col-desc');
  const bankColAmount = document.getElementById('bank-col-amount');
  const bankSelectAll = document.getElementById('bank-select-all');
  const bankPreviewBody = document.getElementById('bank-preview-body');
  const bankSelectedCount = document.getElementById('bank-selected-count');
  const bankConfirmImportBtn = document.getElementById('bank-confirm-import-btn');

  // Export / Backup
  const exportCsvBtn = document.getElementById('export-csv-btn');
  const exportJsonBtn = document.getElementById('export-json-btn');
  const importJsonInput = document.getElementById('import-json-input');

  // Net Worth
  const nwSnapshotBtn = document.getElementById('nw-snapshot-btn');

  // =========================================
  // NARZĘDZIA POMOCNICZE, WALUTY I KALKULATOR
  // =========================================
  function formatPLN(value, ignorePrivacy = false) {
    if (state.privacyMode && !ignorePrivacy) return '•••• PLN';
    return plnFormatter.format(Number(value) || 0);
  }

  function formatCompactPLN(value, ignorePrivacy = false) {
    if (state.privacyMode && !ignorePrivacy) return '•••• PLN';
    return `${plnCompactFormatter.format(Math.round(Number(value) || 0))} zł`;
  }

  function formatForeign(originalAmount, currency) {
    if (state.privacyMode) return `•••• ${currency}`;
    return `${Number(originalAmount).toLocaleString('pl-PL', { maximumFractionDigits: 2 })} ${currency}`;
  }

  function convertToPLN(amount, currency = 'PLN') {
    const rate = Number(state.fxRates[currency]) || 1;
    return Math.round(amount * rate * 100) / 100;
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function generateId(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function getPeriodKey(year, month) {
    return `${year}-${String(month + 1).padStart(2, '0')}`;
  }

  function getCSSVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3400);
  }

  function extractTags(name) {
    if (!name) return [];
    const matches = String(name).match(/#[\p{L}\p{N}_-]+/gu);
    if (!matches) return [];
    return Array.from(new Set(matches.map((t) => t.toLowerCase())));
  }

  function renderNameWithTags(name) {
    const escaped = escapeHTML(name);
    return escaped.replace(/(#[\p{L}\p{N}_-]+)/gu, '<span class="entry-tag-pill">$1</span>');
  }

  // Bezpieczny parser wyrażeń arytmetycznych bez eval()
  function evaluateAmountExpression(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
    const cleaned = String(raw || '').trim().replace(/,/g, '.').replace(/\s+/g, '');
    if (!cleaned) return NaN;
    if (!/^[0-9+\-*/().]+$/.test(cleaned)) return NaN;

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

  async function hashPassword(password) {
    const salted = `pinkflow_salt_v1::${password}`;
    if (window.crypto && window.crypto.subtle) {
      const encoded = new TextEncoder().encode(salted);
      const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    let hash = 5381;
    for (let i = 0; i < salted.length; i++) {
      hash = ((hash << 5) + hash) ^ salted.charCodeAt(i);
    }
    return `fb_${(hash >>> 0).toString(16)}`;
  }

  // =========================================
  // MOTYW I TRYB DYSKRETNY
  // =========================================
  function loadTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    state.theme = saved === 'light' ? 'light' : 'dark';
    applyTheme();
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const labelText = state.theme === 'dark' ? 'Tryb jasny' : 'Tryb ciemny';
    document.querySelectorAll('.theme-label').forEach((el) => {
      el.textContent = labelText;
    });
    if (state.user) render();
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, state.theme);
    applyTheme();
  }

  function loadPrivacyMode() {
    state.privacyMode = localStorage.getItem(PRIVACY_KEY) === '1';
    applyPrivacyUI();
  }

  function applyPrivacyUI() {
    if (!privacyToggleBtn) return;
    privacyToggleBtn.classList.toggle('is-private', state.privacyMode);
    privacyToggleBtn.setAttribute('aria-pressed', String(state.privacyMode));
    privacyToggleBtn.title = state.privacyMode
      ? 'Wyłącz tryb dyskretny (pokaż kwoty)'
      : 'Tryb dyskretny (ukryj kwoty)';
  }

  function togglePrivacyMode() {
    state.privacyMode = !state.privacyMode;
    localStorage.setItem(PRIVACY_KEY, state.privacyMode ? '1' : '0');
    applyPrivacyUI();
    render();
    if (!searchModal.hidden) renderSearchResults();
  }

  // =========================================
  // AUTORYZACJA I IZOLACJA DANYCH UŻYTKOWNIKÓW
  // =========================================
  function getUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getUserDataKey(id) { return `${DATA_PREFIX}${id}`; }
  function getUserTemplatesKey(id) { return `${TEMPLATES_PREFIX}${id}`; }
  function getUserFxKey(id) { return `${FX_PREFIX}${id}`; }
  function getUserNetWorthKey(id) { return `${NETWORTH_PREFIX}${id}`; }

  function emptyTemplates() {
    return { fixed: [], bills: [], other: [], income: [], savings: [] };
  }

  function emptyNetWorth() {
    return { assets: [], liabilities: [], history: {} };
  }

  function loadCurrentUserData() {
    if (!state.user) {
      state.data = {};
      state.templates = emptyTemplates();
      state.fxRates = { ...DEFAULT_FX };
      state.netWorth = emptyNetWorth();
      return;
    }

    try {
      const raw = localStorage.getItem(getUserDataKey(state.user.id));
      const parsed = raw ? JSON.parse(raw) : {};
      state.data = parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      state.data = {};
    }

    try {
      const rawT = localStorage.getItem(getUserTemplatesKey(state.user.id));
      const parsedT = rawT ? JSON.parse(rawT) : null;
      state.templates = emptyTemplates();
      if (parsedT && typeof parsedT === 'object') {
        CATEGORIES.forEach((cat) => {
          if (Array.isArray(parsedT[cat])) state.templates[cat] = parsedT[cat];
        });
      }
    } catch {
      state.templates = emptyTemplates();
    }

    try {
      const rawFx = localStorage.getItem(getUserFxKey(state.user.id));
      const parsedFx = rawFx ? JSON.parse(rawFx) : null;
      state.fxRates = { ...DEFAULT_FX, ...(parsedFx || {}), PLN: 1 };
    } catch {
      state.fxRates = { ...DEFAULT_FX };
    }

    try {
      const rawNw = localStorage.getItem(getUserNetWorthKey(state.user.id));
      const parsedNw = rawNw ? JSON.parse(rawNw) : null;
      state.netWorth = {
        assets: Array.isArray(parsedNw?.assets) ? parsedNw.assets : [],
        liabilities: Array.isArray(parsedNw?.liabilities) ? parsedNw.liabilities : [],
        history: parsedNw?.history && typeof parsedNw.history === 'object' ? parsedNw.history : {}
      };
    } catch {
      state.netWorth = emptyNetWorth();
    }

    syncTemplatesFromData();
  }

  function saveCurrentUserData() {
    if (!state.user) return;
    localStorage.setItem(getUserDataKey(state.user.id), JSON.stringify(state.data));
  }

  function saveCurrentUserTemplates() {
    if (!state.user) return;
    localStorage.setItem(getUserTemplatesKey(state.user.id), JSON.stringify(state.templates));
  }

  function saveCurrentUserFx() {
    if (!state.user) return;
    localStorage.setItem(getUserFxKey(state.user.id), JSON.stringify(state.fxRates));
  }

  function saveCurrentUserNetWorth() {
    if (!state.user) return;
    localStorage.setItem(getUserNetWorthKey(state.user.id), JSON.stringify(state.netWorth));
  }

  function upsertTemplate(category, name, amount) {
    if (!CATEGORIES.includes(category) || !name) return;
    const list = state.templates[category] || [];
    const normalized = name.trim().toLowerCase();
    const existingIdx = list.findIndex((t) => t.name.trim().toLowerCase() === normalized);
    const entry = { name: name.trim(), amount: Math.round(Number(amount) * 100) / 100 };

    if (existingIdx >= 0) list.splice(existingIdx, 1);
    list.unshift(entry);
    state.templates[category] = list.slice(0, 50);
  }

  function syncTemplatesFromData() {
    let changed = false;
    Object.values(state.data).forEach((bucket) => {
      if (!bucket || typeof bucket !== 'object') return;
      CATEGORIES.forEach((cat) => {
        const items = Array.isArray(bucket[cat]) ? bucket[cat] : [];
        items.forEach((item) => {
          if (!item?.name) return;
          const exists = state.templates[cat].some(
            (t) => t.name.trim().toLowerCase() === item.name.trim().toLowerCase()
          );
          if (!exists) {
            state.templates[cat].push({ name: item.name.trim(), amount: Number(item.amount) || 0 });
            changed = true;
          }
        });
      });
    });
    if (changed) saveCurrentUserTemplates();
  }

  function showAuthError(msg) {
    authError.textContent = msg;
    authError.hidden = false;
  }

  function clearAuthError() {
    authError.textContent = '';
    authError.hidden = true;
  }

  function switchAuthMode(mode) {
    clearAuthError();
    authTabs.forEach((tab) => {
      const active = tab.dataset.authMode === mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    loginForm.hidden = mode !== 'login';
    registerForm.hidden = mode !== 'register';
  }

  function enterApp(user) {
    state.user = { id: user.id, email: user.email, name: user.name || '' };
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id }));
    loadCurrentUserData();

    const displayName = state.user.name ? state.user.name : state.user.email;
    userGreeting.textContent = `Cześć, ${displayName}`;

    authScreen.hidden = true;
    appShell.hidden = false;

    state.editing = null;
    populateSelectors();
    switchMobileCategory('fixed');
    switchView('monthly');
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    state.user = null;
    state.data = {};
    state.templates = emptyTemplates();
    state.fxRates = { ...DEFAULT_FX };
    state.netWorth = emptyNetWorth();
    state.editing = null;
    hideTooltip();
    closeSearchModal();
    closeFxModal();
    closeBankModal();

    loginForm.reset();
    registerForm.reset();
    switchAuthMode('login');

    appShell.hidden = true;
    authScreen.hidden = false;
  }

  function restoreSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return false;
      const { userId } = JSON.parse(raw);
      const user = getUsers().find((u) => u.id === userId);
      if (!user) {
        localStorage.removeItem(SESSION_KEY);
        return false;
      }
      enterApp(user);
      return true;
    } catch {
      return false;
    }
  }

  // =========================================
  // OBLICZENIA FINANSOWE, RUNWAY, PROGNOZA, YoY
  // =========================================
  function ensureMonthBucket(year, month) {
    const key = getPeriodKey(year, month);
    if (!state.data[key]) {
      state.data[key] = { fixed: [], bills: [], other: [], income: [], savings: [] };
    } else {
      CATEGORIES.forEach((cat) => {
        if (!Array.isArray(state.data[key][cat])) state.data[key][cat] = [];
      });
    }
    return state.data[key];
  }

  function sumItems(items) {
    if (!Array.isArray(items)) return 0;
    return items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }

  function getMonthTotals(year, month) {
    const bucket = state.data[getPeriodKey(year, month)];
    const fixedItems = Array.isArray(bucket?.fixed) ? bucket.fixed : [];
    const billsItems = Array.isArray(bucket?.bills) ? bucket.bills : [];

    const fixed = sumItems(fixedItems);
    const bills = sumItems(billsItems);
    const other = sumItems(bucket?.other);
    const income = sumItems(bucket?.income);
    const savings = sumItems(bucket?.savings);
    const expenses = fixed + bills + other;
    const balance = income - expenses;

    const unpaidFixed = fixedItems.filter((i) => !i.paid).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const unpaidBills = billsItems.filter((i) => !i.paid).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const unpaidTotal = unpaidFixed + unpaidBills;
    const payableCount = fixedItems.length + billsItems.length;

    return { fixed, bills, other, expenses, income, savings, balance, unpaidTotal, payableCount };
  }

  function getCumulativeBalanceUpTo(year, month) {
    const targetKey = getPeriodKey(year, month);
    let total = 0;
    Object.keys(state.data).forEach((key) => {
      if (key <= targetKey) {
        const bucket = state.data[key];
        const inc = sumItems(bucket?.income);
        const exp =
          sumItems(bucket?.fixed) +
          sumItems(bucket?.bills) +
          sumItems(bucket?.other);
        total += inc - exp;
      }
    });
    return total;
  }

  function getCumulativeSavingsUpTo(year, month) {
    const targetKey = getPeriodKey(year, month);
    let total = 0;
    Object.keys(state.data).forEach((key) => {
      if (key <= targetKey) {
        total += sumItems(state.data[key]?.savings);
      }
    });
    return total;
  }

  function calculateRunway(year, month) {
    const cumBalance = Math.max(0, getCumulativeBalanceUpTo(year, month));
    const assetsTotal = sumItems(state.netWorth.assets);
    const cumSavings = getCumulativeSavingsUpTo(year, month);
    // Poduszka: saldo dodatnie + aktywa (lub skumulowane oszczędności, jeśli brak aktywów w Majątku Netto)
    const buffer = assetsTotal > 0 ? cumBalance + assetsTotal : cumBalance + cumSavings;

    // Średnie miesięczne wydatki stałe + rachunki z aktywnych miesięcy w roku
    const essentialMonths = [];
    for (let m = 0; m < 12; m++) {
      const t = getMonthTotals(year, m);
      if (t.fixed + t.bills > 0) essentialMonths.push(t.fixed + t.bills);
    }

    const avgEssential =
      essentialMonths.length > 0
        ? essentialMonths.reduce((a, b) => a + b, 0) / essentialMonths.length
        : 0;

    const monthsCovered = avgEssential > 0 ? buffer / avgEssential : 0;
    return { buffer, avgEssential, monthsCovered };
  }

  function calculateYearEndForecast(year) {
    const activeMonths = [];
    let lastActiveMonth = -1;

    for (let m = 0; m < 12; m++) {
      const t = getMonthTotals(year, m);
      if (t.income > 0 || t.expenses > 0) {
        activeMonths.push(t.balance);
        lastActiveMonth = m;
      }
    }

    const refMonth = lastActiveMonth >= 0 ? lastActiveMonth : state.month;
    const currentSaldo = getCumulativeBalanceUpTo(year, refMonth);
    const remainingMonths = Math.max(0, 11 - refMonth);
    const avgMonthlyNet =
      activeMonths.length > 0
        ? activeMonths.reduce((a, b) => a + b, 0) / activeMonths.length
        : 0;

    const projectedDecember = currentSaldo + avgMonthlyNet * remainingMonths;
    return {
      projectedDecember,
      avgMonthlyNet,
      remainingMonths,
      activeCount: activeMonths.length
    };
  }

  // =========================================
  // KURSY WALUT (MODAL + NBP API)
  // =========================================
  function openFxModal() {
    fxEurInput.value = state.fxRates.EUR;
    fxUsdInput.value = state.fxRates.USD;
    fxChfInput.value = state.fxRates.CHF;
    fxModal.hidden = false;
  }

  function closeFxModal() {
    fxModal.hidden = true;
  }

  function recalculateForeignEntries() {
    Object.values(state.data).forEach((bucket) => {
      if (!bucket || typeof bucket !== 'object') return;
      CATEGORIES.forEach((cat) => {
        const items = Array.isArray(bucket[cat]) ? bucket[cat] : [];
        items.forEach((item) => {
          if (item.currency && item.currency !== 'PLN' && item.originalAmount > 0) {
            item.amount = convertToPLN(item.originalAmount, item.currency);
          }
        });
      });
    });

    ['assets', 'liabilities'].forEach((type) => {
      (state.netWorth[type] || []).forEach((item) => {
        if (item.currency && item.currency !== 'PLN' && item.originalAmount > 0) {
          item.amount = convertToPLN(item.originalAmount, item.currency);
        }
      });
    });

    saveCurrentUserData();
    saveCurrentUserNetWorth();
  }

  async function fetchNbpRates() {
    fxFetchNbpBtn.disabled = true;
    fxFetchNbpBtn.textContent = 'Pobieranie...';
    try {
      const resp = await fetch('https://api.nbp.pl/api/exchangerates/tables/A/?format=json');
      if (!resp.ok) throw new Error('HTTP error');
      const json = await resp.json();
      const rates = json?.[0]?.rates || [];
      const findRate = (code) => rates.find((r) => r.code === code)?.mid;
      const eur = findRate('EUR');
      const usd = findRate('USD');
      const chf = findRate('CHF');
      if (eur) fxEurInput.value = Number(eur).toFixed(4);
      if (usd) fxUsdInput.value = Number(usd).toFixed(4);
      if (chf) fxChfInput.value = Number(chf).toFixed(4);
      showToast('Pobrano aktualne kursy średnie NBP.');
    } catch {
      showToast('Nie udało się pobrać kursów NBP. Możesz wpisać własne kursy ręcznie.');
    } finally {
      fxFetchNbpBtn.disabled = false;
      fxFetchNbpBtn.textContent = 'Pobierz kursy NBP';
    }
  }

  // =========================================
  // EKSPORT CSV I BACKUP JSON
  // =========================================
  function triggerFileDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function csvEscape(val) {
    const str = String(val ?? '');
    if (/[;"\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  }

  function exportYearToCSV() {
    const year = state.year;
    const lines = [];
    lines.push(['Rok', 'Miesiąc', 'Kategoria', 'Nazwa', 'Kwota (PLN)', 'Waluta źródłowa', 'Opłacone', 'Cykliczne'].join(';'));

    for (let m = 0; m < 12; m++) {
      const bucket = state.data[getPeriodKey(year, m)];
      if (!bucket) continue;
      CATEGORIES.forEach((cat) => {
        const items = Array.isArray(bucket[cat]) ? bucket[cat] : [];
        items.forEach((item) => {
          const amountStr = (Number(item.amount) || 0).toFixed(2).replace('.', ',');
          const origStr = item.currency && item.currency !== 'PLN' ? `${item.originalAmount} ${item.currency}` : 'PLN';
          const paidStr = PAYABLE_CATEGORIES.has(cat) ? (item.paid ? 'Tak' : 'Nie') : '-';
          const recStr = item.recurring ? 'Tak' : 'Nie';
          lines.push(
            [year, MONTHS_PL[m], CATEGORY_LABELS[cat], item.name, amountStr, origStr, paidStr, recStr]
              .map(csvEscape)
              .join(';')
          );
        });
      });
    }

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    triggerFileDownload(blob, `finova_${year}.csv`);
    showToast(`Wyeksportowano dane za ${year} rok do pliku CSV.`);
  }

  function exportBackupJSON() {
    const payload = {
      app: 'Finova',
      version: 2,
      exportedAt: new Date().toISOString(),
      user: { name: state.user?.name || '', email: state.user?.email || '' },
      data: state.data,
      templates: state.templates,
      fxRates: state.fxRates,
      netWorth: state.netWorth
    };
    const dateStamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerFileDownload(blob, `finova_backup_${dateStamp}.json`);
    showToast('Pobrano pełną kopię zapasową (JSON).');
  }

  function importBackupJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
          showToast('Nieprawidłowy format pliku kopii zapasowej.');
          return;
        }
        state.data = parsed.data;
        state.templates = emptyTemplates();
        if (parsed.templates && typeof parsed.templates === 'object') {
          CATEGORIES.forEach((cat) => {
            if (Array.isArray(parsed.templates[cat])) state.templates[cat] = parsed.templates[cat];
          });
        }
        if (parsed.fxRates && typeof parsed.fxRates === 'object') {
          state.fxRates = { ...DEFAULT_FX, ...parsed.fxRates, PLN: 1 };
        }
        if (parsed.netWorth && typeof parsed.netWorth === 'object') {
          state.netWorth = {
            assets: Array.isArray(parsed.netWorth.assets) ? parsed.netWorth.assets : [],
            liabilities: Array.isArray(parsed.netWorth.liabilities) ? parsed.netWorth.liabilities : [],
            history: parsed.netWorth.history && typeof parsed.netWorth.history === 'object' ? parsed.netWorth.history : {}
          };
        }
        syncTemplatesFromData();
        saveCurrentUserData();
        saveCurrentUserTemplates();
        saveCurrentUserFx();
        saveCurrentUserNetWorth();
        populateSelectors();
        render();
        showToast('Kopia zapasowa została pomyślnie wgrana.');
      } catch {
        showToast('Błąd odczytu pliku JSON.');
      } finally {
        importJsonInput.value = '';
      }
    };
    reader.readAsText(file);
  }

  // =========================================
  // IMPORT Z WYCIĄGU BANKOWEGO (CSV)
  // =========================================
  function openBankModal() {
    bankModal.hidden = false;
  }

  function closeBankModal() {
    bankModal.hidden = true;
  }

  function parseCSVText(text) {
    const cleanText = text.replace(/^\uFEFF/, '');
    const rawLines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (rawLines.length < 2) return { headers: [], rows: [] };

    // Wykryj separator (; lub ,)
    const sample = rawLines.slice(0, 10).join('\n');
    const semiCount = (sample.match(/;/g) || []).length;
    const commaCount = (sample.match(/,/g) || []).length;
    const delim = semiCount >= commaCount ? ';' : ',';

    function splitLine(line) {
      const cells = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
          else inQuotes = !inQuotes;
        } else if (ch === delim && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    }

    const matrix = rawLines.map(splitLine).filter((r) => r.length >= 3);
    if (matrix.length < 2) return { headers: [], rows: [] };

    // Znajdź wiersz nagłówków (pierwszy wiersz zawierający słowa typu data/opis/kwota lub pierwszy o największej liczbie kolumn)
    let headerIdx = matrix.findIndex((row) =>
      row.some((c) => /data|date|kwota|amount|opis|tytu/i.test(c))
    );
    if (headerIdx < 0) headerIdx = 0;

    return {
      headers: matrix[headerIdx],
      rows: matrix.slice(headerIdx + 1).filter((r) => r.some((c) => c !== ''))
    };
  }

  function parseBankDate(raw) {
    const str = String(raw || '').trim();
    // YYYY-MM-DD
    let m = str.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
    if (m) return { year: Number(m[1]), month: Number(m[2]) - 1, label: str.slice(0, 10) };
    // DD.MM.YYYY lub DD-MM-YYYY
    m = str.match(/(\d{1,2})[-./](\d{1,2})[-./](\d{4})/);
    if (m) return { year: Number(m[3]), month: Number(m[2]) - 1, label: str.slice(0, 10) };
    return { year: state.year, month: state.month, label: str || `${state.year}-${state.month + 1}` };
  }

  function parseBankAmount(raw) {
    const cleaned = String(raw || '')
      .replace(/PLN|EUR|USD|CHF|zł|\s/gi, '')
      .replace(',', '.');
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function guessBankCategory(desc, amount) {
    if (amount > 0) return 'income';
    const d = desc.toLowerCase();
    if (/rata|kredyt|leasing|hipotek/.test(d)) return 'fixed';
    if (/czynsz|prąd|prad|tauron|enea|energa|pge|pgnig|gaz|woda|orange|play|plus|t-mobile|vectra|upc|internet/.test(d)) {
      return 'bills';
    }
    if (/ikze|ike|obligac|xtb|bossa|etf|oszczęd|oszczed/.test(d)) return 'savings';
    return 'other';
  }

  function handleBankCsvUpload(file) {
    if (!file) return;
    bankFileNameEl.textContent = file.name;
    const reader = new FileReader();
    reader.onload = () => {
      const { headers, rows } = parseCSVText(String(reader.result || ''));
      if (headers.length === 0 || rows.length === 0) {
        showToast('Nie udało się odczytać transakcji z pliku CSV.');
        bankMapperEl.hidden = true;
        return;
      }

      state.bankImport.headers = headers;
      state.bankImport.rows = rows;

      const optionsHtml = headers
        .map((h, i) => `<option value="${i}">${escapeHTML(h || `Kolumna ${i + 1}`)}</option>`)
        .join('');
      bankColDate.innerHTML = optionsHtml;
      bankColDesc.innerHTML = optionsHtml;
      bankColAmount.innerHTML = optionsHtml;

      const dateIdx = headers.findIndex((h) => /data|date/i.test(h));
      const descIdx = headers.findIndex((h) => /opis|tytu|odbiorc|kontrahent|description|merchant/i.test(h));
      const amountIdx = headers.findIndex((h) => /kwota|amount|warto/i.test(h));

      bankColDate.value = String(dateIdx >= 0 ? dateIdx : 0);
      bankColDesc.value = String(descIdx >= 0 ? descIdx : Math.min(1, headers.length - 1));
      bankColAmount.value = String(amountIdx >= 0 ? amountIdx : Math.min(2, headers.length - 1));

      bankMapperEl.hidden = false;
      buildBankPreview();
    };
    reader.readAsText(file, 'UTF-8');
  }

  function buildBankPreview() {
    const dIdx = Number(bankColDate.value);
    const descIdx = Number(bankColDesc.value);
    const amtIdx = Number(bankColAmount.value);

    const parsed = [];
    state.bankImport.rows.forEach((row, i) => {
      const rawAmt = parseBankAmount(row[amtIdx]);
      const desc = (row[descIdx] || '').trim();
      if (!desc || Number.isNaN(rawAmt) || rawAmt === 0) return;

      const dateInfo = parseBankDate(row[dIdx]);
      parsed.push({
        idx: i,
        selected: true,
        year: dateInfo.year,
        month: Math.max(0, Math.min(11, dateInfo.month)),
        dateLabel: dateInfo.label,
        desc: desc.slice(0, 60),
        rawAmount: rawAmt,
        absAmount: Math.round(Math.abs(rawAmt) * 100) / 100,
        category: guessBankCategory(desc, rawAmt)
      });
    });

    state.bankImport.parsed = parsed;
    renderBankPreviewTable();
  }

  function renderBankPreviewTable() {
    const items = state.bankImport.parsed;
    if (items.length === 0) {
      bankPreviewBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">Brak poprawnych wierszy dla wybranych kolumn.</td></tr>`;
      bankSelectedCount.textContent = 'Zaznaczono: 0';
      return;
    }

    bankPreviewBody.innerHTML = items
      .map(
        (item, i) => `
          <tr>
            <td><input type="checkbox" class="bank-row-check" data-i="${i}" ${item.selected ? 'checked' : ''} /></td>
            <td>${escapeHTML(item.dateLabel)}</td>
            <td>${escapeHTML(item.desc)}</td>
            <td class="num-col ${item.rawAmount > 0 ? 'balance-positive' : 'balance-negative'}">${formatPLN(item.rawAmount, true)}</td>
            <td>
              <select class="bank-cat-select" data-i="${i}">
                ${CATEGORIES.map((c) => `<option value="${c}" ${item.category === c ? 'selected' : ''}>${CATEGORY_LABELS[c]}</option>`).join('')}
              </select>
            </td>
          </tr>
        `
      )
      .join('');

    const updateCount = () => {
      const count = items.filter((x) => x.selected).length;
      bankSelectedCount.textContent = `Zaznaczono: ${count} z ${items.length}`;
    };
    updateCount();

    bankPreviewBody.querySelectorAll('.bank-row-check').forEach((cb) => {
      cb.addEventListener('change', () => {
        items[Number(cb.dataset.i)].selected = cb.checked;
        updateCount();
      });
    });

    bankPreviewBody.querySelectorAll('.bank-cat-select').forEach((sel) => {
      sel.addEventListener('change', () => {
        items[Number(sel.dataset.i)].category = sel.value;
      });
    });
  }

  function confirmBankImport() {
    const toImport = state.bankImport.parsed.filter((x) => x.selected);
    if (toImport.length === 0) {
      showToast('Zaznacz przynajmniej jedną transakcję do importu.');
      return;
    }

    toImport.forEach((row) => {
      const bucket = ensureMonthBucket(row.year, row.month);
      bucket[row.category].unshift({
        id: generateId('bnk'),
        name: row.desc,
        amount: row.absAmount,
        currency: 'PLN',
        recurring: false,
        paid: PAYABLE_CATEGORIES.has(row.category)
      });
      upsertTemplate(row.category, row.desc, row.absAmount);
    });

    saveCurrentUserData();
    saveCurrentUserTemplates();
    populateSelectors();
    closeBankModal();
    render();
    showToast(`Zaimportowano ${toImport.length} transakcji z wyciągu bankowego.`);
  }

  // =========================================
  // WYSZUKIWARKA GLOBALNA
  // =========================================
  function openSearchModal() {
    searchModal.hidden = false;
    globalSearchInput.focus();
    renderSearchResults();
  }

  function closeSearchModal() {
    searchModal.hidden = true;
  }

  function renderSearchResults() {
    const query = globalSearchInput.value.trim().toLowerCase();
    const scope = searchScopeSelect.value;

    if (!query) {
      searchSummaryEl.hidden = true;
      searchResultsList.innerHTML = `<li class="entry-empty">Wpisz nazwę lub tag (np. mechanik, #jedzenie, rata), aby przeszukać historię.</li>`;
      return;
    }

    const matches = [];
    Object.keys(state.data)
      .sort()
      .reverse()
      .forEach((periodKey) => {
        const [yStr, mStr] = periodKey.split('-');
        const y = Number(yStr);
        const m = Number(mStr) - 1;
        if (Number.isNaN(y) || Number.isNaN(m)) return;
        if (scope === 'year' && y !== state.year) return;

        const bucket = state.data[periodKey];
        CATEGORIES.forEach((cat) => {
          const items = Array.isArray(bucket?.[cat]) ? bucket[cat] : [];
          items.forEach((item) => {
            if (item?.name && item.name.toLowerCase().includes(query)) {
              matches.push({
                year: y,
                month: m,
                category: cat,
                name: item.name,
                amount: Number(item.amount) || 0
              });
            }
          });
        });
      });

    if (matches.length === 0) {
      searchSummaryEl.hidden = true;
      searchResultsList.innerHTML = `<li class="entry-empty">Brak wyników dla „${escapeHTML(globalSearchInput.value.trim())}”.</li>`;
      return;
    }

    const totalSum = matches.reduce((s, r) => s + r.amount, 0);
    const scopeLabel = scope === 'year' ? `w roku ${state.year}` : 'we wszystkich latach';

    searchSummaryEl.hidden = false;
    searchSummaryEl.innerHTML = `
      <span>Znaleziono <strong>${matches.length}</strong> ${matches.length === 1 ? 'wpis' : 'wpisów'} (${scopeLabel})</span>
      <span>Łącznie: <strong>${formatPLN(totalSum)}</strong></span>
    `;

    searchResultsList.innerHTML = matches
      .map(
        (m, idx) => `
          <li class="search-result-item" data-idx="${idx}">
            <div class="search-result-left">
              <span class="search-result-name">${renderNameWithTags(m.name)}</span>
              <span class="search-result-meta">${MONTHS_PL[m.month]} ${m.year} • ${CATEGORY_LABELS[m.category]}</span>
            </div>
            <span class="search-result-amount">${formatPLN(m.amount)}</span>
          </li>
        `
      )
      .join('');

    searchResultsList.querySelectorAll('.search-result-item').forEach((el) => {
      el.addEventListener('click', () => {
        const hit = matches[Number(el.dataset.idx)];
        if (!hit) return;
        state.year = hit.year;
        state.month = hit.month;
        populateSelectors();
        switchMobileCategory(hit.category);
        closeSearchModal();
        switchView('monthly');
      });
    });
  }

  // =========================================
  // SELEKTORY I ZDARZENIA
  // =========================================
  function populateSelectors() {
    monthSelect.innerHTML = MONTHS_PL.map(
      (name, idx) => `<option value="${idx}">${name}</option>`
    ).join('');
    monthSelect.value = String(state.month);

    const baseYear = now.getFullYear();
    const yearSet = new Set();
    for (let y = baseYear - 3; y <= baseYear + 2; y++) yearSet.add(y);
    Object.keys(state.data).forEach((key) => {
      const y = Number(key.split('-')[0]);
      if (!Number.isNaN(y)) yearSet.add(y);
    });

    const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
    yearSelect.innerHTML = sortedYears
      .map((y) => `<option value="${y}">${y}</option>`)
      .join('');
    yearSelect.value = String(state.year);
  }

  function switchView(view) {
    state.view = view;
    state.editing = null;
    hideTooltip();

    viewTabs.forEach((tab) => {
      const active = tab.dataset.view === view;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    monthlyView.hidden = view !== 'monthly';
    annualView.hidden = view !== 'annual';
    networthView.hidden = view !== 'networth';

    const disableMonth = view === 'annual';
    monthSelectorGroup.classList.toggle('is-disabled', disableMonth);
    monthSelect.disabled = disableMonth;

    render();
  }

  function switchMobileCategory(cat) {
    state.mobileCategory = cat;
    mobileCatTabs.forEach((tab) => {
      const active = tab.dataset.mobileCat === cat;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('#monthly-view .column-card').forEach((card) => {
      card.classList.toggle('is-mobile-active', card.dataset.category === cat);
    });
  }

  function bindEvents() {
    themeToggleBtns.forEach((btn) => btn.addEventListener('click', toggleTheme));
    privacyToggleBtn.addEventListener('click', togglePrivacyMode);

    // Kursy walut
    fxOpenBtn.addEventListener('click', openFxModal);
    fxCloseBtn.addEventListener('click', closeFxModal);
    fxModal.addEventListener('click', (e) => { if (e.target === fxModal) closeFxModal(); });
    fxFetchNbpBtn.addEventListener('click', fetchNbpRates);
    fxForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const eur = parseFloat(fxEurInput.value);
      const usd = parseFloat(fxUsdInput.value);
      const chf = parseFloat(fxChfInput.value);
      if (eur > 0 && usd > 0 && chf > 0) {
        state.fxRates = { PLN: 1, EUR: eur, USD: usd, CHF: chf };
        saveCurrentUserFx();
        recalculateForeignEntries();
        closeFxModal();
        render();
        showToast('Zapisano kursy walut i przeliczono wpisy.');
      }
    });

    // Import z banku CSV
    bankImportOpenBtn.addEventListener('click', openBankModal);
    bankCloseBtn.addEventListener('click', closeBankModal);
    bankModal.addEventListener('click', (e) => { if (e.target === bankModal) closeBankModal(); });
    bankCsvFileInput.addEventListener('change', (e) => handleBankCsvUpload(e.target.files?.[0]));
    [bankColDate, bankColDesc, bankColAmount].forEach((sel) => sel.addEventListener('change', buildBankPreview));
    bankSelectAll.addEventListener('change', () => {
      state.bankImport.parsed.forEach((p) => { p.selected = bankSelectAll.checked; });
      renderBankPreviewTable();
    });
    bankConfirmImportBtn.addEventListener('click', confirmBankImport);

    // Wyszukiwarka globalna
    searchOpenBtn.addEventListener('click', openSearchModal);
    searchCloseBtn.addEventListener('click', closeSearchModal);
    searchModal.addEventListener('click', (e) => { if (e.target === searchModal) closeSearchModal(); });
    globalSearchInput.addEventListener('input', renderSearchResults);
    searchScopeSelect.addEventListener('change', renderSearchResults);

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && state.user) {
        e.preventDefault();
        openSearchModal();
      } else if (e.key === 'Escape') {
        if (!searchModal.hidden) closeSearchModal();
        if (!fxModal.hidden) closeFxModal();
        if (!bankModal.hidden) closeBankModal();
      }
    });

    // Eksport CSV i Backup JSON
    exportCsvBtn.addEventListener('click', exportYearToCSV);
    exportJsonBtn.addEventListener('click', exportBackupJSON);
    importJsonInput.addEventListener('change', (e) => importBackupJSON(e.target.files?.[0]));

    // Szybkie tagi w Wydatkach innych
    document.querySelectorAll('.tag-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const tag = chip.dataset.tag;
        const form = chip.closest('.entry-form');
        const nameInput = form?.querySelector('input[name="name"]');
        if (!nameInput) return;
        const cur = nameInput.value.trim();
        if (!cur.toLowerCase().includes(tag.toLowerCase())) {
          nameInput.value = cur ? `${cur} ${tag}` : `${tag} `;
        }
        nameInput.focus();
      });
    });

    // Autoryzacja
    authTabs.forEach((tab) => {
      tab.addEventListener('click', () => switchAuthMode(tab.dataset.authMode));
    });

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAuthError();
      const name = registerForm.elements.name.value.trim();
      const email = registerForm.elements.email.value.trim().toLowerCase();
      const password = registerForm.elements.password.value;

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showAuthError('Podaj poprawny adres e-mail.');
        return;
      }
      if (!password || password.length < 6) {
        showAuthError('Hasło musi mieć co najmniej 6 znaków.');
        return;
      }

      const users = getUsers();
      if (users.some((u) => u.email === email)) {
        showAuthError('Konto z tym adresem e-mail już istnieje. Zaloguj się.');
        return;
      }

      const passwordHash = await hashPassword(password);
      const newUser = {
        id: generateId('usr'),
        email,
        name,
        passwordHash,
        createdAt: new Date().toISOString()
      };

      users.push(newUser);
      saveUsers(users);
      localStorage.setItem(getUserDataKey(newUser.id), JSON.stringify({}));
      localStorage.setItem(getUserTemplatesKey(newUser.id), JSON.stringify(emptyTemplates()));
      localStorage.setItem(getUserFxKey(newUser.id), JSON.stringify(DEFAULT_FX));
      localStorage.setItem(getUserNetWorthKey(newUser.id), JSON.stringify(emptyNetWorth()));
      enterApp(newUser);
    });

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAuthError();
      const email = loginForm.elements.email.value.trim().toLowerCase();
      const password = loginForm.elements.password.value;
      if (!email || !password) {
        showAuthError('Wpisz adres e-mail oraz hasło.');
        return;
      }
      const user = getUsers().find((u) => u.email === email);
      if (!user || user.passwordHash !== (await hashPassword(password))) {
        showAuthError('Nieprawidłowy adres e-mail lub hasło.');
        return;
      }
      enterApp(user);
    });

    logoutBtn.addEventListener('click', logout);

    viewTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        if (tab.dataset.view !== state.view) switchView(tab.dataset.view);
      });
    });

    mobileCatTabs.forEach((tab) => {
      tab.addEventListener('click', () => switchMobileCategory(tab.dataset.mobileCat));
    });

    monthSelect.addEventListener('change', (e) => {
      state.month = Number(e.target.value);
      state.editing = null;
      render();
    });

    yearSelect.addEventListener('change', (e) => {
      state.year = Number(e.target.value);
      state.editing = null;
      render();
    });

    // Formularze w 5 kolumnach budżetu
    document.querySelectorAll('.entry-form').forEach((form) => {
      const category = form.dataset.category;
      const savedSelect = form.querySelector('.saved-select');
      const nameInput = form.querySelector('input[name="name"]');
      const amountInput = form.querySelector('input[name="amount"]');
      const currencySelect = form.querySelector('select[name="currency"]');
      const recurringCheckbox = form.querySelector('input[name="recurring"]');

      if (savedSelect) {
        savedSelect.addEventListener('change', () => {
          const idx = savedSelect.value;
          if (idx === '') return;
          const tpl = state.templates[category]?.[Number(idx)];
          if (tpl) {
            nameInput.value = tpl.name;
            amountInput.value = tpl.amount;
            if (currencySelect) currencySelect.value = 'PLN';
            amountInput.focus();
          }
          savedSelect.value = '';
        });
      }

      nameInput.addEventListener('change', () => {
        const typed = nameInput.value.trim().toLowerCase();
        if (!typed || amountInput.value) return;
        const match = state.templates[category]?.find((t) => t.name.trim().toLowerCase() === typed);
        if (match && match.amount > 0) amountInput.value = match.amount;
      });

      amountInput.addEventListener('blur', () => {
        const raw = amountInput.value.trim();
        if (!raw || !/[+\-*/()]/.test(raw)) return;
        const computed = evaluateAmountExpression(raw);
        if (!Number.isNaN(computed) && computed > 0) {
          amountInput.value = computed.toFixed(2).replace(/\.00$/, '');
        }
      });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nameInput.value.trim();
        const rawVal = evaluateAmountExpression(amountInput.value);
        const currency = currencySelect ? currencySelect.value : 'PLN';
        const isRecurring = Boolean(recurringCheckbox && recurringCheckbox.checked);

        if (!name || Number.isNaN(rawVal) || rawVal <= 0) {
          showToast('Wpisz poprawną nazwę oraz kwotę lub działanie (np. 120 + 45.50).');
          return;
        }

        const plnAmount = convertToPLN(rawVal, currency);
        const newItemPayload = () => ({
          id: generateId('ent'),
          name,
          amount: plnAmount,
          originalAmount: rawVal,
          currency,
          recurring: isRecurring,
          paid: false
        });

        const currentBucket = ensureMonthBucket(state.year, state.month);
        currentBucket[category].unshift(newItemPayload());

        if (isRecurring) {
          const normalized = name.toLowerCase();
          for (let m = state.month + 1; m < 12; m++) {
            const futureBucket = ensureMonthBucket(state.year, m);
            const exists = futureBucket[category].some(
              (item) => item.name.trim().toLowerCase() === normalized && Number(item.amount) === plnAmount
            );
            if (!exists) {
              futureBucket[category].unshift({ ...newItemPayload(), recurring: true });
            }
          }
        }

        upsertTemplate(category, name, plnAmount);
        saveCurrentUserData();
        saveCurrentUserTemplates();

        form.reset();
        if (currencySelect) currencySelect.value = 'PLN';
        nameInput.focus();
        render();
      });
    });

    // Formularze Majątku Netto (Aktywa i Pasywa)
    document.querySelectorAll('.nw-form').forEach((form) => {
      const nwType = form.dataset.nwType; // 'assets' | 'liabilities'
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = form.elements.name.value.trim();
        const rawVal = evaluateAmountExpression(form.elements.amount.value);
        const currency = form.elements.currency.value || 'PLN';

        if (!name || Number.isNaN(rawVal) || rawVal <= 0) {
          showToast('Podaj nazwę oraz poprawną wartość.');
          return;
        }

        const plnAmount = convertToPLN(rawVal, currency);
        state.netWorth[nwType].unshift({
          id: generateId('nw'),
          name,
          amount: plnAmount,
          originalAmount: rawVal,
          currency
        });

        recordNetWorthSnapshot();
        saveCurrentUserNetWorth();
        form.reset();
        render();
      });
    });

    nwSnapshotBtn.addEventListener('click', () => {
      recordNetWorthSnapshot();
      saveCurrentUserNetWorth();
      renderNetWorthView();
      showToast(`Zapisano stan majątku netto na ${MONTHS_PL[state.month]} ${state.year}.`);
    });
  }

  function recordNetWorthSnapshot() {
    const key = getPeriodKey(state.year, state.month);
    const assets = sumItems(state.netWorth.assets);
    const liabilities = sumItems(state.netWorth.liabilities);
    state.netWorth.history[key] = {
      assets,
      liabilities,
      net: assets - liabilities
    };
  }

  // =========================================
  // TOOLTIP
  // =========================================
  function showTooltip(html, clientX, clientY) {
    tooltipEl.innerHTML = html;
    tooltipEl.hidden = false;

    const offset = 14;
    const rect = tooltipEl.getBoundingClientRect();
    let left = clientX + offset;
    let top = clientY - rect.height - offset;

    if (left + rect.width > window.innerWidth - 10) left = clientX - rect.width - offset;
    if (left < 10) left = 10;
    if (top < 10) top = clientY + offset;

    tooltipEl.style.left = `${left}px`;
    tooltipEl.style.top = `${top}px`;
  }

  function hideTooltip() {
    tooltipEl.hidden = true;
  }

  // =========================================
  // WIDOK MIESIĘCZNY
  // =========================================
  function renderMonthlyView() {
    const totals = getMonthTotals(state.year, state.month);
    const cumulativeBalance = getCumulativeBalanceUpTo(state.year, state.month);
    const periodLabel = `${MONTHS_PL[state.month]} ${state.year}`;

    document.getElementById('chart-period-label').textContent = periodLabel;
    document.getElementById('kpi-period-label').textContent = `Stan konta i bilans za ${periodLabel.toLowerCase()}`;

    renderMonthlyKPI(totals, cumulativeBalance);
    renderRule503020(totals);
    renderMonthlyRunway();
    renderDonutChart(totals);

    CATEGORIES.forEach((cat) => {
      renderSavedTemplates(cat);
      renderCategoryColumn(cat, totals[cat]);
    });
  }

  function renderMonthlyRunway() {
    const { buffer, avgEssential, monthsCovered } = calculateRunway(state.year, state.month);
    const badge = document.getElementById('runway-badge');
    const main = document.getElementById('runway-main-text');
    const sub = document.getElementById('runway-sub-text');

    if (avgEssential <= 0) {
      badge.textContent = '—';
      main.textContent = 'Dodaj opłaty stałe i rachunki';
      sub.textContent = `Aktualna poduszka: ${formatPLN(buffer)}`;
      return;
    }

    const formattedMonths = monthsCovered.toFixed(1).replace('.', ',');
    badge.textContent = `${formattedMonths} mies.`;
    main.textContent = `Twoja poduszka wystarczy na ${formattedMonths} mies.`;
    sub.textContent = `Poduszka: ${formatPLN(buffer)} • Śr. koszty stałe i rachunki: ${formatPLN(avgEssential)}/mies.`;
  }

  function renderSavedTemplates(category) {
    const list = state.templates[category] || [];
    const datalist = document.getElementById(`datalist-${category}`);
    const select = document.querySelector(`.saved-select[data-category="${category}"]`);

    if (datalist) {
      datalist.innerHTML = list
        .map((t) => `<option value="${escapeHTML(t.name)}">${formatPLN(t.amount)}</option>`)
        .join('');
    }

    if (select) {
      if (list.length === 0) {
        select.innerHTML = `<option value="">Brak zapisanych pozycji</option>`;
        select.disabled = true;
      } else {
        select.disabled = false;
        select.innerHTML =
          `<option value="">Wybierz z zapisanych (${list.length})...</option>` +
          list
            .map((t, idx) => `<option value="${idx}">${escapeHTML(t.name)} — ${formatPLN(t.amount)}</option>`)
            .join('');
      }
    }
  }

  function renderMonthlyKPI(totals, cumulativeBalance) {
    const kpiCard = document.getElementById('monthly-kpi-card');
    const isDeficit = totals.expenses > totals.income && totals.expenses > 0;
    kpiCard.classList.toggle('is-deficit-alert', isDeficit);

    const totalAccEl = document.getElementById('total-account-balance');
    totalAccEl.classList.remove('text-positive', 'text-negative');
    if (cumulativeBalance > 0) totalAccEl.classList.add('text-positive');
    else if (cumulativeBalance < 0) totalAccEl.classList.add('text-negative');
    totalAccEl.textContent = formatPLN(cumulativeBalance);

    const unpaidPill = document.getElementById('unpaid-summary-pill');
    const unpaidValEl = document.getElementById('kpi-unpaid-total');
    if (totals.payableCount > 0 && totals.unpaidTotal === 0) {
      unpaidPill.classList.add('is-all-paid');
      unpaidValEl.textContent = 'Opłacone ✓';
    } else {
      unpaidPill.classList.remove('is-all-paid');
      unpaidValEl.textContent = formatPLN(totals.unpaidTotal);
    }

    const statusPill = document.getElementById('balance-status-pill');
    const monthlyBalEl = document.getElementById('kpi-monthly-balance');

    statusPill.classList.remove('is-positive', 'is-negative', 'is-neutral');
    monthlyBalEl.classList.remove('text-positive', 'text-negative');

    if (totals.balance > 0) {
      statusPill.classList.add('is-positive');
      statusPill.textContent = 'Miesiąc na plusie';
      monthlyBalEl.classList.add('text-positive');
      monthlyBalEl.textContent = state.privacyMode ? '•••• PLN' : `+${formatPLN(totals.balance)}`;
    } else if (totals.balance < 0) {
      statusPill.classList.add('is-negative');
      statusPill.textContent = 'Alert: Deficyt!';
      monthlyBalEl.classList.add('text-negative');
      monthlyBalEl.textContent = formatPLN(totals.balance);
    } else {
      statusPill.classList.add('is-neutral');
      statusPill.textContent = 'Bilans zerowy';
      monthlyBalEl.textContent = formatPLN(0);
    }

    document.getElementById('kpi-income-total').textContent = formatPLN(totals.income);
    document.getElementById('kpi-expenses-total').textContent = formatPLN(totals.expenses);
    document.getElementById('kpi-savings-total').textContent = formatPLN(totals.savings);
  }

  function renderRule503020(totals) {
    const statusEl = document.getElementById('rule-overall-status');
    const barNeeds = document.getElementById('rule-bar-needs');
    const barWants = document.getElementById('rule-bar-wants');
    const barSave = document.getElementById('rule-bar-save');

    const pctNeedsEl = document.getElementById('rule-pct-needs');
    const pctWantsEl = document.getElementById('rule-pct-wants');
    const pctSaveEl = document.getElementById('rule-pct-save');

    const metricNeeds = document.getElementById('rule-metric-needs');
    const metricWants = document.getElementById('rule-metric-wants');
    const metricSave = document.getElementById('rule-metric-save');

    [metricNeeds, metricWants, metricSave].forEach((m) => m.classList.remove('is-ok', 'is-warning'));
    statusEl.classList.remove('is-healthy', 'is-warning');

    if (totals.income <= 0) {
      barNeeds.style.width = '0%';
      barWants.style.width = '0%';
      barSave.style.width = '0%';
      pctNeedsEl.textContent = '0%';
      pctWantsEl.textContent = '0%';
      pctSaveEl.textContent = '0%';
      statusEl.textContent = 'Dodaj wpływy, aby obliczyć';
      return;
    }

    const needsPct = Math.round(((totals.fixed + totals.bills) / totals.income) * 100);
    const wantsPct = Math.round((totals.other / totals.income) * 100);
    const savePct = Math.round((totals.savings / totals.income) * 100);

    const sumPct = needsPct + wantsPct + savePct;
    const scale = sumPct > 100 ? 100 / sumPct : 1;

    barNeeds.style.width = `${Math.max(0, needsPct * scale)}%`;
    barWants.style.width = `${Math.max(0, wantsPct * scale)}%`;
    barSave.style.width = `${Math.max(0, savePct * scale)}%`;

    pctNeedsEl.textContent = `${needsPct}%`;
    pctWantsEl.textContent = `${wantsPct}%`;
    pctSaveEl.textContent = `${savePct}%`;

    metricNeeds.classList.add(needsPct <= 50 ? 'is-ok' : 'is-warning');
    metricWants.classList.add(wantsPct <= 30 ? 'is-ok' : 'is-warning');
    metricSave.classList.add(savePct >= 20 ? 'is-ok' : 'is-warning');

    if (totals.expenses > totals.income) {
      statusEl.classList.add('is-warning');
      statusEl.textContent = 'Wydatki przekraczają wpływy!';
    } else if (needsPct <= 50 && wantsPct <= 30 && savePct >= 20) {
      statusEl.classList.add('is-healthy');
      statusEl.textContent = 'Świetna kondycja finansowa ✓';
    } else {
      statusEl.textContent = 'Warto skorygować proporcje';
    }
  }

  function describeArc(cx, cy, radius, startAngle, endAngle) {
    const rad = (deg) => ((deg - 90) * Math.PI) / 180;
    const x1 = cx + radius * Math.cos(rad(endAngle));
    const y1 = cy + radius * Math.sin(rad(endAngle));
    const x2 = cx + radius * Math.cos(rad(startAngle));
    const y2 = cy + radius * Math.sin(rad(startAngle));
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
    return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${x2} ${y2}`;
  }

  function renderDonutChart(totals) {
    const container = document.getElementById('donut-chart-container');
    const legendEl = document.getElementById('donut-legend');
    const badgeEl = document.getElementById('allocation-badge');

    const colorFixed = getCSSVar('--color-fixed') || '#f43f5e';
    const colorBills = getCSSVar('--color-bills') || '#ec4899';
    const colorOther = getCSSVar('--color-other') || '#f9a8d4';
    const colorSavings = getCSSVar('--color-savings') || '#9d174d';
    const trackColor = getCSSVar('--chart-track') || '#262635';

    const allocatedTotal = totals.fixed + totals.bills + totals.other + totals.savings;
    const pct = (val) => (allocatedTotal > 0 ? Math.round((val / allocatedTotal) * 100) : 0);

    const fixedPct = pct(totals.fixed);
    const billsPct = pct(totals.bills);
    const otherPct = pct(totals.other);
    const savingsPct = allocatedTotal > 0 ? Math.max(0, 100 - fixedPct - billsPct - otherPct) : 0;

    if (allocatedTotal <= 0) {
      badgeEl.textContent = 'Brak danych';
      container.innerHTML = `
        <svg class="donut-svg" viewBox="0 0 200 200" role="img" aria-label="Brak rozdysponowanych środków">
          <circle cx="100" cy="100" r="72" fill="none" stroke="${trackColor}" stroke-width="26"></circle>
          <text x="100" y="94" text-anchor="middle" class="donut-center-label">Rozdysponowano</text>
          <text x="100" y="116" text-anchor="middle" class="donut-center-value">${formatCompactPLN(0)}</text>
        </svg>
      `;
    } else {
      badgeEl.textContent = `${savingsPct}% kapitału`;

      const slices = [
        { label: 'Opłaty stałe', value: totals.fixed, pct: fixedPct, color: colorFixed },
        { label: 'Rachunki', value: totals.bills, pct: billsPct, color: colorBills },
        { label: 'Wydatki inne', value: totals.other, pct: otherPct, color: colorOther },
        { label: 'Inwestycje / Zaoszcz.', value: totals.savings, pct: savingsPct, color: colorSavings }
      ].filter((s) => s.value > 0);

      let svgPaths = '';
      if (slices.length === 1) {
        const s = slices[0];
        svgPaths = `<circle class="donut-slice" cx="100" cy="100" r="72" fill="none" stroke="${s.color}" stroke-width="26" data-label="${s.label}" data-value="${s.value}" data-pct="100"></circle>`;
      } else {
        let angle = 0;
        svgPaths = slices
          .map((s) => {
            const sweep = (s.value / allocatedTotal) * 360;
            const path = describeArc(100, 100, 72, angle, angle + sweep);
            angle += sweep;
            return `<path class="donut-slice" d="${path}" fill="none" stroke="${s.color}" stroke-width="26" data-label="${s.label}" data-value="${s.value}" data-pct="${s.pct}"></path>`;
          })
          .join('');
      }

      container.innerHTML = `
        <svg class="donut-svg" viewBox="0 0 200 200" role="img" aria-label="Struktura rozdysponowania środków">
          ${svgPaths}
          <text x="100" y="93" text-anchor="middle" class="donut-center-label">Rozdysponowano</text>
          <text x="100" y="115" text-anchor="middle" class="donut-center-value">${formatCompactPLN(allocatedTotal)}</text>
        </svg>
      `;

      container.querySelectorAll('.donut-slice').forEach((el) => {
        el.addEventListener('mousemove', (e) => {
          showTooltip(`<strong>${el.dataset.label}</strong><br>${formatPLN(el.dataset.value)} (${el.dataset.pct}%)`, e.clientX, e.clientY);
        });
        el.addEventListener('mouseleave', hideTooltip);
      });
    }

    legendEl.innerHTML = [
      { name: 'Opłaty stałe', pct: fixedPct, val: totals.fixed, color: colorFixed },
      { name: 'Rachunki', pct: billsPct, val: totals.bills, color: colorBills },
      { name: 'Wydatki inne', pct: otherPct, val: totals.other, color: colorOther },
      { name: 'Inwestycje / Zaoszcz.', pct: savingsPct, val: totals.savings, color: colorSavings }
    ]
      .map(
        (row) => `
          <div class="legend-item">
            <div class="legend-left">
              <span class="legend-dot" style="background: ${row.color}"></span>
              <div>
                <div class="legend-name">${row.name}</div>
                <div class="legend-pct">${row.pct}% całości</div>
              </div>
            </div>
            <div class="legend-amount">${formatPLN(row.val)}</div>
          </div>
        `
      )
      .join('');
  }

  function renderCategoryColumn(category, totalAmount) {
    document.getElementById(`total-${category}`).textContent = formatPLN(totalAmount);
    const mobileTabSum = document.getElementById(`tab-sum-${category}`);
    if (mobileTabSum) mobileTabSum.textContent = formatCompactPLN(totalAmount);

    const listEl = document.getElementById(`list-${category}`);
    const bucket = state.data[getPeriodKey(state.year, state.month)];
    const items = bucket && Array.isArray(bucket[category]) ? bucket[category] : [];
    const isPayable = PAYABLE_CATEGORIES.has(category);

    if (items.length === 0) {
      listEl.innerHTML = `<li class="entry-empty">Brak wpisów w tym miesiącu.</li>`;
      return;
    }

    listEl.innerHTML = items
      .map((item) => {
        const isEditing = state.editing && state.editing.category === category && state.editing.id === item.id;

        if (isEditing) {
          return `
            <li class="entry-item" data-id="${item.id}">
              <form class="entry-edit-form" data-category="${category}" data-id="${item.id}">
                <input type="text" name="editName" class="input-field" value="${escapeHTML(item.name)}" maxlength="60" required aria-label="Edytuj nazwę" />
                <input type="text" inputmode="decimal" name="editAmount" class="input-field edit-amount-input" value="${item.originalAmount || item.amount}" required aria-label="Edytuj kwotę" />
                <button type="submit" class="icon-btn btn-save" title="Zapisz" aria-label="Zapisz">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </button>
                <button type="button" class="icon-btn btn-cancel" title="Anuluj" aria-label="Anuluj">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </form>
            </li>
          `;
        }

        const recurringMark = item.recurring ? `<span class="recurring-badge" title="Pozycja cykliczna">↻</span>` : '';
        const fxMark =
          item.currency && item.currency !== 'PLN' && item.originalAmount
            ? `<span class="fx-badge">${formatForeign(item.originalAmount, item.currency)}</span>`
            : '';

        const paidCheckbox = isPayable
          ? `<label class="paid-check-wrap" title="Oznacz jako opłacone">
               <input type="checkbox" class="paid-checkbox" data-category="${category}" data-id="${item.id}" ${item.paid ? 'checked' : ''} aria-label="Opłacone: ${escapeHTML(item.name)}" />
             </label>`
          : '';

        return `
          <li class="entry-item ${isPayable && item.paid ? 'is-paid' : ''}" data-id="${item.id}">
            ${paidCheckbox}
            <div class="entry-info">
              <span class="entry-name" title="${escapeHTML(item.name)}">${renderNameWithTags(item.name)}${recurringMark}${fxMark}</span>
            </div>
            <div class="entry-right">
              <span class="entry-amount">${formatPLN(item.amount)}</span>
              <div class="entry-actions">
                <button type="button" class="icon-btn btn-edit" data-category="${category}" data-id="${item.id}" title="Edytuj" aria-label="Edytuj ${escapeHTML(item.name)}">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
                <button type="button" class="icon-btn btn-delete" data-category="${category}" data-id="${item.id}" title="Usuń" aria-label="Usuń ${escapeHTML(item.name)}">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
            </div>
          </li>
        `;
      })
      .join('');

    listEl.querySelectorAll('.paid-checkbox').forEach((cb) => {
      cb.addEventListener('change', () => {
        const key = getPeriodKey(state.year, state.month);
        const entry = state.data[key]?.[cb.dataset.category]?.find((i) => i.id === cb.dataset.id);
        if (entry) {
          entry.paid = cb.checked;
          saveCurrentUserData();
          render();
        }
      });
    });

    listEl.querySelectorAll('.btn-edit').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editing = { category: btn.dataset.category, id: btn.dataset.id };
        render();
        const input = listEl.querySelector('input[name="editName"]');
        if (input) input.focus();
      });
    });

    listEl.querySelectorAll('.btn-delete').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = getPeriodKey(state.year, state.month);
        const cat = btn.dataset.category;
        const id = btn.dataset.id;
        if (state.data[key] && Array.isArray(state.data[key][cat])) {
          state.data[key][cat] = state.data[key][cat].filter((i) => i.id !== id);
          saveCurrentUserData();
          render();
        }
      });
    });

    const editForm = listEl.querySelector('.entry-edit-form');
    if (editForm) {
      editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cat = editForm.dataset.category;
        const id = editForm.dataset.id;
        const newName = editForm.querySelector('input[name="editName"]').value.trim();
        const rawVal = evaluateAmountExpression(editForm.querySelector('input[name="editAmount"]').value);
        if (!newName || Number.isNaN(rawVal) || rawVal <= 0) return;

        const key = getPeriodKey(state.year, state.month);
        const entry = state.data[key]?.[cat]?.find((i) => i.id === id);
        if (entry) {
          const curr = entry.currency || 'PLN';
          entry.name = newName;
          entry.originalAmount = rawVal;
          entry.amount = convertToPLN(rawVal, curr);
          upsertTemplate(cat, entry.name, entry.amount);
          saveCurrentUserData();
          saveCurrentUserTemplates();
        }
        state.editing = null;
        render();
      });

      editForm.querySelector('.btn-cancel').addEventListener('click', () => {
        state.editing = null;
        render();
      });

      editForm.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          state.editing = null;
          render();
        }
      });
    }
  }

  // =========================================
  // PODSUMOWANIE ROCZNE + PROGNOZA + TOP 5 TAGÓW
  // =========================================
  function renderAnnualView() {
    const year = state.year;
    document.getElementById('annual-year-badge-1').textContent = `Rok ${year}`;
    document.getElementById('annual-chart-year').textContent = String(year);
    document.getElementById('annual-table-year').textContent = String(year);

    const rows = MONTHS_PL.map((name, idx) => ({
      monthIndex: idx,
      monthName: name,
      shortName: MONTHS_SHORT_PL[idx],
      ...getMonthTotals(year, idx)
    }));

    const totals = rows.reduce(
      (acc, r) => {
        acc.income += r.income;
        acc.fixed += r.fixed;
        acc.bills += r.bills;
        acc.other += r.other;
        acc.expenses += r.expenses;
        acc.savings += r.savings;
        acc.balance += r.balance;
        return acc;
      },
      { income: 0, fixed: 0, bills: 0, other: 0, expenses: 0, savings: 0, balance: 0 }
    );

    const accountBalance = getCumulativeBalanceUpTo(year, 11);

    document.getElementById('annual-income-total').textContent = formatPLN(totals.income);
    document.getElementById('annual-expenses-total').textContent = formatPLN(totals.expenses);
    document.getElementById('annual-expenses-breakdown').textContent =
      `Stałe: ${formatPLN(totals.fixed)} • Rachunki: ${formatPLN(totals.bills)} • Inne: ${formatPLN(totals.other)}`;
    document.getElementById('annual-savings-total').textContent = formatPLN(totals.savings);

    const accEl = document.getElementById('annual-account-balance');
    accEl.classList.remove('text-positive', 'text-negative');
    if (accountBalance > 0) accEl.classList.add('text-positive');
    else if (accountBalance < 0) accEl.classList.add('text-negative');
    accEl.textContent = formatPLN(accountBalance);
    document.getElementById('annual-balance-meta').textContent = `Saldo skumulowane na koniec ${year} r.`;

    renderAnnualForecastAndRunway(year);
    renderTopTagsAnalytics(year);
    renderAnnualBarChart(rows);
    renderAnnualTable(rows, totals);
  }

  function renderAnnualForecastAndRunway(year) {
    const fc = calculateYearEndForecast(year);
    const rw = calculateRunway(year, state.month);

    document.getElementById('forecast-subtitle').textContent = `Symulator na grudzień ${year}`;
    document.getElementById('forecast-year-label').textContent = String(year);

    const decValEl = document.getElementById('forecast-december-value');
    decValEl.classList.remove('text-positive', 'text-negative');
    if (fc.projectedDecember > 0) decValEl.classList.add('text-positive');
    else if (fc.projectedDecember < 0) decValEl.classList.add('text-negative');
    decValEl.textContent = formatPLN(fc.projectedDecember);

    const avgSign = !state.privacyMode && fc.avgMonthlyNet > 0 ? '+' : '';
    document.getElementById('forecast-assumptions').textContent =
      fc.activeCount > 0
        ? `Śr. bilans: ${avgSign}${formatPLN(fc.avgMonthlyNet)}/mies. • Pozostało miesięcy do XII: ${fc.remainingMonths}`
        : 'Dodaj wpływy i wydatki, aby uruchomić symulator.';

    const fmtMonths = rw.monthsCovered.toFixed(1).replace('.', ',');
    document.getElementById('forecast-runway-badge').textContent = `Runway: ${fmtMonths} mies.`;
    document.getElementById('annual-runway-text').textContent =
      rw.avgEssential > 0
        ? `Twoja poduszka (${formatPLN(rw.buffer)}) wystarczy na ${fmtMonths} mies. bez wpływów.`
        : 'Dodaj opłaty stałe i rachunki, aby obliczyć poduszkę bezpieczeństwa.';
    document.getElementById('runway-bar-fill').style.width = `${Math.min(100, (rw.monthsCovered / 12) * 100)}%`;
  }

  function renderTopTagsAnalytics(year) {
    const listEl = document.getElementById('top-tags-list');
    const insightEl = document.getElementById('tag-mom-insight');

    const tagTotals = {};
    const tagByMonth = {}; // { tag: { monthIdx: sum } }

    for (let m = 0; m < 12; m++) {
      const bucket = state.data[getPeriodKey(year, m)];
      if (!bucket) continue;
      ['fixed', 'bills', 'other'].forEach((cat) => {
        (bucket[cat] || []).forEach((item) => {
          const tags = extractTags(item.name);
          tags.forEach((tag) => {
            tagTotals[tag] = (tagTotals[tag] || 0) + (Number(item.amount) || 0);
            if (!tagByMonth[tag]) tagByMonth[tag] = {};
            tagByMonth[tag][m] = (tagByMonth[tag][m] || 0) + (Number(item.amount) || 0);
          });
        });
      });
    }

    const sorted = Object.entries(tagTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    if (sorted.length === 0) {
      insightEl.hidden = true;
      listEl.innerHTML = `<div class="entry-empty">Dodawaj #tagi (np. #jedzenie, #auto) w Wydatkach innych, aby zobaczyć TOP 5 pożeraczy budżetu.</div>`;
      return;
    }

    const maxVal = sorted[0][1] || 1;
    listEl.innerHTML = sorted
      .map(
        ([tag, sum], idx) => `
          <div class="top-tag-row">
            <div class="top-tag-meta">
              <span>${idx + 1}. <span class="entry-tag-pill" style="margin-left:0">${escapeHTML(tag)}</span></span>
              <span>${formatPLN(sum)}</span>
            </div>
            <div class="top-tag-bar-track">
              <div class="top-tag-bar-fill" style="width: ${Math.max(6, Math.round((sum / maxVal) * 100))}%"></div>
            </div>
          </div>
        `
      )
      .join('');

    // Porównanie bieżącego miesiąca do średniej z ostatnich 6 miesięcy dla wiodącego tagu
    const curM = state.month;
    let insightText = '';
    for (const [tag] of sorted) {
      const curVal = tagByMonth[tag]?.[curM] || 0;
      if (curVal <= 0) continue;
      const prevVals = [];
      for (let back = 1; back <= 6; back++) {
        const pm = curM - back;
        const py = pm < 0 ? year - 1 : year;
        const normM = (pm + 12) % 12;
        const b = state.data[getPeriodKey(py, normM)];
        if (!b) continue;
        let s = 0;
        ['fixed', 'bills', 'other'].forEach((c) => {
          (b[c] || []).forEach((it) => {
            if (extractTags(it.name).includes(tag)) s += Number(it.amount) || 0;
          });
        });
        if (s > 0) prevVals.push(s);
      }
      if (prevVals.length > 0) {
        const avg6 = prevVals.reduce((a, b) => a + b, 0) / prevVals.length;
        const diffPct = Math.round(((curVal - avg6) / avg6) * 100);
        if (diffPct > 0) {
          insightText = `W miesiącu ${MONTHS_PL[curM]} wydano na ${tag} o ${diffPct}% więcej niż wynosi średnia z ostatnich ${prevVals.length} mies.`;
        } else if (diffPct < 0) {
          insightText = `W miesiącu ${MONTHS_PL[curM]} wydano na ${tag} o ${Math.abs(diffPct)}% mniej niż wynosi średnia z ostatnich ${prevVals.length} mies.`;
        } else {
          insightText = `Wydatki na ${tag} w miesiącu ${MONTHS_PL[curM]} są na poziomie średniej z ostatnich ${prevVals.length} mies.`;
        }
        break;
      }
    }

    if (insightText) {
      insightEl.textContent = insightText;
      insightEl.hidden = false;
    } else {
      insightEl.hidden = true;
    }
  }

  function renderAnnualBarChart(rows) {
    const container = document.getElementById('annual-bar-chart');
    const width = 980;
    const height = 290;
    const padLeft = 64;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 34;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const gridColor = getCSSVar('--chart-grid') || '#262635';
    const axisColor = getCSSVar('--chart-axis') || '#94a3b8';
    const colorIncome = getCSSVar('--color-income') || '#34d399';
    const colorExpense = getCSSVar('--pink-main') || '#ec4899';
    const colorSavings = getCSSVar('--pink-light') || '#f9a8d4';

    const maxVal = Math.max(1000, ...rows.map((r) => Math.max(r.income, r.expenses, r.savings)));
    const niceMax = Math.ceil(maxVal / 1000) * 1000;

    const ticks = [0, 0.25, 0.5, 0.75, 1];
    const gridLines = ticks
      .map((t) => {
        const y = padTop + plotH - t * plotH;
        const val = niceMax * t;
        const tickLabel = state.privacyMode ? '••••' : plnCompactFormatter.format(val);
        return `
          <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="${gridColor}" stroke-dasharray="${t === 0 ? '0' : '4 4'}" />
          <text x="${padLeft - 10}" y="${y + 4}" text-anchor="end" font-size="11" fill="${axisColor}">${tickLabel}</text>
        `;
      })
      .join('');

    const groupWidth = plotW / 12;
    const barW = Math.min(15, groupWidth * 0.23);
    const gap = 3;
    const totalGroupBarsW = barW * 3 + gap * 2;

    const bars = rows
      .map((r, idx) => {
        const cx = padLeft + idx * groupWidth + groupWidth / 2;
        const startX = cx - totalGroupBarsW / 2;

        const incH = (r.income / niceMax) * plotH;
        const expH = (r.expenses / niceMax) * plotH;
        const savH = (r.savings / niceMax) * plotH;

        const dataAttrs = `data-month-name="${r.monthName}" data-income="${r.income}" data-fixed="${r.fixed}" data-bills="${r.bills}" data-other="${r.other}" data-expenses="${r.expenses}" data-savings="${r.savings}" data-balance="${r.balance}"`;

        return `
          <g>
            <rect class="bar-rect" x="${startX}" y="${padTop + plotH - incH}" width="${barW}" height="${Math.max(incH, 0)}" rx="3" fill="${colorIncome}" ${dataAttrs} />
            <rect class="bar-rect" x="${startX + barW + gap}" y="${padTop + plotH - expH}" width="${barW}" height="${Math.max(expH, 0)}" rx="3" fill="${colorExpense}" ${dataAttrs} />
            <rect class="bar-rect" x="${startX + (barW + gap) * 2}" y="${padTop + plotH - savH}" width="${barW}" height="${Math.max(savH, 0)}" rx="3" fill="${colorSavings}" ${dataAttrs} />
            <text x="${cx}" y="${height - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="${axisColor}">${r.shortName}</text>
          </g>
        `;
      })
      .join('');

    container.innerHTML = `
      <svg class="bar-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Wykres roczny wpływów, wydatków i inwestycji">
        ${gridLines}
        ${bars}
      </svg>
    `;

    container.querySelectorAll('.bar-rect').forEach((rect) => {
      rect.addEventListener('mousemove', (e) => {
        const mName = rect.dataset.monthName;
        const inc = Number(rect.dataset.income);
        const exp = Number(rect.dataset.expenses);
        const fixed = Number(rect.dataset.fixed);
        const bills = Number(rect.dataset.bills);
        const other = Number(rect.dataset.other);
        const sav = Number(rect.dataset.savings);
        const bal = Number(rect.dataset.balance);
        const sign = !state.privacyMode && bal > 0 ? '+' : '';
        showTooltip(
          `<strong>${mName} ${state.year}</strong><br>Wpływy: ${formatPLN(inc)}<br>Wydatki: ${formatPLN(exp)} (Stałe: ${formatPLN(fixed)}, Rach.: ${formatPLN(bills)}, Inne: ${formatPLN(other)})<br>Inwest. / Zaoszcz.: ${formatPLN(sav)}<br>Bilans: ${sign}${formatPLN(bal)}`,
          e.clientX,
          e.clientY
        );
      });
      rect.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderAnnualTable(rows, totals) {
    const tbody = document.getElementById('annual-table-body');
    const tfoot = document.getElementById('annual-table-foot');

    tbody.innerHTML = rows
      .map((r) => {
        const balClass = r.balance > 0 ? 'balance-positive' : r.balance < 0 ? 'balance-negative' : '';
        const sign = !state.privacyMode && r.balance > 0 ? '+' : '';
        return `
          <tr data-month="${r.monthIndex}" title="Przejdź do: ${r.monthName}">
            <td class="month-cell">${r.monthName}</td>
            <td class="num-col">${formatPLN(r.income)}</td>
            <td class="num-col">${formatPLN(r.fixed)}</td>
            <td class="num-col">${formatPLN(r.bills)}</td>
            <td class="num-col">${formatPLN(r.other)}</td>
            <td class="num-col">${formatPLN(r.savings)}</td>
            <td class="num-col ${balClass}">${sign}${formatPLN(r.balance)}</td>
          </tr>
        `;
      })
      .join('');

    const totalClass = totals.balance > 0 ? 'balance-positive' : totals.balance < 0 ? 'balance-negative' : '';
    const totalSign = !state.privacyMode && totals.balance > 0 ? '+' : '';

    tfoot.innerHTML = `
      <tr>
        <td>Suma roczna</td>
        <td class="num-col">${formatPLN(totals.income)}</td>
        <td class="num-col">${formatPLN(totals.fixed)}</td>
        <td class="num-col">${formatPLN(totals.bills)}</td>
        <td class="num-col">${formatPLN(totals.other)}</td>
        <td class="num-col">${formatPLN(totals.savings)}</td>
        <td class="num-col ${totalClass}">${totalSign}${formatPLN(totals.balance)}</td>
      </tr>
    `;

    tbody.querySelectorAll('tr').forEach((tr) => {
      tr.addEventListener('click', () => {
        state.month = Number(tr.dataset.month);
        monthSelect.value = String(state.month);
        switchView('monthly');
      });
    });
  }

  // =========================================
  // WIDOK MAJĄTEK NETTO (NET WORTH TRACKER)
  // =========================================
  function renderNetWorthView() {
    const assetsTotal = sumItems(state.netWorth.assets);
    const liabilitiesTotal = sumItems(state.netWorth.liabilities);
    const netTotal = assetsTotal - liabilitiesTotal;
    const debtRatio = assetsTotal > 0 ? Math.round((liabilitiesTotal / assetsTotal) * 100) : 0;

    const netEl = document.getElementById('nw-net-total');
    netEl.classList.remove('text-positive', 'text-negative');
    if (netTotal > 0) netEl.classList.add('text-positive');
    else if (netTotal < 0) netEl.classList.add('text-negative');
    netEl.textContent = formatPLN(netTotal);

    document.getElementById('nw-assets-total').textContent = formatPLN(assetsTotal);
    document.getElementById('nw-liabilities-total').textContent = formatPLN(liabilitiesTotal);
    document.getElementById('nw-debt-ratio').textContent = `${debtRatio}%`;
    document.getElementById('nw-snapshot-period').textContent = `Stan na: ${MONTHS_PL[state.month]} ${state.year}`;

    document.getElementById('nw-col-assets-total').textContent = formatPLN(assetsTotal);
    document.getElementById('nw-col-liabilities-total').textContent = formatPLN(liabilitiesTotal);

    renderNetWorthList('assets');
    renderNetWorthList('liabilities');
    renderNetWorthLineChart();
  }

  function renderNetWorthList(type) {
    const listEl = document.getElementById(`nw-list-${type}`);
    const items = state.netWorth[type] || [];

    if (items.length === 0) {
      listEl.innerHTML = `<li class="entry-empty">${type === 'assets' ? 'Dodaj swoje aktywa (konta, ETF, obligacje, krypto, złoto).' : 'Brak zobowiązań. Dodaj kredyty lub pożyczki, jeśli je posiadasz.'}</li>`;
      return;
    }

    listEl.innerHTML = items
      .map((item) => {
        const fxMark =
          item.currency && item.currency !== 'PLN' && item.originalAmount
            ? `<span class="fx-badge">${formatForeign(item.originalAmount, item.currency)}</span>`
            : '';
        return `
          <li class="entry-item">
            <div class="entry-info">
              <span class="entry-name" title="${escapeHTML(item.name)}">${escapeHTML(item.name)}${fxMark}</span>
            </div>
            <div class="entry-right">
              <span class="entry-amount">${formatPLN(item.amount)}</span>
              <button type="button" class="icon-btn btn-delete nw-delete-btn" data-type="${type}" data-id="${item.id}" title="Usuń" aria-label="Usuń ${escapeHTML(item.name)}">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </li>
        `;
      })
      .join('');

    listEl.querySelectorAll('.nw-delete-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.type;
        const id = btn.dataset.id;
        state.netWorth[t] = state.netWorth[t].filter((i) => i.id !== id);
        recordNetWorthSnapshot();
        saveCurrentUserNetWorth();
        renderNetWorthView();
      });
    });
  }

  function renderNetWorthLineChart() {
    const container = document.getElementById('nw-line-chart');
    const historyKeys = Object.keys(state.netWorth.history || {}).sort();

    if (historyKeys.length === 0) {
      container.innerHTML = `<div class="entry-empty" style="margin:12px 0">Dodaj aktywa lub pasywa i zapisz stan miesięczny, aby zbudować krzywą wzrostu majątku netto.</div>`;
      return;
    }

    const points = historyKeys.map((key) => {
      const [y, m] = key.split('-');
      const snap = state.netWorth.history[key];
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

    const gridColor = getCSSVar('--chart-grid') || '#262635';
    const axisColor = getCSSVar('--chart-axis') || '#94a3b8';
    const pinkMain = getCSSVar('--pink-main') || '#ec4899';

    const yFor = (val) => padTop + plotH - ((val - minNet) / range) * plotH;
    const xFor = (idx) => (points.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (points.length - 1)) * plotW);

    const gridTicks = [0, 0.5, 1].map((t) => {
      const val = minNet + range * t;
      const y = yFor(val);
      const lbl = state.privacyMode ? '••••' : plnCompactFormatter.format(Math.round(val));
      return `
        <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="${gridColor}" stroke-dasharray="4 4" />
        <text x="${padLeft - 10}" y="${y + 4}" text-anchor="end" font-size="11" fill="${axisColor}">${lbl}</text>
      `;
    }).join('');

    const coords = points.map((p, i) => ({ ...p, x: xFor(i), y: yFor(p.net) }));
    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x} ${yFor(minNet)} L ${coords[0].x} ${yFor(minNet)} Z`
        : '';

    const dots = coords
      .map(
        (c) => `
          <g>
            <circle class="nw-dot" cx="${c.x}" cy="${c.y}" r="6" fill="${pinkMain}" stroke="#ffffff" stroke-width="2"
              data-label="${c.label}" data-net="${c.net}" data-assets="${c.assets}" data-liabilities="${c.liabilities}" style="cursor:pointer" />
            <text x="${c.x}" y="${height - 10}" text-anchor="middle" font-size="11" font-weight="600" fill="${axisColor}">${c.label}</text>
          </g>
        `
      )
      .join('');

    container.innerHTML = `
      <svg class="bar-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Krzywa wzrostu majątku netto">
        <defs>
          <linearGradient id="nwAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${pinkMain}" stop-opacity="0.34" />
            <stop offset="100%" stop-color="${pinkMain}" stop-opacity="0.0" />
          </linearGradient>
        </defs>
        ${gridTicks}
        ${areaPath ? `<path d="${areaPath}" fill="url(#nwAreaGrad)" />` : ''}
        ${coords.length > 1 ? `<path d="${linePath}" fill="none" stroke="${pinkMain}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />` : ''}
        ${dots}
      </svg>
    `;

    container.querySelectorAll('.nw-dot').forEach((dot) => {
      dot.addEventListener('mousemove', (e) => {
        showTooltip(
          `<strong>${dot.dataset.label}</strong><br>Majątek Netto: ${formatPLN(dot.dataset.net)}<br>Aktywa: ${formatPLN(dot.dataset.assets)}<br>Pasywa: ${formatPLN(dot.dataset.liabilities)}`,
          e.clientX,
          e.clientY
        );
      });
      dot.addEventListener('mouseleave', hideTooltip);
    });
  }

  function render() {
    if (!state.user) return;
    if (state.view === 'monthly') {
      renderMonthlyView();
    } else if (state.view === 'annual') {
      renderAnnualView();
    } else {
      renderNetWorthView();
    }
  }

  function init() {
    loadTheme();
    loadPrivacyMode();
    bindEvents();
    if (!restoreSession()) {
      authScreen.hidden = false;
      appShell.hidden = true;
    }
  }

  init();
})();
