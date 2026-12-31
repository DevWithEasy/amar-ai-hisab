import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getTodayISO, LOAN_TYPE_META } from '../constants/defaults';
import type { LoanRecord, LoanType } from '../types/finance';

interface LoanModalProps {
  isOpen: boolean;
  initialData?: LoanRecord | null;
  presetPerson?: string;
  presetType?: LoanType;
  presetAmount?: number;
  knownPeople: string[];
  onClose: () => void;
  onSave: (payload: Omit<LoanRecord, 'id' | 'created_at'>, editingId?: string) => Promise<void>;
}

const LOAN_TYPES: LoanType[] = ['LEND', 'REPAY_LEND', 'BORROW', 'REPAY_BORROW'];

export const LoanModal: React.FC<LoanModalProps> = ({
  isOpen,
  initialData,
  presetPerson,
  presetType,
  presetAmount,
  knownPeople,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<LoanType>('LEND');
  const [date, setDate] = useState(getTodayISO());
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setType(initialData.type);
      setDate(initialData.date || getTodayISO());
      setPerson(initialData.person);
      setAmount(String(initialData.amount));
      setNote(initialData.note || '');
    } else {
      setType(presetType || 'LEND');
      setDate(getTodayISO());
      setPerson(presetPerson || '');
      setAmount(presetAmount && presetAmount > 0 ? String(presetAmount) : '');
      setNote('');
    }
    setError('');
  }, [isOpen, initialData, presetPerson, presetType, presetAmount]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!person.trim()) {
      setError('ব্যক্তির নাম লিখুন।');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          date,
          person: person.trim(),
          type,
          amount: numAmount,
          note: note.trim(),
        },
        initialData?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'সংরক্ষণ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {initialData ? 'ধারের এন্ট্রি সম্পাদনা' : 'নতুন ধারের হিসাব'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {LOAN_TYPES.map((lt) => {
              const meta = LOAN_TYPE_META[lt];
              const active = type === lt;
              return (
                <button
                  key={lt}
                  type="button"
                  onClick={() => setType(lt)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? meta.tone === 'credit'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : 'border-rose-600 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-200'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <div>{meta.label}</div>
                  <div className="text-[11px] opacity-75 mt-0.5">{meta.signLabel}</div>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              ব্যক্তির নাম
            </label>
            <input
              type="text"
              required
              list="known-loan-people"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              placeholder="যেমন: করিম ভাই, রাফি"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <datalist id="known-loan-people">
              {knownPeople.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                টাকার পরিমাণ (৳)
              </label>
              <input
                type="number"
                step="any"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="১০০০"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-base font-mono-num text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                তারিখ
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-mono-num text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              নোট (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: বিকাশে পাঠানো হয়েছে"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[44px] rounded-xl bg-teal-600 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : initialData ? 'আপডেট করুন' : 'সেভ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
