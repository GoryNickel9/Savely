import Bowser from 'bowser';

export type DeviceKind = 'mobile' | 'desktop' | 'unknown';

export interface ParsedUserAgent {
  browser: string | null;
  os: string | null;
  kind: DeviceKind;
  app?: 'savely-android';
}

const savelyAndroidAgent = /^Savely Android · session [\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
// Bowser's generic fallback may return an arbitrary product token as the name.
const knownBrowsers = new Set([
  ...Object.values(Bowser.BROWSER_MAP),
  'Opera Touch', 'QQ Browser Lite', 'SlimerJS', 'Miui', 'PlayStation 4',
]);

export function parseUserAgent(ua: string | null | undefined, brand?: string | null): ParsedUserAgent {
  const agent = ua?.trim();
  if (!agent) return { browser: brand || null, os: null, kind: 'unknown' };
  if (savelyAndroidAgent.test(agent)) {
    return { browser: null, os: 'Android', kind: 'mobile', app: 'savely-android' };
  }

  const result = Bowser.parse(agent);
  const name = result.browser.name;
  const os = result.os.name || null;
  const platform = result.platform.type;
  let browser = name && knownBrowsers.has(name) ? name : null;
  if (browser === 'Samsung Internet for Android') browser = 'Samsung Internet';
  if (browser === 'Safari' && !/\bSafari\//i.test(agent)) browser = null;
  if (browser === 'Android Browser' && !/\bAppleWebKit\//i.test(agent)) browser = null;
  if (browser === 'Chrome' && os === 'Android' && /;\s*wv\b/i.test(agent)) browser = 'Android WebView';
  if (brand && (!browser || browser === 'Chromium' || brand !== 'Chrome')) browser = brand;

  let kind: DeviceKind = 'unknown';
  if (platform === 'mobile' || platform === 'tablet') kind = 'mobile';
  if (platform === 'desktop') kind = 'desktop';
  return { browser, os, kind };
}
