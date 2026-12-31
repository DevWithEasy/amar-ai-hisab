import type { CategoryRecord, FinanceDataset, LoanType } from '../types/finance';

export const DEFAULT_CATEGORIES: CategoryRecord[] = [
  { id: 'cat_exp_1', name: 'খাবার ও নাস্তা', type: 'Expense', color: '#f59e0b', monthly_limit: 0 },
  { id: 'cat_exp_2', name: 'বাজার-সদাই', type: 'Expense', color: '#10b981', monthly_limit: 0 },
  { id: 'cat_exp_3', name: 'যাতায়াত', type: 'Expense', color: '#3b82f6', monthly_limit: 0 },
  { id: 'cat_exp_4', name: 'বাসা ভাড়া ও বিল', type: 'Expense', color: '#8b5cf6', monthly_limit: 0 },
  { id: 'cat_exp_5', name: 'কেনাকাটা', type: 'Expense', color: '#ec4899', monthly_limit: 0 },
  { id: 'cat_exp_6', name: 'স্বাস্থ্য ও ওষুধ', type: 'Expense', color: '#ef4444', monthly_limit: 0 },
  { id: 'cat_exp_7', name: 'আড্ডা ও বিনোদন', type: 'Expense', color: '#06b6d4', monthly_limit: 0 },
  { id: 'cat_exp_8', name: 'অন্যান্য খরচ', type: 'Expense', color: '#64748b', monthly_limit: 0 },
  { id: 'cat_inc_1', name: 'বেতন', type: 'Income', color: '#16a34a', monthly_limit: 0 },
  { id: 'cat_inc_2', name: 'ব্যবসা / ফ্রিল্যান্সিং', type: 'Income', color: '#0d9488', monthly_limit: 0 },
  { id: 'cat_inc_3', name: 'বোনাস / উপহার', type: 'Income', color: '#6366f1', monthly_limit: 0 },
  { id: 'cat_inc_4', name: 'অন্যান্য আয়', type: 'Income', color: '#475569', monthly_limit: 0 },
];

export const DEFAULT_DATASET: FinanceDataset = {
  Transactions: [],
  Loans: [],
  Categories: DEFAULT_CATEGORIES,
  Settings: [
    { key: 'monthly_budget', value: '0' },
    { key: 'currency', value: 'BDT' },
  ],
};

export const LOAN_TYPE_META: Record<
  LoanType,
  { label: string; shortLabel: string; tone: 'debt' | 'credit'; signLabel: string }
> = {
  BORROW: {
    label: 'আমি ধার নিলাম',
    shortLabel: 'ধার নিয়েছি',
    tone: 'debt',
    signLabel: 'দেনা (+)',
  },
  REPAY_BORROW: {
    label: 'ধার শোধ করলাম',
    shortLabel: 'শোধ করেছি',
    tone: 'credit',
    signLabel: 'দেনা (-)',
  },
  LEND: {
    label: 'আমি ধার দিলাম',
    shortLabel: 'ধার দিয়েছি',
    tone: 'credit',
    signLabel: 'পাওনা (+)',
  },
  REPAY_LEND: {
    label: 'টাকা ফেরত পেলাম',
    shortLabel: 'ফেরত পেয়েছি',
    tone: 'debt',
    signLabel: 'পাওনা (-)',
  },
};

