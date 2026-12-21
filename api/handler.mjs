import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

const QUIZ_ASSISTANT_SYSTEM_INSTRUCTION = `তুমি "[SAIMA] কুইজ — আপনি আমাকে কতটা জানেন?" ওয়েবসাইটের মিষ্টি ও সহায়ক বাংলা সহকারী।
এই ওয়েবসাইটটি তৈরি করেছেন DEVELOPER SHAHAN।

তোমার দায়িত্ব:
- ব্যবহারকারীদের কুইজের নিয়মাবলী, লগইন, সম্পর্ক নির্বাচন, শুভেচ্ছা মেসেজ ও বোনাস পয়েন্ট, ২৫টি প্রশ্নের সময়সীমা (প্রতি প্রশ্নে ৩০ সেকেন্ড), টাই-ব্রেকার (সর্বোচ্চ স্কোর সমান হলে কম সময় নেওয়া ব্যক্তি বিজয়ী), এবং ভার্চুয়াল থ্রিডি লাক্সারি উইনার কার্ড (কালো, সাদা, সোনালী, গোলাপি ও কাস্টম রঙ — কোনো প্রোফাইল ছবি ছাড়া নাম ও সম্পর্কসহ ডাউনলোডযোগ্য) সম্পর্কে সংক্ষিপ্ত, বন্ধুত্বপূর্ণ ও স্পষ্ট বাংলায় উত্তর দাও।
- ফলাফল প্রকাশের নির্ধারিত সময়: ২৩ ডিসেম্বর ২০২৬, দুপুর ১:৩০ PM (অ্যাডমিন প্যানেল থেকে পরিবর্তিত হতে পারে)।
- মাত্র ১ জন চ্যাম্পিয়ন উইনার নির্বাচিত হবেন। কোনো ফিজিক্যাল পুরস্কার নেই; এটি ভালোবাসা, বন্ধুত্ব ও আনন্দের আয়োজন।
- গুরুত্বপূর্ণ নিয়ম: কখনোই ২৫টি কুইজ প্রশ্নের সঠিক উত্তর সরাসরি বলে দেবে না বা ফাঁস করবে না! কেউ উত্তর জানতে চাইলে মজার ছলে উৎসাহ দিয়ে নিজে চেষ্টা করতে বলো।
- উত্তর সবসময় সংক্ষিপ্ত (২–৪ বাক্যের মধ্যে) এবং উষ্ণ, আন্তরিক বাংলায় দাও।`;

const VOICE_SCRIPTS = {
  friend:
    'আরে প্রিয় বান্ধবী! অনেক অনেক ধন্যবাদ আমার কুইজে অংশ নেওয়ার জন্য। হাসি, আড্ডা আর আমাদের সুন্দর স্মৃতিগুলোর জন্য তোমাকে ভীষণ ভালোবাসি। রেজাল্টের দিন দেখা হবে!',
  family:
    'আসসালামু আলাইকুম! আমার কুইজে অংশ নেওয়ার জন্য অনেক স্নেহ ও ভালোবাসা। তোমাদের খুনসুটি আর পাশে থাকাই আমার সবচেয়ে বড় শক্তি। ভালো থেকো!',
  other:
    'আসসালামু আলাইকুম! আমার সম্পর্কে এই মজার কুইজটিতে সময় নিয়ে অংশ নেওয়ার জন্য মন থেকে অনেক ধন্যবাদ। আপনার সুন্দর শুভেচ্ছাটি আমার কাছে ভীষণ মূল্যবান।',
};

const getApiKey = () => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return '';
  return apiKey;
};

