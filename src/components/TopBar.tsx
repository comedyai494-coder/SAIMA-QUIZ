import { Check, Palette, Volume2, VolumeX } from 'lucide-react';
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
    <header className="no-print site-header sticky top-0 z-30 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-base font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer sm:text-lg"
          style={{ color: 'var(--ink-primary)' }}
        >
          [SAIMA] কুইজ
        </button>

        {/* Zone 2: Clean single-line text links */}
        <nav
          className="flex items-center gap-3.5 text-sm font-medium sm:gap-6"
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

        {/* Zone 3: Theme switcher + Audio toggle + optional PWA install */}
        <div className="relative flex items-center gap-1.5 shrink-0 sm:gap-2" ref={menuRef}>
          <PWAInstallButton />

          <button
            type="button"
            onClick={() => setThemeOpen((prev) => !prev)}
            className="btn-secondary inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap cursor-pointer"
            aria-label="থিম পরিবর্তন করুন"
            title="থিম"
          >
            <Palette className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">থিম</span>
          </button>

          {themeOpen && (
            <div
              className="glass-panel animate-fade-in-up absolute top-12 right-0 z-50 w-64 rounded-2xl p-4 shadow-xl"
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
                      className="flex min-h-[40px] items-center justify-between rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer"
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
  );
}
