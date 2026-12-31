import type { AIAdvice, AIExtractedEntry, CategoryRecord } from '../types/finance';
import { generateId, getTodayISO } from '../constants/defaults';

interface AppsScriptAuth {
  appsScriptUrl?: string;
  secretPin?: string;
}

export async function compressImageToBase64(
  file: File,
  maxWidth = 1024,
  quality = 0.8
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ছবি লোড করা যায়নি।'));
      el.src = imageUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas তৈরি করা যায়নি।');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const base64 = dataUrl.split(',')[1] || '';
    return {
      base64,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('অডিও রিড করা যায়নি।'));
    reader.readAsDataURL(blob);
  });
}

function normalizeEntries(rawList: Partial<AIExtractedEntry>[]): AIExtractedEntry[] {
  return rawList.map((item) => ({
    tempId: generateId('ai'),
    entryKind: item.entryKind === 'loan' ? 'loan' : 'transaction',
    date: item.date || getTodayISO(),
    type: item.type || 'Expense',
    category: item.category || 'অন্যান্য খরচ',
    item: item.item || '',
    person: item.person || '',
    note: item.note || '',
    amount: Number(item.amount) || 0,
  }));
}

async function callAppsScriptAI<T>(
  auth: AppsScriptAuth | undefined,
  action: 'aiExtract' | 'aiAdvise',
  payload: Record<string, unknown>
): Promise<T> {
  const url = auth?.appsScriptUrl?.trim();
  const pin = auth?.secretPin?.trim();
  if (!url || !pin) {
    throw new Error(
      'স্ট্যাটিক GitHub Pages-এ AI চালাতে চাইলে সেটিংসে Google Apps Script URL ও PIN যুক্ত করুন এবং Apps Script Script Properties-এ GEMINI_API_KEY সেট করুন।'
    );
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify({
      pin,
      action,
      ...payload,
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.ok) {
    throw new Error(json.error || 'Apps Script AI ত্রুটি হয়েছে।');
  }
  return json as T;
}

export async function extractEntriesWithAI(params: {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
  categories: CategoryRecord[];
  appsScriptAuth?: AppsScriptAuth;
}): Promise<{ entries: AIExtractedEntry[]; summary: string }> {
  const todayDate = getTodayISO();
  const { appsScriptAuth, ...bodyPayload } = params;

  const res = await fetch('/api/ai/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...bodyPayload,
      todayDate,
    }),
  });

  const textBody = await res.text();
  let data: { ok?: boolean; entries?: Partial<AIExtractedEntry>[]; summary?: string; error?: string } | null =
    null;
  try {
    data = JSON.parse(textBody);
  } catch {
    data = null;
  }

  // Fallback to PIN-protected Google Apps Script AI proxy when hosted statically (e.g. GitHub Pages)
  if (!data) {
    const gsData = await callAppsScriptAI<{
      ok: boolean;
      entries?: Partial<AIExtractedEntry>[];
      summary?: string;
    }>(appsScriptAuth, 'aiExtract', {
      ...bodyPayload,
      todayDate,
    });
    return {
      entries: normalizeEntries(Array.isArray(gsData.entries) ? gsData.entries : []),
      summary: String(gsData.summary || ''),
    };
  }

  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'AI বিশ্লেষণ করা যায়নি।');
  }

  return {
    entries: normalizeEntries(Array.isArray(data.entries) ? data.entries : []),
    summary: String(data.summary || ''),
  };
}

export async function getMonthlyAIAdvice(
  payload: {
    month: string;
    totalIncome: number;
    totalExpense: number;
    netSavings: number;
    dailyBurnRate: number;
    projectedTotal: number;
    prevMonthExpense: number;
    monthlyBudget: number;
    categoryBreakdown: Array<{ name: string; spent: number; limit: number; percent: number }>;
    topExpenses: Array<{ item: string; category: string; amount: number; date: string }>;
  },
  appsScriptAuth?: AppsScriptAuth
): Promise<AIAdvice> {
  const res = await fetch('/api/ai/advise', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const textBody = await res.text();
  let data: { ok?: boolean; advice?: AIAdvice; error?: string } | null = null;
  try {
    data = JSON.parse(textBody);
  } catch {
    data = null;
  }

  if (!data) {
    const gsData = await callAppsScriptAI<{ ok: boolean; advice?: AIAdvice }>(
      appsScriptAuth,
      'aiAdvise',
      { payload }
    );
    if (!gsData.advice) throw new Error('AI পরামর্শ পাওয়া যায়নি।');
    return gsData.advice;
  }

  if (!res.ok || !data.ok || !data.advice) {
    throw new Error(data.error || 'AI পরামর্শ পাওয়া যায়নি।');
  }
  return data.advice;
}
