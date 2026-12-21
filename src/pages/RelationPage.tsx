import { ArrowRight, Check } from 'lucide-react';
import { useState } from 'react';
import { RELATION_OPTIONS, type RelationOption } from '../data/questions';

interface RelationPageProps {
  userName: string;
  initialRelation: '' | RelationOption;
  initialCustomRelation: string;
  onSaveRelation: (relation: RelationOption, customRelation: string) => Promise<void>;
}

export function RelationPage({
  userName,
  initialRelation,
  initialCustomRelation,
  onSaveRelation,
}: RelationPageProps) {
  const [relation, setRelation] = useState<'' | RelationOption>(initialRelation);
  const [customRelation, setCustomRelation] = useState(initialCustomRelation);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!relation) {
      setError('অনুগ্রহ করে একটি সম্পর্ক নির্বাচন করুন।');
      return;
    }
    if (relation === 'অন্যান্য' && !customRelation.trim()) {
      setError('অনুগ্রহ করে আপনার সম্পর্কটি লিখুন।');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onSaveRelation(relation, relation === 'অন্যান্য' ? customRelation.trim() : '');
    } catch {
      setError('তথ্য সেভ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="animate-fade-in-up mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="glass-panel rounded-3xl p-6 sm:p-9">
        <p className="text-xs font-medium text-[#8C646B]">
          স্বাগতম, {userName} · ধাপ ১ / ৩
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#3F272B] sm:text-3xl">
          আপনি আমার কে হন?
        </h1>
        <p className="mt-2 text-sm text-[#6F4E53]">
          আপনার নির্বাচিত সম্পর্ক অনুযায়ী কুইজ শেষে থাকবে বিশেষ সারপ্রাইজ কার্ড ও উইনার কার্ডে আপনার নাম!
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-3">
          {RELATION_OPTIONS.map((opt) => {
            const active = relation === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setRelation(opt.value);
                  setError('');
                }}
                className={`flex min-h-[60px] w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
                  active
                    ? 'border-[#C8969B] bg-[#F4DCE0]/65 text-[#3F272B]'
                    : 'border-[#D4A59A]/45 bg-white/75 text-[#5D3A3F] hover:border-[#C8969B]/75 hover:bg-white'
                }`}
              >
                <div>
                  <p className="text-base font-semibold">{opt.label}</p>
                  <p className="text-xs text-[#7F5A61]">{opt.subtitle}</p>
                </div>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                    active
                      ? 'border-[#C8969B] bg-[#C8969B] text-white'
                      : 'border-[#D4A59A] bg-white'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}

          {relation === 'অন্যান্য' && (
            <div className="animate-fade-in-up pt-2">
              <label
                htmlFor="custom-relation"
                className="mb-1.5 block text-sm font-medium text-[#5D3A3F]"
              >
                আপনার সম্পর্কটি লিখুন
              </label>
              <input
                id="custom-relation"
                type="text"
                value={customRelation}
                onChange={(e) => setCustomRelation(e.target.value)}
                maxLength={100}
                placeholder="যেমন: প্রতিবেশী, সহপাঠী, বড় আপুর বন্ধু..."
                className="min-h-[48px] w-full rounded-xl border border-[#C8969B]/70 bg-[#FDF6F5] px-4 text-sm text-[#3F272B] placeholder:text-[#A8848A] focus:border-[#C8969B] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-[#D98B92] bg-[#FFF0F1] px-3.5 py-2.5 text-sm text-[#8A3B43]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="btn-primary mt-4 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl text-base font-semibold cursor-pointer"
          >
            <span>{saving ? 'সেভ হচ্ছে...' : 'পরবর্তী ধাপে যান'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
