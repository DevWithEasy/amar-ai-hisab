import React from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import type { AIAdvice } from '../types/finance';

interface AIAdvisorModalProps {
  isOpen: boolean;
  monthLabel: string;
  loading: boolean;
  error: string;
  advice: AIAdvice | null;
  onClose: () => void;
  onRefresh: () => void;
}

export const AIAdvisorModal: React.FC<AIAdvisorModalProps> = ({
  isOpen,
  monthLabel,
  loading,
  error,
  advice,
  onClose,
  onRefresh,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>AI মাসিক পরামর্শ — {monthLabel}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              আপনার খরচের ধরন ও বাজেট বিশ্লেষণ করে ব্যক্তিগত পরামর্শ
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

        <div className="py-5 space-y-4">
          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
              <p className="text-sm">আপনার মাসিক হিসাব বিশ্লেষণ করা হচ্ছে...</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          ) : advice ? (
            <>
              <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-4 text-sm font-semibold text-teal-950 dark:bg-teal-950/40 dark:border-teal-900 dark:text-teal-200">
                {advice.headline}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  মূল পর্যবেক্ষণ
                </h3>
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc list-inside">
                  {advice.observations?.map((obs, idx) => (
                    <li key={idx}>{obs}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  করণীয় ও সঞ্চয় টিপস
                </h3>
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-decimal list-inside">
                  {advice.actionSteps?.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ul>
              </div>
            </>
          ) : null}
        </div>

        <div className="pt-2 flex items-center gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            আবার বিশ্লেষণ করুন
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl bg-teal-600 text-sm font-medium text-white hover:bg-teal-700 cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
