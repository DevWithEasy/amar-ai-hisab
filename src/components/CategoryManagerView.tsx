import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { CATEGORY_COLORS, formatBDT } from '../constants/defaults';
import type { CategoryRecord, TransactionType } from '../types/finance';

interface CategoryManagerViewProps {
  categories: CategoryRecord[];
  onAdd: (cat: Omit<CategoryRecord, 'id'>) => Promise<unknown>;
  onUpdate: (id: string, patch: Partial<CategoryRecord>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const CategoryManagerView: React.FC<CategoryManagerViewProps> = ({
  categories,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const [filterType, setFilterType] = useState<TransactionType>('Expense');
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('Expense');
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [limit, setLimit] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#0d9488');
  const [editLimit, setEditLimit] = useState('0');
  const [busy, setBusy] = useState(false);

  const visible = categories.filter((c) => c.type === filterType);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onAdd({
        name: name.trim(),
        type,
        color,
        monthly_limit: Number(limit) || 0,
      });
      setName('');
      setLimit('');
      setFilterType(type);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (cat: CategoryRecord) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
    setEditLimit(String(cat.monthly_limit || 0));
  };

  const saveEdit = async (id: string) => {
    if (!editName.trim()) return;
    setBusy(true);
    try {
      await onUpdate(id, {
        name: editName.trim(),
        color: editColor,
        monthly_limit: Number(editLimit) || 0,
      });
      setEditingId(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          নতুন ক্যাটাগরি যোগ করুন
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          খরচের খাত ও মাসিক সীমা (Limit) নির্ধারণ করলে বাজেট অতিক্রমের আগে সতর্কতা পাবেন।
        </p>

        <form onSubmit={handleCreate} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setType('Expense')}
              className={`min-h-[42px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                type === 'Expense'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              ব্যয়ের খাত
            </button>
            <button
              type="button"
              onClick={() => setType('Income')}
              className={`min-h-[42px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                type === 'Income'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              আয়ের খাত
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              ক্যাটাগরির নাম
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="যেমন: ইন্টারনেট ও মোবাইল বিল"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              মাসিক বাজেট সীমা (৳) — ০ মানে কোনো সীমা নেই
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="যেমন: ৫০০০"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-num text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              রং নির্বাচন করুন
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Color ${hex}`}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-transform cursor-pointer ${
                    color === hex ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-105' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {color === hex && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>ক্যাটাগরি যোগ করুন</span>
          </button>
        </form>
      </section>

      <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            সক্রিয় ক্যাটাগরি তালিকা
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setFilterType('Expense')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                filterType === 'Expense'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              ব্যয় ({categories.filter((c) => c.type === 'Expense').length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('Income')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                filterType === 'Income'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              আয় ({categories.filter((c) => c.type === 'Income').length})
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
          {visible.map((cat) => {
            const isEditing = editingId === cat.id;
            return (
              <div key={cat.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {isEditing ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <input
                      type="number"
                      min="0"
                      value={editLimit}
                      onChange={(e) => setEditLimit(e.target.value)}
                      placeholder="মাসিক সীমা"
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono-num dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editColor}
                        onChange={(e) => setEditColor(e.target.value)}
                        className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => saveEdit(cat.id)}
                        className="min-h-[40px] px-3 rounded-lg bg-teal-600 text-xs font-medium text-white hover:bg-teal-700 cursor-pointer"
                      >
                        সেভ
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="বাতিল"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {cat.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                          {cat.monthly_limit > 0
                            ? `মাসিক সীমা: ${formatBDT(cat.monthly_limit)}`
                            : 'সীমা নির্ধারিত নয়'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        aria-label="সম্পাদনা"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(cat.id)}
                        aria-label="মুছুন"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
