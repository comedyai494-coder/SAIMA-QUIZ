import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

interface LoginPageProps {
  onGoogleLogin: () => Promise<void>;
  onBack: () => void;
  errorMessage: string;
}

export function LoginPage({ onGoogleLogin, onBack, errorMessage }: LoginPageProps) {
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await onGoogleLogin();
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="animate-fade-in-up mx-auto flex min-h-[72vh] max-w-2xl flex-col justify-center px-4 py-10 sm:px-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex w-fit items-center gap-1.5 text-sm font-medium text-[#8C646B] hover:text-[#3F272B] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>পূর্বের পেজ</span>
      </button>

      <div className="glass-panel rounded-3xl p-7 text-center sm:p-10">
        {/* Delicate rose-gold crown emblem */}
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#D4A59A]/60 bg-[#F4DCE0]/65">
          <svg width="34" height="24" viewBox="0 0 64 38" fill="none" aria-hidden="true">
            <path
              d="M8 30L4 10L20 20L32 5L44 20L60 10L56 30H8Z"
              fill="#C8969B"
              fillOpacity="0.3"
              stroke="#8C5960"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h1
          className="text-2xl font-bold leading-snug text-[#3F272B] sm:text-3xl"
          style={{ textWrap: 'balance' }}
        >
          আপনি আমাকে কত বেশি জানেন, আজকে প্রমাণ হয়ে যাবে!
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#6F4E53] sm:text-base">
          গুগল দিয়ে লগইন করুন এবং আপনার সঠিক তথ্যগুলো দিন।
        </p>

        {errorMessage && (
          <div className="mt-5 rounded-xl border border-[#D98B92] bg-[#FFF0F1] px-4 py-3 text-sm text-[#8A3B43]">
            {errorMessage}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleLogin()}
          disabled={loading}
          className="btn-primary mx-auto mt-7 inline-flex min-h-[52px] w-full max-w-sm items-center justify-center gap-3 rounded-xl px-6 text-base font-semibold cursor-pointer"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm font-bold text-[#3F272B]">
            G
          </span>
          <span>{loading ? 'লগইন হচ্ছে...' : 'Google দিয়ে লগইন করুন'}</span>
        </button>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[#8C646B]">
          <ShieldCheck className="h-4 w-4 text-[#C8969B]" />
          <span>একটি Google অ্যাকাউন্ট থেকে মাত্র ১ বারই অংশ নেওয়া যাবে</span>
        </div>
      </div>
    </section>
  );
}
