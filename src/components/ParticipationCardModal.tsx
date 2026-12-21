import html2canvas from 'html2canvas';
import { Download, Share2, X } from 'lucide-react';
import { useRef, useState } from 'react';

interface ParticipationCardModalProps {
  open: boolean;
  onClose: () => void;
  name: string;
  relation: string;
}

export function ParticipationCardModal({
  open,
  onClose,
  name,
  relation,
}: ParticipationCardModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  if (!open) return null;

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareText = `আমি [SAIMA]-এর কুইজে অংশ নিয়েছি! আপনিও দেখুন আপুকে কতটা জানেন: ${shareUrl}`;

  const handleDownload = async () => {
    if (!cardRef.current || downloading) return;
    setDownloading(true);
    try {
      await document.fonts?.ready;
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        backgroundColor: '#FDF6F5',
        useCORS: true,
        logging: false,
      });
      const link = document.createElement('a');
      link.download = 'SAIMA_QUIZ_PARTICIPATION.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Participation card download failed:', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3F272B]/45 p-3 backdrop-blur-sm sm:p-4">
      <div className="glass-panel animate-fade-in-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#3F272B]">শেয়ারেবল পার্টিসিপেশন কার্ড</h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#6F4E53] hover:bg-[#F4DCE0] cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pure hex/rgba styling for clean html2canvas export */}
        <div
          ref={cardRef}
          style={{
            background: 'linear-gradient(155deg, #FFF9F8 0%, #F4DCE0 58%, #EAD0D3 100%)',
            border: '1.5px solid #D4A59A',
            borderRadius: '20px',
            padding: '28px 22px',
            textAlign: 'center',
            color: '#3F272B',
          }}
        >
          <p
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: '13px',
              letterSpacing: '0.18em',
              color: '#88585F',
              fontWeight: 600,
              margin: '0 0 12px',
            }}
          >
            [SAIMA ] QUIZ 2026
          </p>
          <p
            style={{
              fontSize: '20px',
              fontWeight: 700,
              lineHeight: 1.4,
              color: '#4D282D',
              margin: '0 0 18px',
            }}
          >
            “আমি [SAIMA]-এর কুইজে অংশ নিয়েছি!”
          </p>
          <div
            style={{
              backgroundColor: 'rgba(255,255,255,0.82)',
              border: '1px solid #C8969B',
              borderRadius: '14px',
              padding: '14px 16px',
            }}
          >
            <p style={{ fontSize: '19px', fontWeight: 700, color: '#3F272B', margin: 0 }}>
              {name}
            </p>
            <p style={{ fontSize: '13px', color: '#7A545B', margin: '4px 0 0' }}>
              সম্পর্ক: {relation}
            </p>
          </div>
          <p style={{ fontSize: '12px', color: '#7A545B', margin: '16px 0 0' }}>
            আপনিও প্রমাণ করুন — আপনি আপুকে কতটা জানেন!
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={downloading}
            className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium cursor-pointer sm:col-span-2"
          >
            <Download className="h-4 w-4" />
            <span>{downloading ? 'ডাউনলোড হচ্ছে...' : 'স্টোরি কার্ড সেভ করুন (PNG)'}</span>
          </button>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" />
            <span>WhatsApp</span>
          </a>

          <a
            href={`fb-messenger://share/?link=${encodeURIComponent(shareUrl)}`}
            onClick={(e) => {
              if (!/android|iphone|ipad|ipod/i.test(navigator.userAgent)) {
                e.preventDefault();
                navigator.clipboard?.writeText(shareText).catch(() => {});
              }
            }}
            className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" />
            <span>Messenger / কপি</span>
          </a>
        </div>
      </div>
    </div>
  );
}