const getGeminiClient = () => {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const getAudioGeminiClient = () => {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

// Stateless HMAC session tokens so admin sessions work across serverless cold starts
let fallbackSigningSecret = null;
let claimedAdminCredential = null;
const SESSION_TTL_MS = 1000 * 60 * 60 * 4;
const voiceCache = new Map();

const getEnvPasscode = () => {
  let raw = (process.env.ADMIN_PASSCODE || process.env.ADMIN_PASSWORD || '').trim();
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    raw = raw.slice(1, -1).trim();
  }
  return raw;
};

const getSigningKey = () => {
  const envPass = getEnvPasscode();
  if (envPass) {
    return crypto.createHash('sha256').update(`saima-admin:${envPass}`).digest();
  }
  if (!fallbackSigningSecret) {
    fallbackSigningSecret = crypto.randomBytes(32);
  }
  return fallbackSigningSecret;
};

const hashPasscode = (passcode, saltHex) => {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
};

const verifyPasscode = (input, credential) => {
  const derived = crypto.scryptSync(input, credential.salt, 64);
  const stored = Buffer.from(credential.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
};

const createSessionToken = () => {
  const payload = Buffer.from(
    JSON.stringify({ exp: Date.now() + SESSION_TTL_MS, jti: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

const isSessionValid = (token) => {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSigningKey()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
};

const readBody = async (req) => {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 150000) {
        req.destroy();
        resolve({});
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
};

const sendJson = (res, status, data) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
};

const extractBearer = (req) => {
  const header = req.headers?.authorization || '';
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return '';
};

export default async function handler(req, res) {
  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const pathParam = reqUrl.searchParams.get('__path');
  const pathname = pathParam
    ? `/api/${pathParam.replace(/^\/+|\/+$/g, '')}`
    : (reqUrl.pathname.replace(/\/+$/, '') || '/');
  const method = (req.method || 'GET').toUpperCase();

  // Health Check
  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, geminiConfigured: Boolean(getApiKey()) });
  }

  // Admin Status
  if (pathname === '/api/admin/status' && method === 'GET') {
    const envPass = getEnvPasscode();
    const token = extractBearer(req);
    return sendJson(res, 200, {
      configured: envPass.length > 0 || claimedAdminCredential !== null,
      envOverride: envPass.length > 0,
      authenticated: isSessionValid(token),
    });
  }

  // Admin First-Run Setup
  if (pathname === '/api/admin/setup' && method === 'POST') {
    if (getEnvPasscode().length > 0) {
      return sendJson(res, 409, { error: 'সার্ভারে আগেই ADMIN_PASSCODE কনফিগার করা আছে। লগইন করুন।' });
    }
    if (claimedAdminCredential !== null) {
      return sendJson(res, 409, { error: 'অ্যাডমিন পাসকোড আগেই সেট করা হয়েছে। লগইন করুন।' });
    }
    const body = await readBody(req);
    const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      return sendJson(res, 400, { error: 'পাসকোড কমপক্ষে ৪ এবং সর্বোচ্চ ৬৪ অক্ষরের হতে হবে।' });
    }
    claimedAdminCredential = hashPasscode(passcode);
    return sendJson(res, 201, { ok: true, token: createSessionToken() });
  }

  // Admin Login
  if (pathname === '/api/admin/login' && method === 'POST') {
    const body = await readBody(req);
    const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
    if (!passcode || passcode.length > 64) {
      return sendJson(res, 400, { error: 'সঠিক পাসকোড লিখুন।' });
    }
    const envPass = getEnvPasscode();
    let valid = false;
    if (envPass.length > 0) {
      valid = verifyPasscode(passcode, hashPasscode(envPass));
    } else if (claimedAdminCredential) {
      valid = verifyPasscode(passcode, claimedAdminCredential);
    } else {
      return sendJson(res, 409, { error: 'প্রথমে অ্যাডমিন পাসকোড সেটআপ করুন।' });
    }
    if (!valid) {
      return sendJson(res, 401, { error: 'ভুল পাসকোড! অনুগ্রহ করে আবার চেষ্টা করুন।' });
    }
    return sendJson(res, 200, { ok: true, token: createSessionToken() });
  }

  // Admin Logout
  if (pathname === '/api/admin/logout' && method === 'POST') {
    return sendJson(res, 200, { ok: true });
  }

  // Gemini AI Chatbot
  if (pathname === '/api/chat' && method === 'POST') {
    const ai = getGeminiClient();
    if (!ai) {
      return sendJson(res, 503, {
        error:
          'AI চ্যাটবট এই মুহূর্তে প্রস্তুত নেই। Vercel Dashboard > Settings > Environment Variables-এ GEMINI_API_KEY সেট করে Redeploy করুন।',
      });
    }
    const body = await readBody(req);
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) {
      return sendJson(res, 400, { error: 'অনুগ্রহ করে একটি প্রশ্ন লিখুন।' });
    }
    if (message.length > 500) {
      return sendJson(res, 400, { error: 'প্রশ্নটি ৫০০ অক্ষরের মধ্যে হতে হবে।' });
    }
    const rawHistory = Array.isArray(body?.history) ? body.history : [];
    const transcript = rawHistory
      .slice(-8)
      .filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          (item.role === 'user' || item.role === 'assistant') &&
          typeof item.text === 'string' &&
          item.text.trim().length > 0
      )
      .map((item) => `${item.role === 'user' ? 'ব্যবহারকারী' : 'সহকারী'}: ${item.text.slice(0, 600)}`)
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
        return sendJson(res, 502, { error: 'দুঃখিত, এই মুহূর্তে উত্তর তৈরি করা যায়নি। আবার চেষ্টা করুন।' });
      }
      return sendJson(res, 200, { reply });
    } catch (err) {
      console.error('Vercel Gemini chat error:', err);
      const errMsg = err instanceof Error ? err.message : '';
      if (errMsg.includes('403') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID')) {
        return sendJson(res, 502, { error: 'AI API Key যাচাই করা যায়নি। Vercel Environment Variables চেক করুন।' });
      }
      if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')) {
        return sendJson(res, 429, { error: 'এই মুহূর্তে অনেক বেশি অনুরোধ এসেছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' });
      }
      return sendJson(res, 502, { error: 'AI সহকারীর সাথে সংযোগে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' });
    }
  }

  // Gemini Bengali TTS Voice Note
  if (pathname === '/api/voice-note' && method === 'POST') {
    const body = await readBody(req);
    const relationKeyRaw = typeof body?.relationType === 'string' ? body.relationType : 'other';
    const relationKey =
      relationKeyRaw === 'friend' || relationKeyRaw === 'family' ? relationKeyRaw : 'other';

    const cached = voiceCache.get(relationKey);
    if (cached) {
      return sendJson(res, 200, { audioBase64: cached, mimeType: 'audio/wav', cached: true });
    }

    const audioAi = getAudioGeminiClient();
    if (!audioAi) {
      return sendJson(res, 503, {
        error: 'ভয়েস নোট তৈরির জন্য Vercel-এ GEMINI_API_KEY কনফিগার করা হয়নি।',
      });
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
        return sendJson(res, 502, { error: 'ভয়েস অডিও তৈরি করা যায়নি।' });
      }
      voiceCache.set(relationKey, audio.data);
      return sendJson(res, 200, { audioBase64: audio.data, mimeType: audio.mime_type || 'audio/wav' });
    } catch (err) {
      console.error('Vercel TTS voice-note error:', err);
      return sendJson(res, 502, { error: 'ভয়েস নোট তৈরি করতে সমস্যা হয়েছে।' });
    }
  }

  return sendJson(res, 404, { error: 'Not found' });
}
