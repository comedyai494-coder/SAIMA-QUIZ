import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { formatResultDateLabel } from '../lib/firebase';

interface WelcomePageProps {
  resultTime: string;
  participantCount: number;
  onStartLogin: () => void;
  onViewLeaderboard: () => void;
}

export function WelcomePage({
  resultTime,
  participantCount,
  onStartLogin,
  onViewLeaderboard,
}: WelcomePageProps) {
  const [showFullGuide, setShowFullGuide] = useState(true);

  return (
    <section className="animate-fade-in-up mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="grid items-stretch gap-8 lg:grid-cols-12">
        {/* Hero Column */}
        <div className="flex flex-col justify-center lg:col-span-7">
          <p className="text-xs font-medium tracking-wide text-[#8C646B]">
            বিশেষ কুইজ আয়োজন · DEVELOPER SHAHAN · ফলাফল: {formatResultDateLabel(resultTime)}
          </p>
          <h1
            className="mt-3 text-3xl font-bold leading-tight text-[#3F272B] sm:text-4xl lg:text-5xl"
            style={{ textWrap: 'balance' }}
          >
            স্বাগতম [SAIMA ]-এর বিশেষ কুইজে!
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#6F4E53] sm:text-lg">
            বন্ধু-বান্ধব, বান্ধবী ও পরিবারের মধ্যে আপনি আমাকে কতটা ভালো জানেন—আজকে সেটাই
            ২৫টি মজার প্রশ্নের মাধ্যমে প্রমাণ করার পালা!
          </p>

          {/* Compact stats row */}
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-[#D4A59A]/40 py-4 text-sm text-[#5D3A3F] tabular-nums">
            <div>
              <span className="font-semibold text-[#3F272B]">২৫</span> টি প্রশ্ন
            </div>
            <span aria-hidden="true" className="text-[#D4A59A]">·</span>
            <div>
              <span className="font-semibold text-[#3F272B]">৩০</span> সেকেন্ড / প্রশ্ন
            </div>
            <span aria-hidden="true" className="text-[#D4A59A]">·</span>
            <div>
              <span className="font-semibold text-[#3F272B]">১</span> জন চ্যাম্পিয়ন
            </div>
            {participantCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[#D4A59A]">·</span>
                <div>
                  <span className="font-semibold text-[#3F272B]">{participantCount}</span> জন অংশ নিয়েছেন
                </div>
              </>
            )}
          </div>

          {/* Primary + Skip Navigation Buttons */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={onStartLogin}
              className="btn-primary inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold cursor-pointer sm:w-auto sm:px-7 sm:text-base"
            >
              <span>বিস্তারিত পড়ে শুরু করুন</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={onStartLogin}
              className="btn-secondary inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium cursor-pointer sm:w-auto sm:px-6"
            >
              <span>Skip করুন → লগইনে যান</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onViewLeaderboard}
            className="mt-2 inline-flex min-h-[44px] w-fit items-center text-sm font-medium text-[#8C646B] underline decoration-[#D4A59A] underline-offset-4 transition hover:text-[#3F272B] cursor-pointer"
          >
            লাইভ কাউন্টডাউন ও রেজাল্ট দেখুন
          </button>
        </div>

        {/* Guide Card Column */}
        <div className="lg:col-span-5">
          <div className="glass-panel flex h-full flex-col justify-between rounded-3xl p-6 sm:p-7">
            <div>
              <button
                type="button"
                onClick={() => setShowFullGuide((prev) => !prev)}
                className="flex w-full items-center justify-between text-left cursor-pointer"
              >
                <h2 className="text-lg font-semibold text-[#3F272B]">কীভাবে খেলবেন</h2>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#8C646B]">
                  {showFullGuide ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </span>
              </button>

              {showFullGuide && (
                <ol className="mt-4 space-y-3 text-sm leading-relaxed text-[#5D3A3F]">
                  <li className="flex gap-3">
                    <span className="font-semibold text-[#B88287] tabular-nums">০১.</span>
                    <span>আপনার Google অ্যাকাউন্ট দিয়ে সহজেই লগইন করুন।</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-semibold text-[#B88287] tabular-nums">০২.</span>
                    <span>আমার সাথে আপনার সম্পর্ক সিলেক্ট করুন।</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-semibold text-[#B88287] tabular-nums">০৩.</span>
                    <span>আমার জন্য একটা সুন্দর মেসেজ বা শুভেচ্ছা লিখুন (সেরা মেসেজে থাকছে অতিরিক্ত বোনাস পয়েন্ট!)।</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-semibold text-[#B88287] tabular-nums">০৪.</span>
                    <span>আমার সম্পর্কে ২৫টি মজার প্রশ্নের উত্তর দিন (প্রতিটি প্রশ্নে ৩০ সেকেন্ড সময় পাবেন)।</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-semibold text-[#B88287] tabular-nums">০৫.</span>
                    <span>একজন ব্যক্তি একটি Google অ্যাকাউন্টে মাত্র ১ বারই কুইজ দিতে পারবেন।</span>
                  </li>
                </ol>
              )}
            </div>

            <div className="mt-6 space-y-2.5 border-t border-[#D4A59A]/40 pt-4 text-xs leading-relaxed text-[#6F4E53]">
              <p>
                <strong className="text-[#3F272B]">পয়েন্ট ও টাই-ব্রেকার:</strong> প্রতিটি সঠিক উত্তরে +১ পয়েন্ট (মোট ২৫ পয়েন্ট) এবং সেরা মেসেজে কাস্টম বোনাস পয়েন্ট। দুজনের পয়েন্ট সমান হলে, যে কম সময়ে কুইজ শেষ করবে সে বিজয়ী হবে।
              </p>
              <p>
                <strong className="text-[#3F272B]">বিঃদ্রঃ:</strong> এটি সম্পূর্ণ বিনোদন, আড্ডা ও ভালোবাসার আয়োজন—কোনো ফিজিক্যাল পুরস্কার নেই। নির্বাচিত ১ জন বিজয়ী পাবেন একটি এক্সক্লুসিভ ভার্চুয়াল থ্রিডি উইনার কার্ড (কালো, সোনালী বা গোলাপি থিমে সরাসরি ফোনে ডাউনলোডযোগ্য)।
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
