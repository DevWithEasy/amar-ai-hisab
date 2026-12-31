export type TransactionType = 'Income' | 'Expense';

export type LoanType = 'BORROW' | 'REPAY_BORROW' | 'LEND' | 'REPAY_LEND';

export type SheetName = 'Transactions' | 'Loans' | 'Categories' | 'Settings';

export interface TransactionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  category: string;
  item: string;
  amount: number;
  created_at: string;
}

export interface LoanRecord {
  id: string;
  date: string; // YYYY-MM-DD
  person: string;
  type: LoanType;
  amount: number;
  note: string;
  created_at: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  monthly_limit: number;
}

export interface SettingRecord {
  key: string;
  value: string;
}

export interface FinanceDataset {
  Transactions: TransactionRecord[];
  Loans: LoanRecord[];
  Categories: CategoryRecord[];
  Settings: SettingRecord[];
}

export interface AppConfig {
  appsScriptUrl: string;
  secretPin: string;
  appLockPin: string;
  theme: 'light' | 'dark';
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error';

export type PendingOp =
  | {
      opId: string;
      action: 'create';
      sheet: 'Transactions' | 'Loans' | 'Categories';
      data: TransactionRecord | LoanRecord | CategoryRecord | Array<TransactionRecord | LoanRecord | CategoryRecord>;
      createdAt: string;
    }
  | {
      opId: string;
      action: 'update';
      sheet: 'Transactions' | 'Loans' | 'Categories';
      id: string;
      data: Partial<TransactionRecord | LoanRecord | CategoryRecord>;
      createdAt: string;
    }
  | {
      opId: string;
      action: 'delete';
      sheet: 'Transactions' | 'Loans' | 'Categories';
      id: string;
      createdAt: string;
    }
  | {
      opId: string;
      action: 'upsertSetting';
      key: string;
      value: string;
      createdAt: string;
    };

export type PendingOpInput =
  | {
      action: 'create';
      sheet: 'Transactions' | 'Loans' | 'Categories';
      data: TransactionRecord | LoanRecord | CategoryRecord | Array<TransactionRecord | LoanRecord | CategoryRecord>;
    }
  | {
      action: 'update';
      sheet: 'Transactions' | 'Loans' | 'Categories';
      id: string;
      data: Partial<TransactionRecord | LoanRecord | CategoryRecord>;
    }
  | {
      action: 'delete';
      sheet: 'Transactions' | 'Loans' | 'Categories';
      id: string;
    }
  | {
      action: 'upsertSetting';
      key: string;
      value: string;
    };

export interface AIExtractedEntry {
  tempId: string;
  entryKind: 'transaction' | 'loan';
  date: string;
  type: TransactionType | LoanType;
  category: string;
  item: string;
  person: string;
  note: string;
  amount: number;
}

export interface AIAdvice {
  headline: string;
  observations: string[];
  actionSteps: string[];
}

export type AppView = 'dashboard' | 'loans' | 'ai' | 'categories';
