import { session } from 'electron';
import {
  LINKEDIN_FEED_URL,
  LINKEDIN_PARTITION,
  LinkedInBrowserManager,
} from './linkedinBrowser';
import { dbRepo } from '../db/repository';
import { secureStore } from '../security/secureStore';
import type { SessionKeepAliveStatus } from '@shared/types';

const ONE_YEAR_PROMOTE_COOKIES = new Set(['li_at', 'li_rm', 'liap', 'bcookie', 'bscookie']);
const THIRTY_DAY_PROMOTE_COOKIES = new Set(['JSESSIONID']);

const MIN_JITTER_MS = 45 * 60_000;
const MAX_JITTER_MS = 75 * 60_000;
const IDLE_BEFORE_ORGANIC_REFRESH_MS = 30 * 60_000;
const MANUAL_REFRESH_COOLDOWN_MS = 60_000;

function isValidLiAt(cookies: Electron.Cookie[]): boolean {
  return cookies.some(
    (c) =>
      c.name === 'li_at' &&
      c.value &&
      c.value.length > 15 &&
      c.value.toLowerCase() !== 'delete me'
  );
}

async function getAllLinkedInCookies(ses: Electron.Session): Promise<Electron.Cookie[]> {
  const all = await ses.cookies.get({});
  return all.filter((c) => c.domain && c.domain.toLowerCase().includes('linkedin.com'));
}

function nextOrganicDelayMs(): number {
  return Math.round(MIN_JITTER_MS + Math.random() * (MAX_JITTER_MS - MIN_JITTER_MS));
}

export class SessionKeepAliveWorker {
  private browser: LinkedInBrowserManager;
  private isScanBusy: () => boolean;
  private jitterTimer: NodeJS.Timeout | null = null;
  private persistTimer: NodeJS.Timeout | null = null;
  private debounceSnapshotTimer: NodeJS.Timeout | null = null;
  private revokeVerifyTimer: NodeJS.Timeout | null = null;
  private isPersistingCookies = false;
  private isRefreshing = false;
  private listenerAttached = false;
  private lastManualNavAt = 0;
  private status: SessionKeepAliveStatus;

  constructor(browser: LinkedInBrowserManager, isScanBusy: () => boolean = () => false) {
    this.browser = browser;
    this.isScanBusy = isScanBusy;
    const enabled = dbRepo.getSetting('keepAliveEnabled', 'true') !== 'false';
    const intervalMin = Math.max(5, Number(dbRepo.getSetting('keepAliveIntervalMin', '10')) || 10);
    this.status = {
      enabled,
      running: false,
      intervalMinutes: intervalMin,
      lastRefreshAt: null,
      lastResult: 'idle',
      refreshCount: 0,
      message: enabled
        ? `نگهبان نشست فعال (بکاپ هر ${intervalMin} دقیقه + تازه‌سازی طبیعی ۴۵–۷۵ دقیقه)`
        : 'سرویس حفظ نشست متوقف است',
    };
  }

  /**
   * Restores encrypted DPAPI cookies BEFORE the embedded WebContentsView makes its
   * first navigation request, then attaches the native cookie-change listener and
   * starts the randomized organic refresh timer.
   */
  public async initAndRestore(): Promise<boolean> {
    this.attachCookieListener();

    const ses = session.fromPartition(LINKEDIN_PARTITION);
    let cookies = await getAllLinkedInCookies(ses);
    let hasAuth = isValidLiAt(cookies);

    if (hasAuth) {
      dbRepo.setSetting('manualLogout', 'false');
      dbRepo.setSetting('serverRevoked', 'false');
      await this.persistAndSnapshot();
    } else {
      const manualLogout = dbRepo.getSetting('manualLogout', 'false') === 'true';
      const serverRevoked = dbRepo.getSetting('serverRevoked', 'false') === 'true';
      if (!manualLogout && !serverRevoked) {
        const restored = await this.restoreSnapshotIfNeeded();
        if (restored) {
          cookies = await getAllLinkedInCookies(ses);
          hasAuth = isValidLiAt(cookies);
        }
      }
    }

    if (this.status.enabled) {
      this.startPersistInterval();
      this.scheduleNextOrganicTick();
      this.status.running = true;
    }

    this.status.lastRefreshAt = new Date().toISOString();
    this.status.lastResult = hasAuth ? 'ok' : 'needs_login';
    if (hasAuth) {
      this.status.message = `نشست لینکدین بازیابی و محافظت شد (${cookies.length} کوکی فعال)`;
    } else if (dbRepo.getSetting('serverRevoked', 'false') === 'true') {
      this.status.message =
        'نشست توسط سرور لینکدین منقضی شده بود؛ برای ایمنی اکانت، یک‌بار مستقیم وارد شوید.';
    } else {
      this.status.message = 'منتظر ورود مستقیم در مرورگر داخلی یا ایمپورت کوکی li_at';
    }

    return hasAuth;
  }

