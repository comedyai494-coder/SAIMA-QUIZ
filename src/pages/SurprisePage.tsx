import confetti from 'canvas-confetti';
import { ArrowRight, Loader2, Pause, Share2, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ParticipationCardModal } from '../components/ParticipationCardModal';
import { ambientMusic } from '../lib/audio';
import { formatDurationBn, getDisplayRelation, type QuizUserDoc } from '../lib/firebase';

interface SurprisePageProps {
  userDoc: QuizUserDoc;
  voiceNoteUrl: string;
  onGoToLeaderboard: () => void;
}

function base64ToAudioBlobUrl(base64: string, mimeType: string): string {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

export function SurprisePage({
  userDoc,
  voiceNoteUrl,
  onGoToLeaderboard,
}: SurprisePageProps) {
  const [showShareModal, setShowShareModal] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [cachedTtsUrl, setCachedTtsUrl] = useState<string>('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const relationLabel = getDisplayRelation(userDoc.relation, userDoc.customRelation);
  const isFriend = userDoc.relation === 'বান্ধবী';
  const isFamily =
    userDoc.relation === 'ছোট/বড় ভাই' ||
    userDoc.relation === 'বোন' ||
    userDoc.relation === 'কাজিন';
  const relationType = isFriend ? 'friend' : isFamily ? 'family' : 'other';

  const voiceGreetingText = isFriend
    ? 'আরে প্রিয় বান্ধবী! অনেক অনেক ধন্যবাদ আমার কুইজে অংশ নেওয়ার জন্য। হাসি, আড্ডা আর আমাদের সুন্দর স্মৃতিগুলোর জন্য তোমাকে ভীষণ ভালোবাসি। রেজাল্টের দিন দেখা হবে!'
    : isFamily
      ? 'আসসালামু আলাইকুম! আমার কুইজে অংশ নেওয়ার জন্য অনেক স্নেহ ও ভালোবাসা। তোমাদের খুনসুটি আর পাশে থাকাই আমার সবচেয়ে বড় শক্তি। ভালো থেকো!'
      : 'আসসালামু আলাইকুম! আমার সম্পর্কে এই মজার কুইজটিতে সময় নিয়ে অংশ নেওয়ার জন্য মন থেকে অনেক ধন্যবাদ। আপনার সুন্দর শুভেচ্ছাটি আমার কাছে ভীষণ মূল্যবান।';

  useEffect(() => {
    if (isFriend) {
      void confetti({
        particleCount: 65,
        spread: 65,
        origin: { y: 0.55 },
        colors: ['#F4DCE0', '#C8969B', '#D4A59A', '#FFFFFF'],
      });
    }
  }, [isFriend]);

  useEffect(() => {
    return () => {
      if (cachedTtsUrl) {
        URL.revokeObjectURL(cachedTtsUrl);
      }
      audioRef.current?.pause();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [cachedTtsUrl]);

  const playAudioUrl = async (url: string): Promise<boolean> => {
    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const el = new Audio(url);
      audioRef.current = el;
      el.onended = () => setVoicePlaying(false);
      el.onerror = () => setVoicePlaying(false);
      await el.play();
      setVoicePlaying(true);
      return true;
    } catch {
      setVoicePlaying(false);
      return false;
    }
  };

  const playBrowserSpeechFallback = () => {
    ambientMusic.playSurpriseChime();
    if (!('speechSynthesis' in globalThis)) {
      setVoicePlaying(true);
      setVoiceNotice('মৃদু শুভেচ্ছা সুর প্লে করা হয়েছে। আপু চাইলে অ্যাডমিন প্যানেল থেকে নিজস্ব MP3 ভয়েস নোট যুক্ত করতে পারবেন।');
      globalThis.setTimeout(() => setVoicePlaying(false), 2600);
      return;
    }

    try {
      const synth = globalThis.speechSynthesis;
      synth.cancel();
      const voices = synth.getVoices();
      const banglaVoice =
        voices.find((v) => v.lang.toLowerCase() === 'bn-bd') ||
        voices.find((v) => v.lang.toLowerCase() === 'bn-in') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('bn'));

      if (!banglaVoice) {
        setVoicePlaying(true);
        setVoiceNotice('আপনার ডিভাইসে বাংলা ভয়েস প্যাক পাওয়া যায়নি; তাই মৃদু শুভেচ্ছা সুর শোনানো হচ্ছে। (সার্ভারে GEMINI_API_KEY সেট থাকলে আসল বাংলা ভয়েস প্লে হবে!)');
        globalThis.setTimeout(() => setVoicePlaying(false), 2600);
        return;
      }

      const utter = new SpeechSynthesisUtterance(voiceGreetingText);
      utter.voice = banglaVoice;
      utter.lang = banglaVoice.lang;
      utter.rate = 0.94;
      utter.pitch = 1.05;
      utter.onstart = () => setVoicePlaying(true);
      utter.onend = () => setVoicePlaying(false);
      utter.onerror = () => {
        setVoicePlaying(false);
        setVoiceNotice('ডিভাইসের ভয়েস প্লে করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
      };
      synth.speak(utter);
      setVoiceNotice('ডিভাইসের বাংলা ভয়েস দিয়ে বার্তা শোনানো হচ্ছে।');
    } catch {
      setVoicePlaying(false);
      setVoiceNotice('ভয়েস প্লে করা যায়নি।');
    }
  };

  const handleVoiceToggle = async () => {
    setVoiceNotice('');

    // Stop if already playing
    if (voicePlaying) {
      audioRef.current?.pause();
      if ('speechSynthesis' in globalThis) {
        globalThis.speechSynthesis.cancel();
      }
      setVoicePlaying(false);
      return;
    }

    // 1) Admin custom MP3 voice note
    if (voiceNoteUrl && voiceNoteUrl.trim()) {
      const ok = await playAudioUrl(voiceNoteUrl.trim());
      if (ok) {
        setVoiceNotice('আপুর রেকর্ড করা ভয়েস নোট চলছে...');
        return;
      }
    }

    // 2) Previously generated Gemini TTS audio
    if (cachedTtsUrl) {
      const ok = await playAudioUrl(cachedTtsUrl);
      if (ok) {
        setVoiceNotice('বাংলা ভয়েস শুভেচ্ছা চলছে...');
        return;
      }
    }

    // 3) Fetch real Bengali TTS audio from our secure server endpoint
    setVoiceLoading(true);
    try {
      const res = await fetch('/api/voice-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relationType }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (res.ok && data.audioBase64) {
        const blobUrl = base64ToAudioBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        setCachedTtsUrl(blobUrl);
        const ok = await playAudioUrl(blobUrl);
        if (ok) {
          setVoiceNotice('বাংলা ভয়েস শুভেচ্ছা চলছে...');
          return;
        }
      }
    } catch {
      // Fall through to device speech / chime fallback
    } finally {
      setVoiceLoading(false);
    }

    // 4) Reliable browser Bengali voice + chime fallback
    playBrowserSpeechFallback();
  };

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareText = `আমি [SAIMA]-এর কুইজে অংশ নিয়েছি! আপনিও দেখুন আপুকে কতটা জানেন: ${shareUrl}`;

  return (
    <section className="animate-fade-in-up mx-auto max-w-2xl px-3.5 py-6 sm:px-6 sm:py-12">
      <div className="glass-panel rounded-3xl p-5 text-center sm:p-10">
        <p className="text-xs font-medium text-[#8C646B]">
          ধন্যবাদ, {userDoc.name} · সম্পর্ক: {relationLabel}
        </p>

        <h1 className="mt-3 text-2xl font-bold leading-snug text-[#3F272B] sm:text-3xl">
          {isFriend
            ? 'প্রিয় বান্ধবী, তোমার জন্য একরাশ ভালোবাসা!'
            : isFamily
              ? 'পরিবারের প্রিয় মানুষ, অনেক অনেক স্নেহ ও ধন্যবাদ!'
              : 'কুইজে অংশ নেওয়ার জন্য আন্তরিক ধন্যবাদ!'}
        </h1>

        <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[#5D3A3F] sm:text-base">
          {voiceGreetingText}
        </p>

        <p className="mt-4 text-xs text-[#8C646B] tabular-nums">
          আপনার ব্যয়িত সময়: {formatDurationBn(userDoc.timeTakenSeconds)} · চূড়ান্ত ফলাফল ও বোনাস পয়েন্ট রেজাল্টের দিন প্রকাশিত হবে
        </p>

        {/* Real Bengali Voice Note Player with Pulsing Button & Equalizer */}
        <div className="mx-auto mt-7 flex flex-col items-center">
          <div className="relative inline-flex items-center justify-center">
            {!voicePlaying && !voiceLoading && (
              <span
                className="animate-voice-ring pointer-events-none absolute inset-0 rounded-full border-2"
                style={{ borderColor: 'var(--dusty-rose)' }}
                aria-hidden="true"
              />
            )}
            <button
              type="button"
              disabled={voiceLoading}
              onClick={() => void handleVoiceToggle()}
              className="btn-primary relative inline-flex min-h-[54px] max-w-full items-center justify-center gap-2.5 rounded-full px-6 text-sm font-semibold cursor-pointer sm:px-7 sm:text-base"
            >
              {voiceLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : voicePlaying ? (
                <Pause className="h-5 w-5" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
              <span>
                {voiceLoading
                  ? 'ভয়েস তৈরি হচ্ছে...'
                  : voicePlaying
                    ? 'ভয়েস বন্ধ করুন'
                    : 'ভয়েস শুনুন'}
              </span>
            </button>
          </div>

          {voicePlaying && (
            <div className="mt-4 flex h-5 items-end gap-1" aria-hidden="true">
              {[0, 0.15, 0.3, 0.1, 0.25].map((delay, i) => (
                <span
                  key={i}
                  className="animate-wave-bar w-1 rounded-full"
                  style={{
                    height: '18px',
                    backgroundColor: 'var(--dusty-rose)',
                    animationDelay: `${delay}s`,
                  }}
                />
              ))}
            </div>
          )}

          {voiceNotice && (
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#8C646B]">
              {voiceNotice}
            </p>
          )}
        </div>

        {/* Shareable Card & Social Share Buttons */}
        <div className="mt-8 border-t pt-6" style={{ borderColor: 'var(--hairline)' }}>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="btn-secondary inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              <span>পার্টিসিপেশন কার্ড বানান</span>
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium"
            >
              <span>WhatsApp-এ শেয়ার</span>
            </a>
          </div>

          <button
            type="button"
            onClick={onGoToLeaderboard}
            className="btn-primary mt-5 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold cursor-pointer sm:w-auto sm:px-9 sm:text-base"
          >
            <span>লাইভ কাউন্টডাউন ও রেজাল্ট পেজে যান</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </div>

      <ParticipationCardModal
        open={showShareModal}
        onClose={() => setShowShareModal(false)}
        name={userDoc.name}
        relation={relationLabel}
      />
    </section>
  );
}
