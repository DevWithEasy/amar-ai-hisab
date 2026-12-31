import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  formatBDT,
  formatDateBengali,
  formatMonthBengali,
  getCurrentMonthISO,
  shiftMonth,
  toBengaliNumber,
} from '../constants/defaults';
import type { CategoryRecord, TransactionRecord } from '../types/finance';

interface DashboardViewProps {
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  transactions: TransactionRecord[];
  categories: CategoryRecord[];
  monthlyBudget: number;
  onAddTransactionClick: () => void;
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
  onLoadSampleData: () => void;
  onOpenAIAdvisor: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  selectedMonth,
  onChangeMonth,
  transactions,
  categories,
  monthlyBudget,
  onAddTransactionClick,
  onEditTransaction,
  onDeleteTransaction,
  onLoadSampleData,
  onOpenAIAdvisor,
}) => {
  const [drillCategory, setDrillCategory] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Income' | 'Expense'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredDay, setHoveredDay] = useState<{ day: number; income: number; expense: number } | null>(null);

  const monthTransactions = useMemo(
    () =>
      transactions
        .filter((t) => t.date.startsWith(selectedMonth))
        .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)),
    [transactions, selectedMonth]
  );

  const prevMonth = useMemo(() => shiftMonth(selectedMonth, -1), [selectedMonth]);

  const metrics = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    for (const t of monthTransactions) {
      if (t.type === 'Income') totalIncome += t.amount;
      else totalExpense += t.amount;
    }

    const prevMonthExpense = transactions
      .filter((t) => t.date.startsWith(prevMonth) && t.type === 'Expense')
      .reduce((sum, t) => sum + t.amount, 0);

    const [y, m] = selectedMonth.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const currentMonth = getCurrentMonthISO();
    const now = new Date();
    const daysElapsed =
      selectedMonth === currentMonth
        ? Math.max(1, now.getDate())
        : selectedMonth < currentMonth
          ? daysInMonth
          : 1;

    const dailyBurnRate = totalExpense / daysElapsed;
    const projectedTotal = dailyBurnRate * daysInMonth;
    const momDeltaPct =
      prevMonthExpense > 0 ? ((totalExpense - prevMonthExpense) / prevMonthExpense) * 100 : null;

    return {
      totalIncome,
      totalExpense,
      netSavings: totalIncome - totalExpense,
      daysInMonth,
      daysElapsed,
      dailyBurnRate,
      projectedTotal,
      prevMonthExpense,
      momDeltaPct,
    };
  }, [monthTransactions, transactions, prevMonth, selectedMonth]);

  const categoryBreakdown = useMemo(() => {
    const expTotals = new Map<string, number>();
    for (const t of monthTransactions) {
      if (t.type === 'Expense') {
        expTotals.set(t.category, (expTotals.get(t.category) || 0) + t.amount);
      }
    }

    const list = Array.from(expTotals.entries()).map(([name, spent]) => {
      const catMeta = categories.find((c) => c.name === name && c.type === 'Expense');
      const limit = catMeta?.monthly_limit || 0;
      const color = catMeta?.color || '#64748b';
      const sharePct = metrics.totalExpense > 0 ? (spent / metrics.totalExpense) * 100 : 0;
      const limitPct = limit > 0 ? (spent / limit) * 100 : 0;
      return {
        name,
        spent,
        limit,
        color,
        sharePct,
        limitPct,
        isWarning: limit > 0 && limitPct >= 80,
        isOver: limit > 0 && limitPct >= 100,
      };
    });

    return list.sort((a, b) => b.spent - a.spent);
  }, [monthTransactions, categories, metrics.totalExpense]);

  const dailySeries = useMemo(() => {
    const days = Array.from({ length: metrics.daysInMonth }, (_, i) => ({
      day: i + 1,
      income: 0,
      expense: 0,
    }));
    for (const t of monthTransactions) {
      const dayNum = Number(t.date.slice(8, 10));
      if (dayNum >= 1 && dayNum <= metrics.daysInMonth) {
        if (t.type === 'Income') days[dayNum - 1].income += t.amount;
        else days[dayNum - 1].expense += t.amount;
      }
    }
    const maxVal = Math.max(
      1,
      ...days.map((d) => Math.max(d.income, d.expense))
    );
    return { days, maxVal };
  }, [monthTransactions, metrics.daysInMonth]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthTransactions.filter((t) => {
      if (drillCategory && t.category !== drillCategory) return false;
      if (typeFilter !== 'ALL' && t.type !== typeFilter) return false;
      if (q) {
        const hay = `${t.item} ${t.category} ${t.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [monthTransactions, drillCategory, typeFilter, searchQuery]);

  const overallBudgetPct = monthlyBudget > 0 ? (metrics.totalExpense / monthlyBudget) * 100 : 0;
  const overallBudgetWarning = monthlyBudget > 0 && overallBudgetPct >= 80;

  return (
    <div className="space-y-6">
      {/* Month Controls & Quick Advisor */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeMonth(shiftMonth(selectedMonth, -1));
              setDrillCategory(null);
            }}
            aria-label="আগের মাস"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {formatMonthBengali(selectedMonth)}
            </span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) {
                  onChangeMonth(e.target.value);
                  setDrillCategory(null);
                }
              }}
              aria-label="মাস নির্বাচন"
              className="text-xs text-slate-500 bg-transparent border-0 focus:outline-none cursor-pointer dark:text-slate-400"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              onChangeMonth(shiftMonth(selectedMonth, 1));
              setDrillCategory(null);
            }}
            aria-label="পরের মাস"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenAIAdvisor}
          className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-medium text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <span>AI মাসিক পরামর্শ</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">মোট আয়</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
            {formatBDT(metrics.totalIncome)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {toBengaliNumber(monthTransactions.filter((t) => t.type === 'Income').length)}টি আয়ের এন্ট্রি
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">মোট ব্যয়</span>
            <ArrowUpRight className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-rose-700 dark:text-rose-400">
            {formatBDT(metrics.totalExpense)}
          </div>
          {monthlyBudget > 0 ? (
            <div className="mt-2.5 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span
                  className={`font-medium flex items-center gap-1 ${
                    overallBudgetWarning
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {overallBudgetWarning && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                  বাজেট {formatBDT(monthlyBudget)}
                </span>
                <span className="font-mono-num text-slate-600 dark:text-slate-300">
                  {Math.round(overallBudgetPct)}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    overallBudgetPct >= 100
                      ? 'bg-rose-600'
                      : overallBudgetPct >= 80
                        ? 'bg-amber-500'
                        : 'bg-teal-600'
                  }`}
                  style={{ width: `${Math.min(100, overallBudgetPct)}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {toBengaliNumber(monthTransactions.filter((t) => t.type === 'Expense').length)}টি ব্যয়ের এন্ট্রি
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">নিট সঞ্চয়</span>
            <span className="text-xs text-slate-400 dark:text-slate-500">আয় − ব্যয়</span>
          </div>
          <div
            className={`mt-2 text-2xl sm:text-3xl font-bold font-mono-num ${
              metrics.netSavings >= 0
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {formatBDT(metrics.netSavings, true)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            ধারের হিসাব এখানে যুক্ত হয় না
          </p>
        </div>
      </div>

      {/* Burn Rate & Daily Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              দৈনিক ব্যয়ের হার (Burn Rate)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {toBengaliNumber(metrics.daysElapsed)} দিনের গড় ব্যয়ের ভিত্তিতে মাসিক পূর্বাভাস
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 py-4 border-y border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">দৈনিক গড় ব্যয়</div>
              <div className="mt-1 text-xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
                {formatBDT(Math.round(metrics.dailyBurnRate))}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">মাস শেষে সম্ভাব্য ব্যয়</div>
              <div className="mt-1 text-xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
                {formatBDT(Math.round(metrics.projectedTotal))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              গত মাস ({formatMonthBengali(prevMonth)})
            </span>
            {metrics.momDeltaPct === null ? (
              <span className="text-slate-400 dark:text-slate-500">তুলনার জন্য আগের ডেটা নেই</span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 font-medium font-mono-num ${
                  metrics.momDeltaPct > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {metrics.momDeltaPct > 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                {Math.abs(Math.round(metrics.momDeltaPct))}%{' '}
                {metrics.momDeltaPct > 0 ? 'বেশি' : 'কম'}
              </span>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                দৈনিক আয় ও ব্যয় চিত্র
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {hoveredDay
                  ? `${toBengaliNumber(hoveredDay.day)} তারিখ · আয় ${formatBDT(hoveredDay.income)} · ব্যয় ${formatBDT(hoveredDay.expense)}`
                  : 'বিস্তারিত দেখতে যেকোনো বারের ওপর কার্সার নিন বা ট্যাপ করুন'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                আয়
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
                ব্যয়
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <div className="min-w-[420px] h-36 flex items-end gap-1 pt-4">
              {dailySeries.days.map((d) => {
                const incH = Math.round((d.income / dailySeries.maxVal) * 100);
                const expH = Math.round((d.expense / dailySeries.maxVal) * 100);
                return (
                  <button
                    key={d.day}
                    type="button"
                    onMouseEnter={() => setHoveredDay(d)}
                    onFocus={() => setHoveredDay(d)}
                    onClick={() => setHoveredDay(d)}
                    className="flex-1 h-full flex flex-col justify-end items-center group focus:outline-none cursor-pointer"
                    aria-label={`${d.day} তারিখ`}
                  >
                    <div className="w-full flex items-end justify-center gap-[1px] h-28">
                      {d.income > 0 && (
                        <div
                          className="w-1.5 sm:w-2 rounded-t-xs bg-emerald-500 group-hover:bg-emerald-400 transition-all"
                          style={{ height: `${Math.max(4, incH)}%` }}
                        />
                      )}
                      {d.expense > 0 && (
                        <div
                          className="w-1.5 sm:w-2 rounded-t-xs bg-rose-500 group-hover:bg-rose-400 transition-all"
                          style={{ height: `${Math.max(4, expH)}%` }}
                        />
                      )}
                      {d.income === 0 && d.expense === 0 && (
                        <div className="w-1 h-0.5 bg-slate-200 dark:bg-slate-800" />
                      )}
                    </div>
                    <span className="mt-1 text-[10px] font-mono-num text-slate-400 dark:text-slate-500">
                      {d.day === 1 || d.day % 5 === 0 ? d.day : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Category Breakdown + Transaction Ledger Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Category Breakdown */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                খাতভিত্তিক ব্যয়
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ফিল্টার করতে যেকোনো ক্যাটাগরিতে ক্লিক করুন
              </p>
            </div>
            {drillCategory && (
              <button
                type="button"
                onClick={() => setDrillCategory(null)}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 cursor-pointer"
              >
                <FilterX className="w-3.5 h-3.5" />
                <span>ফিল্টার সরান</span>
              </button>
            )}
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              এই মাসে কোনো ব্যয়ের হিসাব নেই।
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {categoryBreakdown.map((cat) => {
                const isSelected = drillCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setDrillCategory(isSelected ? null : cat.name)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {cat.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono-num">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatBDT(cat.spent)}
                        </span>
                        <span className="text-xs text-slate-400 dark:text-slate-500 w-9 text-right">
                          {Math.round(cat.sharePct)}%
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, cat.sharePct)}%`,
                          backgroundColor: cat.isOver ? '#dc2626' : cat.isWarning ? '#d97706' : cat.color,
                        }}
                      />
                    </div>

                    {cat.limit > 0 && (
                      <div
                        className={`mt-1.5 flex items-center justify-between text-xs ${
                          cat.isOver
                            ? 'text-rose-600 dark:text-rose-400 font-medium'
                            : cat.isWarning
                              ? 'text-amber-700 dark:text-amber-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          {cat.isWarning && <AlertTriangle className="w-3 h-3 shrink-0" />}
                          {cat.isOver
                            ? 'সীমা অতিক্রম করেছে'
                            : cat.isWarning
                              ? 'সতর্কতা: সীমার ৮০%+ খরচ হয়েছে'
                              : `সীমা: ${formatBDT(cat.limit)}`}
                        </span>
                        <span className="font-mono-num">{Math.round(cat.limitPct)}%</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Filtered Transaction Ledger */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                লেনদেনের তালিকা
                {drillCategory ? ` — ${drillCategory}` : ''}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                মোট {toBengaliNumber(filteredTransactions.length)}টি লেনদেন
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['ALL', 'Expense', 'Income'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTypeFilter(tab)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                      typeFilter === tab
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab === 'ALL' ? 'সব' : tab === 'Expense' ? 'ব্যয়' : 'আয়'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onAddTransactionClick}
                className="min-h-[36px] inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 text-xs font-medium text-white hover:bg-teal-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>নতুন</span>
              </button>
            </div>
          </div>

          <div className="mt-3 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="বিবরণ, ক্যাটাগরি বা তারিখ দিয়ে খুঁজুন..."
              className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {transactions.length === 0
                  ? 'এখনো কোনো আয় বা ব্যয়ের হিসাব যোগ করা হয়নি।'
                  : 'এই ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onAddTransactionClick}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 text-sm font-medium text-white hover:bg-teal-700 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>প্রথম হিসাব যোগ করুন</span>
                </button>
                {transactions.length === 0 && (
                  <button
                    type="button"
                    onClick={onLoadSampleData}
                    className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    নমুনা ডেটা লোড করুন
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTransactions.map((tx) => {
                const catColor =
                  categories.find((c) => c.name === tx.category && c.type === tx.type)?.color ||
                  '#64748b';
                return (
                  <div
                    key={tx.id}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-2.5 h-8 rounded-full shrink-0"
                        style={{ backgroundColor: catColor }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {tx.item}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                          <span>{tx.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{formatDateBengali(tx.date)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm sm:text-base font-semibold font-mono-num ${
                          tx.type === 'Income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tx.type === 'Income' ? '+' : '-'}
                        {formatBDT(tx.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        aria-label="সম্পাদনা"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx.id)}
                        aria-label="মুছুন"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
