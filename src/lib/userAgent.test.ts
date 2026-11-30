import { describe, it, expect } from 'vitest';
import { parseUserAgent } from './userAgent';

describe('parseUserAgent', () => {
  it('riconosce Chrome su Windows desktop', () => {
    const ua =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
    const parsed = parseUserAgent(ua);
    expect(parsed.browser).toBe('Chrome');
    expect(parsed.os).toBe('Windows');
    expect(parsed.kind).toBe('desktop');
  });

  it('riconosce Safari su iPhone mobile', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
    const parsed = parseUserAgent(ua);
    expect(parsed.browser).toBe('Safari');
    expect(parsed.os).toBe('iOS');
    expect(parsed.kind).toBe('mobile');
  });

  it('riconosce Firefox su macOS desktop', () => {
    const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:121.0) Gecko/20100101 Firefox/121.0';
    const parsed = parseUserAgent(ua);
    expect(parsed.browser).toBe('Firefox');
    expect(parsed.os).toBe('macOS');
    expect(parsed.kind).toBe('desktop');
  });

  it('riconosce Edge (prima di Chrome) su Windows', () => {
    const ua =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0';
    const parsed = parseUserAgent(ua);
    expect(parsed.browser).toBe('Microsoft Edge');
  });

  it('gestisce input nullo o vuoto', () => {
    for (const ua of [null, undefined, '', '  ', 'okhttp/4.12.0', 'ExampleSDK/1.2 diagnostics']) {
      expect(parseUserAgent(ua)).toEqual({ browser: null, os: null, kind: 'unknown' });
    }
  });

  it('riconosce Android mobile', () => {
    const ua =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
    const parsed = parseUserAgent(ua);
    expect(parsed.browser).toBe('Chrome');
    expect(parsed.os).toBe('Android');
    expect(parsed.kind).toBe('mobile');
  });

  it('riconosce Savely per Android come app', () => {
    expect(parseUserAgent('Savely Android · session 11111111-1111-4111-8111-111111111111'))
      .toEqual({ app: 'savely-android', browser: null, os: 'Android', kind: 'mobile' });
  });

  it('mostra il sistema quando il browser non è riconoscibile', () => {
    expect(parseUserAgent('Mozilla/5.0 (Android 15)')).toEqual({ browser: null, os: 'Android', kind: 'mobile' });
  });

  it.each([
    ['EdgA/120.0', 'Microsoft Edge'],
    ['SamsungBrowser/23.0', 'Samsung Internet'],
    ['OPR/80.0', 'Opera'],
    ['Vivaldi/6.5', 'Vivaldi'],
    ['YaBrowser/23.0', 'Yandex Browser'],
    ['UCBrowser/15.0', 'UC Browser'],
    ['Silk/120.0', 'Amazon Silk'],
  ])('riconosce %s prima del token Chrome condiviso', (token, browser) => {
    const ua = `Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 ${token}`;
    expect(parseUserAgent(ua).browser).toBe(browser);
  });

  it('riconosce Edge su iOS e Firefox su iOS prima di Safari', () => {
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
    expect(parseUserAgent(`${ua} EdgiOS/120.0`).browser).toBe('Microsoft Edge');
    expect(parseUserAgent(`${ua} FxiOS/120.0`).browser).toBe('Firefox');
  });

  it('distingue WebView Android da Chrome e WebKit da Safari', () => {
    const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36';
    expect(parseUserAgent(android).browser).toBe('Android WebView');
    const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
    expect(parseUserAgent(ios).browser).toBeNull();
  });

  it('usa la marca della sessione per distinguere uno user agent condiviso', () => {
    const ua = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
    expect(parseUserAgent(ua, 'Brave')).toEqual({ browser: 'Brave', os: 'Windows', kind: 'desktop' });
    expect(parseUserAgent(`${ua} Vivaldi/6.5`, 'Chrome').browser).toBe('Vivaldi');
    expect(parseUserAgent(null, 'Brave').browser).toBe('Brave');
  });
});
