import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { toBengaliDigits } from '../lib/firebase';

interface WishPageProps {
  initialWish: string;
  onSaveWish: (wishText: string) => Promise<void>;
  onBack: () => void;
}

const MAX_WISH_LEN = 250;

export function WishPage({ initialWish, onSaveWish, onBack }: WishPageProps) {
  const [wishText, setWishText] = useState(initialWish);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = wishText.trim().slice(0, MAX_WISH_LEN);
    setError('');
    setSaving(true);
    try {
      await onSaveWish(cleaned);
    } catch {
      setError('মেসেজ সেভ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="animate-fade-in-up mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#8C646B] hover:text-[#3F272B] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>সম্পর্ক পরিবর্তন করুন</span>
      </button>

      <div className="glass-panel rounded-3xl p-6 sm:p-9">
        <p className="text-xs font-medium text-[#8C646B]">ধাপ ২ / ৩ · বোনাস পয়েন্টের সুযোগ</p>
        <h1 className="mt-2 text-2xl font-bold leading-snug text-[#3F272B] sm:text-3xl">
          আমার জন্য একটি সুন্দর মেসেজ বা শুভেচ্ছা লিখুন—সবচেয়ে সুন্দর মেসেজটির জন্য থাকছে অতিরিক্ত বোনাস পয়েন্ট!
        </h1>
        <p className="mt-2 text-sm text-[#6F4E53]">
          আপনার এই লেখাটি সরাসরি আপু নিজে পড়বেন এবং সেরা মেসেজে কাস্টম বোনাস পয়েন্ট দেবেন।
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6">
          <div className="relative">
            <textarea
              value={wishText}
              onChange={(e) => setWishText(e.target.value.slice(0, MAX_WISH_LEN))}
              rows={6}
              maxLength={MAX_WISH_LEN}
              placeholder="আপনার মনের সুন্দর অনুভূতি, দোয়া বা শুভেচ্ছা এখানে লিখুন..."
              className="w-full resize-none rounded-2xl border border-[#D4A59A]/65 bg-[#FDF6F5] p-4 text-base leading-relaxed text-[#3F272B] placeholder:text-[#A8848A] focus:border-[#C8969B] focus:bg-white focus:outline-none"
            />
            <div className="mt-2 flex items-center justify-between text-xs text-[#8C646B] tabular-nums">
              <span>খালি রাখলেও কুইজে অংশ নিতে পারবেন</span>
              <span className={wishText.length >= MAX_WISH_LEN ? 'font-semibold text-[#B84A55]' : ''}>
                {toBengaliDigits(wishText.length)}/{toBengaliDigits(MAX_WISH_LEN)} অক্ষর
              </span>
            </div>
          </div>

          {error && (
            <p className="mt-3 rounded-xl border border-[#D98B92] bg-[#FFF0F1] px-3.5 py-2.5 text-sm text-[#8A3B43]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="btn-primary mt-6 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl text-base font-semibold cursor-pointer"
          >
            <span>{saving ? 'সেভ হচ্ছে...' : 'মেসেজ সেভ করে কুইজে যান'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
