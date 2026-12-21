import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Lock,
  LogOut,
  Printer,
  RefreshCw,
  Shield,
  Trophy,
  Unlock,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { WinnerCard3D } from '../components/WinnerCard3D';
import { BADGE_PRESETS, OPTION_LABELS, QUIZ_QUESTIONS, type OptionKey } from '../data/questions';
import {
  ADMIN_EMAIL,
  db,
  formatDurationBn,
  formatResultDateLabel,
  getDisplayRelation,
  handleFirestoreError,
  OperationType,
  toBengaliDigits,
  type AppConfigDoc,
  type QuizUserDoc,
  type SpecialBadgeItem,
} from '../lib/firebase';

interface AdminPageProps {
  firebaseUser: FirebaseUser | null;
  config: AppConfigDoc;
  geminiServerConfigured: boolean;
  onGoogleLogin: () => Promise<void>;
  onConfigUpdated: () => void;
}

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '2026-12-23T13:30';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminPage({
  firebaseUser,
  config,
  geminiServerConfigured,
  onGoogleLogin,
  onConfigUpdated,
}: AdminPageProps) {
  // Server passcode auth state (strictly kept in React memory, never localStorage)
  const [passcodeConfigured, setPasscodeConfigured] = useState<boolean | null>(null);
  const [envPasscodeActive, setEnvPasscodeActive] = useState<boolean>(false);
  const [showPasscode, setShowPasscode] = useState<boolean>(false);
  const [adminToken, setAdminToken] = useState<string>('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Admin data state
  const [participants, setParticipants] = useState<QuizUserDoc[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [bonusDrafts, setBonusDrafts] = useState<Record<string, string>>({});
  const [badgeDrafts, setBadgeDrafts] = useState<Record<string, string>>({});
  const [expandedUid, setExpandedUid] = useState<string | null>(null);
  const [savingUid, setSavingUid] = useState<string | null>(null);

  // Config editor state
  const [resultTimeInput, setResultTimeInput] = useState(() =>
    toDatetimeLocalValue(config.resultTime)
  );
  const [voiceUrlInput, setVoiceUrlInput] = useState(config.voiceNoteUrl || '');
  const [savingConfig, setSavingConfig] = useState(false);

  const isAuthorizedGoogleAdmin =
    Boolean(firebaseUser?.emailVerified) && firebaseUser?.email === ADMIN_EMAIL;

  useEffect(() => {
    setResultTimeInput(toDatetimeLocalValue(config.resultTime));
    setVoiceUrlInput(config.voiceNoteUrl || '');
  }, [config.resultTime, config.voiceNoteUrl]);

  const checkPasscodeStatus = useCallback(async (token?: string) => {
    try {
      const res = await fetch('/api/admin/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json()) as {
        configured: boolean;
        envOverride?: boolean;
        authenticated: boolean;
      };
      setPasscodeConfigured(data.configured);
      setEnvPasscodeActive(Boolean(data.envOverride));
      if (!data.authenticated && token) {
        setAdminToken('');
      }
    } catch {
      setPasscodeConfigured(false);
    }
  }, []);

  useEffect(() => {
    void checkPasscodeStatus(adminToken);
  }, [checkPasscodeStatus, adminToken]);

  const loadParticipants = useCallback(async () => {
    if (!isAuthorizedGoogleAdmin) return;
    setLoadingData(true);
    setStatusMessage('');
    try {
      const q = query(collection(db, 'users'), limit(200));
      const snap = await getDocs(q);
      const list: QuizUserDoc[] = snap.docs.map((d) => d.data() as QuizUserDoc);
      // Tie-breaker sorting: highest totalScore first, then lowest timeTakenSeconds
      list.sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if (a.quizCompleted !== b.quizCompleted) return a.quizCompleted ? -1 : 1;
        return a.timeTakenSeconds - b.timeTakenSeconds;
      });
      setParticipants(list);
      const bDrafts: Record<string, string> = {};
      const badgeMap: Record<string, string> = {};
      for (const p of list) {
        bDrafts[p.uid] = String(p.wishBonus ?? 0);
        badgeMap[p.uid] = p.badgeLabel || '';
      }
      setBonusDrafts(bDrafts);
      setBadgeDrafts(badgeMap);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    } finally {
      setLoadingData(false);
    }
  }, [isAuthorizedGoogleAdmin]);

  useEffect(() => {
    if (isAuthorizedGoogleAdmin && adminToken) {
      void loadParticipants();
    }
  }, [isAuthorizedGoogleAdmin, adminToken, loadParticipants]);

  const handlePasscodeSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passcodeInput.trim().length < 4) {
      setAuthError('পাসকোড কমপক্ষে ৪ অক্ষরের হতে হবে।');
      return;
    }
    if (passcodeInput !== confirmPasscode) {
      setAuthError('দুটি পাসকোড মিলছে না।');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'পাসকোড সেটআপ করা যায়নি।');
        return;
      }
      setPasscodeConfigured(true);
      setAdminToken(data.token);
      setPasscodeInput('');
      setConfirmPasscode('');
    } catch {
      setAuthError('সার্ভারের সাথে সংযোগ করা যায়নি।');
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePasscodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!passcodeInput.trim()) {
      setAuthError('পাসকোড লিখুন।');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'ভুল পাসকোড!');
        return;
      }
      setAdminToken(data.token);
      setPasscodeInput('');
    } catch {
      setAuthError('সার্ভারের সাথে সংযোগ করা যায়নি।');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken('');
  };

  const ensureConfigDoc = async (overrides: Partial<AppConfigDoc>) => {
    const configRef = doc(db, 'settings', 'config');
    const nextConfig: AppConfigDoc = {
      leaderboardUnlocked: overrides.leaderboardUnlocked ?? config.leaderboardUnlocked,
      resultTime: overrides.resultTime ?? config.resultTime,
      geminiApiEnabled: overrides.geminiApiEnabled ?? config.geminiApiEnabled,
      participantCount: overrides.participantCount ?? Math.max(config.participantCount, participants.length),
      winnerUid: overrides.winnerUid ?? config.winnerUid,
      winnerName: overrides.winnerName ?? config.winnerName,
      winnerRelation: overrides.winnerRelation ?? config.winnerRelation,
      winnerQuizScore: overrides.winnerQuizScore ?? config.winnerQuizScore,
      winnerWishBonus: overrides.winnerWishBonus ?? config.winnerWishBonus,
      winnerTotalScore: overrides.winnerTotalScore ?? config.winnerTotalScore,
      winnerTimeTakenSeconds: overrides.winnerTimeTakenSeconds ?? config.winnerTimeTakenSeconds,
      winnerCardTheme: overrides.winnerCardTheme ?? config.winnerCardTheme,
      voiceNoteUrl: overrides.voiceNoteUrl ?? config.voiceNoteUrl,
      specialBadges: overrides.specialBadges ?? config.specialBadges,
    };

    try {
      await setDoc(configRef, {
        ...nextConfig,
        updatedAt: serverTimestamp(),
      });
      onConfigUpdated();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/config');
    }
  };

  const buildSpecialBadgesList = (list: QuizUserDoc[]): SpecialBadgeItem[] =>
    list
      .filter((p) => p.badgeLabel && p.badgeLabel.trim().length > 0)
      .slice(0, 5)
      .map((p) => ({
        label: p.badgeLabel.trim(),
        name: p.name,
        relation: getDisplayRelation(p.relation, p.customRelation),
      }));

  const handleSaveBonusAndBadge = async (participant: QuizUserDoc) => {
    const parsedBonus = Math.min(10, Math.max(0, Number.parseInt(bonusDrafts[participant.uid] || '0', 10) || 0));
    const badgeLabel = (badgeDrafts[participant.uid] || '').trim().slice(0, 60);
    const totalScore = participant.quizScore + parsedBonus;

    setSavingUid(participant.uid);
    setStatusMessage('');
    try {
      await updateDoc(doc(db, 'users', participant.uid), {
        wishBonus: parsedBonus,
        totalScore,
        badgeLabel,
        updatedAt: serverTimestamp(),
      });

      const updatedList = participants.map((p) =>
        p.uid === participant.uid
          ? { ...p, wishBonus: parsedBonus, totalScore, badgeLabel }
          : p
      );
      updatedList.sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if (a.quizCompleted !== b.quizCompleted) return a.quizCompleted ? -1 : 1;
        return a.timeTakenSeconds - b.timeTakenSeconds;
      });
      setParticipants(updatedList);

      const isCurrentWinner = config.winnerUid === participant.uid;
      await ensureConfigDoc({
        specialBadges: buildSpecialBadgesList(updatedList),
        ...(isCurrentWinner
          ? {
              winnerWishBonus: parsedBonus,
              winnerTotalScore: totalScore,
            }
          : {}),
      });
      setStatusMessage(`${participant.name}-এর বোনাস পয়েন্ট (+${parsedBonus}) ও ব্যাজ আপডেট হয়েছে।`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${participant.uid}`);
    } finally {
      setSavingUid(null);
    }
  };

  const handleSubmitWinner = async (participant: QuizUserDoc) => {
    setSavingUid(participant.uid);
    setStatusMessage('');
    try {
      const batch = writeBatch(db);
      for (const p of participants) {
        if (p.uid === participant.uid) {
          batch.update(doc(db, 'users', p.uid), {
            isWinner: true,
            updatedAt: serverTimestamp(),
          });
        } else if (p.isWinner) {
          batch.update(doc(db, 'users', p.uid), {
            isWinner: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();

      await ensureConfigDoc({
        winnerUid: participant.uid,
        winnerName: participant.name,
        winnerRelation: getDisplayRelation(participant.relation, participant.customRelation),
        winnerQuizScore: participant.quizScore,
        winnerWishBonus: participant.wishBonus,
        winnerTotalScore: participant.totalScore,
        winnerTimeTakenSeconds: participant.timeTakenSeconds,
        winnerCardTheme: participant.winnerCardTheme || 'rose',
        participantCount: Math.max(config.participantCount, participants.length),
      });

      setParticipants((prev) =>
        prev.map((p) => ({ ...p, isWinner: p.uid === participant.uid }))
      );
      setStatusMessage(`${participant.name}-কে চূড়ান্ত চ্যাম্পিয়ন হিসেবে নির্বাচিত করা হয়েছে!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'users');
    } finally {
      setSavingUid(null);
    }
  };

  const handleUnwinner = async (participant: QuizUserDoc) => {
    setSavingUid(participant.uid);
    setStatusMessage('');
    try {
      await updateDoc(doc(db, 'users', participant.uid), {
        isWinner: false,
        updatedAt: serverTimestamp(),
      });
      await ensureConfigDoc({
        winnerUid: '',
        winnerName: '',
        winnerRelation: '',
        winnerQuizScore: 0,
        winnerWishBonus: 0,
        winnerTotalScore: 0,
        winnerTimeTakenSeconds: 0,
      });
      setParticipants((prev) =>
        prev.map((p) => (p.uid === participant.uid ? { ...p, isWinner: false } : p))
      );
      setStatusMessage(`${participant.name}-এর উইনার স্ট্যাটাস বাতিল করা হয়েছে।`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${participant.uid}`);
    } finally {
      setSavingUid(null);
    }
  };

  const handleSaveMasterSettings = async () => {
    setSavingConfig(true);
    setStatusMessage('');
    try {
      const parsedDate = new Date(resultTimeInput);
      const safeIso = Number.isNaN(parsedDate.getTime())
        ? config.resultTime
        : parsedDate.toISOString();

      const trimmedUrl = voiceUrlInput.trim();
      const safeVoiceUrl =
        trimmedUrl === '' ||
        trimmedUrl.startsWith('https://') ||
        trimmedUrl.startsWith('/')
          ? trimmedUrl.slice(0, 500)
          : '';

      await ensureConfigDoc({
        resultTime: safeIso,
        voiceNoteUrl: safeVoiceUrl,
        participantCount: Math.max(config.participantCount, participants.length),
      });
      setStatusMessage('সেটিংস সফলভাবে সেভ হয়েছে।');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleLeaderboard = async () => {
    setSavingConfig(true);
    try {
      const nextState = !config.leaderboardUnlocked;
      await ensureConfigDoc({ leaderboardUnlocked: nextState });
      setStatusMessage(
        nextState
          ? 'লিডারবোর্ড আনলক করা হয়েছে! এখন চ্যাম্পিয়ন সবার কাছে দৃশ্যমান।'
          : 'লিডারবোর্ড আবার লক করা হয়েছে।'
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleChatbot = async () => {
    setSavingConfig(true);
    try {
      const nextState = !config.geminiApiEnabled;
      await ensureConfigDoc({ geminiApiEnabled: nextState });
      setStatusMessage(nextState ? 'AI চ্যাটবট চালু করা হয়েছে।' : 'AI চ্যাটবট বন্ধ করা হয়েছে।');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      quiz: '[SAIMA] কুইজ — আপনি আমাকে কতটা জানেন?',
      totalParticipants: participants.length,
      participants: participants.map((p) => ({
        name: p.name,
        email: p.email,
        relation: getDisplayRelation(p.relation, p.customRelation),
        quizScore: p.quizScore,
        wishBonus: p.wishBonus,
        totalScore: p.totalScore,
        timeTakenSeconds: p.timeTakenSeconds,
        quizCompleted: p.quizCompleted,
        isWinner: p.isWinner,
        badgeLabel: p.badgeLabel,
        wishText: p.wishText,
        answers: QUIZ_QUESTIONS.map((q) => {
          const picked = (p.answers?.[q.key] || '') as OptionKey | '';
          return {
            no: q.id,
            question: q.question,
            selected: picked ? `${OPTION_LABELS[picked]}: ${q.options[picked]}` : 'দেওয়া হয়নি',
            correct: `${OPTION_LABELS[q.correct]}: ${q.options[q.correct]}`,
            isCorrect: picked === q.correct,
          };
        }),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SAIMA_QUIZ_DATA_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const headers = [
      'Rank',
      'Name',
      'Email',
      'Relation',
      'QuizScore',
      'WishBonus',
      'TotalScore',
      'TimeSeconds',
      'Completed',
      'Winner',
      'Badge',
      'WishMessage',
    ];
    const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = participants.map((p, idx) =>
      [
        idx + 1,
        p.name,
        p.email,
        getDisplayRelation(p.relation, p.customRelation),
        p.quizScore,
        p.wishBonus,
        p.totalScore,
        p.timeTakenSeconds,
        p.quizCompleted ? 'Yes' : 'No',
        p.isWinner ? 'Yes' : 'No',
        p.badgeLabel || '',
        p.wishText || '',
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SAIMA_QUIZ_DATA_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdfReport = () => {
    window.print();
  };

  const completedCount = useMemo(
    () => participants.filter((p) => p.quizCompleted).length,
    [participants]
  );

  // GATE 1: Verify Google Admin Email
  if (!firebaseUser) {
    return (
      <section className="animate-fade-in-up mx-auto max-w-lg px-3.5 py-8 sm:py-12">
        <div className="glass-panel rounded-3xl p-6 text-center sm:p-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#D4A59A]/60 bg-[#F4DCE0]/65 text-[#8C5960]">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#3F272B]">অ্যাডমিন প্যানেল</h1>
          <p className="mt-2 text-sm text-[#6F4E53]">
            প্রবেশের জন্য অনুগ্রহ করে নির্ধারিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে লগইন করুন।
          </p>
          <button
            type="button"
            onClick={() => void onGoogleLogin()}
            className="btn-primary mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold cursor-pointer"
          >
            <span>অ্যাডমিন Google দিয়ে লগইন</span>
          </button>
        </div>
      </section>
    );
  }

  if (!isAuthorizedGoogleAdmin) {
    return (
      <section className="animate-fade-in-up mx-auto max-w-lg px-3.5 py-8 sm:py-12">
        <div className="glass-panel rounded-3xl p-6 text-center sm:p-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#D98B92] bg-[#FFF0F1] text-[#8A3B43]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-[#3F272B]">প্রবেশাধিকার সংরক্ষিত</h1>
          <p className="mt-2 text-sm text-[#6F4E53]">
            আপনি বর্তমানে <strong>{firebaseUser.email}</strong> দিয়ে লগইন আছেন। এই অ্যাডমিন প্যানেলটি শুধুমাত্র নির্ধারিত অ্যাডমিন অ্যাকাউন্টের জন্য সংরক্ষিত।
          </p>
          <button
            type="button"
            onClick={() => void onGoogleLogin()}
            className="btn-secondary mt-6 min-h-[46px] w-full rounded-xl text-sm font-medium cursor-pointer"
          >
            অন্য অ্যাকাউন্ট দিয়ে লগইন করুন
          </button>
        </div>
      </section>
    );
  }

  // GATE 2: Server-Verified Admin Passcode (or First-Run Claim Setup)
  if (!adminToken) {
    const isSetupMode = passcodeConfigured === false;
    return (
      <section className="animate-fade-in-up mx-auto max-w-md px-3.5 py-8 sm:py-12">
        <div className="glass-panel rounded-3xl p-6 sm:p-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#D4A59A]/60 bg-[#F4DCE0]/65 text-[#8C5960]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-center text-2xl font-bold text-[#3F272B]">
            {isSetupMode ? 'অ্যাডমিন পাসকোড সেটআপ' : 'পাসকোড যাচাইকরণ'}
          </h1>
          <p className="mt-2 text-center text-sm text-[#6F4E53]">
            {isSetupMode
              ? 'সার্ভারে এখনো কোনো ADMIN_PASSCODE সেট করা হয়নি। প্রথমবার অ্যাডমিন প্যানেল সুরক্ষিত করতে একটি পাসকোড তৈরি করুন।'
              : 'অ্যাডমিন ড্যাশবোর্ডে প্রবেশ করতে আপনার গোপন পাসকোড লিখুন।'}
          </p>

          <form
            onSubmit={(e) => void (isSetupMode ? handlePasscodeSetup(e) : handlePasscodeLogin(e))}
            className="mt-6 space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5D3A3F]">
                {isSetupMode ? 'নতুন পাসকোড (কমপক্ষে ৪ অক্ষর)' : 'অ্যাডমিন পাসকোড'}
              </label>
              <div className="relative">
                <input
                  type={showPasscode ? 'text' : 'password'}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  maxLength={64}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="min-h-[48px] w-full rounded-xl border border-[#D4A59A]/65 bg-[#FDF6F5] pl-4 pr-12 text-sm text-[#3F272B] focus:border-[#C8969B] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((prev) => !prev)}
                  className="absolute top-1/2 right-2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#8C646B] hover:bg-[#F4DCE0]/60 cursor-pointer"
                  aria-label={showPasscode ? 'পাসকোড লুকান' : 'পাসকোড দেখুন'}
                >
                  {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {!isSetupMode && (
                <p className="mt-1.5 text-[11px] text-[#8C646B]">
                  {envPasscodeActive
                    ? 'উৎস: সার্ভার Environment Variable (ADMIN_PASSCODE)'
                    : 'উৎস: অস্থায়ী ইন-মেমরি পাসকোড (স্থায়ী করতে Vercel-এ ADMIN_PASSCODE সেট করুন)'}
                </p>
              )}
            </div>

            {isSetupMode && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#5D3A3F]">
                  পাসকোড পুনরায় লিখুন
                </label>
                <input
                  type={showPasscode ? 'text' : 'password'}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  maxLength={64}
                  placeholder="••••••••"
                  className="min-h-[48px] w-full rounded-xl border border-[#D4A59A]/65 bg-[#FDF6F5] px-4 text-sm text-[#3F272B] focus:border-[#C8969B] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {authError && (
              <p className="rounded-xl border border-[#D98B92] bg-[#FFF0F1] px-3.5 py-2.5 text-sm text-[#8A3B43]">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading || passcodeConfigured === null}
              className="btn-primary min-h-[48px] w-full rounded-xl text-sm font-semibold cursor-pointer"
            >
              {authLoading
                ? 'যাচাই হচ্ছে...'
                : isSetupMode
                  ? 'পাসকোড সেভ করে প্রবেশ করুন'
                  : 'আনলক করুন'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-3.5 py-6 sm:px-6 sm:py-8">
      {/* Screen UI (Hidden on Print) */}
      <div className="no-print space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-[#3F272B] sm:text-3xl">
              [SAIMA] অ্যাডমিন প্যানেল
            </h1>
            <p className="text-sm text-[#6F4E53]">
              শুভেচ্ছা মূল্যায়ন, উইনার নির্বাচন, লাইভ রিপোর্ট PDF ও মাস্টার কন্ট্রোল
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadParticipants()}
              className="btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>রিফ্রেশ</span>
            </button>
            <button
              type="button"
              onClick={() => void handleAdminLogout()}
              className="btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-medium cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>লক করুন</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="rounded-2xl border border-[#C8969B] bg-[#F4DCE0]/65 px-4 py-3 text-sm font-medium text-[#3F272B]">
            {statusMessage}
          </div>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          <div className="glass-panel min-w-0 rounded-2xl p-3.5 sm:p-4">
            <p className="text-xs text-[#8C646B]">মোট অংশগ্রহণকারী</p>
            <p className="mt-1 text-2xl font-bold text-[#3F272B] tabular-nums">
              {toBengaliDigits(participants.length)}
            </p>
          </div>
          <div className="glass-panel min-w-0 rounded-2xl p-3.5 sm:p-4">
            <p className="text-xs text-[#8C646B]">কুইজ সম্পন্ন</p>
            <p className="mt-1 text-2xl font-bold text-[#3F272B] tabular-nums">
              {toBengaliDigits(completedCount)}
            </p>
          </div>
          <div className="glass-panel min-w-0 rounded-2xl p-3.5 sm:p-4">
            <p className="text-xs text-[#8C646B]">লিডারবোর্ড স্ট্যাটাস</p>
            <p className="mt-1 break-words text-base font-bold text-[#3F272B]">
              {config.leaderboardUnlocked ? 'আনলকড' : 'লক করা'}
            </p>
          </div>
          <div className="glass-panel min-w-0 rounded-2xl p-3.5 sm:p-4">
            <p className="text-xs text-[#8C646B]">নির্বাচিত চ্যাম্পিয়ন</p>
            <p className="mt-1 truncate text-base font-bold text-[#3F272B]">
              {config.winnerName || 'নির্বাচিত হয়নি'}
            </p>
          </div>
        </div>

        {/* Master Controls + Export Suite */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="glass-panel min-w-0 rounded-3xl p-5 sm:p-6 lg:col-span-7">
            <h2 className="text-lg font-semibold text-[#3F272B]">মাস্টার কন্ট্রোল</h2>

            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleToggleLeaderboard()}
                className="btn-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold cursor-pointer sm:w-auto"
              >
                {config.leaderboardUnlocked ? (
                  <>
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>Lock Leaderboard</span>
                  </>
                ) : (
                  <>
                    <Unlock className="h-4 w-4 shrink-0" />
                    <span>Unlock Leaderboard</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleToggleChatbot()}
                className="btn-secondary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium cursor-pointer sm:w-auto"
              >
                <span>
                  AI চ্যাটবট: {config.geminiApiEnabled ? 'চালু' : 'বন্ধ'}
                </span>
              </button>
            </div>

            <p className="mt-2.5 break-words text-xs text-[#8C646B]">
              সার্ভার AI স্ট্যাটাস:{' '}
              {geminiServerConfigured
                ? 'সংযুক্ত (নিরাপদ সার্ভার-সাইড প্রক্সি)'
                : 'Settings > Secrets প্যানেলে GEMINI_API_KEY সেট করুন'}
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[#5D3A3F]">
                  ফলাফল প্রকাশের তারিখ ও সময়
                </label>
                <input
                  type="datetime-local"
                  value={resultTimeInput}
                  onChange={(e) => setResultTimeInput(e.target.value)}
                  className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#D4A59A]/60 bg-[#FDF6F5] px-3 text-sm text-[#3F272B]"
                />
              </div>
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[#5D3A3F]">
                  ভয়েস নোট অডিও URL (ঐচ্ছিক MP3)
                </label>
                <input
                  type="text"
                  value={voiceUrlInput}
                  onChange={(e) => setVoiceUrlInput(e.target.value)}
                  placeholder="https://... অথবা /assets/voice.mp3"
                  className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#D4A59A]/60 bg-[#FDF6F5] px-3 text-sm text-[#3F272B]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={savingConfig}
              onClick={() => void handleSaveMasterSettings()}
              className="btn-secondary mt-4 min-h-[44px] w-full rounded-xl px-5 text-sm font-medium cursor-pointer sm:w-auto"
            >
              {savingConfig ? 'সেভ হচ্ছে...' : 'সময় ও সেটিংস সেভ করুন'}
            </button>
          </div>

          <div className="glass-panel flex min-w-0 flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-5">
            <div>
              <h2 className="text-lg font-semibold text-[#3F272B]">অটো-আপডেটেড রিপোর্ট এক্সপোর্ট</h2>
              <p className="mt-1.5 text-sm text-[#6F4E53]">
                কে কত নাম্বার পেয়েছেন, সম্পর্ক এবং ২৫টি প্রশ্নের কার কী উত্তর—সবকিছুর পূর্ণ রিপোর্ট এক ক্লিকে ডাউনলোড বা PDF প্রিন্ট করুন।
              </p>
            </div>

            <div className="mt-5 grid gap-2.5">
              <button
                type="button"
                onClick={handlePrintPdfReport}
                className="btn-primary inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold cursor-pointer"
              >
                <Printer className="h-4 w-4 shrink-0" />
                <span>পূর্ণ বাংলা PDF রিপোর্ট তৈরি / প্রিন্ট</span>
              </button>
              <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium cursor-pointer sm:text-sm"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0" />
                  <span>CSV ডাউনলোড</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium cursor-pointer sm:text-sm"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>JSON ডাউনলোড</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Participants Ranking, Wish Evaluation & Winner Submission */}
        <div className="glass-panel rounded-3xl p-5 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[#3F272B]">
                অংশগ্রহণকারীদের তালিকা (টাই-ব্রেকার অনুযায়ী সাজানো)
              </h2>
              <p className="text-xs text-[#8C646B]">
                সর্বোচ্চ মোট স্কোর সমান হলে কম সময় নেওয়া ব্যক্তি উপরে থাকবেন।
              </p>
            </div>
          </div>

          {participants.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#8C646B]">
              {loadingData ? 'তালিকা লোড হচ্ছে...' : 'এখনো কেউ কুইজে অংশগ্রহণ করেননি।'}
            </div>
          ) : (
            <div className="space-y-4">
              {participants.map((p, idx) => {
                const rel = getDisplayRelation(p.relation, p.customRelation);
                const isExpanded = expandedUid === p.uid;
                const isSaving = savingUid === p.uid;
                return (
                  <div
                    key={p.uid}
                    className={`rounded-2xl border p-4 sm:p-5 transition ${
                      p.isWinner
                        ? 'border-[#C8969B] bg-[#F4DCE0]/55'
                        : 'border-[#D4A59A]/45 bg-white/80'
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="text-sm font-bold text-[#B88287] tabular-nums">
                            #{toBengaliDigits(idx + 1)}
                          </span>
                          <h3 className="break-words text-base font-bold text-[#3F272B]">{p.name}</h3>
                          <span className="text-xs text-[#7F5A61]">· {rel}</span>
                          {p.isWinner && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8C434B]">
                              <Trophy className="h-3.5 w-3.5" /> চ্যাম্পিয়ন
                            </span>
                          )}
                        </div>
                        <p className="break-all text-xs text-[#8C646B]">{p.email}</p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5D3A3F] tabular-nums">
                          <span>কুইজ স্কোর: <strong>{toBengaliDigits(p.quizScore)}/২৫</strong></span>
                          <span>বোনাস: <strong>+{toBengaliDigits(p.wishBonus)}</strong></span>
                          <span>মোট: <strong>{toBengaliDigits(p.totalScore)}</strong></span>
                          <span>সময়: <strong>{formatDurationBn(p.timeTakenSeconds)}</strong></span>
                          <span>{p.quizCompleted ? 'সম্পন্ন' : 'চলমান'}</span>
                        </div>
                        {p.wishText && (
                          <p className="mt-2 break-words rounded-xl border border-[#D4A59A]/35 bg-[#FDF6F5] px-3.5 py-2.5 text-sm leading-relaxed text-[#4E3136]">
                            “{p.wishText}”
                          </p>
                        )}
                      </div>

                      {/* Controls Column */}
                      <div className="flex w-full flex-col gap-2.5 lg:w-auto lg:min-w-[280px]">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="min-w-0">
                            <label className="mb-1 block text-[11px] font-medium text-[#7F5A61]">
                              বোনাস (০–১০)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={10}
                              value={bonusDrafts[p.uid] ?? String(p.wishBonus)}
                              onChange={(e) =>
                                setBonusDrafts((prev) => ({
                                  ...prev,
                                  [p.uid]: e.target.value,
                                }))
                              }
                              className="min-h-[44px] w-full min-w-0 rounded-lg border border-[#D4A59A]/60 bg-[#FDF6F5] px-2.5 text-sm tabular-nums"
                            />
                          </div>
                          <div className="min-w-0">
                            <label className="mb-1 block text-[11px] font-medium text-[#7F5A61]">
                              সম্মাননা ব্যাজ
                            </label>
                            <select
                              value={badgeDrafts[p.uid] ?? p.badgeLabel}
                              onChange={(e) =>
                                setBadgeDrafts((prev) => ({
                                  ...prev,
                                  [p.uid]: e.target.value,
                                }))
                              }
                              className="min-h-[44px] w-full min-w-0 rounded-lg border border-[#D4A59A]/60 bg-[#FDF6F5] px-2 text-xs"
                            >
                              <option value="">কোনোটি না</option>
                              {BADGE_PRESETS.map((b) => (
                                <option key={b} value={b}>
                                  {b}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => void handleSaveBonusAndBadge(p)}
                            className="btn-secondary min-h-[44px] rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            বোনাস সেভ
                          </button>

                          {p.isWinner ? (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => void handleUnwinner(p)}
                              className="min-h-[44px] rounded-lg border border-[#D98B92] bg-[#FFF0F1] px-2.5 text-xs font-semibold text-[#8A3B43] whitespace-nowrap hover:bg-[#FFE2E5] cursor-pointer"
                            >
                              Unwinner
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => void handleSubmitWinner(p)}
                              className="btn-primary min-h-[44px] rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              Submit Winner
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedUid(isExpanded ? null : p.uid)}
                          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#D4A59A]/45 bg-white px-3 text-xs font-medium text-[#6F4E53] hover:bg-[#F4DCE0]/50 cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5 shrink-0" />
                          <span>{isExpanded ? 'উত্তর বন্ধ করুন' : '২৫টি প্রশ্নের উত্তর দেখুন'}</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Question-by-Question Answers */}
                    {isExpanded && (
                      <div className="mt-4 grid gap-2 border-t border-[#D4A59A]/40 pt-4 sm:grid-cols-2">
                        {QUIZ_QUESTIONS.map((q) => {
                          const picked = (p.answers?.[q.key] || '') as OptionKey | '';
                          const isCorrect = picked === q.correct;
                          return (
                            <div
                              key={q.key}
                              className={`rounded-xl border px-3 py-2 text-xs ${
                                isCorrect
                                  ? 'border-[#9DC3A5] bg-[#F2FBF4] text-[#285733]'
                                  : 'border-[#E2AEB4] bg-[#FFF5F6] text-[#7D363E]'
                              }`}
                            >
                              <p className="font-semibold">
                                {toBengaliDigits(q.id)}. {q.question}
                              </p>
                              <p className="mt-0.5">
                                উত্তর দিয়েছেন:{' '}
                                <strong>
                                  {picked ? `${OPTION_LABELS[picked]} (${q.options[picked]})` : 'দেননি'}
                                </strong>
                                {!isCorrect && (
                                  <>
                                    {' '}· সঠিক: <strong>{q.options[q.correct]}</strong>
                                  </>
                                )}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Winner Card Live Preview inside Admin Panel */}
        {config.winnerName && (
          <div className="glass-panel rounded-3xl p-6 text-center">
            <h2 className="text-lg font-semibold text-[#3F272B]">
              চ্যাম্পিয়ন থ্রিডি কার্ড প্রিভিউ
            </h2>
            <p className="mb-5 mt-1 text-xs text-[#8C646B]">
              বিজয়ী নিজেই কালো, সাদা, সোনালী, গোলাপি অথবা যেকোনো কাস্টম রঙ নির্বাচন করে ডাউনলোড করতে পারবেন।
            </p>
            <WinnerCard3D
              name={config.winnerName}
              relation={config.winnerRelation}
              selectedTheme={config.winnerCardTheme || 'rose'}
            />
          </div>
        )}
      </div>

      {/* AUTO-UPDATED PRINTABLE FULL BENGALI PDF REPORT */}
      <div className="print-only space-y-6 p-4 text-[#1F1416]">
        <div className="border-b border-[#C8969B] pb-4">
          <h1 className="text-2xl font-bold">[SAIMA] কুইজ — পূর্ণাঙ্গ ফলাফল ও উত্তরপত্র রিপোর্ট</h1>
          <p className="mt-1 text-sm text-[#5D3A3F]">
            রিপোর্ট তৈরির সময়: {formatResultDateLabel(new Date().toISOString())} · মোট অংশগ্রহণকারী: {toBengaliDigits(participants.length)} জন · চ্যাম্পিয়ন: {config.winnerName || 'নির্বাচিত হয়নি'}
          </p>
        </div>

        {/* Summary Table */}
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-[#F4DCE0] text-left">
              <th className="border border-[#C8969B] p-2">ক্রম</th>
              <th className="border border-[#C8969B] p-2">নাম</th>
              <th className="border border-[#C8969B] p-2">সম্পর্ক</th>
              <th className="border border-[#C8969B] p-2">কুইজ</th>
              <th className="border border-[#C8969B] p-2">বোনাস</th>
              <th className="border border-[#C8969B] p-2">মোট</th>
              <th className="border border-[#C8969B] p-2">সময়</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((p, idx) => (
              <tr key={`sum-${p.uid}`}>
                <td className="border border-[#D4A59A] p-2">{toBengaliDigits(idx + 1)}</td>
                <td className="border border-[#D4A59A] p-2 font-semibold">{p.name}{p.isWinner ? ' (উইনার)' : ''}</td>
                <td className="border border-[#D4A59A] p-2">{getDisplayRelation(p.relation, p.customRelation)}</td>
                <td className="border border-[#D4A59A] p-2">{toBengaliDigits(p.quizScore)}/২৫</td>
                <td className="border border-[#D4A59A] p-2">+{toBengaliDigits(p.wishBonus)}</td>
                <td className="border border-[#D4A59A] p-2 font-bold">{toBengaliDigits(p.totalScore)}</td>
                <td className="border border-[#D4A59A] p-2">{formatDurationBn(p.timeTakenSeconds)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Detailed Question-by-Question Section */}
        {participants.map((p, idx) => (
          <div key={`pdf-${p.uid}`} className="print-break-inside-avoid border-t border-[#C8969B] pt-4">
            <h2 className="text-base font-bold">
              {toBengaliDigits(idx + 1)}. {p.name} ({getDisplayRelation(p.relation, p.customRelation)}) — মোট স্কোর: {toBengaliDigits(p.totalScore)}
            </h2>
            <p className="text-xs text-[#5D3A3F]">ইমেইল: {p.email} · সময়: {formatDurationBn(p.timeTakenSeconds)}</p>
            {p.wishText && (
              <p className="mt-1 text-xs"><strong>শুভেচ্ছা বার্তা:</strong> {p.wishText}</p>
            )}
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
              {QUIZ_QUESTIONS.map((q) => {
                const picked = (p.answers?.[q.key] || '') as OptionKey | '';
                const isCorrect = picked === q.correct;
                return (
                  <div key={q.key} className="border border-[#E2C2C5] p-1.5">
                    <span>{toBengaliDigits(q.id)}. {q.question}</span>
                    <br />
                    <span>
                      উত্তর: {picked ? q.options[picked] : 'দেননি'} ({isCorrect ? 'সঠিক' : `ভুল — সঠিক: ${q.options[q.correct]}`})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
