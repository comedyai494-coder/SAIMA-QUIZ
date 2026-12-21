export type SiteThemeId = 'pink' | 'black' | 'white' | 'gold' | 'custom';

export interface SiteThemeConfig {
  id: SiteThemeId;
  customHex: string;
}

export interface SiteThemePreset {
  id: Exclude<SiteThemeId, 'custom'>;
  label: string;
  swatch: string;
  vars: Record<string, string>;
}

function clamp(n: number, min = 0, max = 255): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 200, g: 150, b: 155 };
  }
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixRgb(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
  ratio: number
): { r: number; g: number; b: number } {
  return {
    r: a.r + (b.r - a.r) * ratio,
    g: a.g + (b.g - a.g) * ratio,
    b: a.b + (b.b - a.b) * ratio,
  };
}

function relativeLuminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function isDarkHex(hex: string): boolean {
  return relativeLuminance(hexToRgb(hex)) < 0.32;
}

export const SITE_THEME_PRESETS: SiteThemePreset[] = [
  {
    id: 'pink',
    label: 'পিংক',
    swatch: '#C8969B',
    vars: {
      '--pearl-ivory': '#FDF6F5',
      '--bg-glow-1': 'rgba(244, 220, 224, 0.7)',
      '--bg-glow-2': 'rgba(212, 165, 154, 0.28)',
      '--frosted-glass': 'rgba(255, 255, 255, 0.8)',
      '--header-bg': 'rgba(253, 246, 245, 0.88)',
      '--blush-pink': '#F4DCE0',
      '--dusty-rose': '#C8969B',
      '--dusty-rose-hover': '#B88287',
      '--btn-primary-text': '#FFFFFF',
      '--rose-gold': '#D4A59A',
      '--ink-primary': '#3F272B',
      '--ink-secondary': '#6F4E53',
      '--ink-muted': '#8C646B',
      '--hairline': 'rgba(212, 165, 154, 0.45)',
    },
  },
  {
    id: 'black',
    label: 'ব্ল্যাক',
    swatch: '#191618',
    vars: {
      '--pearl-ivory': '#141214',
      '--bg-glow-1': 'rgba(212, 175, 106, 0.14)',
      '--bg-glow-2': 'rgba(130, 105, 78, 0.16)',
      '--frosted-glass': 'rgba(30, 26, 29, 0.84)',
      '--header-bg': 'rgba(20, 18, 20, 0.9)',
      '--blush-pink': '#2B2428',
      '--dusty-rose': '#D4AF6A',
      '--dusty-rose-hover': '#C19B55',
      '--btn-primary-text': '#1A1512',
      '--rose-gold': '#8D7242',
      '--ink-primary': '#F7EFE4',
      '--ink-secondary': '#D7CBB8',
      '--ink-muted': '#B5A58E',
      '--hairline': 'rgba(212, 175, 106, 0.28)',
    },
  },
  {
    id: 'white',
    label: 'হোয়াইট',
    swatch: '#F3F2F0',
    vars: {
      '--pearl-ivory': '#FFFFFF',
      '--bg-glow-1': 'rgba(235, 232, 229, 0.7)',
      '--bg-glow-2': 'rgba(214, 211, 209, 0.35)',
      '--frosted-glass': 'rgba(255, 255, 255, 0.92)',
      '--header-bg': 'rgba(255, 255, 255, 0.92)',
      '--blush-pink': '#F4F3F1',
      '--dusty-rose': '#2D2926',
      '--dusty-rose-hover': '#433D39',
      '--btn-primary-text': '#FFFFFF',
      '--rose-gold': '#CFC9C3',
      '--ink-primary': '#1F1C1A',
      '--ink-secondary': '#524B47',
      '--ink-muted': '#746B65',
      '--hairline': 'rgba(180, 172, 165, 0.45)',
    },
  },
  {
    id: 'gold',
    label: 'গোল্ডেন',
    swatch: '#C9A24B',
    vars: {
      '--pearl-ivory': '#FCF7EB',
      '--bg-glow-1': 'rgba(238, 214, 152, 0.5)',
      '--bg-glow-2': 'rgba(196, 154, 69, 0.2)',
      '--frosted-glass': 'rgba(255, 252, 242, 0.84)',
      '--header-bg': 'rgba(252, 247, 235, 0.9)',
      '--blush-pink': '#F1E2BE',
      '--dusty-rose': '#B18733',
      '--dusty-rose-hover': '#9A7225',
      '--btn-primary-text': '#FFFFFF',
      '--rose-gold': '#C9A24B',
      '--ink-primary': '#3B2908',
      '--ink-secondary': '#694C18',
      '--ink-muted': '#87682A',
      '--hairline': 'rgba(177, 135, 51, 0.38)',
    },
  },
];

