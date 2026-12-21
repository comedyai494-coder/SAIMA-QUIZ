import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAIL = 'comedyai494@gmail.com';
export const DEFAULT_RESULT_TIME = '2026-12-23T13:30:00+06:00';

export type WinnerCardTheme = 'black' | 'white' | 'gold' | 'rose' | (string & {});

export interface SpecialBadgeItem {
  label: string;
  name: string;
  relation: string;
}

export interface QuizUserDoc {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  relation: '' | 'বান্ধবী' | 'ছোট/বড় ভাই' | 'বোন' | 'কাজিন' | 'অন্যান্য';
  customRelation: string;
  wishText: string;
  answers: Record<string, string>;
  quizScore: number;
  wishBonus: number;
  totalScore: number;
  timeTakenSeconds: number;
  quizCompleted: boolean;
  isWinner: boolean;
  winnerCardTheme: WinnerCardTheme;
  badgeLabel: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  submittedAt?: Timestamp;
}

export interface AppConfigDoc {
  leaderboardUnlocked: boolean;
  resultTime: string;
  geminiApiEnabled: boolean;
  participantCount: number;
  winnerUid: string;
  winnerName: string;
  winnerRelation: string;
  winnerQuizScore: number;
  winnerWishBonus: number;
  winnerTotalScore: number;
  winnerTimeTakenSeconds: number;
  winnerCardTheme: WinnerCardTheme;
  voiceNoteUrl: string;
  specialBadges: SpecialBadgeItem[];
  updatedAt?: Timestamp;
}

export const DEFAULT_APP_CONFIG: AppConfigDoc = {
  leaderboardUnlocked: false,
  resultTime: DEFAULT_RESULT_TIME,
  geminiApiEnabled: true,
  participantCount: 0,
  winnerUid: '',
  winnerName: '',
  winnerRelation: '',
  winnerQuizScore: 0,
  winnerWishBonus: 0,
  winnerTotalScore: 0,
  winnerTimeTakenSeconds: 0,
  winnerCardTheme: 'rose',
  voiceNoteUrl: '',
  specialBadges: [],
};

// Startup Firestore connection check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getDisplayRelation(relation: string, customRelation: string): string {
  if (relation === 'অন্যান্য' && customRelation.trim()) {
    return customRelation.trim();
  }
  return relation || 'প্রিয়জন';
}

export function toBengaliDigits(value: string | number): string {
  const map: Record<string, string> = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
  };
  return String(value).replace(/[0-9]/g, (d) => map[d] || d);
}

export function formatDurationBn(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins === 0) return `${toBengaliDigits(secs)} সেকেন্ড`;
  return `${toBengaliDigits(mins)} মিনিট ${toBengaliDigits(secs)} সেকেন্ড`;
}

export function formatResultDateLabel(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) {
    return '[23.12,2026] 1:30 PM';
  }
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${day}.${month}.${year} • ${hours}:${minutes} ${ampm}`;
}
