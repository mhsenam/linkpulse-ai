import { session, CookiesSetDetails } from 'electron';
import {
  LINKEDIN_PARTITION,
  LINKEDIN_ME_URL,
  LINKEDIN_LOGIN_URL,
  LinkedInBrowserManager,
} from './linkedinBrowser';
import { dbRepo } from '../db/repository';
import { secureStore } from '../security/secureStore';
import type { CookieImportMode } from '@shared/types';

export interface RawJsonCookie {
  name: string;
  value: string;
  domain?: string;
  path?: string;
  secure?: boolean;
  httpOnly?: boolean;
  hostOnly?: boolean;
  expirationDate?: number | string;
  expires?: number | string;
  sameSite?: string;
}

const LONG_LIVED_AUTH_COOKIES = new Set([
  'li_at',
  'li_rm',
  'liap',
  'bcookie',
  'bscookie',
  'JSESSIONID',
]);

function mapSameSite(val?: string): CookiesSetDetails['sameSite'] {
  if (!val) return 'unspecified';
  const lower = val.toLowerCase().trim();
  if (lower === 'no_restriction' || lower === 'none') return 'no_restriction';
  if (lower === 'lax') return 'lax';
  if (lower === 'strict') return 'strict';
  return 'unspecified';
}

function isValidLiAtValue(val?: string): boolean {
  if (!val) return false;
  const cleaned = val.replace(/^["']|["']$/g, '').trim();
  if (!cleaned || cleaned.length <= 15) return false;
  if (cleaned.toLowerCase() === 'delete me') return false;
  return true;
}

function normalizeExpiration(rawExp?: number | string): number | undefined {
  if (rawExp === undefined || rawExp === null || rawExp === '') return undefined;
  let num: number;
  if (typeof rawExp === 'number') {
    num = rawExp;
  } else {
    const trimmed = rawExp.trim();
    const asNum = Number(trimmed);
    if (Number.isFinite(asNum)) {
      num = asNum;
    } else {
      const parsed = Date.parse(trimmed);
      if (Number.isNaN(parsed)) return undefined;
      num = parsed / 1000;
    }
  }
  if (!Number.isFinite(num) || num <= 0) return undefined;
  // Convert milliseconds timestamps (> 1e11) to Unix seconds
  if (num > 1e11) num = Math.floor(num / 1000);
  else num = Math.floor(num);
  return num;
}

function parseNetscapeCookies(raw: string): RawJsonCookie[] {
  const result: RawJsonCookie[] = [];
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || (trimmed.startsWith('#') && !trimmed.startsWith('#HttpOnly_'))) {
      continue;
    }
    const httpOnly = trimmed.startsWith('#HttpOnly_');
    const clean = httpOnly ? trimmed.slice('#HttpOnly_'.length) : trimmed;
    const parts = clean.split('\t');
    if (parts.length < 7) continue;

    const [domain, _includeSub, cookiePath, secureStr, expStr, name, ...valueParts] = parts;
    const value = valueParts.join('\t');
    const expNum = Number(expStr);

    result.push({
      domain,
      path: cookiePath || '/',
      secure: secureStr.toUpperCase() === 'TRUE',
      httpOnly,
      expirationDate: Number.isFinite(expNum) && expNum > 0 ? expNum : undefined,
      name,
      value,
    });
  }
  return result;
}

