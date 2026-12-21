import html2canvas from 'html2canvas';
import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WinnerCardTheme } from '../lib/firebase';
import { getWinnerCardPalette, WINNER_CARD_PRESETS } from '../lib/theme';

interface WinnerCard3DProps {
  name: string;
  relation: string;
  selectedTheme: WinnerCardTheme;
  onThemeChange?: (theme: WinnerCardTheme) => void;
  interactiveThemePicker?: boolean;
  savingTheme?: boolean;
}

const PRESET_ORDER: Array<'black' | 'white' | 'gold' | 'rose'> = [
  'black',
  'white',
  'gold',
  'rose',
];

export function WinnerCard3D({
  name,
  relation,
  selectedTheme,
  onThemeChange,
  interactiveThemePicker = false,
  savingTheme = false,
}: WinnerCard3DProps) {
  const palette = getWinnerCardPalette(selectedTheme || 'rose');
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [downloading, setDownloading] = useState(false);
  const [customHex, setCustomHex] = useState(
    /^#[0-9a-fA-F]{6}$/.test(selectedTheme) ? selectedTheme : '#7C4DFF'
  );

  useEffect(() => {
    if (/^#[0-9a-fA-F]{6}$/.test(selectedTheme)) {
      setCustomHex(selectedTheme);
    }
  }, [selectedTheme]);

  // Subtle mobile gyroscope 3D tilt support
  useEffect(() => {
    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.gamma === null || event.beta === null) return;
      const ry = Math.max(-12, Math.min(12, event.gamma / 3));
      const rx = Math.max(-10, Math.min(10, -(event.beta - 45) / 4));
      setTilt({ rx, ry });
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 16).toFixed(2)),
      ry: Number((px * 18).toFixed(2)),
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  const handleDownloadPng = async () => {
    if (!cardRef.current || downloading) return;
    setDownloading(true);
    try {
      await document.fonts?.ready;
      const prevTransform = cardRef.current.style.transform;
      cardRef.current.style.transform = 'none';
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        backgroundColor: null,
        useCORS: true,
        logging: false,
      });
      cardRef.current.style.transform = prevTransform;

      const link = document.createElement('a');
      const safeName = (name || 'champion').replace(/[^\w\u0980-\u09FF]+/g, '_');
      const safeTheme = selectedTheme.replace('#', 'hex_');
      link.download = `SAIMA_QUIZ_CHAMPION_${safeName}_${safeTheme}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Winner card export failed:', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-6">
      {interactiveThemePicker && onThemeChange && (
        <div className="flex flex-col items-center gap-3">
          <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
            আপনার পছন্দের কার্ডের রঙ বেছে নিন {savingTheme ? '(সেভ হচ্ছে...)' : ''}
          </p>
          <div
            className="grid w-full max-w-sm grid-cols-2 gap-1.5 rounded-2xl border p-2 sm:flex sm:w-auto sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center"
            style={{
              borderColor: 'var(--hairline)',
              backgroundColor: 'var(--frosted-glass)',
            }}
          >
            {PRESET_ORDER.map((themeKey) => {
              const t = WINNER_CARD_PRESETS[themeKey];
              const active = selectedTheme === themeKey;
              return (
                <button
                  key={themeKey}
                  type="button"
                  onClick={() => onThemeChange(themeKey)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-medium transition cursor-pointer whitespace-nowrap"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--dusty-rose)',
                          color: 'var(--btn-primary-text)',
                        }
                      : { color: 'var(--ink-primary)' }
                  }
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: t.swatch }}
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}

            {/* Custom Color Picker */}
            <div
              className="col-span-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 sm:col-span-1 sm:justify-center sm:px-2.5 sm:py-1"
              style={{ borderColor: 'var(--hairline)' }}
            >
              <input
                type="color"
                aria-label="যেকোনো কাস্টম রঙ বেছে নিন"
                value={customHex}
                onChange={(e) => setCustomHex(e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0 sm:h-7 sm:w-8"
              />
              <button
                type="button"
                onClick={() => onThemeChange(customHex)}
                className="min-h-[36px] flex-1 rounded-lg px-3 text-xs font-semibold cursor-pointer whitespace-nowrap sm:min-h-[32px] sm:flex-none sm:px-2.5"
                style={{
                  backgroundColor:
                    selectedTheme.toLowerCase() === customHex.toLowerCase()
                      ? 'var(--dusty-rose)'
                      : 'var(--blush-pink)',
                  color:
                    selectedTheme.toLowerCase() === customHex.toLowerCase()
                      ? 'var(--btn-primary-text)'
                      : 'var(--ink-primary)',
                }}
              >
                কাস্টম রঙ সেভ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D Tilt Stage */}
      <div
        className="w-full max-w-[360px]"
        style={{ perspective: '1100px' }}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
      >
        <div
          ref={cardRef}
          style={{
            background: palette.bg,
            border: `2px solid ${palette.borderOuter}`,
            borderRadius: '26px',
            padding: '16px',
            aspectRatio: '3 / 4.25',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 28px 60px -22px rgba(25, 16, 18, 0.4)',
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition:
              tilt.rx === 0 && tilt.ry === 0
                ? 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)'
                : 'transform 60ms linear',
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Decorative shimmer accents (pure inline hex/rgba for html2canvas safety) */}
          <div
            style={{
              position: 'absolute',
              top: '-42px',
              right: '-38px',
              width: '150px',
              height: '150px',
              borderRadius: '9999px',
              background: palette.petalBg,
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '-34px',
              left: '-30px',
              width: '130px',
              height: '130px',
              borderRadius: '9999px',
              background: palette.petalBg,
              pointerEvents: 'none',
            }}
          />

          {/* Inner Ornamental Frame */}
          <div
            style={{
              flex: 1,
              border: `1.5px solid ${palette.borderInner}`,
              borderRadius: '18px',
              padding: '26px 20px 22px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              textAlign: 'center',
              position: 'relative',
              zIndex: 1,
            }}
          >
            {/* Top Crown & Title */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <svg width="56" height="34" viewBox="0 0 64 38" fill="none" aria-hidden="true">
                <path
                  d="M8 30L4 10L20 20L32 5L44 20L60 10L56 30H8Z"
                  fill={palette.crownFill}
                  fillOpacity="0.22"
                  stroke={palette.crownFill}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <circle cx="4" cy="9" r="2.6" fill={palette.crownFill} />
                <circle cx="32" cy="4" r="3" fill={palette.crownFill} />
                <circle cx="60" cy="9" r="2.6" fill={palette.crownFill} />
              </svg>

              <p
                style={{
                  fontFamily: "'Cormorant Garamond', Georgia, serif",
                  fontSize: '34px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  lineHeight: 1.05,
                  color: palette.title,
                  margin: 0,
                }}
              >
                CHAMPION
              </p>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  width: '100%',
                  justifyContent: 'center',
                }}
              >
                <span style={{ height: '1px', width: '34px', backgroundColor: palette.accent, opacity: 0.7 }} />
                <span
                  style={{
                    fontFamily: "'Cormorant Garamond', Georgia, serif",
                    fontSize: '13px',
                    fontWeight: 600,
                    letterSpacing: '0.18em',
                    color: palette.subtext,
                  }}
                >
                  BEST WINNER 2026
                </span>
                <span style={{ height: '1px', width: '34px', backgroundColor: palette.accent, opacity: 0.7 }} />
              </div>
            </div>

            {/* Center Dynamic Nameplate (NO PHOTO Architecture) */}
            <div
              style={{
                width: '100%',
                borderRadius: '14px',
                border: `1.5px solid ${palette.plateBorder}`,
                background: palette.plateBg,
                padding: '22px 14px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span
                style={{
                  fontSize: '11px',
                  letterSpacing: '0.14em',
                  color: palette.plateSub,
                  fontWeight: 600,
                }}
              >
                [SAIMA ] QUIZ
              </span>
              <p
                style={{
                  fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif",
                  fontSize: '26px',
                  fontWeight: 700,
                  lineHeight: 1.25,
                  color: palette.plateText,
                  margin: 0,
                  wordBreak: 'break-word',
                }}
              >
                {name || 'চ্যাম্পিয়ন'}
              </p>
              <p
                style={{
                  fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif",
                  fontSize: '14px',
                  fontWeight: 500,
                  color: palette.plateSub,
                  margin: 0,
                }}
              >
                {relation || 'প্রিয়জন'}
              </p>
            </div>

            {/* Bottom Emblem Footer */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <span style={{ height: '1px', width: '68%', backgroundColor: palette.accent, opacity: 0.45 }} />
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontFamily: "'Cormorant Garamond', Georgia, serif",
                  fontSize: '11px',
                  fontWeight: 600,
                  letterSpacing: '0.14em',
                  color: palette.footerText,
                }}
              >
                <span>QUIZ CHAMPION</span>
                <span>EDITION 2026</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void handleDownloadPng()}
        disabled={downloading}
        className="btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-7 text-sm font-medium cursor-pointer"
      >
        <Download className="h-4 w-4" />
        <span>
          {downloading ? 'তৈরি হচ্ছে...' : 'গ্যালারিতে ডাউনলোড করুন (PNG)'}
        </span>
      </button>
    </div>
  );
}
