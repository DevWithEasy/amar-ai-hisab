import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  HandCoins,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatBDT,
  formatDateBengali,
  LOAN_TYPE_META,
  toBengaliNumber,
} from '../constants/defaults';
import type { LoanRecord, LoanType } from '../types/finance';

interface PersonSummary {
  person: string;
  borrowedNet: number; // sum(BORROW) - sum(REPAY_BORROW)
  lentNet: number; // sum(LEND) - sum(REPAY_LEND)
  netBalance: number; // lentNet - borrowedNet (>0 receivable, <0 payable)
  records: LoanRecord[];
  lastDate: string;
}

interface LoansViewProps {
  loans: LoanRecord[];
  onAddLoan: (preset?: { person?: string; type?: LoanType; amount?: number }) => void;
  onEditLoan: (loan: LoanRecord) => void;
  onDeleteLoan: (id: string) => Promise<void>;
}

export const LoansView: React.FC<LoansViewProps> = ({
  loans,
  onAddLoan,
  onEditLoan,
  onDeleteLoan,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSettled, setShowSettled] = useState(false);
  const [selectedPersonName, setSelectedPersonName] = useState<string | null>(null);

  const { activePeople, settledPeople, totalReceivable, totalPayable } = useMemo(() => {
    const map = new Map<string, LoanRecord[]>();
    for (const loan of loans) {
      const name = loan.person.trim() || 'অজানা';
      const arr = map.get(name) || [];
      arr.push(loan);
      map.set(name, arr);
    }

    const summaries: PersonSummary[] = Array.from(map.entries()).map(([person, records]) => {
      let borrow = 0;
      let repayBorrow = 0;
      let lend = 0;
      let repayLend = 0;

      const sorted = [...records].sort(
        (a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)
      );

      for (const r of sorted) {
        if (r.type === 'BORROW') borrow += r.amount;
        else if (r.type === 'REPAY_BORROW') repayBorrow += r.amount;
        else if (r.type === 'LEND') lend += r.amount;
        else if (r.type === 'REPAY_LEND') repayLend += r.amount;
      }

      const borrowedNet = borrow - repayBorrow;
      const lentNet = lend - repayLend;
      const netBalance = lentNet - borrowedNet;

      return {
        person,
        borrowedNet,
        lentNet,
        netBalance,
        records: sorted,
        lastDate: sorted[0]?.date || '',
      };
    });

    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? summaries.filter((s) => s.person.toLowerCase().includes(q))
      : summaries;

    const active = filtered
      .filter((s) => Math.abs(s.netBalance) > 0.01)
      .sort((a, b) => Math.abs(b.netBalance) - Math.abs(a.netBalance));

    const settled = filtered
      .filter((s) => Math.abs(s.netBalance) <= 0.01)
      .sort((a, b) => b.lastDate.localeCompare(a.lastDate));

    let recv = 0;
    let pay = 0;
    for (const s of summaries) {
      if (s.netBalance > 0) recv += s.netBalance;
      else if (s.netBalance < 0) pay += Math.abs(s.netBalance);
    }

    return {
      activePeople: active,
      settledPeople: settled,
      totalReceivable: recv,
      totalPayable: pay,
    };
  }, [loans, searchQuery]);

  const selectedPerson = useMemo(() => {
    if (!selectedPersonName) return null;
    return (
      activePeople.find((p) => p.person === selectedPersonName) ||
      settledPeople.find((p) => p.person === selectedPersonName) ||
      null
    );
  }, [selectedPersonName, activePeople, settledPeople]);

  const netPosition = totalReceivable - totalPayable;

  return (
    <div className="space-y-6">
      {/* Header & CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            ধারের খাতা (সব মাসের সমন্বিত হিসাব)
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            ব্যক্তিভিত্তিক পাওনা, দেনা ও আংশিক পরিশোধের সম্পূর্ণ বিবরণ
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAddLoan()}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-medium text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন ধার লিখুন</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
            মোট পাওনা (আমি পাবো)
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
            {formatBDT(totalReceivable)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {toBengaliNumber(activePeople.filter((p) => p.netBalance > 0).length)} জনের কাছে পাওনা
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
            মোট দেনা (আমি দেবো)
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-rose-700 dark:text-rose-400">
            {formatBDT(totalPayable)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {toBengaliNumber(activePeople.filter((p) => p.netBalance < 0).length)} জনকে পরিশোধযোগ্য
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
            নিট অবস্থান
          </div>
          <div
            className={`mt-2 text-2xl sm:text-3xl font-bold font-mono-num ${
              netPosition >= 0
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {formatBDT(netPosition, true)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {netPosition >= 0 ? 'সার্বিকভাবে আপনি পাওনাদার' : 'সার্বিকভাবে আপনার দেনা বেশি'}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ব্যক্তির নাম দিয়ে খুঁজুন..."
          className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>

      {/* Active People List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            চলমান হিসাব ({toBengaliNumber(activePeople.length)})
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            বিস্তারিত দেখতে নামে ক্লিক করুন
          </span>
        </div>

        {activePeople.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <HandCoins className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {loans.length === 0
                ? 'ধারের খাতায় এখনো কোনো হিসাব নেই।'
                : 'এই মুহূর্তে কোনো বকেয়া দেনা-পাওনা নেই।'}
            </p>
            <button
              type="button"
              onClick={() => onAddLoan()}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 text-sm font-medium text-white hover:bg-teal-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ধারের হিসাব যোগ করুন</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
            {activePeople.map((item) => {
              const isReceivable = item.netBalance > 0;
              return (
                <div
                  key={item.person}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPersonName(item.person)}
                    className="flex-1 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 p-2 -m-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-sm font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {item.person.slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.person}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {isReceivable ? 'আমি পাবো (পাওনা)' : 'আমি দেবো (দেনা)'} ·{' '}
                          {toBengaliNumber(item.records.length)}টি লেনদেন · শেষ:{' '}
                          <span className="font-mono-num">{formatDateBengali(item.lastDate)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-base font-bold font-mono-num ${
                          isReceivable
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {formatBDT(Math.abs(item.netBalance))}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onAddLoan({
                        person: item.person,
                        type: isReceivable ? 'REPAY_LEND' : 'REPAY_BORROW',
                        amount: Math.abs(item.netBalance),
                      })
                    }
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isReceivable ? 'ফেরত নিন' : 'শোধ করুন'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Collapsible Settled Section */}
      {settledPeople.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setShowSettled((prev) => !prev)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                পরিশোধিত / Settled ({toBengaliNumber(settledPeople.length)})
              </h3>
            </div>
            {showSettled ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {showSettled && (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {settledPeople.map((item) => (
                <button
                  key={item.person}
                  type="button"
                  onClick={() => setSelectedPersonName(item.person)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-2 -mx-2 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {item.person}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {toBengaliNumber(item.records.length)}টি লেনদেন · শেষ:{' '}
                      <span className="font-mono-num">{formatDateBengali(item.lastDate)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-400 font-mono-num">
                      ৳0 (পরিশোধিত)
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Person History Modal */}
      {selectedPerson && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
          <div className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {selectedPerson.person}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {selectedPerson.netBalance > 0 ? (
                    <span>
                      আপনি পাবেন:{' '}
                      <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
                        {formatBDT(selectedPerson.netBalance)}
                      </strong>
                    </span>
                  ) : selectedPerson.netBalance < 0 ? (
                    <span>
                      আপনি দেবেন:{' '}
                      <strong className="font-mono-num text-rose-700 dark:text-rose-400">
                        {formatBDT(Math.abs(selectedPerson.netBalance))}
                      </strong>
                    </span>
                  ) : (
                    <span className="text-teal-700 dark:text-teal-400 font-medium">
                      সম্পূর্ণ পরিশোধিত (৳0)
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPersonName(null)}
                aria-label="বন্ধ করুন"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 divide-y divide-slate-100 dark:divide-slate-800">
              {selectedPerson.records.map((rec) => {
                const meta = LOAN_TYPE_META[rec.type];
                return (
                  <div key={rec.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {meta.label}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono-num">{formatDateBengali(rec.date)}</span>
                        {rec.note && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{rec.note}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-sm font-semibold font-mono-num mr-1 ${
                          meta.tone === 'credit'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {formatBDT(rec.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditLoan(rec)}
                        aria-label="সম্পাদনা"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLoan(rec.id)}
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

            <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3">
              {selectedPerson.netBalance !== 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const p = selectedPerson.person;
                    const t: LoanType =
                      selectedPerson.netBalance > 0 ? 'REPAY_LEND' : 'REPAY_BORROW';
                    const amt = Math.abs(selectedPerson.netBalance);
                    setSelectedPersonName(null);
                    onAddLoan({ person: p, type: t, amount: amt });
                  }}
                  className="flex-1 min-h-[44px] rounded-xl bg-teal-600 px-4 text-sm font-medium text-white hover:bg-teal-700 cursor-pointer"
                >
                  {selectedPerson.netBalance > 0 ? 'টাকা ফেরত নিন (শোধ)' : 'ধার শোধ করুন'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const p = selectedPerson.person;
                    setSelectedPersonName(null);
                    onAddLoan({ person: p });
                  }}
                  className="flex-1 min-h-[44px] rounded-xl bg-teal-600 px-4 text-sm font-medium text-white hover:bg-teal-700 cursor-pointer"
                >
                  নতুন লেনদেন যোগ করুন
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedPersonName(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
