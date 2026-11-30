import { describe, expect, it, vi } from 'vitest';
import { detectBrowserBrand } from './browserBrand';

describe('detectBrowserBrand', () => {
  it('ignores generic and placeholder brands and prefers the named vendor', async () => {
    const brands = ['Not;A=Brand', 'Chromium', 'Google Chrome', 'Vivaldi'].map(brand => ({ brand }));
    expect(await detectBrowserBrand({ userAgentData: { brands } })).toBe('Vivaldi');
  });

  it('keeps Chrome only when explicitly reported', async () => {
    expect(await detectBrowserBrand({ userAgentData: { brands: [{ brand: 'Google Chrome' }] } })).toBe('Chrome');
    expect(await detectBrowserBrand({ userAgentData: { brands: [{ brand: 'Chromium' }] } })).toBeNull();
    expect(await detectBrowserBrand({})).toBeNull();
  });

  it('recognizes Brave even when the hints report Chrome', async () => {
    const userAgentData = { brands: [{ brand: 'Google Chrome' }] };
    const brave = { isBrave: vi.fn().mockResolvedValue(true) };
    expect(await detectBrowserBrand({ userAgentData, brave })).toBe('Brave');
  });

  it('falls back when Brave detection rejects or never settles', async () => {
    const userAgentData = { brands: [{ brand: 'Google Chrome' }] };
    expect(await detectBrowserBrand({ userAgentData, brave: { isBrave: vi.fn().mockRejectedValue(new Error()) } }))
      .toBe('Chrome');
    vi.useFakeTimers();
    try {
      const pending = detectBrowserBrand({ userAgentData, brave: { isBrave: () => new Promise(() => {}) } });
      await vi.advanceTimersByTimeAsync(250);
      expect(await pending).toBe('Chrome');
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores a malformed brand', async () => {
    const brands = [{ brand: 'x'.repeat(81) }, { brand: 'Brave\nBrowser' }];
    expect(await detectBrowserBrand({ userAgentData: { brands } })).toBeNull();
  });
});
