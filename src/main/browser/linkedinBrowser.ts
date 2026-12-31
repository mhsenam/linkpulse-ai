import { BrowserWindow, WebContentsView, session } from 'electron';
import { dbRepo } from '../db/repository';
import { secureStore } from '../security/secureStore';
import type { LinkedInBounds, LinkedInSessionStatus } from '@shared/types';
import { IPC } from '@shared/channels';

export const LINKEDIN_PARTITION = 'persist:linkedin-session';
export const LINKEDIN_ME_URL = 'https://www.linkedin.com/in/me/';
export const LINKEDIN_FEED_URL = 'https://www.linkedin.com/feed/';
export const LINKEDIN_LOGIN_URL = 'https://www.linkedin.com/login';

export class LinkedInBrowserManager {
  private mainWindow: BrowserWindow;
  private view: WebContentsView | null = null;
  private visible = false;
  private lastNavigationAt = 0;
  private lastBounds: LinkedInBounds = { x: 260, y: 100, width: 1000, height: 700 };

  constructor(mainWindow: BrowserWindow) {
    this.mainWindow = mainWindow;
    this.createView();
  }

  private createView(): void {
    const ses = session.fromPartition(LINKEDIN_PARTITION);

    // Keep Chromium's native User-Agent / Sec-CH-UA / navigator.userAgentData / TLS
    // fingerprint 100% consistent! Only app.userAgentFallback strips "Electron/..."
    // and "linkpulse-ai/..." tokens in src/main/index.ts.
    // Do NOT override Sec-CH-UA via webRequest or inject Object.defineProperty on
    // navigator.webdriver — AutomationControlled flag already disables it natively.
    this.view = new WebContentsView({
      webPreferences: {
        session: ses,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
      },
    });

    const wc = this.view.webContents;

    // Keep LinkedIn navigation inside the embedded browser view
    wc.setWindowOpenHandler(({ url }) => {
      if (url.includes('linkedin.com') || url.includes('licdn.com')) {
        wc.loadURL(url).catch(() => {});
        return { action: 'deny' };
      }
      return { action: 'allow' };
    });

    const emitUrl = (url: string) => {
      this.lastNavigationAt = Date.now();
      if (!this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send(IPC.LINKEDIN_URL_CHANGED, url);
      }
    };

    wc.on('did-navigate', (_e, url) => emitUrl(url));
    wc.on('did-navigate-in-page', (_e, url) => emitUrl(url));
  }