  private attachCookieListener(): void {
    if (this.listenerAttached) return;
    this.listenerAttached = true;
    const ses = session.fromPartition(LINKEDIN_PARTITION);

    ses.cookies.on('changed', (_event, cookie, cause, removed) => {
      if (this.isPersistingCookies) return;
      if (!cookie.domain || !cookie.domain.toLowerCase().includes('linkedin.com')) return;

      // Server-revocation circuit breaker:
      // Never blindly re-inject a cookie that LinkedIn explicitly revoked ("delete me" / expired_overwrite).
      if (
        cookie.name === 'li_at' &&
        (cookie.value.toLowerCase() === 'delete me' ||
          (removed && (cause === 'expired-overwrite' || cause === 'overwrite')))
      ) {
        if (this.revokeVerifyTimer) clearTimeout(this.revokeVerifyTimer);
        this.revokeVerifyTimer = setTimeout(async () => {
          const cur = await getAllLinkedInCookies(ses);
          if (!isValidLiAt(cur) && dbRepo.getSetting('manualLogout', 'false') !== 'true') {
            dbRepo.setSetting('serverRevoked', 'true');
            this.status.lastResult = 'needs_login';
            this.status.message =
              'لینکدین توکن قبلی را ابطال کرد؛ برای امنیت اکانت تزریق مجدد متوقف شد.';
          }
        }, 350);
        return;
      }

      if (!removed) {
        if (
          cookie.name === 'li_at' &&
          cookie.value.length > 15 &&
          cookie.value.toLowerCase() !== 'delete me'
        ) {
          dbRepo.setSetting('serverRevoked', 'false');
          dbRepo.setSetting('manualLogout', 'false');
        }
        // Debounce snapshot updates when LinkedIn naturally rotates auth/routing cookies
        if (
          cookie.name === 'li_at' ||
          cookie.name === 'li_rm' ||
          cookie.name === 'lidc' ||
          cookie.name === 'JSESSIONID' ||
          cookie.name === 'bcookie' ||
          cookie.name === 'bscookie'
        ) {
          if (this.debounceSnapshotTimer) clearTimeout(this.debounceSnapshotTimer);
          this.debounceSnapshotTimer = setTimeout(() => {
            this.persistAndSnapshot().catch(() => {});
          }, 3500);
        }
      }
    });
  }

  private startPersistInterval(): void {
    if (this.persistTimer) clearInterval(this.persistTimer);
    const intervalMs = this.status.intervalMinutes * 60_000;
    this.persistTimer = setInterval(() => {
      if (!this.status.enabled || this.isRefreshing) return;
      this.persistAndSnapshot()
        .then((fresh) => {
          if (isValidLiAt(fresh)) {
            this.status.lastRefreshAt = new Date().toISOString();
            this.status.lastResult = 'ok';
            this.status.message = `بکاپ دوره‌ای DPAPI ذخیره شد (${fresh.length} کوکی فعال)`;
          }
        })
        .catch(() => {});
    }, intervalMs);
  }

  public start(): void {
    this.stop();
    if (!this.status.enabled) return;
    this.attachCookieListener();
    this.startPersistInterval();
    this.scheduleNextOrganicTick();
    this.status.running = true;
  }

