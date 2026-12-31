import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createSampleDataset, DEFAULT_DATASET, generateId } from '../constants/defaults';
import {
  flushPendingQueue,
  isSheetsConfigured,
  pushOperationToSheets,
  syncAllFromSheets,
} from '../services/sheetsApi';
import {
  loadConfig,
  loadDataset,
  loadPendingQueue,
  normalizeDataset,
  saveConfig,
  saveDataset,
  savePendingQueue,
} from '../services/storage';
import type {
  AppConfig,
  CategoryRecord,
  FinanceDataset,
  LoanRecord,
  PendingOp,
  PendingOpInput,
  SyncStatus,
  TransactionRecord,
} from '../types/finance';
import { useOnlineStatus } from './useOnlineStatus';

export function useFinanceStore() {
  const isOnline = useOnlineStatus();
  const [config, setConfigState] = useState<AppConfig>(() => loadConfig());
  const [dataset, setDatasetState] = useState<FinanceDataset>(() => loadDataset());
  const [pendingQueue, setPendingQueueState] = useState<PendingOp[]>(() => loadPendingQueue());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => {
    const cfg = loadConfig();
    if (!isSheetsConfigured(cfg)) return 'local';
    return navigator.onLine ? 'syncing' : 'offline';
  });
  const [syncError, setSyncError] = useState<string>('');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  const configRef = useRef(config);
  configRef.current = config;
  const queueRef = useRef(pendingQueue);
  queueRef.current = pendingQueue;

  // Apply theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (config.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [config.theme]);

  const commitDataset = useCallback((updater: (prev: FinanceDataset) => FinanceDataset) => {
    setDatasetState((prev) => {
      const next = updater(prev);
      saveDataset(next);
      return next;
    });
  }, []);

  const commitQueue = useCallback((updater: (prev: PendingOp[]) => PendingOp[]) => {
    setPendingQueueState((prev) => {
      const next = updater(prev);
      savePendingQueue(next);
      return next;
    });
  }, []);

  const updateConfig = useCallback((patch: Partial<AppConfig>) => {
    setConfigState((prev) => {
      const next = { ...prev, ...patch };
      saveConfig(next);
      return next;
    });
  }, []);

  const enqueueAndPush = useCallback(
    async (opWithoutMeta: PendingOpInput) => {
      const op: PendingOp = {
        ...opWithoutMeta,
        opId: generateId('op'),
        createdAt: new Date().toISOString(),
      };

      const cfg = configRef.current;
      if (!isSheetsConfigured(cfg)) {
        setSyncStatus('local');
        return;
      }

      if (!navigator.onLine) {
        commitQueue((prev) => [...prev, op]);
        setSyncStatus('offline');
        return;
      }

      try {
        setSyncStatus('syncing');
        setSyncError('');
        await pushOperationToSheets(cfg, op);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        commitQueue((prev) => [...prev, op]);
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'সিঙ্ক করতে সমস্যা হয়েছে।');
      }
    },
    [commitQueue]
  );

  const syncNow = useCallback(
    async (overrideConfig?: AppConfig) => {
      const cfg = overrideConfig ?? configRef.current;
      if (!isSheetsConfigured(cfg)) {
        setSyncStatus('local');
        setSyncError('');
        return { ok: true, localOnly: true };
      }
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return { ok: false, error: 'ইন্টারনেট সংযোগ নেই।' };
      }

      setSyncStatus('syncing');
      setSyncError('');

      try {
        const currentQueue = queueRef.current;
        if (currentQueue.length > 0) {
          const flushed = await flushPendingQueue(cfg, currentQueue);
          commitQueue(() => flushed.remaining);
          if (flushed.error) {
            setSyncStatus('error');
            setSyncError(flushed.error);
            return { ok: false, error: flushed.error };
          }
        }

        const remoteData = await syncAllFromSheets(cfg);
        commitDataset(() => remoteData);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google Sheets সিঙ্ক ব্যর্থ হয়েছে।';
        setSyncStatus('error');
        setSyncError(msg);
        return { ok: false, error: msg };
      }
    },
    [commitDataset, commitQueue]
  );

  // Initial background sync and auto-flush on reconnect
  useEffect(() => {
    if (!isSheetsConfigured(configRef.current)) {
      setSyncStatus('local');
      return;
    }
    if (isOnline) {
      void syncNow();
    } else {
      setSyncStatus('offline');
    }
  }, [isOnline, syncNow]);

  // Transactions CRUD
  const addTransactions = useCallback(
    async (items: Array<Omit<TransactionRecord, 'id' | 'created_at'>>) => {
      const nowIso = new Date().toISOString();
      const created: TransactionRecord[] = items.map((item) => ({
        ...item,
        id: generateId('tx'),
        amount: Number(item.amount) || 0,
        created_at: nowIso,
      }));
      commitDataset((prev) => ({
        ...prev,
        Transactions: [...created, ...prev.Transactions],
      }));
      await enqueueAndPush({
        action: 'create',
        sheet: 'Transactions',
        data: created.length === 1 ? created[0] : created,
      });
      return created;
    },
    [commitDataset, enqueueAndPush]
  );

  const updateTransaction = useCallback(
    async (id: string, patch: Partial<TransactionRecord>) => {
      commitDataset((prev) => ({
        ...prev,
        Transactions: prev.Transactions.map((t) =>
          t.id === id ? { ...t, ...patch, amount: patch.amount !== undefined ? Number(patch.amount) : t.amount } : t
        ),
      }));
      await enqueueAndPush({
        action: 'update',
        sheet: 'Transactions',
        id,
        data: patch,
      });
    },
    [commitDataset, enqueueAndPush]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      commitDataset((prev) => ({
        ...prev,
        Transactions: prev.Transactions.filter((t) => t.id !== id),
      }));
      await enqueueAndPush({
        action: 'delete',
        sheet: 'Transactions',
        id,
      });
    },
    [commitDataset, enqueueAndPush]
  );

  // Loans CRUD
  const addLoans = useCallback(
    async (items: Array<Omit<LoanRecord, 'id' | 'created_at'>>) => {
      const nowIso = new Date().toISOString();
      const created: LoanRecord[] = items.map((item) => ({
        ...item,
        id: generateId('ln'),
        amount: Number(item.amount) || 0,
        created_at: nowIso,
      }));
      commitDataset((prev) => ({
        ...prev,
        Loans: [...created, ...prev.Loans],
      }));
      await enqueueAndPush({
        action: 'create',
        sheet: 'Loans',
        data: created.length === 1 ? created[0] : created,
      });
      return created;
    },
    [commitDataset, enqueueAndPush]
  );

  const updateLoan = useCallback(
    async (id: string, patch: Partial<LoanRecord>) => {
      commitDataset((prev) => ({
        ...prev,
        Loans: prev.Loans.map((l) =>
          l.id === id ? { ...l, ...patch, amount: patch.amount !== undefined ? Number(patch.amount) : l.amount } : l
        ),
      }));
      await enqueueAndPush({
        action: 'update',
        sheet: 'Loans',
        id,
        data: patch,
      });
    },
    [commitDataset, enqueueAndPush]
  );

  const deleteLoan = useCallback(
    async (id: string) => {
      commitDataset((prev) => ({
        ...prev,
        Loans: prev.Loans.filter((l) => l.id !== id),
      }));
      await enqueueAndPush({
        action: 'delete',
        sheet: 'Loans',
        id,
      });
    },
    [commitDataset, enqueueAndPush]
  );

  // Categories CRUD
  const addCategory = useCallback(
    async (cat: Omit<CategoryRecord, 'id'>) => {
      const created: CategoryRecord = {
        ...cat,
        id: generateId('cat'),
        monthly_limit: Number(cat.monthly_limit) || 0,
      };
      commitDataset((prev) => ({
        ...prev,
        Categories: [...prev.Categories, created],
      }));
      await enqueueAndPush({
        action: 'create',
        sheet: 'Categories',
        data: created,
      });
      return created;
    },
    [commitDataset, enqueueAndPush]
  );

  const updateCategory = useCallback(
    async (id: string, patch: Partial<CategoryRecord>) => {
      commitDataset((prev) => {
        const oldCat = prev.Categories.find((c) => c.id === id);
        const updatedCats = prev.Categories.map((c) =>
          c.id === id
            ? {
                ...c,
                ...patch,
                monthly_limit:
                  patch.monthly_limit !== undefined ? Number(patch.monthly_limit) : c.monthly_limit,
              }
            : c
        );
        // Keep existing transactions synced if category was renamed
        const renamed = oldCat && patch.name && patch.name !== oldCat.name;
        const updatedTx = renamed
          ? prev.Transactions.map((t) =>
              t.category === oldCat.name && t.type === oldCat.type ? { ...t, category: patch.name! } : t
            )
          : prev.Transactions;
        return {
          ...prev,
          Categories: updatedCats,
          Transactions: updatedTx,
        };
      });
      await enqueueAndPush({
        action: 'update',
        sheet: 'Categories',
        id,
        data: patch,
      });
    },
    [commitDataset, enqueueAndPush]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      commitDataset((prev) => ({
        ...prev,
        Categories: prev.Categories.filter((c) => c.id !== id),
      }));
      await enqueueAndPush({
        action: 'delete',
        sheet: 'Categories',
        id,
      });
    },
    [commitDataset, enqueueAndPush]
  );

  // Settings key-value upsert
  const upsertSetting = useCallback(
    async (key: string, value: string) => {
      commitDataset((prev) => {
        const exists = prev.Settings.some((s) => s.key === key);
        const nextSettings = exists
          ? prev.Settings.map((s) => (s.key === key ? { ...s, value } : s))
          : [...prev.Settings, { key, value }];
        return { ...prev, Settings: nextSettings };
      });
      await enqueueAndPush({
        action: 'upsertSetting',
        key,
        value,
      });
    },
    [commitDataset, enqueueAndPush]
  );

  const monthlyBudget = useMemo(() => {
    const found = dataset.Settings.find((s) => s.key === 'monthly_budget');
    return Number(found?.value) || 0;
  }, [dataset.Settings]);

  const loadSampleData = useCallback(() => {
    const sample = createSampleDataset();
    commitDataset(() => sample);
  }, [commitDataset]);

  const importBackupJson = useCallback(
    (rawJson: string) => {
      const parsed = JSON.parse(rawJson);
      const normalized = normalizeDataset(parsed);
      commitDataset(() => normalized);
    },
    [commitDataset]
  );

  const clearLocalData = useCallback(() => {
    commitDataset(() => DEFAULT_DATASET);
    commitQueue(() => []);
  }, [commitDataset, commitQueue]);

  return {
    config,
    updateConfig,
    dataset,
    monthlyBudget,
    pendingQueueCount: pendingQueue.length,
    syncStatus,
    syncError,
    lastSyncedAt,
    isOnline,
    isSheetsConnected: isSheetsConfigured(config),
    syncNow,
    addTransactions,
    updateTransaction,
    deleteTransaction,
    addLoans,
    updateLoan,
    deleteLoan,
    addCategory,
    updateCategory,
    deleteCategory,
    upsertSetting,
    loadSampleData,
    importBackupJson,
    clearLocalData,
  };
}