export function buildCustomSiteThemeVars(rawHex: string): Record<string, string> {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(rawHex) ? rawHex : '#C8969B';
  const base = hexToRgb(safeHex);
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 18, g: 16, b: 18 };
  const darkBase = isDarkHex(safeHex);

  const pageBg = darkBase
    ? rgbToHex(...Object.values(mixRgb(black, base, 0.14)) as [number, number, number])
    : rgbToHex(...Object.values(mixRgb(white, base, 0.08)) as [number, number, number]);
  const softBg = darkBase
    ? rgbToHex(...Object.values(mixRgb(black, base, 0.28)) as [number, number, number])
    : rgbToHex(...Object.values(mixRgb(white, base, 0.18)) as [number, number, number]);
  const hoverBtn = rgbToHex(...Object.values(mixRgb(base, darkBase ? white : black, 0.14)) as [number, number, number]);
  const borderHex = rgbToHex(...Object.values(mixRgb(base, darkBase ? white : white, darkBase ? 0.25 : 0.28)) as [number, number, number]);

  const btnText = relativeLuminance(base) > 0.48 ? '#1D1719' : '#FFFFFF';

  if (darkBase) {
    return {
      '--pearl-ivory': pageBg,
      '--bg-glow-1': `rgba(${base.r}, ${base.g}, ${base.b}, 0.24)`,
      '--bg-glow-2': `rgba(${base.r}, ${base.g}, ${base.b}, 0.14)`,
      '--frosted-glass': `rgba(${Math.round(mixRgb(black, base, 0.22).r)}, ${Math.round(mixRgb(black, base, 0.22).g)}, ${Math.round(mixRgb(black, base, 0.22).b)}, 0.84)`,
      '--header-bg': `rgba(${Math.round(mixRgb(black, base, 0.14).r)}, ${Math.round(mixRgb(black, base, 0.14).g)}, ${Math.round(mixRgb(black, base, 0.14).b)}, 0.9)`,
      '--blush-pink': softBg,
      '--dusty-rose': safeHex,
      '--dusty-rose-hover': hoverBtn,
      '--btn-primary-text': btnText,
      '--rose-gold': borderHex,
      '--ink-primary': '#F7F3F0',
      '--ink-secondary': '#DED4CE',
      '--ink-muted': '#BEB0A8',
      '--hairline': `rgba(${base.r}, ${base.g}, ${base.b}, 0.38)`,
    };
  }

  return {
    '--pearl-ivory': pageBg,
    '--bg-glow-1': `rgba(${base.r}, ${base.g}, ${base.b}, 0.22)`,
    '--bg-glow-2': `rgba(${base.r}, ${base.g}, ${base.b}, 0.14)`,
    '--frosted-glass': 'rgba(255, 255, 255, 0.82)',
    '--header-bg': 'rgba(255, 255, 255, 0.88)',
    '--blush-pink': softBg,
    '--dusty-rose': safeHex,
    '--dusty-rose-hover': hoverBtn,
    '--btn-primary-text': btnText,
    '--rose-gold': borderHex,
    '--ink-primary': '#2D2123',
    '--ink-secondary': '#5E4A4E',
    '--ink-muted': '#7D666B',
    '--hairline': `rgba(${base.r}, ${base.g}, ${base.b}, 0.42)`,
  };
}

export function applySiteTheme(config: SiteThemeConfig) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const preset = SITE_THEME_PRESETS.find((p) => p.id === config.id);
  const vars =
    config.id === 'custom'
      ? buildCustomSiteThemeVars(config.customHex)
      : preset?.vars || SITE_THEME_PRESETS[0].vars;

  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
  root.setAttribute('data-theme', config.id);
  const isDark = config.id === 'black' || (config.id === 'custom' && isDarkHex(config.customHex));
  root.classList.toggle('site-dark', isDark);
}

// Winner 3D Luxury Card Palette Builder (presets + ANY #RRGGBB hex)
export interface WinnerCardPalette {
  label: string;
  swatch: string;
  bg: string;
  borderOuter: string;
  borderInner: string;
  title: string;
  accent: string;
  subtext: string;
  plateBg: string;
  plateBorder: string;
  plateText: string;
  plateSub: string;
  crownFill: string;
  petalBg: string;
  footerText: string;
}