  public stop(): void {
    if (this.persistTimer) {
      clearInterval(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.jitterTimer) {
      clearTimeout(this.jitterTimer);
      this.jitterTimer = null;
    }
    if (this.debounceSnapshotTimer) {
      clearTimeout(this.debounceSnapshotTimer);
      this.debounceSnapshotTimer = null;
    }
    if (this.revokeVerifyTimer) {
      clearTimeout(this.revokeVerifyTimer);
      this.revokeVerifyTimer = null;
    }
    this.status.running = false;
  }

  private scheduleNextOrganicTick(): void {
    if (this.jitterTimer) clearTimeout(this.jitterTimer);
    if (!this.status.enabled) return;
    const delay = nextOrganicDelayMs();
    this.jitterTimer = setTimeout(async () => {
      await this.runOrganicTick();
      this.scheduleNextOrganicTick();
    }, delay);
  }

  public setEnabled(enabled: boolean): SessionKeepAliveStatus {
    dbRepo.setSetting('keepAliveEnabled', enabled ? 'true' : 'false');
    this.status.enabled = enabled;
    if (enabled) {
      this.start();
      this.status.message = `نگهبان هوشمند نشست فعال شد (چرخه تصادفی ~${this.status.intervalMinutes} دقیقه)`;
    } else {
      this.stop();
      this.status.message = 'سرویس حفظ نشست متوقف شد';
    }
    return this.getStatus();
  }

  public getStatus(): SessionKeepAliveStatus {
    return { ...this.status };
  }

  private async restoreSnapshotIfNeeded(): Promise<boolean> {
    if (
      dbRepo.getSetting('manualLogout', 'false') === 'true' ||
      dbRepo.getSetting('serverRevoked', 'false') === 'true'
    ) {
      return false;
    }

    const ses = session.fromPartition(LINKEDIN_PARTITION);
    const existing = await getAllLinkedInCookies(ses);
    if (isValidLiAt(existing)) return false;

    const snapshot =
      secureStore.getSecret('linkedin_cookies_auto_snapshot') ||
      secureStore.getSecret('linkedin_cookies_last_good');
    if (!snapshot) return false;

    this.isPersistingCookies = true;
    try {
      const cookies = JSON.parse(snapshot) as Electron.Cookie[];
      if (!isValidLiAt(cookies)) return false;

      const nowSec = Math.floor(Date.now() / 1000);
      const oneYearFromNow = nowSec + 365 * 24 * 60 * 60;

      for (const c of cookies) {
        if (!c.name || !c.domain) continue;
        const host = c.domain.startsWith('.') ? c.domain.slice(1) : c.domain;
        const sameSite = c.name === 'li_at' ? 'no_restriction' : c.sameSite || 'unspecified';
        const isSecure = Boolean(
          c.secure ||
            sameSite === 'no_restriction' ||
            c.name === 'li_at' ||
            c.name.startsWith('__Secure-') ||
            c.name.startsWith('__Host-')
        );
        const details: Electron.CookiesSetDetails = {
          url: `${isSecure ? 'https' : 'http'}://${host}${c.path || '/'}`,
          name: c.name,
          value: c.value,
          path: c.path || '/',
          secure: isSecure,
          httpOnly: Boolean(c.httpOnly || c.name === 'li_at'),
          sameSite,
          expirationDate:
            c.expirationDate && c.expirationDate > nowSec + 60
              ? c.expirationDate
              : oneYearFromNow,
        };
        if (!c.name.startsWith('__Host-') && !c.hostOnly) {
          details.domain = c.domain;
        }
        await ses.cookies.set(details).catch(() => {});
      }
      await ses.cookies.flushStore();
      return true;
    } catch {
      return false;
    } finally {
      this.isPersistingCookies = false;
    }
  }

  /**
   * Promotes session-only auth cookies to persistent cookies, flushes Chromium's
   * cookie store to disk, and saves dual encrypted Windows DPAPI backups.
   * Preserves LinkedIn's natural 24h expiration on `lidc`.
   */
  private async persistAndSnapshot(): Promise<Electron.Cookie[]> {
    const ses = session.fromPartition(LINKEDIN_PARTITION);
    const all = await getAllLinkedInCookies(ses);
    if (!isValidLiAt(all)) return all;

    const nowSec = Math.floor(Date.now() / 1000);
    const oneYearFromNow = nowSec + 365 * 24 * 60 * 60;
    const thirtyDaysFromNow = nowSec + 30 * 24 * 60 * 60;

    this.isPersistingCookies = true;
    try {
      for (const c of all) {
        const shouldPromoteYear = ONE_YEAR_PROMOTE_COOKIES.has(c.name);
        const shouldPromoteMonth = THIRTY_DAY_PROMOTE_COOKIES.has(c.name);
        if ((shouldPromoteYear || shouldPromoteMonth) && (c.session || !c.expirationDate) && c.domain) {
          const host = c.domain.startsWith('.') ? c.domain.slice(1) : c.domain;
          const sameSite = c.name === 'li_at' ? 'no_restriction' : c.sameSite || 'unspecified';
          const isSecure = Boolean(
            c.secure ||
              sameSite === 'no_restriction' ||
              c.name === 'li_at' ||
              c.name.startsWith('__Secure-') ||
              c.name.startsWith('__Host-')
          );
          const details: Electron.CookiesSetDetails = {
            url: `${isSecure ? 'https' : 'http'}://${host}${c.path || '/'}`,
            name: c.name,
            value: c.value,
            path: c.path || '/',
            secure: isSecure,
            httpOnly: Boolean(c.httpOnly || c.name === 'li_at'),
            sameSite,
            expirationDate: shouldPromoteYear ? oneYearFromNow : thirtyDaysFromNow,
          };
          if (!c.name.startsWith('__Host-') && !c.hostOnly) details.domain = c.domain;
          await ses.cookies.set(details).catch(() => {});
        }
      }
      await ses.cookies.flushStore();
    } finally {
      this.isPersistingCookies = false;
    }

    const fresh = await getAllLinkedInCookies(ses);
    if (isValidLiAt(fresh)) {
      try {
        const serialized = JSON.stringify(fresh);
        secureStore.setSecret('linkedin_cookies_auto_snapshot', serialized);
        secureStore.setSecret('linkedin_cookies_last_good', serialized);
      } catch {
        // non-fatal
      }
    }
    return fresh;
  }

  private async runOrganicTick(): Promise<void> {
    if (this.isRefreshing || !this.status.enabled) return;
    this.isRefreshing = true;

    try {
      const ses = session.fromPartition(LINKEDIN_PARTITION);
      const cookies = await getAllLinkedInCookies(ses);
      if (!isValidLiAt(cookies)) {
        this.status.lastRefreshAt = new Date().toISOString();
        this.status.lastResult = 'needs_login';
        return;
      }

      await this.persistAndSnapshot();

      const manualLogout = dbRepo.getSetting('manualLogout', 'false') === 'true';
      const serverRevoked = dbRepo.getSetting('serverRevoked', 'false') === 'true';
      const idleMs = Date.now() - this.browser.getLastNavigationAt();
      const nowSec = Math.floor(Date.now() / 1000);
      const lidc = cookies.find((c) => c.name === 'lidc');
      const lidcExpiringSoon = !lidc?.expirationDate || lidc.expirationDate - nowSec < 8 * 3600;

      // Only perform a normal browser feed navigation when completely safe & idle
      const safeToNavigate =
        !manualLogout &&
        !serverRevoked &&
        !this.isScanBusy() &&
        !this.browser.isVisible() &&
        idleMs >= IDLE_BEFORE_ORGANIC_REFRESH_MS &&
        (lidcExpiringSoon || idleMs >= 45 * 60_000);

      if (safeToNavigate) {
        await this.browser.navigate(LINKEDIN_FEED_URL);
        this.status.refreshCount += 1;
        this.status.message = `تازه‌سازی طبیعی نشست انجام شد (${cookies.length} کوکی فعال)`;
      } else {
        this.status.message = `بکاپ دوگانه DPAPI به‌روز شد (${cookies.length} کوکی فعال)`;
      }

      this.status.lastRefreshAt = new Date().toISOString();
      this.status.lastResult = 'ok';
    } catch (err) {
      this.status.lastRefreshAt = new Date().toISOString();
      this.status.lastResult = 'error';
      this.status.message = err instanceof Error ? err.message : String(err);
    } finally {
      this.isRefreshing = false;
    }
  }

  public async refreshNow(): Promise<SessionKeepAliveStatus> {
    if (this.isRefreshing) return this.getStatus();
    this.isRefreshing = true;

    try {
      const ses = session.fromPartition(LINKEDIN_PARTITION);
      let cookies = await getAllLinkedInCookies(ses);

      if (!isValidLiAt(cookies)) {
        const restored = await this.restoreSnapshotIfNeeded();
        if (restored) {
          cookies = await getAllLinkedInCookies(ses);
        }
      }

      if (!isValidLiAt(cookies)) {
        this.status.lastRefreshAt = new Date().toISOString();
        this.status.lastResult = 'needs_login';
        this.status.message =
          dbRepo.getSetting('serverRevoked', 'false') === 'true'
            ? 'نشست توسط لینکدین باطل شده؛ لطفاً یک‌بار مستقیم وارد شوید.'
            : 'منتظر ورود مستقیم در مرورگر داخلی یا ایمپورت کوکی li_at';
        return this.getStatus();
      }

      const fresh = await this.persistAndSnapshot();

      // Enforce 60s cooldown on manual navigation so rapid clicks never spam LinkedIn
      const canReloadFeed =
        !this.isScanBusy() &&
        Date.now() - this.lastManualNavAt >= MANUAL_REFRESH_COOLDOWN_MS &&
        Date.now() - this.browser.getLastNavigationAt() >= MANUAL_REFRESH_COOLDOWN_MS;

      if (canReloadFeed) {
        this.lastManualNavAt = Date.now();
        await this.browser.navigate(LINKEDIN_FEED_URL);
        this.status.refreshCount += 1;
        this.status.message = `نشست به‌صورت طبیعی تازه و ذخیره شد (${fresh.length} کوکی فعال)`;
      } else {
        this.status.message = `بکاپ دوگانه DPAPI تأیید و ذخیره شد (${fresh.length} کوکی فعال)`;
      }

      this.status.lastRefreshAt = new Date().toISOString();
      this.status.lastResult = 'ok';
      return this.getStatus();
    } catch (err) {
      this.status.lastRefreshAt = new Date().toISOString();
      this.status.lastResult = 'error';
      this.status.message = err instanceof Error ? err.message : String(err);
      return this.getStatus();
    } finally {
      this.isRefreshing = false;
    }
  }
}
