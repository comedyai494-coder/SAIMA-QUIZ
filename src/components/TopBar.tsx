import { Check, Award, HelpCircle, Palette, Shield, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  SITE_THEME_PRESETS,
  type SiteThemeConfig,
  type SiteThemeId,
} from '../lib/theme';
import { PWAInstallButton } from './PWAControls';

export type AppRoute = 'home' | 'leaderboard' | 'admin';

interface TopBarProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  musicOn: boolean;
  onToggleMusic: () => void;
  siteTheme: SiteThemeConfig;
  onChangeSiteTheme: (theme: SiteThemeConfig) => void;
}

export function TopBar({
  route,
  onNavigate,
  musicOn,
  onToggleMusic,
  siteTheme,
  onChangeSiteTheme,
}: TopBarProps) {
  const [themeOpen, setThemeOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    if (themeOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [themeOpen]);

  const selectPreset = (id: Exclude<SiteThemeId, 'custom'>) => {
    onChangeSiteTheme({ ...siteTheme, id });
  };

  return (
    <>
      <header className="no-print site-header sticky top-0 z-30 backdrop-blur-md">
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-2 px-3 sm:h-14 sm:gap-8 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="truncate text-base font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer sm:text-lg"
            style={{ color: 'var(--ink-primary)' }}
          >
            [SAIMA] কুইজ
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav
            className="hidden sm:flex items-center gap-6 text-sm font-medium"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="whitespace-nowrap shrink-0 py-1 transition cursor-pointer"
              style={
                route === 'home'
                  ? { borderBottom: '2px solid var(--dusty-rose)', color: 'var(--ink-primary)' }
                  : undefined
              }
            >
              কুইজ
            </button>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="whitespace-nowrap shrink-0 py-1 transition cursor-pointer"
              style={
                route === 'leaderboard'
                  ? { borderBottom: '2px solid var(--dusty-rose)', color: 'var(--ink-primary)' }
                  : undefined
              }
            >
              রেজাল্ট
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="whitespace-nowrap shrink-0 py-1 transition cursor-pointer"
              style={
                route === 'admin'
                  ? { borderBottom: '2px solid var(--dusty-rose)', color: 'var(--ink-primary)' }
                  : undefined
              }
            >
              অ্যাডমিন
            </button>
          </nav>

          {/* Zone 3: Compact controls that never clip on narrow phones */}
          <div className="relative flex items-center gap-1.5 shrink-0 sm:gap-2" ref={menuRef}>
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>

            <button
              type="button"
              onClick={() => setThemeOpen((prev) => !prev)}
              className="btn-secondary inline-flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap cursor-pointer sm:px-3"
              aria-label="থিম পরিবর্তন করুন"
              title="থিম"
            >
              <Palette className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">থিম</span>
            </button>

            {themeOpen && (
              <div
                className="glass-panel animate-fade-in-up fixed top-14 right-3 z-50 w-[min(17rem,calc(100vw-1.5rem))] rounded-2xl p-4 shadow-xl sm:absolute sm:top-12 sm:right-0 sm:w-64"
                role="menu"
                aria-label="ওয়েবসাইট থিম নির্বাচন"
              >
                <p className="mb-2.5 text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  সাইটের থিম বেছে নিন
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {SITE_THEME_PRESETS.map((preset) => {
                    const active = siteTheme.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => selectPreset(preset.id)}
                        className="flex min-h-[42px] items-center justify-between rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer"
                        style={{
                          borderColor: active ? 'var(--dusty-rose)' : 'var(--hairline)',
                          backgroundColor: active ? 'var(--blush-pink)' : 'transparent',
                          color: 'var(--ink-primary)',
                        }}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: preset.swatch }}
                          />
                          <span>{preset.label}</span>
                        </span>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>

                <div
                  className="mt-3 flex items-center justify-between gap-2 border-t pt-3"
                  style={{ borderColor: 'var(--hairline)' }}
                >
                  <label
                    htmlFor="site-custom-color"
                    className="text-xs font-medium"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    কাস্টম কালার
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {siteTheme.customHex.toUpperCase()}
                    </span>
                    <input
                      id="site-custom-color"
                      type="color"
                      value={siteTheme.customHex}
                      onChange={(e) =>
                        onChangeSiteTheme({ id: 'custom', customHex: e.target.value })
                      }
                      className="h-8 w-10 cursor-pointer rounded-md border p-0.5"
                      style={{ borderColor: 'var(--hairline)' }}
                    />
                  </div>
                </div>

                {/* Mobile-only PWA install inside theme sheet so header stays clean */}
                <div className="mt-3 flex justify-center border-t pt-3 sm:hidden" style={{ borderColor: 'var(--hairline)' }}>
                  <PWAInstallButton />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onToggleMusic}
              className="btn-secondary inline-flex h-10 w-10 items-center justify-center rounded-full cursor-pointer"
              aria-label={musicOn ? 'মিউজিক বন্ধ করুন' : 'মিউজিক চালু করুন'}
              title={musicOn ? 'মিউজিক বন্ধ করুন' : 'মিউজিক চালু করুন'}
            >
              {musicOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Thumb-friendly Mobile Bottom Navigation Bar */}
      <nav
        className="no-print fixed right-0 bottom-0 left-0 z-30 border-t backdrop-blur-md sm:hidden"
        style={{
          backgroundColor: 'var(--header-bg)',
          borderColor: 'var(--hairline)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
        aria-label="মোবাইল নেভিগেশন"
      >
        <div className="grid h-14 grid-cols-3">
          {[
            { id: 'home' as AppRoute, label: 'কুইজ', Icon: HelpCircle },
            { id: 'leaderboard' as AppRoute, label: 'রেজাল্ট', Icon: Award },
            { id: 'admin' as AppRoute, label: 'অ্যাডমিন', Icon: Shield },
          ].map(({ id, label, Icon }) => {
            const active = route === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition cursor-pointer"
                style={{
                  color: active ? 'var(--dusty-rose)' : 'var(--ink-secondary)',
                }}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