export const WINNER_CARD_PRESETS: Record<'black' | 'white' | 'gold' | 'rose', WinnerCardPalette> = {
  black: {
    label: 'কালো',
    swatch: '#1B1819',
    bg: 'linear-gradient(145deg, #1E1A1C 0%, #121011 52%, #241D1F 100%)',
    borderOuter: '#D4AF6A',
    borderInner: 'rgba(212, 175, 106, 0.48)',
    title: '#F4D89E',
    accent: '#D4AF6A',
    subtext: '#DEC8A1',
    plateBg: 'linear-gradient(135deg, rgba(212,175,106,0.22) 0%, rgba(45,35,30,0.92) 100%)',
    plateBorder: '#D4AF6A',
    plateText: '#FFF4DC',
    plateSub: '#E5C88B',
    crownFill: '#E5C17B',
    petalBg: 'rgba(212, 175, 106, 0.12)',
    footerText: '#C9AD79',
  },
  white: {
    label: 'সাদা',
    swatch: '#F7F5F2',
    bg: 'linear-gradient(145deg, #FFFFFF 0%, #F7F5F2 55%, #ECE8E3 100%)',
    borderOuter: '#B8AEA5',
    borderInner: 'rgba(130, 118, 109, 0.35)',
    title: '#2E2623',
    accent: '#9A8E84',
    subtext: '#5E534D',
    plateBg: 'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(242,238,234,0.86) 100%)',
    plateBorder: '#B8AEA5',
    plateText: '#231D1A',
    plateSub: '#6B5F58',
    crownFill: '#8F8277',
    petalBg: 'rgba(154, 142, 132, 0.12)',
    footerText: '#6F635B',
  },
  gold: {
    label: 'সোনালী',
    swatch: '#C9A24B',
    bg: 'linear-gradient(145deg, #FFF8E6 0%, #F2DFAC 48%, #E4C57A 100%)',
    borderOuter: '#A77E2C',
    borderInner: 'rgba(138, 99, 28, 0.45)',
    title: '#5E3F0A',
    accent: '#9A6F20',
    subtext: '#7A5516',
    plateBg: 'linear-gradient(135deg, rgba(255,252,240,0.88) 0%, rgba(235,208,142,0.72) 100%)',
    plateBorder: '#B18733',
    plateText: '#4B3107',
    plateSub: '#7B5718',
    crownFill: '#B18733',
    petalBg: 'rgba(167, 126, 44, 0.12)',
    footerText: '#7D5A1C',
  },
  rose: {
    label: 'গোলাপি',
    swatch: '#D4A59A',
    bg: 'linear-gradient(145deg, #FFF8F7 0%, #F5DDE1 50%, #E7C2C8 100%)',
    borderOuter: '#C48E89',
    borderInner: 'rgba(181, 122, 122, 0.48)',
    title: '#6D3E44',
    accent: '#B57B81',
    subtext: '#88585F',
    plateBg: 'linear-gradient(135deg, rgba(255,255,255,0.88) 0%, rgba(244,220,224,0.82) 100%)',
    plateBorder: '#C8969B',
    plateText: '#4D282D',
    plateSub: '#845259',
    crownFill: '#C48E89',
    petalBg: 'rgba(200, 150, 155, 0.16)',
    footerText: '#87575E',
  },
};

export function getWinnerCardPalette(themeOrHex: string): WinnerCardPalette {
  if (themeOrHex in WINNER_CARD_PRESETS) {
    return WINNER_CARD_PRESETS[themeOrHex as keyof typeof WINNER_CARD_PRESETS];
  }
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(themeOrHex) ? themeOrHex : '#D4A59A';
  const base = hexToRgb(safeHex);
  const dark = isDarkHex(safeHex);
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 16, g: 14, b: 16 };

  const c1 = rgbToHex(...Object.values(mixRgb(base, dark ? white : white, dark ? 0.1 : 0.42)) as [number, number, number]);
  const c2 = safeHex;
  const c3 = rgbToHex(...Object.values(mixRgb(base, dark ? black : black, dark ? 0.35 : 0.18)) as [number, number, number]);
  const goldTint = '#E8CA88';

  if (dark) {
    return {
      label: 'কাস্টম',
      swatch: safeHex,
      bg: `linear-gradient(145deg, ${c1} 0%, ${c2} 52%, ${c3} 100%)`,
      borderOuter: goldTint,
      borderInner: 'rgba(232, 202, 136, 0.5)',
      title: '#FFF4DA',
      accent: goldTint,
      subtext: '#F2E2BE',
      plateBg: 'linear-gradient(135deg, rgba(255,255,255,0.16) 0%, rgba(16,14,16,0.45) 100%)',
      plateBorder: goldTint,
      plateText: '#FFFFFF',
      plateSub: '#F2E2BE',
      crownFill: goldTint,
      petalBg: 'rgba(255, 255, 255, 0.12)',
      footerText: '#EAD8B1',
    };
  }

  return {
    label: 'কাস্টম',
    swatch: safeHex,
    bg: `linear-gradient(145deg, ${c1} 0%, ${c2} 55%, ${c3} 100%)`,
    borderOuter: rgbToHex(...Object.values(mixRgb(base, black, 0.35)) as [number, number, number]),
    borderInner: 'rgba(40, 28, 30, 0.28)',
    title: '#2A1D20',
    accent: rgbToHex(...Object.values(mixRgb(base, black, 0.4)) as [number, number, number]),
    subtext: '#473337',
    plateBg: 'linear-gradient(135deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.68) 100%)',
    plateBorder: rgbToHex(...Object.values(mixRgb(base, black, 0.32)) as [number, number, number]),
    plateText: '#231719',
    plateSub: '#543D41',
    crownFill: rgbToHex(...Object.values(mixRgb(base, black, 0.4)) as [number, number, number]),
    petalBg: 'rgba(255, 255, 255, 0.24)',
    footerText: '#473337',
  };
}
