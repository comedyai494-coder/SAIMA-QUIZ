import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client (never exposed to browser)
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

// Dedicated v1beta audio client for Gemini 3.8 TTS (never exposed to browser)
const getAudioGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const voiceNoteCache = new Map<string, string>(); // relationKey -> base64 WAV

// Server-side admin passcode handling (scrypt hash + timingSafeEqual + in-memory sessions)
interface AdminCredential {
  salt: string;
  hash: string;
}

let claimedAdminCredential: AdminCredential | null = null;
const adminSessions = new Map<string, number>(); // token -> expiresAtMs
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();

const SESSION_TTL_MS = 1000 * 60 * 60 * 4; // 4 hours
const MAX_LOGIN_ATTEMPTS = 8;
const LOCKOUT_MS = 1000 * 60 * 2; // 2 minutes

function hashPasscode(passcode: string, saltHex?: string): AdminCredential {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasscodeConstantTime(input: string, credential: AdminCredential): boolean {
  const derived = crypto.scryptSync(input, credential.salt, 64);
  const stored = Buffer.from(credential.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function getEnvPasscode(): string {
  let raw = (process.env.ADMIN_PASSCODE || process.env.ADMIN_PASSWORD || '').trim();
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    raw = raw.slice(1, -1).trim();
  }
  return raw;
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

function isSessionValid(token: string): boolean {
  if (!token) return false;
  const expiresAt = adminSessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

function createSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, Date.now() + SESSION_TTL_MS);
  // Prune expired tokens occasionally
  if (adminSessions.size > 200) {
    const now = Date.now();
    for (const [k, exp] of adminSessions.entries()) {
      if (now > exp) adminSessions.delete(k);
    }
  }
  return token;
}

const QUIZ_ASSISTANT_SYSTEM_INSTRUCTION = `তুমি "[SAIMA] কুইজ — আপনি আমাকে কতটা জানেন?" ওয়েবসাইটের মিষ্টি ও সহায়ক বাংলা সহকারী।
এই ওয়েবসাইটটি তৈরি করেছেন DEVELOPER SHAHAN।

তোমার দায়িত্ব:
- ব্যবহারকারীদের কুইজের নিয়মাবলী, লগইন, সম্পর্ক নির্বাচন, শুভেচ্ছা মেসেজ ও বোনাস পয়েন্ট, ২৫টি প্রশ্নের সময়সীমা (প্রতি প্রশ্নে ৩০ সেকেন্ড), টাই-ব্রেকার (সর্বোচ্চ স্কোর সমান হলে কম সময় নেওয়া ব্যক্তি বিজয়ী), এবং ভার্চুয়াল থ্রিডি লাক্সারি উইনার কার্ড (৩টি রঙের অপশন: কালো, সোনালী, গোলাপি — কোনো প্রোফাইল ছবি ছাড়া নাম ও সম্পর্কসহ ডাউনলোডযোগ্য) সম্পর্কে সংক্ষিপ্ত, বন্ধুত্বপূর্ণ ও স্পষ্ট বাংলায় উত্তর দাও।
- ফলাফল প্রকাশের নির্ধারিত সময়: ২৩ ডিসেম্বর ২০২৬, দুপুর ১:৩০ PM (অ্যাডমিন প্যানেল থেকে পরিবর্তিত হতে পারে)।
- মাত্র ১ জন চ্যাম্পিয়ন উইনার নির্বাচিত হবেন। কোনো ফিজিক্যাল পুরস্কার নেই; এটি ভালোবাসা, বন্ধুত্ব ও আনন্দের আয়োজন।
- গুরুত্বপূর্ণ নিয়ম: কখনোই ২৫টি কুইজ প্রশ্নের সঠিক উত্তর সরাসরি বলে দেবে না বা ফাঁস করবে না! কেউ উত্তর জানতে চাইলে মজার ছলে উৎসাহ দিয়ে নিজে চেষ্টা করতে বলো।
- উত্তর সবসময় সংক্ষিপ্ত (২–৪ বাক্যের মধ্যে) এবং উষ্ণ, আন্তরিক বাংলায় দাও।`;

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

const app = express();
app.use(express.json({ limit: '100kb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  const geminiConfigured = Boolean(getGeminiClient());
  res.json({ ok: true, geminiConfigured });
});

// Admin passcode status
app.get('/api/admin/status', (req: Request, res: Response) => {
  const envPasscode = getEnvPasscode();
  const configured = envPasscode.length > 0 || claimedAdminCredential !== null;
  const token = extractBearerToken(req);
  const authenticated = isSessionValid(token);
  res.json({
    configured,
    envOverride: envPasscode.length > 0,
    authenticated,
  });
});

// One-time inline setup/claim when ADMIN_PASSCODE env var is unset
app.post('/api/admin/setup', (req: Request, res: Response) => {
  if (getEnvPasscode().length > 0) {
    res.status(409).json({
      error: 'সার্ভারে আগেই ADMIN_PASSCODE কনফিগার করা আছে। লগইন ফর্ম ব্যবহার করুন।',
    });
    return;
  }
  if (claimedAdminCredential !== null) {
    res.status(409).json({
      error: 'অ্যাডমিন পাসকোড আগেই সেট করা হয়েছে। লগইন করুন।',
    });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 4 || passcode.length > 64) {
    res.status(400).json({
      error: 'পাসকোড কমপক্ষে ৪ এবং সর্বোচ্চ ৬৪ অক্ষরের হতে হবে।',
    });
    return;
  }
  claimedAdminCredential = hashPasscode(passcode);
  const token = createSessionToken();
  res.status(201).json({ ok: true, token });
});

// Admin passcode login
app.post('/api/admin/login', (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const tracker = loginAttempts.get(ip);
  if (tracker && tracker.lockedUntil > now) {
    const secs = Math.ceil((tracker.lockedUntil - now) / 1000);
    res.status(429).json({
      error: `অনেকবার ভুল চেষ্টা হয়েছে। ${secs} সেকেন্ড পর আবার চেষ্টা করুন।`,
    });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode || passcode.length > 64) {
    res.status(400).json({ error: 'সঠিক পাসকোড লিখুন।' });
    return;
  }

  const envPasscode = getEnvPasscode();
  let isValid = false;
  if (envPasscode.length > 0) {
    // Compare via fixed-size scrypt digest to avoid length/timing leaks
    const tempCred = hashPasscode(envPasscode);
    isValid = verifyPasscodeConstantTime(passcode, tempCred);
  } else if (claimedAdminCredential) {
    isValid = verifyPasscodeConstantTime(passcode, claimedAdminCredential);
  } else {
    res.status(409).json({
      error: 'প্রথমে অ্যাডমিন পাসকোড সেটআপ করুন।',
    });
    return;
  }

  if (!isValid) {
    const nextCount = (tracker && tracker.lockedUntil <= now ? 0 : tracker?.count || 0) + 1;
    loginAttempts.set(ip, {
      count: nextCount,
      lockedUntil: nextCount >= MAX_LOGIN_ATTEMPTS ? now + LOCKOUT_MS : 0,
    });
    res.status(401).json({ error: 'ভুল পাসকোড! অনুগ্রহ করে আবার চেষ্টা করুন।' });
    return;
  }

  loginAttempts.delete(ip);
  const token = createSessionToken();
  res.json({ ok: true, token });
});

// Admin logout
app.post('/api/admin/logout', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  if (token) {
    adminSessions.delete(token);
  }
  res.json({ ok: true });
});

// Secure Gemini AI Chatbot proxy endpoint
app.post('/api/chat', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'AI চ্যাটবট এই মুহূর্তে প্রস্তুত নেই। অনুগ্রহ করে Settings > Secrets প্যানেলে GEMINI_API_KEY সেট করুন।',
    });
    return;
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) {
    res.status(400).json({ error: 'অনুগ্রহ করে একটি প্রশ্ন লিখুন।' });
    return;
  }
  if (message.length > 500) {
    res.status(400).json({ error: 'প্রশ্নটি ৫০০ অক্ষরের মধ্যে হতে হবে।' });
    return;
  }

  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const history: ChatHistoryItem[] = rawHistory
    .slice(-8)
    .filter(
      (item: unknown): item is ChatHistoryItem =>
        typeof item === 'object' &&
        item !== null &&
        ((item as ChatHistoryItem).role === 'user' || (item as ChatHistoryItem).role === 'assistant') &&
        typeof (item as ChatHistoryItem).text === 'string' &&
        (item as ChatHistoryItem).text.trim().length > 0
    )
    .map((item: ChatHistoryItem) => ({
      role: item.role,
      text: item.text.slice(0, 600),
    }));

  const transcript = history
    .map((item) => `${item.role === 'user' ? 'ব্যবহারকারী' : 'সহকারী'}: ${item.text}`)
    .join('\n');

  const promptText = transcript
    ? `পূর্বের কথোপকথন:\n${transcript}\n\nব্যবহারকারীর নতুন প্রশ্ন: ${message}`
    : message;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptText,
      system_instruction: QUIZ_ASSISTANT_SYSTEM_INSTRUCTION,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const reply = (interaction.output_text || '').trim();
    if (!reply) {
      res.status(502).json({
        error: 'দুঃখিত, এই মুহূর্তে উত্তর তৈরি করা যায়নি। আবার চেষ্টা করুন।',
      });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    console.error('Gemini chat error:', err);
    const errMsg = err instanceof Error ? err.message : '';
    if (errMsg.includes('403') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID')) {
      res.status(502).json({
        error: 'AI API Key যাচাই করা যায়নি। Settings > Secrets প্যানেল চেক করুন।',
      });
      return;
    }
    if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'এই মুহূর্তে অনেক বেশি অনুরোধ এসেছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
      });
      return;
    }
    res.status(502).json({
      error: 'AI সহকারীর সাথে সংযোগে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    });
  }
});

