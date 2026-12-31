import React, { useRef, useState } from 'react';
import { Camera, Loader2, Mic, Send, Square, Sparkles, X } from 'lucide-react';
import {
  blobToBase64,
  compressImageToBase64,
  extractEntriesWithAI,
} from '../services/aiClient';
import type { AIExtractedEntry, CategoryRecord } from '../types/finance';

interface SmartAIPanelProps {
  categories: CategoryRecord[];
  appsScriptAuth?: { appsScriptUrl?: string; secretPin?: string };
  onExtracted: (entries: AIExtractedEntry[], summary: string) => void;
}

const EXAMPLE_PROMPTS = [
  'আজ বাজারে মাছ-সবজি ৬৫০ টাকা, রিকশা ভাড়া ৮০ টাকা আর করিমকে ৫০০ টাকা ধার দিলাম',
  'বেতন পেয়েছি ৪৫০০০ টাকা, বাসা ভাড়া দিলাম ১২০০০ টাকা',
  'রাফির কাছ থেকে ধার নেওয়া ২০০০ টাকা আজ শোধ করলাম',
];

export const SmartAIPanel: React.FC<SmartAIPanelProps> = ({
  categories,
  appsScriptAuth,
  onExtracted,
}) => {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [imagePreview, setImagePreview] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAnalyzeTextOrImage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!text.trim() && !imagePreview) return;

    setLoading(true);
    setError('');
    try {
      const res = await extractEntriesWithAI({
        text: text.trim() || undefined,
        imageBase64: imagePreview?.base64,
        imageMimeType: imagePreview?.mimeType,
        categories,
        appsScriptAuth,
      });

      if (res.entries.length === 0) {
        setError('কোনো আয়, ব্যয় বা ধারের তথ্য শনাক্ত করা যায়নি। আরেকটু স্পষ্ট করে লিখুন।');
        return;
      }

      onExtracted(res.entries, res.summary);
      setText('');
      setImagePreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI বিশ্লেষণ ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageToBase64(file, 1024, 0.8);
      setImagePreview(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ছবি প্রসেস করা যায়নি।');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const stopRecordingTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startVoiceRecording = async () => {
    setError('');
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      // Web Speech API fallback if MediaRecorder unavailable
      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => unknown })
          .webkitSpeechRecognition;
      if (!SpeechRec) {
        setError('আপনার ব্রাউজারে ভয়েস রেকর্ডিং সাপোর্ট নেই।');
        return;
      }
      const recognition = new SpeechRec() as {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
      };
      recognition.lang = 'bn-BD';
      recognition.onresult = (ev) => {
        const transcript = ev.results[0]?.[0]?.transcript || '';
        setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      recognition.onerror = () => setError('ভয়েস শোনা যায়নি। আবার চেষ্টা করুন।');
      recognition.start();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        stopRecordingTimer();
        setIsRecording(false);
        setRecordingSeconds(0);

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 500) return;

        setLoading(true);
        setError('');
        try {
          const base64 = await blobToBase64(blob);
          const res = await extractEntriesWithAI({
            audioBase64: base64,
            audioMimeType: blob.type || 'audio/webm',
            text: text.trim() || undefined,
            categories,
            appsScriptAuth,
          });
          if (res.entries.length === 0) {
            setError('অডিও থেকে কোনো হিসাব শনাক্ত করা যায়নি।');
            return;
          }
          onExtracted(res.entries, res.summary);
          setText('');
        } catch (err) {
          setError(err instanceof Error ? err.message : 'ভয়েস বিশ্লেষণ ব্যর্থ হয়েছে।');
        } finally {
          setLoading(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('মাইক্রোফোনের অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস চেক করুন।');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>স্মার্ট AI এন্ট্রি (লিখে, বলে বা রসিদের ছবি তুলে)</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            বাংলা বা বাংলিশে একসাথে একাধিক আয়, ব্যয় বা ধারের কথা বলুন — AI নিজেই আলাদা করে সাজিয়ে দেবে।
          </p>
        </div>
      </div>

      <form onSubmit={handleAnalyzeTextOrImage} className="space-y-3">
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="যেমন: আজ সকালে নাস্তা ১২০ টাকা, রিকশা ভাড়া ৬০ আর বন্ধু সাকিবকে ৫০০ টাকা ধার দিলাম..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />

        {imagePreview && (
          <div className="relative inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2 pr-8 dark:border-slate-700 dark:bg-slate-800">
            <img
              src={imagePreview.previewUrl}
              alt="রসিদ বা লিস্টের ছবি"
              referrerPolicy="no-referrer"
              className="w-16 h-16 object-cover rounded-lg"
            />
            <div className="text-xs text-slate-600 dark:text-slate-300">
              ছবি সংযুক্ত হয়েছে (কম্প্রেসড)
            </div>
            <button
              type="button"
              onClick={() => setImagePreview(null)}
              aria-label="ছবি সরান"
              className="absolute top-1.5 right-1.5 p-1 rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageSelect}
              className="hidden"
            />
            <button
              type="button"
              disabled={loading || isRecording}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Camera className="w-4 h-4 text-slate-500" />
              <span>রসিদ / ছবি</span>
            </button>

            {isRecording ? (
              <button
                type="button"
                onClick={stopVoiceRecording}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3.5 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span className="font-mono-num">থামান ({recordingSeconds}s)</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={startVoiceRecording}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Mic className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>ভয়েস বলুন</span>
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || isRecording || (!text.trim() && !imagePreview)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>বিশ্লেষণ হচ্ছে...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>AI দিয়ে সাজান</span>
              </>
            )}
          </button>
        </div>
      </form>

      {error && (
        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
      )}

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
          উদাহরণ (ক্লিক করে চেষ্টা করুন):
        </div>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setText(ex)}
              className="text-left text-xs text-slate-600 hover:text-teal-700 bg-slate-50 hover:bg-teal-50/70 border border-slate-200 rounded-lg px-2.5 py-1.5 transition-colors dark:bg-slate-800/60 dark:border-slate-700 dark:text-slate-300 dark:hover:text-teal-300 cursor-pointer"
            >
              “{ex}”
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