  /**
   * Called strictly AFTER SessionKeepAliveWorker.initAndRestore() finishes restoring
   * encrypted DPAPI cookies into `persist:linkedin-session`, avoiding any logged-out
   * startup request race.
   */
  public async loadInitialPage(hasRestoredAuth: boolean): Promise<void> {
    const wc = this.getWebContents();
    if (!wc) return;
    const targetUrl = hasRestoredAuth ? LINKEDIN_FEED_URL : LINKEDIN_LOGIN_URL;
    this.lastNavigationAt = Date.now();
    await wc.loadURL(targetUrl).catch(() => {});
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public getLastNavigationAt(): number {
    return this.lastNavigationAt;
  }

  public getWebContents() {
    return this.view?.webContents ?? null;
  }

  public getSession() {
    return session.fromPartition(LINKEDIN_PARTITION);
  }

  public setVisible(show: boolean): void {
    if (!this.view || this.mainWindow.isDestroyed()) return;
    if (show && !this.visible) {
      this.mainWindow.contentView.addChildView(this.view);
      this.view.setBounds(this.lastBounds);
      this.visible = true;
    } else if (!show && this.visible) {
      this.mainWindow.contentView.removeChildView(this.view);
      this.visible = false;
    }
  }

  public setBounds(bounds: LinkedInBounds): void {
    this.lastBounds = {
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.max(100, Math.round(bounds.width)),
      height: Math.max(100, Math.round(bounds.height)),
    };
    if (this.view && this.visible) {
      this.view.setBounds(this.lastBounds);
    }
  }

  public async navigate(url: string): Promise<void> {
    const wc = this.getWebContents();
    if (!wc) return;
    const normalized = url.startsWith('http') ? url : `https://${url}`;
    this.lastNavigationAt = Date.now();
    await wc.loadURL(normalized).catch(() => {});
  }

  public goBack(): void {
    const wc = this.getWebContents();
    if (wc?.navigationHistory.canGoBack()) {
      wc.navigationHistory.goBack();
    }
  }

  public goForward(): void {
    const wc = this.getWebContents();
    if (wc?.navigationHistory.canGoForward()) {
      wc.navigationHistory.goForward();
    }
  }

  public reload(): void {
    this.lastNavigationAt = Date.now();
    this.getWebContents()?.reload();
  }

  public async getSessionStatus(): Promise<LinkedInSessionStatus> {
    const ses = this.getSession();
    const wc = this.getWebContents();
    const currentUrl = wc?.getURL() || LINKEDIN_LOGIN_URL;

    const allCookies = await ses.cookies.get({});
    const cookies = allCookies.filter(
      (c) => c.domain && c.domain.toLowerCase().includes('linkedin.com')
    );

    const liAtCookie = cookies.find(
      (c) =>
        c.name === 'li_at' &&
        c.value &&
        c.value.length > 15 &&
        c.value.toLowerCase() !== 'delete me'
    );
    const hasLiAt = Boolean(liAtCookie);
    const hasLiRm = cookies.some((c) => c.name === 'li_rm' && Boolean(c.value));
    const hasBscookie = cookies.some((c) => c.name === 'bscookie' && Boolean(c.value));
    const hasLidc = cookies.some((c) => c.name === 'lidc' && Boolean(c.value));
    const liAtExpiresAt =
      liAtCookie?.expirationDate && Number.isFinite(liAtCookie.expirationDate)
        ? new Date(liAtCookie.expirationDate * 1000).toISOString()
        : null;

    const onLoginOrAuthwall =
      /linkedin\.com\/(login|uas\/login|authwall|checkpoint\/lg\/login|signup)/i.test(currentUrl);

    if (hasLiAt) {
      dbRepo.setSetting('manualLogout', 'false');
      dbRepo.setSetting('serverRevoked', 'false');
      if (!secureStore.hasSecret('linkedin_cookies_auto_snapshot')) {
        try {
          const serialized = JSON.stringify(cookies);
          secureStore.setSecret('linkedin_cookies_auto_snapshot', serialized);
          secureStore.setSecret('linkedin_cookies_last_good', serialized);
        } catch {
          // non-fatal
        }
      }
      if (onLoginOrAuthwall && wc && !wc.isLoading()) {
        this.lastNavigationAt = Date.now();
        wc.loadURL(LINKEDIN_FEED_URL).catch(() => {});
      }
    }

    const authenticated = hasLiAt;

    let profileName: string | undefined;
    let profileHandle: string | undefined;
    let headline: string | undefined;

    const handleMatch = currentUrl.match(/linkedin\.com\/in\/([^/?#]+)/i);
    if (handleMatch && handleMatch[1].toLowerCase() !== 'me') {
      profileHandle = decodeURIComponent(handleMatch[1]);
    }

    if (wc && authenticated && currentUrl.includes('linkedin.com') && !onLoginOrAuthwall) {
      try {
        const info = (await Promise.race([
          wc.executeJavaScript(`
            (() => {
              const nameEl = document.querySelector(
                'h1.text-heading-xlarge, main h1, .pv-text-details__left-panel h1, .feed-identity-module__actor-meta a, .t-16.t-black.t-bold'
              );
              const headlineEl = document.querySelector(
                '.text-body-medium.break-words, main .text-body-medium, .feed-identity-module__actor-meta p'
              );
              const navMeLink = document.querySelector('a[href*="/in/"]:not([href*="/in/me"])');
              const navPhoto = document.querySelector('.global-nav__me-photo, .feed-identity-module__member-photo');
              let handle = '';
              const locMatch = location.pathname.match(/\\/in\\/([^/?#]+)/i);
              if (locMatch && locMatch[1].toLowerCase() !== 'me') handle = locMatch[1];
              else if (navMeLink) {
                const m = navMeLink.getAttribute('href')?.match(/\\/in\\/([^/?#]+)/i);
                if (m && m[1].toLowerCase() !== 'me') handle = m[1];
              }
              const altName = navPhoto?.getAttribute?.('alt') || '';
              return {
                name: (nameEl?.textContent || altName || '').trim(),
                headline: (headlineEl?.textContent || '').trim(),
                handle
              };
            })()
          `),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
        ])) as { name?: string; headline?: string; handle?: string } | null;

        if (info?.name) profileName = info.name;
        if (info?.headline) headline = info.headline;
        if (info?.handle && !profileHandle) profileHandle = decodeURIComponent(info.handle);
      } catch {
        // Ignore transient navigation errors
      }
    }

    return {
      authenticated,
      statusLabel: authenticated ? 'authenticated' : 'expired',
      currentUrl,
      profileHandle,
      profileName,
      headline,
      cookieCount: cookies.length,
      hasLiAt,
      hasLiRm,
      hasBscookie,
      hasLidc,
      liAtExpiresAt,
      checkedAt: new Date().toISOString(),
    };
  }

  public destroy(): void {
    if (this.view && !this.mainWindow.isDestroyed() && this.visible) {
      this.mainWindow.contentView.removeChildView(this.view);
    }
    this.view = null;
  }
}
