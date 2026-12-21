import confetti from 'canvas-confetti';
import { Award, Lock, Share2, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { WinnerCard3D } from '../components/WinnerCard3D';
import {
  formatDurationBn,
  formatResultDateLabel,
  getDisplayRelation,
  toBengaliDigits,
  type AppConfigDoc,
  type QuizUserDoc,
  type WinnerCardTheme,
} from '../lib/firebase';

interface LeaderboardPageProps {
  config: AppConfigDoc;
  currentUserDoc: QuizUserDoc | null;
  currentUid: string | null;
  onUpdateWinnerCardTheme: (theme: WinnerCardTheme) => Promise<void>;
  onStartQuiz: () => void;
}

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  ended: boolean;
}

function getCountdown(targetIso: string): CountdownParts {
  const target = new Date(targetIso).getTime();
  if (Number.isNaN(target)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, ended: false };
  }
  const diff = target - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, ended: false };
}

export function LeaderboardPage({
  config,
  currentUserDoc,
  currentUid,
  onUpdateWinnerCardTheme,
  onStartQuiz,
}: LeaderboardPageProps) {
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    getCountdown(config.resultTime)
  );
  const [savingTheme, setSavingTheme] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const isWinner =
    Boolean(currentUid) &&
    config.leaderboardUnlocked &&
    (currentUid === config.winnerUid || Boolean(currentUserDoc?.isWinner));

  useEffect(() => {
    setCountdown(getCountdown(config.resultTime));
    const timer = window.setInterval(() => {
      setCountdown(getCountdown(config.resultTime));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.resultTime]);

  useEffect(() => {
    if (config.leaderboardUnlocked && config.winnerUid) {
      void confetti({
        particleCount: 110,
        spread: 85,
        origin: { y: 0.55 },
        colors: ['#C8969B', '#D4A59A', '#F4DCE0', '#D4AF6A', '#FFFFFF'],
      });
    }
  }, [config.leaderboardUnlocked, config.winnerUid]);

  const handleThemeSelect = async (theme: WinnerCardTheme) => {
    setSavingTheme(true);
    try {
      await onUpdateWinnerCardTheme(theme);
    } finally {
      setSavingTheme(false);
    }
  };

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareText = config.leaderboardUnlocked && config.winnerName
    ? `[SAIMA] কুইজ ২০২৬-এর একমাত্র চ্যাম্পিয়ন: ${config.winnerName}! দেখুন: ${shareUrl}`
    : `[SAIMA] কুইজে আপনিও অংশ নিন! ফলাফল প্রকাশ: ${formatResultDateLabel(config.resultTime)} — ${shareUrl}`;

  const handleCopyShare = () => {
    navigator.clipboard
      ?.writeText(shareText)
      .then(() => {
        setCopiedShare(true);
        window.setTimeout(() => setCopiedShare(false), 2200);
      })
      .catch(() => {});
  };

  // LOCKED STATE
  if (!config.leaderboardUnlocked) {
    return (
      <section className="animate-fade-in-up mx-auto max-w-3xl px-3.5 py-6 sm:px-6 sm:py-12">
        <div className="glass-panel rounded-3xl p-5 text-center sm:p-10">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#D4A59A]/60 bg-[#F4DCE0]/65 text-[#8C5960]">
            <Lock className="h-6 w-6" />
          </div>

          <h1 className="text-2xl font-bold text-[#3F272B] sm:text-3xl">
            রেজাল্ট লক করা আছে!
          </h1>
          <p className="mt-2 text-sm text-[#6F4E53] sm:text-base">
            ফলাফল প্রকাশ: <strong className="text-[#3F272B]">{formatResultDateLabel(config.resultTime)}</strong>
          </p>

          {/* Live Reverse Countdown Clock */}
          <div className="mx-auto mt-7 grid max-w-lg grid-cols-4 gap-1.5 sm:gap-4">
            {[
              { label: 'দিন', value: countdown.days },
              { label: 'ঘণ্টা', value: countdown.hours },
              { label: 'মিনিট', value: countdown.minutes },
              { label: 'সেকেন্ড', value: countdown.seconds },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-[#D4A59A]/50 bg-white/85 px-1 py-3 sm:px-2 sm:py-5"
              >
                <p className="text-xl font-bold text-[#3F272B] tabular-nums sm:text-3xl">
                  {toBengaliDigits(String(item.value).padStart(2, '0'))}
                </p>
                <p className="mt-1 text-[11px] font-medium text-[#8C646B] sm:text-xs">{item.label}</p>
              </div>
            ))}
          </div>

          {countdown.ended && (
            <p className="mt-4 text-sm font-medium text-[#8C5960]">
              সময় হয়ে গেছে! অ্যাডমিন ফলাফল আনলক করলেই চ্যাম্পিয়নের নাম দেখা যাবে।
            </p>
          )}

          <div className="mt-7 border-t border-[#D4A59A]/40 pt-5 text-sm text-[#5D3A3F] tabular-nums">
            মোট অংশগ্রহণকারী: <strong className="text-[#3F272B]">{toBengaliDigits(config.participantCount)}</strong> জন
          </div>

          {currentUserDoc?.quizCompleted ? (
            <p className="mt-3 text-xs text-[#7F5A61]">
              আপনি সফলভাবে কুইজ সম্পন্ন করেছেন ({getDisplayRelation(currentUserDoc.relation, currentUserDoc.customRelation)})। ফলাফল প্রকাশের জন্য অপেক্ষা করুন!
            </p>
          ) : (
            <button
              type="button"
              onClick={onStartQuiz}
              className="btn-primary mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl px-7 text-sm font-semibold cursor-pointer"
            >
              এখনই কুইজে অংশ নিন
            </button>
          )}
        </div>
      </section>
    );
  }

  // UNLOCKED STATE — ONLY 1 CHAMPION SHOWN
  const hasWinner = Boolean(config.winnerUid && config.winnerName);

  return (
    <section className="animate-fade-in-up mx-auto max-w-5xl px-3.5 py-6 sm:px-6 sm:py-12">
      <div className="glass-panel rounded-3xl p-5 text-center sm:p-10">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[#D4A59A]/60 bg-[#F4DCE0]/70 text-[#8C5960]">
          <Trophy className="h-6 w-6" />
        </div>
        <p className="text-xs font-medium tracking-wide text-[#8C646B]">
          [SAIMA] কুইজ ২০২৬ · চূড়ান্ত ফলাফল
        </p>

        {!hasWinner ? (
          <div className="mt-4">
            <h1 className="text-2xl font-bold text-[#3F272B]">চ্যাম্পিয়ন নির্বাচন প্রক্রিয়াধীন</h1>
            <p className="mt-2 text-sm text-[#6F4E53]">
              খুব শীঘ্রই আমাদের একমাত্র বিজয়ীর নাম ঘোষণা করা হবে!
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <h1 className="text-3xl font-bold text-[#3F272B] sm:text-4xl">
              {config.winnerName}
            </h1>
            <p className="mt-1.5 text-base font-medium text-[#8C5960]">
              সম্পর্ক: {config.winnerRelation || 'প্রিয়জন'}
            </p>

            {/* Unboxed metadata row for score & tie-breaker time */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[#5D3A3F] tabular-nums">
              <span>
                মোট পয়েন্ট: <strong className="text-[#3F272B]">{toBengaliDigits(config.winnerTotalScore)}</strong>
              </span>
              <span aria-hidden="true" className="text-[#D4A59A]">·</span>
              <span>
                কুইজ: <strong className="text-[#3F272B]">{toBengaliDigits(config.winnerQuizScore)}/২৫</strong>
              </span>
              <span aria-hidden="true" className="text-[#D4A59A]">·</span>
              <span>
                মেসেজ বোনাস: <strong className="text-[#3F272B]">+{toBengaliDigits(config.winnerWishBonus)}</strong>
              </span>
              <span aria-hidden="true" className="text-[#D4A59A]">·</span>
              <span>
                সময়: <strong className="text-[#3F272B]">{formatDurationBn(config.winnerTimeTakenSeconds)}</strong>
              </span>
            </div>

            {/* Interactive 3D Winner Card exclusively for the Champion (preview card for others) */}
            <div className="mt-9">
              {isWinner ? (
                <div className="space-y-4">
                  <p className="text-sm font-semibold text-[#5D3A3F]">
                    অভিনন্দন চ্যাম্পিয়ন! কালো, সাদা, সোনালী, গোলাপি অথবা যেকোনো কাস্টম রঙ বেছে নিয়ে আপনার থ্রিডি কার্ডটি ডাউনলোড করুন।
                  </p>
                  <WinnerCard3D
                    name={config.winnerName}
                    relation={config.winnerRelation}
                    selectedTheme={config.winnerCardTheme || 'rose'}
                    interactiveThemePicker
                    savingTheme={savingTheme}
                    onThemeChange={handleThemeSelect}
                  />
                </div>
              ) : (
                <div className="mx-auto max-w-md rounded-2xl border border-[#D4A59A]/45 bg-white/75 p-5 text-sm text-[#6F4E53]">
                  ভার্চুয়াল থ্রিডি লাক্সারি উইনার কার্ডটি শুধুমাত্র নির্বাচিত চ্যাম্পিয়ন লগইন অবস্থায় কাস্টমাইজ ও ডাউনলোড করতে পারবেন।
                </div>
              )}
            </div>
          </div>
        )}

        {/* Special Virtual Appreciation Badges */}
        {config.specialBadges && config.specialBadges.length > 0 && (
          <div className="mt-10 border-t border-[#D4A59A]/40 pt-7">
            <div className="mb-4 flex items-center justify-center gap-2 text-[#5D3A3F]">
              <Award className="h-4 w-4 text-[#C8969B]" />
              <h2 className="text-base font-semibold">বিশেষ সম্মাননা</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {config.specialBadges.map((badge, idx) => (
                <div
                  key={`${badge.label}-${idx}`}
                  className="rounded-2xl border border-[#D4A59A]/40 bg-white/75 px-4 py-3.5 text-center"
                >
                  <p className="text-xs font-medium text-[#8C646B]">{badge.label}</p>
                  <p className="mt-1 text-base font-semibold text-[#3F272B]">{badge.name}</p>
                  <p className="text-xs text-[#7F5A61]">{badge.relation}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Social Share Buttons */}
        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 border-t border-[#D4A59A]/40 pt-6 sm:flex-row sm:items-center">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium"
          >
            <Share2 className="h-4 w-4 shrink-0" />
            <span>WhatsApp-এ শেয়ার</span>
          </a>
          <button
            type="button"
            onClick={handleCopyShare}
            className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium cursor-pointer"
          >
            <span>{copiedShare ? 'লিংক কপি হয়েছে!' : 'Messenger / লিংক কপি'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
