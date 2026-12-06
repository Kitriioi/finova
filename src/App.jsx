import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from './utils/api';
import AuthScreen from './components/AuthScreen';
import Topbar from './components/Topbar';
import MonthlyView from './components/MonthlyView';
import AnnualView from './components/AnnualView';
import NetWorthView from './components/NetWorthView';
import { SearchModal, FxModal, BankImportModal, ResetDataModal } from './components/Modals';

const EMPTY_STATE = {
  data: {},
  templates: { fixed: [], other: [], income: [], savings: [] },
  fxRates: { PLN: 1, EUR: 4.3, USD: 4.0, CHF: 4.55 },
  netWorth: { initialBalance: 0, assets: [], liabilities: [], history: {} }
};

export default function App() {
  const now = new Date();
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [appState, setAppState] = useState(EMPTY_STATE);

  const [theme, setTheme] = useState(() => (localStorage.getItem('pinkflow_theme_v1') === 'light' ? 'light' : 'dark'));
  const [privacyMode, setPrivacyMode] = useState(() => localStorage.getItem('finova_privacy_v1') === '1');
  const [view, setView] = useState('monthly');
  const [mobileCategory, setMobileCategory] = useState('fixed');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const [searchOpen, setSearchOpen] = useState(false);
  const [fxOpen, setFxOpen] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [tooltip, setTooltip] = useState({ visible: false, html: '', x: 0, y: 0 });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pinkflow_theme_v1', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('finova_privacy_v1', privacyMode ? '1' : '0');
  }, [privacyMode]);

  useEffect(() => {
    api
      .me()
      .then((res) => {
        setUser(res.user);
        setAppState(res.state || EMPTY_STATE);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => setBooting(false));
  }, []);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && user) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setFxOpen(false);
        setBankOpen(false);
        setResetOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user]);

  const years = useMemo(() => {
    const base = now.getFullYear();
    const set = new Set();
    for (let y = base - 3; y <= base + 2; y++) set.add(y);
    Object.keys(appState.data || {}).forEach((k) => {
      const y = Number(k.split('-')[0]);
      if (!Number.isNaN(y)) set.add(y);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [appState.data]);

  const showTooltip = useCallback((html, clientX, clientY) => {
    setTooltip({ visible: true, html, x: Math.min(clientX + 14, window.innerWidth - 220), y: Math.max(12, clientY - 72) });
  }, []);

  const hideTooltip = useCallback(() => {
    setTooltip((prev) => ({ ...prev, visible: false }));
  }, []);

  async function handleLogout() {
    await api.logout().catch(() => {});
    setUser(null);
    setAppState(EMPTY_STATE);
    setView('monthly');
    setSearchOpen(false);
    setFxOpen(false);
    setBankOpen(false);
  }

  async function handleAddEntry(payload) {
    try {
      const next = await api.addEntry(payload);
      setAppState(next);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleUpdateEntry(id, payload) {
    try {
      const next = await api.updateEntry(id, payload);
      setAppState(next);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleDeleteEntry(id) {
    try {
      const next = await api.deleteEntry(id);
      setAppState(next);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleBulkImport(items) {
    try {
      const next = await api.bulkImport(items);
      setAppState(next);
      showToast(`Zaimportowano ${items.length} transakcji do bazy SQLite.`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleSaveFx(rates) {
    try {
      const next = await api.updateFx(rates);
      setAppState(next);
      showToast('Zapisano kursy walut i przeliczono wpisy.');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleAddNetWorth(payload) {
    try {
      const next = await api.addNetWorthItem(payload);
      setAppState(next);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleDeleteNetWorth(id, y, m) {
    try {
      const next = await api.deleteNetWorthItem(id, y, m);
      setAppState(next);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleSaveSnapshot(y, m) {
    try {
      const next = await api.saveNetWorthSnapshot(y, m);
      setAppState(next);
      showToast('Zapisano stan majątku netto w bazie SQLite.');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleSaveInitialBalance(val, y, m) {
    try {
      const next = await api.setInitialBalance(val, y, m);
      setAppState(next);
      showToast('Zapisano saldo początkowe w Majątku Netto.');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleResetAllData() {
    try {
      const next = await api.resetAllData();
      setAppState(next);
      showToast('Wszystkie dane zostały wyczyszczone. Możesz zacząć od zera.');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleRestoreBackup(payload) {
    try {
      const next = await api.restoreBackup(payload);
      setAppState(next);
      showToast('Kopia zapasowa została przywrócona do bazy SQLite.');
    } catch (err) {
      showToast(err.message);
    }
  }

  if (booting) {
    return (
      <div className="auth-screen">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <p className="auth-subtitle">Łączenie z serwerem Finova...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onAuthSuccess={(u, st) => {
          setUser(u);
          setAppState(st || EMPTY_STATE);
          setView('monthly');
          setMobileCategory('fixed');
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      <Topbar
        user={user}
        view={view}
        onChangeView={(v) => { setView(v); hideTooltip(); }}
        year={year}
        month={month}
        years={years}
        onChangeYear={setYear}
        onChangeMonth={setMonth}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        privacyMode={privacyMode}
        onTogglePrivacy={() => setPrivacyMode((p) => !p)}
        onOpenFx={() => setFxOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenReset={() => setResetOpen(true)}
        onLogout={handleLogout}
      />

      <main className="main-content">
        {view === 'monthly' && (
          <MonthlyView
            data={appState.data}
            templates={appState.templates}
            netWorth={appState.netWorth}
            year={year}
            month={month}
            privacyMode={privacyMode}
            theme={theme}
            mobileCategory={mobileCategory}
            onChangeMobileCategory={setMobileCategory}
            onAddEntry={handleAddEntry}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onShowTooltip={showTooltip}
            onHideTooltip={hideTooltip}
            onToast={showToast}
          />
        )}

        {view === 'annual' && (
          <AnnualView
            user={user}
            data={appState.data}
            templates={appState.templates}
            fxRates={appState.fxRates}
            netWorth={appState.netWorth}
            year={year}
            month={month}
            privacyMode={privacyMode}
            theme={theme}
            onSelectMonth={(mIdx) => { setMonth(mIdx); setView('monthly'); }}
            onOpenBankImport={() => setBankOpen(true)}
            onOpenReset={() => setResetOpen(true)}
            onRestoreBackup={handleRestoreBackup}
            onShowTooltip={showTooltip}
            onHideTooltip={hideTooltip}
            onToast={showToast}
          />
        )}

        {view === 'networth' && (
          <NetWorthView
            netWorth={appState.netWorth}
            year={year}
            month={month}
            privacyMode={privacyMode}
            theme={theme}
            onSaveInitialBalance={handleSaveInitialBalance}
            onAddItem={handleAddNetWorth}
            onDeleteItem={handleDeleteNetWorth}
            onSaveSnapshot={handleSaveSnapshot}
            onShowTooltip={showTooltip}
            onHideTooltip={hideTooltip}
            onToast={showToast}
          />
        )}
      </main>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        data={appState.data}
        year={year}
        privacyMode={privacyMode}
        onJump={(y, m, cat) => {
          setYear(y);
          setMonth(m);
          setMobileCategory(cat);
          setView('monthly');
        }}
      />

      <FxModal
        open={fxOpen}
        onClose={() => setFxOpen(false)}
        fxRates={appState.fxRates}
        onSaveFx={handleSaveFx}
        onToast={showToast}
      />

      <BankImportModal
        open={bankOpen}
        onClose={() => setBankOpen(false)}
        year={year}
        month={month}
        onBulkImport={handleBulkImport}
        onToast={showToast}
      />

      <ResetDataModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirmReset={handleResetAllData}
      />

      {toast && <div className="toast" role="status">{toast}</div>}

      {tooltip.visible && (
        <div
          className="chart-tooltip"
          style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
          dangerouslySetInnerHTML={{ __html: tooltip.html }}
        />
      )}
    </div>
  );
}
