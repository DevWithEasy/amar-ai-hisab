import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY কনফিগার করা নেই। Settings > Secrets প্যানেল চেক করুন।');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, status: 'active' });
});

app.post('/api/ai/extract', async (req, res) => {
  try {
    const {
      text,
      imageBase64,
      imageMimeType,
      audioBase64,
      audioMimeType,
      todayDate,
      categories,
    } = req.body ?? {};

    if (!text && !imageBase64 && !audioBase64) {
      return res.status(400).json({ ok: false, error: 'টেক্সট, ভয়েস অথবা ছবি দিন।' });
    }

    const ai = getAiClient();
    const activeCategories = Array.isArray(categories) ? categories : [];
    const expenseCats = activeCategories
      .filter((c: { type?: string }) => c.type === 'Expense')
      .map((c: { name?: string }) => c.name)
      .filter(Boolean);
    const incomeCats = activeCategories
      .filter((c: { type?: string }) => c.type === 'Income')
      .map((c: { name?: string }) => c.name)
      .filter(Boolean);

    const systemInstruction = `You are "Amar AI Hisab", an expert Bengali & Banglish personal finance & loan extraction engine.
Today's date is ${todayDate || new Date().toISOString().slice(0, 10)}.
Extract EVERY financial entry mentioned in the user's text, voice recording, or receipt/handwritten image into a structured JSON array.

RULES:
1. Distinguish strictly between regular Transactions (Income / Expense) and Loans:
   - "transaction":
     - type "Income": salary, freelance, bonus, gift received, business income, etc.
     - type "Expense": buying groceries, food, rickshaw/bus fare, rent, bills, medicine, shopping, etc.
   - "loan":
     - type "BORROW": আমি ধার নিলাম (user borrowed money from someone).
     - type "REPAY_BORROW": ধার শোধ করলাম (user repaid money they owed to someone).
     - type "LEND": আমি ধার দিলাম (user lent money to someone).
     - type "REPAY_LEND": ধার ফেরত পেলাম (someone returned borrowed money to the user).
2. Match Transaction categories ONLY from these active categories when possible:
   - Expense categories: ${expenseCats.length ? expenseCats.join(', ') : 'খাবার ও নাস্তা, বাজার-সদাই, যাতায়াত, বাসা ভাড়া ও বিল, কেনাকাটা, স্বাস্থ্য ও ওষুধ, আড্ডা ও বিনোদন, অন্যান্য খরচ'}
   - Income categories: ${incomeCats.length ? incomeCats.join(', ') : 'বেতন, ব্যবসা / ফ্রিল্যান্সিং, বোনাস / উপহার, অন্যান্য আয়'}
3. Resolve relative dates like "আজ", "গতকাল", "পরশু", "yesterday" into exact YYYY-MM-DD based on today (${todayDate}). Default to today if unspecified.
4. Keep item descriptions, person names, and notes natural and clear in Bengali (or matching user language if proper noun).
5. Amount must be a positive number in BDT (convert Bengali digits like ৫০০ to 500).
6. If a single input contains multiple items (e.g., "বাজারে মাছ ৫০০, রিকশা ৫০ আর করিমকে ২০০ ধার দিলাম"), return 3 separate entries!`;

    const inputParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'audio'; mime_type: string; data: string }
    > = [];

    if (imageBase64) {
      inputParts.push({
        type: 'image',
        mime_type: imageMimeType || 'image/jpeg',
        data: imageBase64,
      });
    }

    if (audioBase64) {
      const cleanMime = String(audioMimeType || 'audio/webm').split(';')[0].trim();
      inputParts.push({
        type: 'audio',
        mime_type: cleanMime,
        data: audioBase64,
      });
    }

    const textPrompt = text
      ? `User input: ${text}\nExtract all income, expense, and loan entries as JSON.`
      : 'Listen/read carefully and extract all income, expense, and loan entries in Bengali as JSON.';

    inputParts.push({ type: 'text', text: textPrompt });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputParts,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            entries: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  entryKind: {
                    type: 'string',
                    enum: ['transaction', 'loan'],
                  },
                  date: {
                    type: 'string',
                    description: 'YYYY-MM-DD',
                  },
                  type: {
                    type: 'string',
                    enum: ['Income', 'Expense', 'BORROW', 'REPAY_BORROW', 'LEND', 'REPAY_LEND'],
                  },
                  category: {
                    type: 'string',
                    description: 'For transactions, the matched category name. Empty for loans.',
                  },
                  item: {
                    type: 'string',
                    description: 'Short description of the income or expense item in Bengali.',
                  },
                  person: {
                    type: 'string',
                    description: 'For loans, the person name.',
                  },
                  note: {
                    type: 'string',
                    description: 'For loans, optional note.',
                  },
                  amount: {
                    type: 'number',
                    description: 'Positive numeric amount in BDT.',
                  },
                },
                required: ['entryKind', 'date', 'type', 'amount'],
              },
            },
            summary: {
              type: 'string',
              description: 'One short Bengali confirmation sentence summarizing what was found.',
            },
          },
          required: ['entries', 'summary'],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '{"entries":[],"summary":""}';
    const parsed = JSON.parse(rawText);
    return res.json({
      ok: true,
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      summary: parsed.summary || '',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI বিশ্লেষণে সমস্যা হয়েছে।';
    console.error('AI extract error:', err);
    return res.status(500).json({ ok: false, error: message });
  }
});

app.post('/api/ai/advise', async (req, res) => {
  try {
    const payload = req.body ?? {};
    const ai = getAiClient();

    const systemInstruction = `You are a practical, empathetic Bangladeshi personal finance advisor speaking natural Bengali.
Analyze the user's monthly financial summary (in BDT ৳) and return concise, actionable advice.
Never invent numbers that weren't provided. Focus on overspent categories, burn rate vs remaining days, and practical savings tips.`;

    const prompt = `মাস: ${payload.month}
মোট আয়: ৳${payload.totalIncome}
মোট ব্যয়: ৳${payload.totalExpense}
নিট সঞ্চয়: ৳${payload.netSavings}
মাসিক বাজেট: ${payload.monthlyBudget > 0 ? `৳${payload.monthlyBudget}` : 'নির্ধারিত নয়'}
দৈনিক গড় ব্যয় (Burn Rate): ৳${payload.dailyBurnRate}
মাস শেষে সম্ভাব্য মোট ব্যয়: ৳${payload.projectedTotal}
গত মাসের মোট ব্যয়: ৳${payload.prevMonthExpense}
খাতভিত্তিক ব্যয়: ${JSON.stringify(payload.categoryBreakdown || [])}
সর্বোচ্চ ব্যয়ের খাতসমূহ: ${JSON.stringify(payload.topExpenses || [])}

এই তথ্যের ভিত্তিতে বাংলায় সংক্ষিপ্ত ও কার্যকরী পরামর্শ দিন।`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: {
              type: 'string',
              description: 'Short 1-line assessment in Bengali.',
            },
            observations: {
              type: 'array',
              items: { type: 'string' },
              description: '2-3 specific observations based on the numbers.',
            },
            actionSteps: {
              type: 'array',
              items: { type: 'string' },
              description: '2-3 practical steps in Bengali to reduce unnecessary expenses and improve savings.',
            },
          },
          required: ['headline', 'observations', 'actionSteps'],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(rawText);
    return res.json({ ok: true, advice: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI পরামর্শ আনতে সমস্যা হয়েছে।';
    console.error('AI advise error:', err);
    return res.status(500).json({ ok: false, error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Amar AI Hisab server listening on http://localhost:${PORT}`);
  });
}

startServer();