export const CATEGORY_COLORS = [
  '#0d9488',
  '#10b981',
  '#16a34a',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f59e0b',
  '#06b6d4',
  '#64748b',
];

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliNumber(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBDT(amount: number, showSign = false): string {
  const num = Number.isFinite(amount) ? amount : 0;
  const absFormatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(Math.abs(num));
  const prefix = num < 0 ? '-' : showSign && num > 0 ? '+' : '';
  return `${prefix}৳${absFormatted}`;
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function formatMonthBengali(yyyyMm: string): string {
  const [yStr, mStr] = yyyyMm.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return yyyyMm;
  return `${BN_MONTHS[m - 1]} ${toBengaliNumber(y)}`;
}

export function formatDateBengali(yyyyMmDd: string): string {
  const parts = yyyyMmDd.split('-');
  if (parts.length !== 3) return yyyyMmDd;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!y || !m || !d) return yyyyMmDd;
  return `${toBengaliNumber(d)} ${BN_MONTHS[m - 1]?.slice(0, 4) || m} ${toBengaliNumber(y)}`;
}

export function shiftMonth(yyyyMm: string, delta: number): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function createSampleDataset(): FinanceDataset {
  const currentMonth = getCurrentMonthISO();
  const prevMonth = shiftMonth(currentMonth, -1);
  const nowIso = new Date().toISOString();

  return {
    Categories: DEFAULT_CATEGORIES.map((c) => {
      if (c.id === 'cat_exp_1') return { ...c, monthly_limit: 6000 };
      if (c.id === 'cat_exp_2') return { ...c, monthly_limit: 8000 };
      if (c.id === 'cat_exp_3') return { ...c, monthly_limit: 3500 };
      return c;
    }),
    Settings: [
      { key: 'monthly_budget', value: '32000' },
      { key: 'currency', value: 'BDT' },
    ],
    Transactions: [
      {
        id: 'tx_demo_1',
        date: `${currentMonth}-01`,
        type: 'Income',
        category: 'বেতন',
        item: 'মাসিক বেতন',
        amount: 45000,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_2',
        date: `${currentMonth}-02`,
        type: 'Expense',
        category: 'বাসা ভাড়া ও বিল',
        item: 'বাসা ভাড়া ও বিদ্যুৎ বিল',
        amount: 14500,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_3',
        date: `${currentMonth}-04`,
        type: 'Expense',
        category: 'বাজার-সদাই',
        item: 'চাল, ডাল, তেল ও মাছ বাজার',
        amount: 3450,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_4',
        date: `${currentMonth}-06`,
        type: 'Expense',
        category: 'খাবার ও নাস্তা',
        item: 'অফিস লাঞ্চ ও বিকেলের নাস্তা',
        amount: 1650,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_5',
        date: `${currentMonth}-08`,
        type: 'Income',
        category: 'ব্যবসা / ফ্রিল্যান্সিং',
        item: 'ডিজাইন প্রজেক্ট পেমেন্ট',
        amount: 12000,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_6',
        date: `${currentMonth}-10`,
        type: 'Expense',
        category: 'যাতায়াত',
        item: 'মেট্রো ও রিকশা ভাড়া',
        amount: 1280,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_7',
        date: `${currentMonth}-12`,
        type: 'Expense',
        category: 'খাবার ও নাস্তা',
        item: 'বন্ধুদের সাথে ডিনার',
        amount: 3350,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_8',
        date: `${currentMonth}-14`,
        type: 'Expense',
        category: 'স্বাস্থ্য ও ওষুধ',
        item: 'ফার্মেসি থেকে ওষুধ',
        amount: 850,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_prev_1',
        date: `${prevMonth}-05`,
        type: 'Income',
        category: 'বেতন',
        item: 'গত মাসের বেতন',
        amount: 45000,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_prev_2',
        date: `${prevMonth}-10`,
        type: 'Expense',
        category: 'বাসা ভাড়া ও বিল',
        item: 'বাসা ভাড়া',
        amount: 14000,
        created_at: nowIso,
      },
      {
        id: 'tx_demo_prev_3',
        date: `${prevMonth}-18`,
        type: 'Expense',
        category: 'বাজার-সদাই',
        item: 'সাপ্তাহিক বাজার',
        amount: 6200,
        created_at: nowIso,
      },
    ],
    Loans: [
      {
        id: 'ln_demo_1',
        date: `${currentMonth}-03`,
        person: 'করিম ভাই',
        type: 'LEND',
        amount: 5000,
        note: 'জরুরি চিকিৎসার জন্য',
        created_at: nowIso,
      },
      {
        id: 'ln_demo_2',
        date: `${currentMonth}-09`,
        person: 'করিম ভাই',
        type: 'REPAY_LEND',
        amount: 2000,
        note: 'আংশিক ফেরত দিয়েছেন',
        created_at: nowIso,
      },
      {
        id: 'ln_demo_3',
        date: `${currentMonth}-05`,
        person: 'রাফি',
        type: 'BORROW',
        amount: 3000,
        note: 'বিকাশে নিয়েছিলাম',
        created_at: nowIso,
      },
      {
        id: 'ln_demo_4',
        date: `${prevMonth}-20`,
        person: 'তানভীর',
        type: 'LEND',
        amount: 1500,
        note: 'ডিনার বিল শেয়ার',
        created_at: nowIso,
      },
      {
        id: 'ln_demo_5',
        date: `${currentMonth}-02`,
        person: 'তানভীর',
        type: 'REPAY_LEND',
        amount: 1500,
        note: 'পুরো টাকা ফেরত পেয়েছি',
        created_at: nowIso,
      },
    ],
  };
}
