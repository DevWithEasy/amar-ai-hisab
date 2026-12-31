import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getTodayISO } from '../constants/defaults';
import type { CategoryRecord, TransactionRecord, TransactionType } from '../types/finance';

interface TransactionModalProps {
  isOpen: boolean;
  initialData?: TransactionRecord | null;
  categories: CategoryRecord[];
  onClose: () => void;
  onSave: (payload: Omit<TransactionRecord, 'id' | 'created_at'>, editingId?: string) => Promise<void>;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  initialData,
  categories,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<TransactionType>('Expense');
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState('');
  const [item, setItem] = useState('');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setType(initialData.type);
      setDate(initialData.date || getTodayISO());
      setCategory(initialData.category);
      setItem(initialData.item);
      setAmount(String(initialData.amount));
    } else {
      setType('Expense');
      setDate(getTodayISO());
      const firstExp = categories.find((c) => c.type === 'Expense')?.name || 'অন্যান্য খরচ';
      setCategory(firstExp);
      setItem('');
      setAmount('');
    }
    setError('');
  }, [isOpen, initialData, categories]);

  const filteredCategories = categories.filter((c) => c.type === type);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (matching.length > 0 && !matching.some((c) => c.name === category)) {
      setCategory(matching[0].name);
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!date) {
      setError('তারিখ নির্বাচন করুন।');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    if (!item.trim()) {
      setError('বিবরণ লিখুন (যেমন: দুপুরের খাবার, বাসা ভাড়া)।');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          date,
          type,
          category: category || (type === 'Income' ? 'অন্যান্য আয়' : 'অন্যান্য খরচ'),
          item: item.trim(),
          amount: numAmount,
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
            {initialData ? 'হিসাব সম্পাদনা করুন' : 'নতুন আয় / ব্যয় যোগ করুন'}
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
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => handleTypeChange('Expense')}
              className={`min-h-[42px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                type === 'Expense'
                  ? 'bg-white text-rose-700 shadow-sm dark:bg-slate-900 dark:text-rose-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              ব্যয় (Expense)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('Income')}
              className={`min-h-[42px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                type === 'Income'
                  ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              আয় (Income)
            </button>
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
                placeholder="৫০০"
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
              ক্যাটাগরি / খাত
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {filteredCategories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              বিবরণ
            </label>
            <input
              type="text"
              required
              value={item}
              onChange={(e) => setItem(e.target.value)}
              placeholder={type === 'Expense' ? 'যেমন: মাছ, সবজি ও চাল বাজার' : 'যেমন: মাসিক বেতন / প্রজেক্ট'}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
          )}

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
