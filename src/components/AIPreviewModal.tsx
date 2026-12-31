import React, { useEffect, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { generateId, getTodayISO } from '../constants/defaults';
import type { AIExtractedEntry, CategoryRecord, LoanType, TransactionType } from '../types/finance';

interface AIPreviewModalProps {
  isOpen: boolean;
  initialEntries: AIExtractedEntry[];
  summary: string;
  categories: CategoryRecord[];
  onClose: () => void;
  onConfirmSave: (entries: AIExtractedEntry[]) => Promise<void>;
}

const ALL_TYPES: Array<{ value: TransactionType | LoanType; label: string; kind: 'transaction' | 'loan' }> = [
  { value: 'Expense', label: 'ব্যয় (Expense)', kind: 'transaction' },
  { value: 'Income', label: 'আয় (Income)', kind: 'transaction' },
  { value: 'LEND', label: 'ধার দিলাম (Lend)', kind: 'loan' },
  { value: 'REPAY_LEND', label: 'ধার ফেরত পেলাম', kind: 'loan' },
  { value: 'BORROW', label: 'ধার নিলাম (Borrow)', kind: 'loan' },
  { value: 'REPAY_BORROW', label: 'ধার শোধ করলাম', kind: 'loan' },
];

export const AIPreviewModal: React.FC<AIPreviewModalProps> = ({
  isOpen,
  initialEntries,
  summary,
  categories,
  onClose,
  onConfirmSave,
}) => {
  const [rows, setRows] = useState<AIExtractedEntry[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRows(initialEntries);
    }
  }, [isOpen, initialEntries]);

  if (!isOpen) return null;

  const updateRow = (tempId: string, patch: Partial<AIExtractedEntry>) => {
    setRows((prev) => prev.map((r) => (r.tempId === tempId ? { ...r, ...patch } : r)));
  };

  const handleTypeChange = (tempId: string, nextType: TransactionType | LoanType) => {
    const meta = ALL_TYPES.find((t) => t.value === nextType);
    const kind = meta?.kind || 'transaction';
    const matchingCat =
      kind === 'transaction'
        ? categories.find((c) => c.type === nextType)?.name ||
          (nextType === 'Income' ? 'অন্যান্য আয়' : 'অন্যান্য খরচ')
        : '';

    updateRow(tempId, {
      type: nextType,
      entryKind: kind,
      category: matchingCat,
    });
  };

  const addBlankRow = () => {
    const firstCat = categories.find((c) => c.type === 'Expense')?.name || 'অন্যান্য খরচ';
    setRows((prev) => [
      ...prev,
      {
        tempId: generateId('ai'),
        entryKind: 'transaction',
        date: getTodayISO(),
        type: 'Expense',
        category: firstCat,
        item: '',
        person: '',
        note: '',
        amount: 0,
      },
    ]);
  };

  const removeRow = (tempId: string) => {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const handleConfirm = async () => {
    const valid = rows.filter((r) => Number(r.amount) > 0);
    if (valid.length === 0) return;
    setSaving(true);
    try {
      await onConfirmSave(valid);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              AI বিশ্লেষণ যাচাই করুন
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {summary || 'সেভ করার আগে প্রতিটি এন্ট্রির ধরন, খাত ও পরিমাণ যাচাই বা সম্পাদনা করতে পারেন।'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {rows.length === 0 ? (
            <p className="text-sm text-center text-slate-500 py-8">
              কোনো এন্ট্রি পাওয়া যায়নি। চাইলে নিচের বাটন থেকে নতুন সারি যোগ করুন।
            </p>
          ) : (
            rows.map((row, idx) => {
              const isLoan = row.entryKind === 'loan';
              const txCats = categories.filter((c) => c.type === row.type);

              return (
                <div
                  key={row.tempId}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      এন্ট্রি #{idx + 1} · {isLoan ? 'ধারের খাতা' : 'আয়-ব্যয়'}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeRow(row.tempId)}
                      aria-label="সারি মুছুন"
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        ধরন
                      </label>
                      <select
                        value={row.type}
                        onChange={(e) =>
                          handleTypeChange(row.tempId, e.target.value as TransactionType | LoanType)
                        }
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {ALL_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        তারিখ
                      </label>
                      <input
                        type="date"
                        value={row.date}
                        onChange={(e) => updateRow(row.tempId, { date: e.target.value })}
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono-num text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        পরিমাণ (৳)
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="1"
                        value={row.amount || ''}
                        onChange={(e) =>
                          updateRow(row.tempId, { amount: Number(e.target.value) || 0 })
                        }
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-mono-num text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  {isLoan ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          ব্যক্তির নাম
                        </label>
                        <input
                          type="text"
                          value={row.person}
                          onChange={(e) => updateRow(row.tempId, { person: e.target.value })}
                          placeholder="ব্যক্তির নাম"
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          নোট
                        </label>
                        <input
                          type="text"
                          value={row.note}
                          onChange={(e) => updateRow(row.tempId, { note: e.target.value })}
                          placeholder="বিবরণ / নোট"
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          ক্যাটাগরি
                        </label>
                        <select
                          value={row.category}
                          onChange={(e) => updateRow(row.tempId, { category: e.target.value })}
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {txCats.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          বিবরণ
                        </label>
                        <input
                          type="text"
                          value={row.item}
                          onChange={(e) => updateRow(row.tempId, { item: e.target.value })}
                          placeholder="আইটেমের নাম"
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}

          <button
            type="button"
            onClick={addBlankRow}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>আরও একটি সারি যোগ করুন</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={saving || rows.filter((r) => r.amount > 0).length === 0}
            onClick={handleConfirm}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>
              {saving
                ? 'সেভ হচ্ছে...'
                : `নিশ্চিত করে সেভ করুন (${rows.filter((r) => r.amount > 0).length})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
