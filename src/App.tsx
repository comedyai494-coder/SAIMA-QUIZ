import {
  onAuthStateChanged,
  signInWithPopup,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  increment,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { ChatbotWidget } from './components/ChatbotWidget';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/PWAControls';
import { TopBar, type AppRoute } from './components/TopBar';
import type { RelationOption } from './data/questions';
import { ambientMusic } from './lib/audio';
import {
  applySiteTheme,
  type SiteThemeConfig,
  type SiteThemeId,
} from './lib/theme';
import {
  auth,
  db,
  DEFAULT_APP_CONFIG,
  googleProvider,
  handleFirestoreError,
  OperationType,
  type AppConfigDoc,
  type QuizUserDoc,
  type WinnerCardTheme,
} from './lib/firebase';
import { AdminPage } from './pages/AdminPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LoginPage } from './pages/LoginPage';
import { QuizArenaPage } from './pages/QuizArenaPage';
import { RelationPage } from './pages/RelationPage';
import { SurprisePage } from './pages/SurprisePage';
import { WelcomePage } from './pages/WelcomePage';
import { WishPage } from './pages/WishPage';

type QuizStep = 'welcome' | 'login' | 'relation' | 'wish' | 'quiz' | 'surprise';

const SITE_THEME_STORAGE_KEY = 'saima_quiz_site_theme_v1';

function loadSavedSiteTheme(): SiteThemeConfig {
  if (typeof window === 'undefined') {
    return { id: 'pink', customHex: '#C8969B' };
  }
  try {
    const raw = window.localStorage.getItem(SITE_THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SiteThemeConfig>;
      const validIds: SiteThemeId[] = ['pink', 'black', 'white', 'gold', 'custom'];
      if (parsed.id && validIds.includes(parsed.id)) {
        return {
          id: parsed.id,
          customHex:
            typeof parsed.customHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.customHex)
              ? parsed.customHex
              : '#C8969B',
        };
      }
    }
  } catch {
    // Ignore malformed localStorage
  }
  return { id: 'pink', customHex: '#C8969B' };
}

function getInitialRoute(): AppRoute {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname;
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/leaderboard') || path.startsWith('/result')) return 'leaderboard';
  return 'home';
}