// Server-side Bengali voice greeting generator (Gemini 3.8 Flash Lite TTS)
const VOICE_SCRIPTS: Record<string, string> = {
  friend:
    'আরে প্রিয় বান্ধবী! অনেক অনেক ধন্যবাদ আমার কুইজে অংশ নেওয়ার জন্য। হাসি, আড্ডা আর আমাদের সুন্দর স্মৃতিগুলোর জন্য তোমাকে ভীষণ ভালোবাসি। রেজাল্টের দিন দেখা হবে!',
  family:
    'আসসালামু আলাইকুম! আমার কুইজে অংশ নেওয়ার জন্য অনেক স্নেহ ও ভালোবাসা। তোমাদের খুনসুটি আর পাশে থাকাই আমার সবচেয়ে বড় শক্তি। ভালো থেকো!',
  other:
    'আসসালামু আলাইকুম! আমার সম্পর্কে এই মজার কুইজটিতে সময় নিয়ে অংশ নেওয়ার জন্য মন থেকে অনেক ধন্যবাদ। আপনার সুন্দর শুভেচ্ছাটি আমার কাছে ভীষণ মূল্যবান।',
};

app.post('/api/voice-note', async (req: Request, res: Response) => {
  const relationKeyRaw = typeof req.body?.relationType === 'string' ? req.body.relationType : 'other';
  const relationKey =
    relationKeyRaw === 'friend' || relationKeyRaw === 'family' ? relationKeyRaw : 'other';

  const cached = voiceNoteCache.get(relationKey);
  if (cached) {
    res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
    return;
  }

  const audioAi = getAudioGeminiClient();
  if (!audioAi) {
    res.status(503).json({
      error: 'ভয়েস নোট তৈরির জন্য সার্ভার API Key কনফিগার করা হয়নি।',
    });
    return;
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: VOICE_SCRIPTS[relationKey],
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Warm, cheerful, affectionate young Bengali woman speaking softly to a close friend or sibling',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'bn-BD',
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({
        error: 'ভয়েস অডিও তৈরি করা যায়নি।',
      });
      return;
    }

    voiceNoteCache.set(relationKey, audio.data);
    res.json({ audioBase64: audio.data, mimeType: audio.mime_type || 'audio/wav' });
  } catch (err) {
    console.error('TTS voice-note error:', err);
    res.status(502).json({
      error: 'ভয়েস নোট তৈরি করতে সমস্যা হয়েছে।',
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
