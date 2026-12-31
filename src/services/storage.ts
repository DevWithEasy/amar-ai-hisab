import { DEFAULT_CATEGORIES, DEFAULT_DATASET } from '../constants/defaults';
import type { AppConfig, FinanceDataset, PendingOp } from '../types/finance';

const DATA_KEY = 'amar_hisab_data_v1';
const CONFIG_KEY = 'amar_hisab_config_v1';
const QUEUE_KEY = 'amar_hisab_queue_v1';

export const DEFAULT_CONFIG: AppConfig = {
  appsScriptUrl: '',
  secretPin: '',
  appLockPin: '',
  theme: 'light',
};

export function loadConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      appsScriptUrl: typeof parsed.appsScriptUrl === 'string' ? parsed.appsScriptUrl : '',
      secretPin: typeof parsed.secretPin === 'string' ? parsed.secretPin : '',
      appLockPin: typeof parsed.appLockPin === 'string' ? parsed.appLockPin : '',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: AppConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

export function normalizeDataset(raw: Partial<FinanceDataset> | null | undefined): FinanceDataset {
  const transactions = Array.isArray(raw?.Transactions)
    ? raw.Transactions.map((t) => ({
        id: String(t.id || ''),
        date: String(t.date || '').slice(0, 10),
        type: (t.type === 'Income' ? 'Income' : 'Expense') as 'Income' | 'Expense',
        category: String(t.category || 'অন্যান্য খরচ'),
        item: String(t.item || ''),
        amount: Number(t.amount) || 0,
        created_at: String(t.created_at || new Date().toISOString()),
      }))
    : [];

  const loans = Array.isArray(raw?.Loans)
    ? raw.Loans.map((l) => ({
        id: String(l.id || ''),
        date: String(l.date || '').slice(0, 10),
        person: String(l.person || ''),
        type: (['BORROW', 'REPAY_BORROW', 'LEND', 'REPAY_LEND'].includes(String(l.type))
          ? l.type
          : 'LEND') as 'BORROW' | 'REPAY_BORROW' | 'LEND' | 'REPAY_LEND',
        amount: Number(l.amount) || 0,
        note: String(l.note || ''),
        created_at: String(l.created_at || new Date().toISOString()),
      }))
    : [];

  const categories =
    Array.isArray(raw?.Categories) && raw.Categories.length > 0
      ? raw.Categories.map((c) => ({
          id: String(c.id || ''),
          name: String(c.name || ''),
          type: (c.type === 'Income' ? 'Income' : 'Expense') as 'Income' | 'Expense',
          color: String(c.color || '#64748b'),
          monthly_limit: Number(c.monthly_limit) || 0,
        }))
      : DEFAULT_CATEGORIES;

  const settings =
    Array.isArray(raw?.Settings) && raw.Settings.length > 0
      ? raw.Settings.map((s) => ({
          key: String(s.key || ''),
          value: String(s.value ?? ''),
        }))
      : DEFAULT_DATASET.Settings;

  return {
    Transactions: transactions,
    Loans: loans,
    Categories: categories,
    Settings: settings,
  };
}

export function loadDataset(): FinanceDataset {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return DEFAULT_DATASET;
    return normalizeDataset(JSON.parse(raw));
  } catch {
    return DEFAULT_DATASET;
  }
}

export function saveDataset(data: FinanceDataset): void {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
}

export function loadPendingQueue(): PendingOp[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingQueue(queue: PendingOp[]): void {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}
