import type { AIAdvice, AIExtractedEntry, CategoryRecord } from '../types/finance';
import { generateId, getTodayISO } from '../constants/defaults';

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

export async function extractEntriesWithAI(params: {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
  categories: CategoryRecord[];
}): Promise<{ entries: AIExtractedEntry[]; summary: string }> {
  const res = await fetch('/api/ai/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      todayDate: getTodayISO(),
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'AI বিশ্লেষণ করা যায়নি।');
  }

  const rawEntries = Array.isArray(data.entries) ? data.entries : [];
  const entries: AIExtractedEntry[] = rawEntries.map((item: Partial<AIExtractedEntry>) => ({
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

  return {
    entries,
    summary: String(data.summary || ''),
  };
}

export async function getMonthlyAIAdvice(payload: {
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
}): Promise<AIAdvice> {
  const res = await fetch('/api/ai/advise', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'AI পরামর্শ পাওয়া যায়নি।');
  }
  return data.advice as AIAdvice;
}
