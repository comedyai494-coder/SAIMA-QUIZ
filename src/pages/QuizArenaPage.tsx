import confetti from 'canvas-confetti';
import { ArrowRight, Clock } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  OPTION_KEYS,
  OPTION_LABELS,
  QUIZ_QUESTIONS,
  type OptionKey,
} from '../data/questions';
import { toBengaliDigits } from '../lib/firebase';

interface QuizArenaPageProps {
  onSubmitQuiz: (
    answers: Record<string, string>,
    quizScore: number,
    timeTakenSeconds: number
  ) => Promise<void>;
}

const QUESTION_SECONDS = 30;

export function QuizArenaPage({ onSubmitQuiz }: QuizArenaPageProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<OptionKey | ''>('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState(QUESTION_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const quizStartRef = useRef<number>(Date.now());
  const advancingRef = useRef(false);

  const currentQuestion = QUIZ_QUESTIONS[index];
  const progressPercent = ((index + 1) / QUIZ_QUESTIONS.length) * 100;

  const advanceOrSubmit = useCallback(
    async (chosenOption: OptionKey | '') => {
      if (advancingRef.current || submitting) return;
      advancingRef.current = true;

      const updatedAnswers: Record<string, string> = {
        ...answers,
        [currentQuestion.key]: chosenOption,
      };

      if (index < QUIZ_QUESTIONS.length - 1) {
        setAnswers(updatedAnswers);
        setSelected('');
        setTimeLeft(QUESTION_SECONDS);
        setIndex((prev) => prev + 1);
        window.setTimeout(() => {
          advancingRef.current = false;
        }, 120);
        return;
      }

      // Final submission
      setSubmitting(true);
      setError('');
      let score = 0;
      for (const q of QUIZ_QUESTIONS) {
        if (updatedAnswers[q.key] === q.correct) {
          score += 1;
        }
      }
      const elapsedSeconds = Math.max(
        1,
        Math.round(((Date.now() - quizStartRef.current) / 1000) * 10) / 10
      );

      try {
        await onSubmitQuiz(updatedAnswers, score, elapsedSeconds);
        void confetti({
          particleCount: 95,
          spread: 75,
          origin: { y: 0.6 },
          colors: ['#C8969B', '#D4A59A', '#F4DCE0', '#E8C588', '#FFFFFF'],
        });
      } catch {
        setError('কুইজ সাবমিট করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
        setSubmitting(false);
        advancingRef.current = false;
      }
    },
    [answers, currentQuestion.key, index, onSubmitQuiz, submitting]
  );

  // Per-question 30s countdown timer
  useEffect(() => {
    if (submitting) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void advanceOrSubmit(selected);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [index, selected, submitting, advanceOrSubmit]);

  const urgent = timeLeft <= 7;

  return (
    <section className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="glass-panel rounded-3xl p-5 sm:p-8">
        {/* Top Progress & Timer */}
        <div className="flex items-center justify-between gap-4">
          <div className="text-sm font-semibold text-[#5D3A3F] tabular-nums">
            প্রশ্ন {toBengaliDigits(index + 1)}/{toBengaliDigits(QUIZ_QUESTIONS.length)}
          </div>
          <div
            className={`inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums ${
              urgent ? 'text-[#B84A55]' : 'text-[#8C646B]'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{toBengaliDigits(timeLeft)} সেকেন্ড</span>
          </div>
        </div>

        {/* Rose-gold Progress Bar */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F4DCE0]">
          <div
            className="h-full rounded-full transition-transform duration-300 ease-out"
            style={{
              width: '100%',
              transform: `scaleX(${progressPercent / 100})`,
              transformOrigin: 'left center',
              background: 'linear-gradient(90deg, #D4A59A 0%, #C8969B 100%)',
            }}
          />
        </div>

        {/* Question Card Content */}
        <div key={currentQuestion.id} className="animate-fade-in-up mt-7">
          <h2 className="text-xl font-bold leading-snug text-[#3F272B] sm:text-2xl">
            {toBengaliDigits(currentQuestion.id)}. {currentQuestion.question}
          </h2>

          <div className="mt-6 space-y-3">
            {OPTION_KEYS.map((optKey) => {
              const isSelected = selected === optKey;
              return (
                <button
                  key={optKey}
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelected(optKey)}
                  className={`flex min-h-[56px] w-full items-center gap-3.5 rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-[#C8969B] bg-[#F4DCE0]/75 text-[#3F272B] shadow-sm'
                      : 'border-[#D4A59A]/45 bg-white/80 text-[#5D3A3F] hover:border-[#C8969B]/75 hover:bg-white'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition ${
                      isSelected
                        ? 'border-[#C8969B] bg-[#C8969B] text-white'
                        : 'border-[#D4A59A]/70 bg-[#FDF6F5] text-[#6F4E53]'
                    }`}
                  >
                    {OPTION_LABELS[optKey]}
                  </span>
                  <span className="min-w-0 break-words text-[15px] font-medium leading-snug sm:text-base">
                    {currentQuestion.options[optKey]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-[#D98B92] bg-[#FFF0F1] px-4 py-2.5 text-sm text-[#8A3B43]">
            {error}
          </p>
        )}

        <div className="mt-7 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void advanceOrSubmit('')}
            className="min-h-[44px] px-3 py-2 text-sm font-medium text-[#8C646B] hover:text-[#3F272B] whitespace-nowrap cursor-pointer"
          >
            এড়িয়ে যান
          </button>

          <button
            type="button"
            disabled={!selected || submitting}
            onClick={() => void advanceOrSubmit(selected)}
            className="btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold whitespace-nowrap cursor-pointer sm:px-7 sm:text-base"
          >
            <span>
              {submitting
                ? 'সাবমিট হচ্ছে...'
                : index === QUIZ_QUESTIONS.length - 1
                  ? 'কুইজ সাবমিট করুন'
                  : 'পরবর্তী প্রশ্ন'}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </div>
    </section>
  );
}
