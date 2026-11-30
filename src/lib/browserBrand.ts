export interface BrowserBrandSource {
  userAgentData?: { brands?: readonly { brand: string }[] };
  brave?: { isBrave?: () => Promise<boolean> };
}

export async function detectBrowserBrand(source: BrowserBrandSource): Promise<string | null> {
  let chrome: string | null = null;
  for (const { brand } of source.userAgentData?.brands ?? []) {
    const label = brand.trim();
    if (!label || label.length > 80 || /[\p{Cc}\p{Cf}]/u.test(label)) continue;
    const key = label.toLowerCase().replace(/[^a-z]/g, '');
    if (key === 'notabrand' || key === 'chromium') continue;
    if (key === 'googlechrome' || key === 'chrome') {
      chrome = 'Chrome';
      continue;
    }
    return label;
  }

  if (!source.brave?.isBrave) return chrome;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<false>(resolve => {
      timer = setTimeout(() => resolve(false), 250);
    });
    if ((await Promise.race([source.brave.isBrave(), timeout])) === true) return 'Brave';
  } catch {
    // Some browser configurations restrict the Brave API.
  } finally {
    clearTimeout(timer);
  }
  return chrome;
}
