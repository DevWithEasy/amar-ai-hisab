import type { AppConfig, FinanceDataset, PendingOp } from '../types/finance';
import { normalizeDataset } from './storage';

interface AppsScriptResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export function isSheetsConfigured(config: AppConfig): boolean {
  return Boolean(config.appsScriptUrl.trim() && config.secretPin.trim());
}

async function postToAppsScript<T = unknown>(
  config: AppConfig,
  payload: Record<string, unknown>
): Promise<AppsScriptResponse<T>> {
  const url = config.appsScriptUrl.trim();
  const pin = config.secretPin.trim();
  if (!url || !pin) {
    throw new Error('Google Sheets URL এবং Secret PIN সেট করা নেই।');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify({
      pin,
      ...payload,
    }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Google Sheets সার্ভার সাড়া দেয়নি।`);
  }

  const json = (await res.json()) as AppsScriptResponse<T>;
  if (!json.ok) {
    throw new Error(json.error || 'Google Sheets API ত্রুটি হয়েছে।');
  }
  return json;
}

export async function syncAllFromSheets(config: AppConfig): Promise<FinanceDataset> {
  const res = await postToAppsScript<Partial<FinanceDataset>>(config, {
    action: 'syncAll',
  });
  return normalizeDataset(res.data);
}

export async function pushOperationToSheets(config: AppConfig, op: PendingOp): Promise<void> {
  if (op.action === 'create') {
    await postToAppsScript(config, {
      action: 'create',
      sheet: op.sheet,
      data: op.data,
    });
  } else if (op.action === 'update') {
    await postToAppsScript(config, {
      action: 'update',
      sheet: op.sheet,
      id: op.id,
      data: op.data,
    });
  } else if (op.action === 'delete') {
    await postToAppsScript(config, {
      action: 'delete',
      sheet: op.sheet,
      id: op.id,
    });
  } else if (op.action === 'upsertSetting') {
    await postToAppsScript(config, {
      action: 'upsertSetting',
      key: op.key,
      value: op.value,
    });
  }
}

export async function flushPendingQueue(
  config: AppConfig,
  queue: PendingOp[]
): Promise<{ remaining: PendingOp[]; flushedCount: number; error?: string }> {
  if (!isSheetsConfigured(config) || queue.length === 0) {
    return { remaining: queue, flushedCount: 0 };
  }

  const remaining = [...queue];
  let flushedCount = 0;

  while (remaining.length > 0) {
    const nextOp = remaining[0];
    try {
      await pushOperationToSheets(config, nextOp);
      remaining.shift();
      flushedCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'সিঙ্ক ব্যর্থ হয়েছে';
      return { remaining, flushedCount, error: msg };
    }
  }

  return { remaining, flushedCount };
}