function parseCookieHeader(raw: string): RawJsonCookie[] {
  const cleaned = raw.trim().replace(/^cookie:\s*/i, '');
  const pairs = cleaned.split(';');
  const result: RawJsonCookie[] = [];
  const oneYearFromNow = Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60;

  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const name = pair.slice(0, idx).trim();
    let value = pair.slice(idx + 1).trim();
    if (!name) continue;
    if (name === 'li_at') {
      value = value.replace(/^["']|["']$/g, '').trim();
    }
    result.push({
      name,
      value,
      domain: '.linkedin.com',
      path: '/',
      secure: true,
      httpOnly: name === 'li_at',
      sameSite: name === 'li_at' ? 'no_restriction' : 'lax',
      expirationDate: oneYearFromNow,
    });
  }
  return result;
}

function parseRawLiAt(raw: string): RawJsonCookie[] {
  let token = raw.trim();
  const kvMatch = token.match(/(?:^|;\s*)li_at=([^;\s]+)/i);
  if (kvMatch?.[1]) {
    token = kvMatch[1];
  }
  token = token.replace(/^["']|["']$/g, '').trim();
  if (!isValidLiAtValue(token)) {
    throw new Error('مقدار کوکی li_at نامعتبر یا خیلی کوتاه است.');
  }

  const oneYearFromNow = Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60;
  return [
    {
      name: 'li_at',
      value: token,
      domain: '.linkedin.com',
      path: '/',
      secure: true,
      httpOnly: true,
      sameSite: 'no_restriction',
      expirationDate: oneYearFromNow,
    },
  ];
}

export function parseCookiePayload(
  payload: string,
  mode: CookieImportMode = 'auto'
): RawJsonCookie[] {
  const trimmed = payload.trim();
  if (!trimmed) return [];

  // 1. Always auto-detect JSON (array, { cookies: [...] }, or single cookie object)
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed as RawJsonCookie[];
      if (parsed && Array.isArray(parsed.cookies)) return parsed.cookies as RawJsonCookie[];
      if (parsed && typeof parsed === 'object' && 'name' in parsed && 'value' in parsed) {
        return [parsed as RawJsonCookie];
      }
      throw new Error('فرمت JSON باید آرایه‌ای از آبجکت‌های کوکی یا { cookies: [...] } باشد.');
    } catch (err) {
      if (mode === 'json') {
        throw err instanceof Error
          ? err
          : new Error('فرمت JSON نامعتبر است. لطفاً خروجی صحیح Cookie-Editor را وارد کنید.');
      }
    }
  }

  // 2. Auto-detect Netscape tab-delimited format
  if (trimmed.includes('\t')) {
    const nc = parseNetscapeCookies(trimmed);
    if (nc.length > 0) return nc;
  }

  // 3. Auto-detect semicolon-separated Cookie header (e.g. "li_at=...; JSESSIONID=...")
  if (trimmed.includes(';') && trimmed.includes('=')) {
    const headerCookies = parseCookieHeader(trimmed);
    if (headerCookies.length > 0) return headerCookies;
  }

  // 4. Respect explicit li_at mode or fall back to raw li_at token across tabs
  if (mode === 'li_at' || !trimmed.includes('\n')) {
    return parseRawLiAt(trimmed);
  }

  // Try Netscape or raw li_at as final fallback
  const ncFallback = parseNetscapeCookies(trimmed);
  if (ncFallback.length > 0) return ncFallback;
  return parseRawLiAt(trimmed);
}

async function getAllLinkedInCookies(ses: Electron.Session): Promise<Electron.Cookie[]> {
  const all = await ses.cookies.get({});
  return all.filter((c) => c.domain && c.domain.toLowerCase().includes('linkedin.com'));
}

async function clearLinkedInCookies(ses: Electron.Session): Promise<void> {
  const existing = await getAllLinkedInCookies(ses);
  for (const c of existing) {
    if (!c.domain) continue;
    const host = c.domain.startsWith('.') ? c.domain.slice(1) : c.domain;
    const url = `${c.secure ? 'https' : 'http'}://${host}${c.path || '/'}`;
    try {
      await ses.cookies.remove(url, c.name);
    } catch {
      // Ignore removal errors
    }
  }
}

export const cookieManager = {
  async importCookies(
    payload: string,
    browser: LinkedInBrowserManager,
    mode: CookieImportMode = 'auto'
  ): Promise<{ imported: number; failed: number; hasLiAt: boolean; warning?: string }> {
    const ses = session.fromPartition(LINKEDIN_PARTITION);
    const parsed = parseCookiePayload(payload, mode);
    if (parsed.length === 0) {
      throw new Error('هیچ کوکی معتبری یافت نشد. مقدار li_at، فایل JSON یا Netscape .txt را وارد کنید.');
    }

    const payloadHasLiAt = parsed.some(
      (c) => c.name === 'li_at' && isValidLiAtValue(c.value)
    );

    // If payload lacks li_at, do NOT wipe an existing valid li_at session!
    if (!payloadHasLiAt) {
      const existing = await getAllLinkedInCookies(ses);
      const existingHasLiAt = existing.some(
        (c) => c.name === 'li_at' && isValidLiAtValue(c.value)
      );
      if (existingHasLiAt) {
        return {
          imported: 0,
          failed: parsed.length,
          hasLiAt: true,
          warning:
            'لیست واردشده فاقد کوکی li_at معتبر بود؛ نشست فعال فعلی دست‌نخورده باقی ماند.',
        };
      }
      return {
        imported: 0,
        failed: parsed.length,
        hasLiAt: false,
        warning:
          'در این خروجی کوکی li_at وجود ندارد! احتمالاً از یک تب لاگین‌نشده لینکدین خروجی گرفته‌اید. لطفاً در حالی که لاگین هستید دوباره li_at را کپی کنید.',
      };
    }

    // Clear stale logged-out cookies first so old bscookie/JSESSIONID never conflict
    await clearLinkedInCookies(ses);

    const nowSec = Math.floor(Date.now() / 1000);
    const oneYearFromNow = nowSec + 365 * 24 * 60 * 60;
    const thirtyDaysFromNow = nowSec + 30 * 24 * 60 * 60;

    let imported = 0;
    let failed = 0;
    let hasLiap = false;

    for (const c of parsed) {
      if (!c.name) continue;
      const name = c.name.trim();
      let value = c.value ?? '';
      if (name === 'li_at') {
        value = value.replace(/^["']|["']$/g, '').trim();
        if (!isValidLiAtValue(value)) continue;
      }
      if (name === 'liap') hasLiap = true;

      const rawDomain = (c.domain || '.linkedin.com').trim();
      const host = rawDomain.startsWith('.') ? rawDomain.slice(1) : rawDomain;
      let sameSite = name === 'li_at' ? 'no_restriction' : mapSameSite(c.sameSite);
      // Chromium requires SameSite=None cookies to have Secure=true and https:// URL
      let isSecure = Boolean(
        c.secure ||
          sameSite === 'no_restriction' ||
          name === 'li_at' ||
          name === 'liap' ||
          name.startsWith('__Secure-') ||
          name.startsWith('__Host-')
      );

      const url = `${isSecure ? 'https' : 'http'}://${host}${c.path || '/'}`;
      const normalizedExp = normalizeExpiration(c.expirationDate ?? c.expires);
      const fallbackExp = LONG_LIVED_AUTH_COOKIES.has(name)
        ? oneYearFromNow
        : thirtyDaysFromNow;
      const expirationDate =
        normalizedExp && normalizedExp > nowSec + 60 ? normalizedExp : fallbackExp;

      const details: CookiesSetDetails = {
        url,
        name,
        value,
        path: c.path || '/',
        secure: isSecure,
        httpOnly: Boolean(c.httpOnly || name === 'li_at'),
        sameSite,
        expirationDate,
      };

      // Omit domain for __Host- cookies and hostOnly cookies
      if (!name.startsWith('__Host-') && c.hostOnly !== true) {
        details.domain = rawDomain;
      }

      try {
        await ses.cookies.set(details);
        imported++;
      } catch {
        // Retry once with safer lax + secure attributes
        try {
          await ses.cookies.set({
            ...details,
            url: `https://${host}${c.path || '/'}`,
            secure: true,
            sameSite: 'lax',
          });
          imported++;
        } catch {
          failed++;
        }
      }
    }

    // Ensure liap=true is present so LinkedIn recognizes authenticated member state immediately
    if (!hasLiap) {
      try {
        await ses.cookies.set({
          url: 'https://www.linkedin.com/',
          domain: '.linkedin.com',
          name: 'liap',
          value: 'true',
          path: '/',
          secure: true,
          httpOnly: false,
          sameSite: 'no_restriction',
          expirationDate: oneYearFromNow,
        });
      } catch {
        // non-fatal
      }
    }

    await ses.cookies.flushStore();

    // Verify li_at is actually stored inside Chromium's cookie jar
    const storedCookies = await getAllLinkedInCookies(ses);
    const storedHasLiAt = storedCookies.some(
      (c) => c.name === 'li_at' && isValidLiAtValue(c.value)
    );

    if (storedHasLiAt) {
      dbRepo.setSetting('manualLogout', 'false');
      dbRepo.setSetting('serverRevoked', 'false');
      try {
        const serialized = JSON.stringify(storedCookies);
        secureStore.setSecret('linkedin_cookies_backup', payload);
        secureStore.setSecret('linkedin_cookies_auto_snapshot', serialized);
        secureStore.setSecret('linkedin_cookies_last_good', serialized);
      } catch {
        // Non-fatal
      }
    } else {
      return {
        imported,
        failed,
        hasLiAt: false,
        warning:
          'کوکی‌ها تزریق شدند اما li_at در مخزن Chromium ذخیره نشد. لطفاً دوباره مقدار li_at را در تب Quick li_at وارد کنید.',
      };
    }

    // Bootstrap session cleanly via /feed/ first, then navigate to /in/me/
    await browser.navigate('https://www.linkedin.com/feed/');
    await new Promise((r) => setTimeout(r, 2000));
    const currentUrl = browser.getWebContents()?.getURL() || '';
    if (!/linkedin\.com\/(login|uas\/login|authwall|checkpoint\/lg\/login)/i.test(currentUrl)) {
      await browser.navigate(LINKEDIN_ME_URL);
    }

    return { imported, failed, hasLiAt: storedHasLiAt };
  },

  async exportCookies(): Promise<string> {
    const ses = session.fromPartition(LINKEDIN_PARTITION);
    const cookies = await getAllLinkedInCookies(ses);
    return JSON.stringify(cookies, null, 2);
  },

  async clearSession(browser: LinkedInBrowserManager): Promise<void> {
    dbRepo.setSetting('manualLogout', 'true');
    dbRepo.setSetting('serverRevoked', 'false');
    const ses = session.fromPartition(LINKEDIN_PARTITION);
    await ses.clearStorageData();
    await ses.clearCache();
    secureStore.setSecret('linkedin_cookies_backup', '');
    secureStore.setSecret('linkedin_cookies_auto_snapshot', '');
    secureStore.setSecret('linkedin_cookies_last_good', '');
    await browser.navigate(LINKEDIN_LOGIN_URL);
  },

  async switchAccount(browser: LinkedInBrowserManager): Promise<void> {
    await this.clearSession(browser);
  },
};
