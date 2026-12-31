import React, { useMemo, useState } from 'react';
import {
  Cloud,
  CloudOff,
  FolderKanban,
  HandCoins,
  LayoutDashboard,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AIAdvisorModal } from './components/AIAdvisorModal';
import { AIPreviewModal } from './components/AIPreviewModal';
import { CategoryManagerView } from './components/CategoryManagerView';
import { DashboardView } from './components/DashboardView';
import { LoanModal } from './components/LoanModal';
import { LoansView } from './components/LoansView';
import { LockScreen } from './components/LockScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { SmartAIPanel } from './components/SmartAIPanel';
import { TransactionModal } from './components/TransactionModal';
import { formatMonthBengali, getCurrentMonthISO, shiftMonth } from './constants/defaults';
import { useFinanceStore } from './hooks/useFinanceStore';
import { getMonthlyAIAdvice } from './services/aiClient';
import type {
  AIAdvice,
  AIExtractedEntry,
  AppView,
  LoanRecord,
  LoanType,
  TransactionRecord,
} from './types/finance';

export default function App() {
  const store = useFinanceStore();
  const [isUnlocked, setIsUnlocked] = useState(() => !store.config.appLockPin);
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthISO);

  // Modals state
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);

  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [loanPreset, setLoanPreset] = useState<{
    person?: string;
    type?: LoanType;
    amount?: number;
  }>({});

  const [settingsOpen, setSettingsOpen] = useState(false);

  // AI Preview Modal state
  const [aiPreviewOpen, setAiPreviewOpen] = useState(false);
  const [aiExtractedEntries, setAiExtractedEntries] = useState<AIExtractedEntry[]>([]);
  const [aiExtractSummary, setAiExtractSummary] = useState('');

  // AI Monthly Advisor Modal state
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorError, setAdvisorError] = useState('');
  const [advisorData, setAdvisorData] = useState<AIAdvice | null>(null);

  const knownLoanPeople = useMemo(() => {
    const set = new Set<string>();
    for (const l of store.dataset.Loans) {
      if (l.person.trim()) set.add(l.person.trim());
    }
    return Array.from(set).sort();
  }, [store.dataset.Loans]);

  if (store.config.appLockPin && !isUnlocked) {
    return (
      <LockScreen
        expectedPin={store.config.appLockPin}
        onUnlock={() => setIsUnlocked(true)}
      />
    );
  }

  const handleSaveTransaction = async (
    payload: Omit<TransactionRecord, 'id' | 'created_at'>,
    editingId?: string
  ) => {
    if (editingId) {
      await store.updateTransaction(editingId, payload);
    } else {
      await store.addTransactions([payload]);
    }
  };

  const handleSaveLoan = async (
    payload: Omit<LoanRecord, 'id' | 'created_at'>,
    editingId?: string
  ) => {
    if (editingId) {
      await store.updateLoan(editingId, payload);
    } else {
      await store.addLoans([payload]);
    }
  };

  const handleConfirmAIEntries = async (entries: AIExtractedEntry[]) => {
    const txPayload: Array<Omit<TransactionRecord, 'id' | 'created_at'>> = [];
    const loanPayload: Array<Omit<LoanRecord, 'id' | 'created_at'>> = [];

    for (const entry of entries) {
      if (entry.entryKind === 'loan') {
        loanPayload.push({
          date: entry.date,
          person: entry.person.trim() || 'অজানা ব্যক্তি',
          type: entry.type as LoanType,
          amount: Number(entry.amount) || 0,
          note: entry.note.trim(),
        });
      } else {
        txPayload.push({
          date: entry.date,
          type: entry.type === 'Income' ? 'Income' : 'Expense',
          category: entry.category || (entry.type === 'Income' ? 'অন্যান্য আয়' : 'অন্যান্য খরচ'),
          item: entry.item.trim() || entry.category || 'হিসাব',
          amount: Number(entry.amount) || 0,
        });
      }
    }

    if (txPayload.length > 0) await store.addTransactions(txPayload);
    if (loanPayload.length > 0) await store.addLoans(loanPayload);
  };

  const fetchMonthlyAdvice = async () => {
    setAdvisorOpen(true);
    setAdvisorLoading(true);
    setAdvisorError('');

    try {
      const monthTx = store.dataset.Transactions.filter((t) =>
        t.date.startsWith(selectedMonth)
      );
      const totalIncome = monthTx
        .filter((t) => t.type === 'Income')
        .reduce((s, t) => s + t.amount, 0);
      const totalExpense = monthTx
        .filter((t) => t.type === 'Expense')
        .reduce((s, t) => s + t.amount, 0);

      const prevMonth = shiftMonth(selectedMonth, -1);
      const prevMonthExpense = store.dataset.Transactions.filter(
        (t) => t.date.startsWith(prevMonth) && t.type === 'Expense'
      ).reduce((s, t) => s + t.amount, 0);

      const [y, m] = selectedMonth.split('-').map(Number);
      const daysInMonth = new Date(y, m, 0).getDate();
      const currentMonth = getCurrentMonthISO();
      const daysElapsed =
        selectedMonth === currentMonth
          ? Math.max(1, new Date().getDate())
          : selectedMonth < currentMonth
            ? daysInMonth
            : 1;

      const dailyBurnRate = Math.round(totalExpense / daysElapsed);
      const projectedTotal = Math.round(dailyBurnRate * daysInMonth);

      const catMap = new Map<string, number>();
      for (const t of monthTx) {
        if (t.type === 'Expense') {
          catMap.set(t.category, (catMap.get(t.category) || 0) + t.amount);
        }
      }

      const categoryBreakdown = Array.from(catMap.entries())
        .map(([name, spent]) => {
          const cat = store.dataset.Categories.find(
            (c) => c.name === name && c.type === 'Expense'
          );
          const limit = cat?.monthly_limit || 0;
          const percent = totalExpense > 0 ? Math.round((spent / totalExpense) * 100) : 0;
          return { name, spent, limit, percent };
        })
        .sort((a, b) => b.spent - a.spent);

      const topExpenses = monthTx
        .filter((t) => t.type === 'Expense')
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
        .map((t) => ({ item: t.item, category: t.category, amount: t.amount, date: t.date }));

      const advice = await getMonthlyAIAdvice(
        {
          month: formatMonthBengali(selectedMonth),
          totalIncome,
          totalExpense,
          netSavings: totalIncome - totalExpense,
          dailyBurnRate,
          projectedTotal,
          prevMonthExpense,
          monthlyBudget: store.monthlyBudget,
          categoryBreakdown,
          topExpenses,
        },
        {
          appsScriptUrl: store.config.appsScriptUrl,
          secretPin: store.config.secretPin,
        }
      );

      setAdvisorData(advice);
    } catch (err) {
      setAdvisorError(err instanceof Error ? err.message : 'AI পরামর্শ আনতে সমস্যা হয়েছে।');
    } finally {
      setAdvisorLoading(false);
    }
  };

  const syncLabel =
    store.syncStatus === 'syncing'
      ? 'সিঙ্ক হচ্ছে...'
      : store.syncStatus === 'synced'
        ? 'Google Sheets সিঙ্কড'
        : store.syncStatus === 'offline'
          ? 'অফলাইন'
          : store.syncStatus === 'error'
            ? 'সিঙ্ক ত্রুটি'
            : 'লোকাল মোড';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 pb-20 md:pb-8">
      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            আমার AI হিসাব
          </button>

          {/* Zone 2: Clean text nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'dashboard'
                  ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              হিসাব
            </button>
            <button
              type="button"
              onClick={() => setActiveView('ai')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'ai'
                  ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              AI ইনপুট
            </button>
            <button
              type="button"
              onClick={() => setActiveView('loans')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'loans'
                  ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              ধারের খাতা
            </button>
            <button
              type="button"
              onClick={() => setActiveView('categories')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'categories'
                  ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              ক্যাটাগরি
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              সেটিংস
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeView === 'loans') {
                  setEditingLoan(null);
                  setLoanPreset({});
                  setLoanModalOpen(true);
                } else {
                  setEditingTx(null);
                  setTxModalOpen(true);
                }
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 text-xs sm:text-sm font-medium text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{activeView === 'loans' ? 'নতুন ধার' : 'নতুন হিসাব'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Utility Strip (Below Header) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          <button
            type="button"
            onClick={() => (store.isSheetsConnected ? store.syncNow() : setSettingsOpen(true))}
            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
          >
            {store.syncStatus === 'offline' ? (
              <CloudOff className="w-3.5 h-3.5 text-amber-600" />
            ) : store.syncStatus === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-600" />
            ) : (
              <Cloud className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            )}
            <span>{syncLabel}</span>
            {store.pendingQueueCount > 0 && (
              <span className="text-amber-600 dark:text-amber-400 font-mono-num">
                ({store.pendingQueueCount} অপেক্ষমান)
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() =>
              store.updateConfig({ theme: store.config.theme === 'dark' ? 'light' : 'dark' })
            }
            aria-label="থিম পরিবর্তন"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            {store.config.theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="সেটিংস"
            className="md:hidden min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-6">
        {activeView === 'dashboard' && (
          <DashboardView
            selectedMonth={selectedMonth}
            onChangeMonth={setSelectedMonth}
            transactions={store.dataset.Transactions}
            categories={store.dataset.Categories}
            monthlyBudget={store.monthlyBudget}
            onAddTransactionClick={() => {
              setEditingTx(null);
              setTxModalOpen(true);
            }}
            onEditTransaction={(tx) => {
              setEditingTx(tx);
              setTxModalOpen(true);
            }}
            onDeleteTransaction={store.deleteTransaction}
            onLoadSampleData={store.loadSampleData}
            onOpenAIAdvisor={fetchMonthlyAdvice}
          />
        )}

        {activeView === 'loans' && (
          <LoansView
            loans={store.dataset.Loans}
            onAddLoan={(preset) => {
              setEditingLoan(null);
              setLoanPreset(preset || {});
              setLoanModalOpen(true);
            }}
            onEditLoan={(loan) => {
              setEditingLoan(loan);
              setLoanPreset({});
              setLoanModalOpen(true);
            }}
            onDeleteLoan={store.deleteLoan}
          />
        )}

        {activeView === 'ai' && (
          <SmartAIPanel
            categories={store.dataset.Categories}
            appsScriptAuth={{
              appsScriptUrl: store.config.appsScriptUrl,
              secretPin: store.config.secretPin,
            }}
            onExtracted={(entries, summary) => {
              setAiExtractedEntries(entries);
              setAiExtractSummary(summary);
              setAiPreviewOpen(true);
            }}
          />
        )}

        {activeView === 'categories' && (
          <CategoryManagerView
            categories={store.dataset.Categories}
            onAdd={store.addCategory}
            onUpdate={store.updateCategory}
            onDelete={store.deleteCategory}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 pb-safe">
        <div className="grid grid-cols-4 h-14 items-center">
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
              activeView === 'dashboard'
                ? 'text-teal-600 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[11px] font-medium">হিসাব</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('loans')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
              activeView === 'loans'
                ? 'text-teal-600 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <HandCoins className="w-5 h-5" />
            <span className="text-[11px] font-medium">ধার</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('ai')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
              activeView === 'ai'
                ? 'text-teal-600 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Sparkles className="w-5 h-5" />
            <span className="text-[11px] font-medium">AI ইনপুট</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('categories')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
              activeView === 'categories'
                ? 'text-teal-600 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <FolderKanban className="w-5 h-5" />
            <span className="text-[11px] font-medium">ক্যাটাগরি</span>
          </button>
        </div>
      </nav>

      <OfflineIndicator />

      <TransactionModal
        isOpen={txModalOpen}
        initialData={editingTx}
        categories={store.dataset.Categories}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTransaction}
      />

      <LoanModal
        isOpen={loanModalOpen}
        initialData={editingLoan}
        presetPerson={loanPreset.person}
        presetType={loanPreset.type}
        presetAmount={loanPreset.amount}
        knownPeople={knownLoanPeople}
        onClose={() => setLoanModalOpen(false)}
        onSave={handleSaveLoan}
      />

      <AIPreviewModal
        isOpen={aiPreviewOpen}
        initialEntries={aiExtractedEntries}
        summary={aiExtractSummary}
        categories={store.dataset.Categories}
        onClose={() => setAiPreviewOpen(false)}
        onConfirmSave={handleConfirmAIEntries}
      />

      <AIAdvisorModal
        isOpen={advisorOpen}
        monthLabel={formatMonthBengali(selectedMonth)}
        loading={advisorLoading}
        error={advisorError}
        advice={advisorData}
        onClose={() => setAdvisorOpen(false)}
        onRefresh={fetchMonthlyAdvice}
      />

      <SettingsModal
        isOpen={settingsOpen}
        config={store.config}
        dataset={store.dataset}
        monthlyBudget={store.monthlyBudget}
        syncStatus={store.syncStatus}
        syncError={store.syncError}
        pendingQueueCount={store.pendingQueueCount}
        onClose={() => setSettingsOpen(false)}
        onUpdateConfig={store.updateConfig}
        onUpsertSetting={store.upsertSetting}
        onSyncNow={store.syncNow}
        onImportBackup={store.importBackupJson}
        onLoadSampleData={store.loadSampleData}
        onClearLocalData={store.clearLocalData}
      />
    </div>
  );
}
