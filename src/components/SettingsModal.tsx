import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  Lock,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppConfig, FinanceDataset, SyncStatus } from '../types/finance';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  isOpen: boolean;
  config: AppConfig;
  dataset: FinanceDataset;
  monthlyBudget: number;
  syncStatus: SyncStatus;
  syncError: string;
  pendingQueueCount: number;
  onClose: () => void;
  onUpdateConfig: (patch: Partial<AppConfig>) => void;
  onUpsertSetting: (key: string, value: string) => Promise<void>;
  onSyncNow: (overrideConfig?: AppConfig) => Promise<{ ok: boolean; error?: string }>;
  onImportBackup: (rawJson: string) => void;
  onLoadSampleData: () => void;
  onClearLocalData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  config,
  dataset,
  monthlyBudget,
  syncStatus,
  syncError,
  pendingQueueCount,
  onClose,
  onUpdateConfig,
  onUpsertSetting,
  onSyncNow,
  onImportBackup,
  onLoadSampleData,
  onClearLocalData,
}) => {
  const [appsScriptUrl, setAppsScriptUrl] = useState(config.appsScriptUrl);
  const [secretPin, setSecretPin] = useState(config.secretPin);
  const [appLockPin, setAppLockPin] = useState(config.appLockPin);
  const [budgetInput, setBudgetInput] = useState(String(monthlyBudget || 0));
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [saving, setSaving] = useState(false);

  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAppsScriptUrl(config.appsScriptUrl);
      setSecretPin(config.secretPin);
      setAppLockPin(config.appLockPin);
      setBudgetInput(String(monthlyBudget || 0));
      setFeedback(null);
      setConfirmClear(false);
    }
  }, [isOpen, config, monthlyBudget]);

  if (!isOpen) return null;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (appLockPin && !/^\d{4}$/.test(appLockPin)) {
      setFeedback({ type: 'err', msg: 'অ্যাপ লক পিন অবশ্যই ৪ সংখ্যার হতে হবে (অথবা ফাঁকা রাখুন)।' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const nextCfg: AppConfig = {
        ...config,
        appsScriptUrl: appsScriptUrl.trim(),
        secretPin: secretPin.trim(),
        appLockPin: appLockPin.trim(),
      };
      onUpdateConfig(nextCfg);

      const cleanBudget = String(Math.max(0, Number(budgetInput) || 0));
      if (cleanBudget !== String(monthlyBudget)) {
        await onUpsertSetting('monthly_budget', cleanBudget);
      }

      if (nextCfg.appsScriptUrl && nextCfg.secretPin) {
        const res = await onSyncNow(nextCfg);
        if (res.ok) {
          setFeedback({ type: 'ok', msg: 'সেটিংস সেভ হয়েছে এবং Google Sheets সিঙ্ক সফল হয়েছে।' });
        } else {
          setFeedback({
            type: 'err',
            msg: res.error || 'সেটিংস সেভ হয়েছে, কিন্তু Google Sheets সিঙ্ক ব্যর্থ হয়েছে।',
          });
        }
      } else {
        setFeedback({ type: 'ok', msg: 'সেটিংস সফলভাবে সেভ হয়েছে।' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `amar-ai-hisab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFeedback({ type: 'ok', msg: 'JSON ব্যাকআপ ফাইল ডাউনলোড হয়েছে।' });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportBackup(String(reader.result || ''));
        setFeedback({ type: 'ok', msg: 'ব্যাকআপ ডেটা সফলভাবে ইমপোর্ট করা হয়েছে।' });
      } catch {
        setFeedback({ type: 'err', msg: 'সঠিক JSON ব্যাকআপ ফাইল নির্বাচন করুন।' });
      }
    };
    reader.readAsText(file);
    if (importRef.current) importRef.current.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">সেটিংস ও ব্যাকআপ</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Google Sheets সংযোগ, বাজেট, অ্যাপ লক এবং ডেটা ব্যাকআপ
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

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Theme & PWA Install */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">থিম:</span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ theme: 'light' })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    config.theme === 'light'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>লাইট</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ theme: 'dark' })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    config.theme === 'dark'
                      ? 'bg-slate-900 text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>ডার্ক</span>
                </button>
              </div>
            </div>

            <PWAInstallButton />
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            {/* Google Sheets Apps Script Sync */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Google Sheets ব্যাকএন্ড (ঐচ্ছিক)</span>
                </h3>
                {config.appsScriptUrl && config.secretPin && (
                  <button
                    type="button"
                    onClick={() => onSyncNow()}
                    disabled={syncStatus === 'syncing'}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                    <span>এখনই সিঙ্ক করুন</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                সংযোগ না করলে আপনার সব ডেটা ব্রাউজারে নিরাপদ থাকবে। Google Sheets-এ সিঙ্ক করতে চাইলে{' '}
                <code className="text-[11px] bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">
                  backend/Code.gs
                </code>{' '}
                ডেপ্লয় করে Web App URL ও Secret PIN এখানে দিন।
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Apps Script Web App URL
                </label>
                <input
                  type="url"
                  value={appsScriptUrl}
                  onChange={(e) => setAppsScriptUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Backend Secret PIN
                  </label>
                  <input
                    type="password"
                    value={secretPin}
                    onChange={(e) => setSecretPin(e.target.value)}
                    placeholder="আপনার SECRET_PIN"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    মাসিক মোট বাজেট (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    placeholder="০ (সীমা নেই)"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-mono-num text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* App Lock PIN */}
            <div className="pt-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>অ্যাপ লক পিন (ঐচ্ছিক, ৪ সংখ্যা)</span>
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={appLockPin}
                onChange={(e) => setAppLockPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="লক বন্ধ রাখতে ফাঁকা রাখুন"
                className="w-full sm:w-56 min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-mono-num text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {pendingQueueCount > 0 && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                অফলাইন কিউতে {pendingQueueCount}টি পরিবর্তন সিঙ্কের অপেক্ষায় আছে।
              </p>
            )}

            {syncError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{syncError}</p>
            )}

            {feedback && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                }`}
              >
                {feedback.msg}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'সেভ হচ্ছে...' : 'সেটিংস সেভ করুন'}</span>
            </button>
          </form>

          {/* Backup & Demo Data */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              ব্যাকআপ ও ডেটা ম্যানেজমেন্ট
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>JSON ব্যাকআপ ডাউনলোড</span>
              </button>

              <input
                ref={importRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>JSON ব্যাকআপ রিস্টোর</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onLoadSampleData();
                  setFeedback({ type: 'ok', msg: 'নমুনা বাংলা হিসাব লোড করা হয়েছে।' });
                }}
                className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/40 cursor-pointer"
              >
                নমুনা ডেটা লোড করুন
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>লোকাল ডেটা মুছুন</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-rose-600 dark:text-rose-400">নিশ্চিত?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearLocalData();
                      setConfirmClear(false);
                      setFeedback({ type: 'ok', msg: 'সব লোকাল ডেটা মুছে ফেলা হয়েছে।' });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-xs font-medium text-white cursor-pointer"
                  >
                    হ্যাঁ, মুছুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs dark:border-slate-700 cursor-pointer"
                  >
                    না
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
