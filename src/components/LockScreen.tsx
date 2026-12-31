import React, { useState } from 'react';
import { Delete, Lock } from 'lucide-react';

interface LockScreenProps {
  expectedPin: string;
  onUnlock: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ expectedPin, onUnlock }) => {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (d: string) => {
    if (entered.length >= 4) return;
    const next = entered + d;
    setEntered(next);
    setError(false);

    if (next.length === 4) {
      if (next === expectedPin) {
        onUnlock();
      } else {
        setError(true);
        window.setTimeout(() => {
          setEntered('');
        }, 450);
      }
    }
  };

  const handleBackspace = () => {
    setEntered((prev) => prev.slice(0, -1));
    setError(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="w-full max-w-xs rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto dark:bg-teal-950/60 dark:text-teal-400">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
          আমার AI হিসাব
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          অ্যাপ আনলক করতে ৪ সংখ্যার পিন দিন
        </p>

        <div className="mt-6 flex items-center justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-3.5 h-3.5 rounded-full border transition-colors ${
                error
                  ? 'border-rose-600 bg-rose-600'
                  : idx < entered.length
                    ? 'border-teal-600 bg-teal-600'
                    : 'border-slate-300 dark:border-slate-700'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
            ভুল পিন! আবার চেষ্টা করুন।
          </p>
        )}

        <div className="mt-7 grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="min-h-[50px] rounded-xl border border-slate-200 bg-slate-50 text-lg font-semibold font-mono-num text-slate-900 hover:bg-slate-100 active:scale-95 transition-transform dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              {digit}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="min-h-[50px] rounded-xl border border-slate-200 bg-slate-50 text-lg font-semibold font-mono-num text-slate-900 hover:bg-slate-100 active:scale-95 transition-transform dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="মুছুন"
            className="min-h-[50px] rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-600 hover:bg-slate-100 active:scale-95 transition-transform dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
