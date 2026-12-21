import { Download, WifiOff, X } from 'lucide-react';
import { useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="অ্যাপ ইনস্টল করুন"
      >
        <Download className="h-3.5 w-3.5" />
        <span>ইনস্টল</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>অ্যাপ সেভ</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3F272B]/40 p-4 backdrop-blur-sm">
            <div className="glass-panel max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-3xl p-5 text-center sm:p-6">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#3F272B]">হোম স্ক্রিনে যুক্ত করুন</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#6F4E53] hover:bg-[#F4DCE0]"
                  aria-label="বন্ধ করুন"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-sm leading-relaxed text-[#6F4E53]">
                ১. Safari ব্রাউজারের নিচে <strong>Share</strong> বাটনে ট্যাপ করুন।
                <br />
                ২. নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="btn-primary mt-5 min-h-[44px] w-full rounded-xl text-sm font-medium cursor-pointer"
              >
                বুঝেছি
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="no-print fixed bottom-[4.75rem] left-3 right-3 z-50 flex max-w-xs items-center gap-2 rounded-full bg-[#3F272B] px-4 py-2 text-xs font-medium text-[#FDF6F5] shadow-lg sm:bottom-4 sm:left-4 sm:right-auto">
      <WifiOff className="h-3.5 w-3.5 text-[#F4DCE0]" />
      <span>অফলাইন মোড — সংযোগ বিচ্ছিন্ন</span>
    </div>
  );
}
