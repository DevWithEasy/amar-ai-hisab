# আমার AI হিসাব (Amar AI Hisab)

ব্যক্তিগত আয়-ব্যয়, মাসিক বার্ন রেট, ক্যাটাগরি বাজেট সীমা এবং ব্যক্তিভিত্তিক ধারের খাতা ট্র্যাক করার জন্য অফলাইন-ফার্স্ট বাংলা PWA অ্যাপ।

## GitHub Pages অটো-ডেপ্লয় (Auto Deploy)

এই রিপোজিটরিতে `.github/workflows/deploy.yml` যুক্ত করা আছে। `main` ব্রাঞ্চে কোড পুশ করলেই স্বয়ংক্রিয়ভাবে বিল্ড হয়ে GitHub Pages-এ ডেপ্লয় হবে।

প্রথমবার সেটআপ করার ধাপ:
1. GitHub রিপোজিটরির **Settings → Pages** সেকশনে যান।
2. **Build and deployment → Source** থেকে **GitHub Actions** নির্বাচন করুন।
3. `main` ব্রাঞ্চে পুশ করুন অথবা **Actions** ট্যাব থেকে **Deploy Amar AI Hisab to GitHub Pages** ম্যানুয়ালি রান করুন।

## Google Sheets ব্যাকএন্ড সেটআপ (`backend/`)

1. একটি নতুন Google Sheet তৈরি করে **Extensions → Apps Script** খুলুন।
2. `backend/setup.gs` এবং `backend/Code.gs` ফাইল দুটি Apps Script প্রোজেক্টে পেস্ট করুন।
3. `setupDatabase()` ফাংশনটি একবার রান করে অনুমতি দিন (এতে `Transactions`, `Loans`, `Categories`, `Settings` ট্যাব তৈরি হবে)।
4. Apps Script-এর **Project Settings → Script Properties**-এ নিচের দুটি প্রোপার্টি যোগ করুন:
   - `SECRET_PIN` = আপনার পছন্দের গোপন পিন
   - `GEMINI_API_KEY` = Google AI Studio থেকে নেওয়া আপনার Gemini API Key (GitHub-এ কোনো Key না রেখেই এটি দিয়ে GitHub Pages থেকে সম্পূর্ণ নিরাপদভাবে AI কাজ করবে)
5. **Deploy → New deployment → Web app** হিসেবে ডেপ্লয় করুন (Execute as: `Me`, Who has access: `Anyone`)।
6. প্রাপ্ত Web App URL এবং আপনার `SECRET_PIN` অ্যাপের **সেটিংস** মডালে বসিয়ে সেভ করুন।

## ফুল-স্ট্যাক রান (AI ফিচারসহ)

সার্ভার-সাইড Gemini AI এন্ডপয়েন্ট (`/api/ai/extract`, `/api/ai/advise`) ব্যবহারের জন্য `.env.example` অনুযায়ী `GEMINI_API_KEY` সেট করে Node সার্ভার চালান:

```bash
npm install
npm run build
npm run dev
```