function QuizApp() {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [quizStep, setQuizStep] = useState<QuizStep>('welcome');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userDoc, setUserDoc] = useState<QuizUserDoc | null>(null);
  const [loginError, setLoginError] = useState('');
  const [config, setConfig] = useState<AppConfigDoc>(DEFAULT_APP_CONFIG);
  const [musicOn, setMusicOn] = useState(false);
  const [geminiServerConfigured, setGeminiServerConfigured] = useState(false);
  const [siteTheme, setSiteTheme] = useState<SiteThemeConfig>(loadSavedSiteTheme);

  useEffect(() => {
    applySiteTheme(siteTheme);
    try {
      window.localStorage.setItem(SITE_THEME_STORAGE_KEY, JSON.stringify(siteTheme));
    } catch {
      // Ignore storage quota errors
    }
  }, [siteTheme]);

  // Sync URL cleanly for /admin and /leaderboard
  const navigateTo = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const targetPath =
      nextRoute === 'admin'
        ? '/admin'
        : nextRoute === 'leaderboard'
          ? '/leaderboard'
          : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(getInitialRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Check if Gemini API is configured on server (read-only status)
  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: { geminiConfigured?: boolean }) => {
        setGeminiServerConfigured(Boolean(data.geminiConfigured));
      })
      .catch(() => {});
  }, []);

  // Subscribe to public non-PII settings/config
  const loadConfigSnapshot = useCallback(() => {
    const ref = doc(db, 'settings', 'config');
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setConfig({ ...DEFAULT_APP_CONFIG, ...(snap.data() as Partial<AppConfigDoc>) });
        } else {
          setConfig(DEFAULT_APP_CONFIG);
        }
      },
      (err) => {
        console.warn('Config listener warning:', err.message);
      }
    );
  }, []);

  useEffect(() => {
    const unsub = loadConfigSnapshot();
    return () => unsub();
  }, [loadConfigSnapshot]);

  // Listen to Firebase Auth state & load user's private document
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setUserDoc(null);
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) {
          const data = snap.data() as QuizUserDoc;
          setUserDoc(data);
          // Prevent retaking if already completed
          if (data.quizCompleted) {
            setQuizStep((prev) => (prev === 'welcome' || prev === 'login' ? 'surprise' : prev));
          } else if (data.relation) {
            setQuizStep((prev) => (prev === 'login' ? 'wish' : prev));
          } else {
            setQuizStep((prev) => (prev === 'login' ? 'relation' : prev));
          }
        }
      } catch (err) {
        console.warn('Could not load user doc:', err);
      }
    });
    return () => unsub();
  }, []);

  // Gently toggle ambient music
  const handleToggleMusic = () => {
    if (musicOn) {
      ambientMusic.stop();
      setMusicOn(false);
    } else {
      const started = ambientMusic.start();
      setMusicOn(started);
    }
  };

  // Auto-start ambient soft music on first user gesture anywhere if browser permits
  useEffect(() => {
    const unlockOnce = () => {
      if (!ambientMusic.isPlaying()) {
        const ok = ambientMusic.start();
        if (ok) setMusicOn(true);
      }
      window.removeEventListener('pointerdown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      ambientMusic.stop();
    };
  }, []);

  const handleGoogleLogin = async () => {
    setLoginError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      const userRef = doc(db, 'users', user.uid);
      const existingSnap = await getDoc(userRef);

      if (!existingSnap.exists()) {
        const newDocPayload = {
          uid: user.uid,
          name: (user.displayName || 'অংশগ্রহণকারী').slice(0, 120),
          email: (user.email || '').slice(0, 200),
          photoURL: (user.photoURL || '').slice(0, 500),
          relation: '' as const,
          customRelation: '',
          wishText: '',
          answers: {},
          quizScore: 0,
          wishBonus: 0,
          totalScore: 0,
          timeTakenSeconds: 0,
          quizCompleted: false,
          isWinner: false,
          winnerCardTheme: 'rose' as WinnerCardTheme,
          badgeLabel: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        // Atomically increment settings/config.participantCount if config exists
        const configRef = doc(db, 'settings', 'config');
        const configSnap = await getDoc(configRef);
        if (configSnap.exists()) {
          const batch = writeBatch(db);
          batch.set(userRef, newDocPayload);
          batch.update(configRef, {
            participantCount: increment(1),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } else {
          await setDoc(userRef, newDocPayload);
        }

        const freshSnap = await getDoc(userRef);
        if (freshSnap.exists()) {
          setUserDoc(freshSnap.data() as QuizUserDoc);
        }
        if (route === 'home') setQuizStep('relation');
      } else {
        const existingData = existingSnap.data() as QuizUserDoc;
        setUserDoc(existingData);
        if (route === 'home') {
          if (existingData.quizCompleted) {
            setQuizStep('surprise');
          } else if (existingData.relation) {
            setQuizStep('wish');
          } else {
            setQuizStep('relation');
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setLoginError('লগইন পপআপ বন্ধ করা হয়েছে। আবার চেষ্টা করুন।');
      } else {
        setLoginError('Google লগইন করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
      console.error('Google login error:', err);
    }
  };

  const handleSaveRelation = async (relation: RelationOption, customRelation: string) => {
    if (!firebaseUser || !userDoc) return;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        relation,
        customRelation: customRelation.slice(0, 100),
        name: (firebaseUser.displayName || userDoc.name || 'অংশগ্রহণকারী').slice(0, 120),
        photoURL: (firebaseUser.photoURL || '').slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      setUserDoc((prev) =>
        prev ? { ...prev, relation, customRelation: customRelation.slice(0, 100) } : prev
      );
      setQuizStep('wish');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const handleSaveWish = async (wishText: string) => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        wishText: wishText.slice(0, 250),
        updatedAt: serverTimestamp(),
      });
      setUserDoc((prev) => (prev ? { ...prev, wishText: wishText.slice(0, 250) } : prev));
      setQuizStep('quiz');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const handleSubmitQuiz = async (
    answers: Record<string, string>,
    quizScore: number,
    timeTakenSeconds: number
  ) => {
    if (!firebaseUser || !userDoc) return;
    const clampedScore = Math.min(25, Math.max(0, Math.round(quizScore)));
    const clampedBonus = userDoc.wishBonus || 0;
    const totalScore = clampedScore + clampedBonus;
    const safeTime = Math.max(1, Math.min(36000, Math.round(timeTakenSeconds * 10) / 10));

    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        answers,
        quizScore: clampedScore,
        totalScore,
        timeTakenSeconds: safeTime,
        quizCompleted: true,
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setUserDoc((prev) =>
        prev
          ? {
              ...prev,
              answers,
              quizScore: clampedScore,
              totalScore,
              timeTakenSeconds: safeTime,
              quizCompleted: true,
            }
          : prev
      );
      setQuizStep('surprise');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const handleUpdateWinnerCardTheme = async (theme: WinnerCardTheme) => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'settings', 'config'), {
        winnerCardTheme: theme,
        updatedAt: serverTimestamp(),
      });
      if (userDoc?.isWinner) {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          winnerCardTheme: theme,
          updatedAt: serverTimestamp(),
        });
      }
      setConfig((prev) => ({ ...prev, winnerCardTheme: theme }));
      setUserDoc((prev) => (prev ? { ...prev, winnerCardTheme: theme } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'settings/config');
    }
  };

  const handleStartFromHome = () => {
    navigateTo('home');
    if (!firebaseUser) {
      setQuizStep('login');
    } else if (userDoc?.quizCompleted) {
      setQuizStep('surprise');
    } else if (userDoc?.relation) {
      setQuizStep('wish');
    } else {
      setQuizStep('relation');
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden">
      <AmbientBackdrop />
      <TopBar
        route={route}
        onNavigate={navigateTo}
        musicOn={musicOn}
        onToggleMusic={handleToggleMusic}
        siteTheme={siteTheme}
        onChangeSiteTheme={setSiteTheme}
      />

      <main className="relative z-10 flex-1 pb-36 sm:pb-24">
        {!authReady ? (
          <div className="flex min-h-[60vh] items-center justify-center p-6 text-sm text-[#8C646B]">
            লোড হচ্ছে...
          </div>
        ) : route === 'admin' ? (
          <AdminPage
            firebaseUser={firebaseUser}
            config={config}
            geminiServerConfigured={geminiServerConfigured}
            onGoogleLogin={handleGoogleLogin}
            onConfigUpdated={() => {
              void getDoc(doc(db, 'settings', 'config')).then((s) => {
                if (s.exists()) {
                  setConfig({ ...DEFAULT_APP_CONFIG, ...(s.data() as Partial<AppConfigDoc>) });
                }
              });
            }}
          />
        ) : route === 'leaderboard' ? (
          <LeaderboardPage
            config={config}
            currentUserDoc={userDoc}
            currentUid={firebaseUser?.uid || null}
            onUpdateWinnerCardTheme={handleUpdateWinnerCardTheme}
            onStartQuiz={handleStartFromHome}
          />
        ) : quizStep === 'welcome' ? (
          <WelcomePage
            resultTime={config.resultTime}
            participantCount={config.participantCount}
            onStartLogin={handleStartFromHome}
            onViewLeaderboard={() => navigateTo('leaderboard')}
          />
        ) : quizStep === 'login' ? (
          <LoginPage
            onGoogleLogin={handleGoogleLogin}
            onBack={() => setQuizStep('welcome')}
            errorMessage={loginError}
          />
        ) : quizStep === 'relation' && firebaseUser && userDoc ? (
          <RelationPage
            userName={userDoc.name}
            initialRelation={userDoc.relation}
            initialCustomRelation={userDoc.customRelation}
            onSaveRelation={handleSaveRelation}
          />
        ) : quizStep === 'wish' && firebaseUser && userDoc ? (
          <WishPage
            initialWish={userDoc.wishText}
            onSaveWish={handleSaveWish}
            onBack={() => setQuizStep('relation')}
          />
        ) : quizStep === 'quiz' && firebaseUser && userDoc && !userDoc.quizCompleted ? (
          <QuizArenaPage onSubmitQuiz={handleSubmitQuiz} />
        ) : quizStep === 'surprise' && userDoc ? (
          <SurprisePage
            userDoc={userDoc}
            voiceNoteUrl={config.voiceNoteUrl}
            onGoToLeaderboard={() => navigateTo('leaderboard')}
          />
        ) : (
          <WelcomePage
            resultTime={config.resultTime}
            participantCount={config.participantCount}
            onStartLogin={handleStartFromHome}
            onViewLeaderboard={() => navigateTo('leaderboard')}
          />
        )}
      </main>

      <footer className="no-print relative z-10 border-t border-[#D4A59A]/30 py-4 text-center text-xs text-[#8C646B]">
        [SAIMA] কুইজ · নির্মাণে DEVELOPER SHAHAN
      </footer>

      <ChatbotWidget enabled={config.geminiApiEnabled} />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QuizApp />
    </ErrorBoundary>
  );
}
