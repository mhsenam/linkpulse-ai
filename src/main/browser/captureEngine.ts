import { BrowserWindow, nativeImage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { LinkedInBrowserManager, LINKEDIN_ME_URL } from './linkedinBrowser';
import { getCapturesDir } from '../db/index';
import { dbRepo } from '../db/repository';
import { IPC } from '@shared/channels';
import type {
  CaptureRunRecord,
  CapturedScreenshotRecord,
  ExtractedDomPayload,
  ExtractedExperienceItem,
  ExtractedPostItem,
  ScanProgressEvent,
  ScanSpeedMode,
  SectionType,
} from '@shared/types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelayRange(speed: ScanSpeedMode): [number, number] {
  if (speed === 'fast') return [1700, 2600];
  if (speed === 'stealth') return [3800, 6200];
  return [2500, 4300];
}

function randomBetween(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min));
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

interface ScanStep {
  sectionType: SectionType;
  label: string;
  buildUrl: (baseProfileUrl: string) => string;
  scrollBeforeCapture?: boolean;
  expandSeeMore?: boolean;
  cropHeroAssets?: boolean;
  scrollPosts?: boolean;
}

const AUTO_SCAN_STEPS: ScanStep[] = [
  {
    sectionType: 'top_fold',
    label: 'نمای بالا (عکس پروفایل، بنر، هدلاین و اطلاعات پایه)',
    buildUrl: (base) => base,
    cropHeroAssets: true,
  },
  {
    sectionType: 'about_featured',
    label: 'بخش About و Featured',
    buildUrl: (base) => base,
    scrollBeforeCapture: true,
    expandSeeMore: true,
  },
  {
    sectionType: 'experience',
    label: 'سوابق شغلی (Experience & Logos)',
    buildUrl: (base) => `${base}details/experience/`,
    expandSeeMore: true,
  },
  {
    sectionType: 'education',
    label: 'تحصیلات (Education)',
    buildUrl: (base) => `${base}details/education/`,
  },
  {
    sectionType: 'certifications',
    label: 'مدارک و گواهینامه‌ها (Licenses & Certifications)',
    buildUrl: (base) => `${base}details/certifications/`,
  },
  {
    sectionType: 'skills',
    label: 'مهارت‌ها (Skills)',
    buildUrl: (base) => `${base}details/skills/`,
  },
  {
    sectionType: 'recommendations',
    label: 'توصیه‌نامه‌ها (Recommendations)',
    buildUrl: (base) => `${base}details/recommendations/`,
  },
  {
    sectionType: 'recent_activity',
    label: 'پست‌ها و فعالیت‌های اخیر (Recent Activity)',
    buildUrl: (base) => `${base}recent-activity/all/`,
    scrollPosts: true,
  },
  {
    sectionType: 'analytics',
    label: 'آمار پروفایل (Profile Analytics Dashboard)',
    buildUrl: () => 'https://www.linkedin.com/dashboard/',
  },
];

export class CaptureEngine {
  private browser: LinkedInBrowserManager;
  private mainWindow: BrowserWindow;
  private cancelRequested = false;
  private isScanning = false;

  constructor(browser: LinkedInBrowserManager, mainWindow: BrowserWindow) {
    this.browser = browser;
    this.mainWindow = mainWindow;
  }

  private emitProgress(event: ScanProgressEvent): void {
    if (!this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(IPC.CAPTURE_PROGRESS, event);
    }
  }

  public cancelScan(): void {
    this.cancelRequested = true;
  }

  public isBusy(): boolean {
    return this.isScanning;
  }

  private async safeLoadUrl(url: string): Promise<void> {
    const wc = this.browser.getWebContents();
    if (!wc) return;
    // Strict 15s load timeout prevents Auto-Scan from ever hanging on redirects
    await withTimeout(wc.loadURL(url), 15_000, undefined);
  }

  private async safeEval<T>(script: string, fallback: T, timeoutMs = 8000): Promise<T> {
    const wc = this.browser.getWebContents();
    if (!wc) return fallback;
    return withTimeout(wc.executeJavaScript(script) as Promise<T>, timeoutMs, fallback);
  }

  private async waitForSettle(speed: ScanSpeedMode): Promise<void> {
    const start = Date.now();
    while (Date.now() - start < 9000) {
      if (this.cancelRequested) return;
      const ready = await this.safeEval<boolean>(
        `document.readyState === 'complete' && !document.querySelector('.artdeco-loader, .scaffold-skeleton-loader')`,
        true,
        3000
      );
      if (ready) break;
      await sleep(400);
    }
    const [minD, maxD] = randomDelayRange(speed);
    const delay = randomBetween(minD, maxD);
    const step = 250;
    let waited = 0;
    while (waited < delay && !this.cancelRequested) {
      await sleep(Math.min(step, delay - waited));
      waited += step;
    }
  }

  private async resolveBaseProfileUrl(): Promise<{ baseUrl: string; handle: string }> {
    const wc = this.browser.getWebContents();
    if (!wc) return { baseUrl: LINKEDIN_ME_URL, handle: 'me' };

    const cur = wc.getURL();
    if (!/linkedin\.com\/in\/[^/?#]+/i.test(cur) || cur.includes('/in/me')) {
      await this.safeLoadUrl(LINKEDIN_ME_URL);
      await this.waitForSettle('fast');
    }

    const finalUrl = wc.getURL();
    const match = finalUrl.match(/(https?:\/\/(?:www\.)?linkedin\.com\/in\/([^/?#]+))/i);
    if (match) {
      const handle = decodeURIComponent(match[2]);
      return { baseUrl: `https://www.linkedin.com/in/${handle}/`, handle };
    }

    // Try finding /in/<handle>/ from DOM
    const domHandle = await this.safeEval<string>(
      `(() => {
        const links = Array.from(document.querySelectorAll('a[href*="/in/"]'));
        for (const a of links) {
          const m = (a.getAttribute('href') || '').match(/\\/in\\/([^/?#]+)/i);
          if (m && m[1].toLowerCase() !== 'me') return m[1];
        }
        return '';
      })()`,
      '',
      4000
    );

    if (domHandle) {
      return { baseUrl: `https://www.linkedin.com/in/${domHandle}/`, handle: domHandle };
    }
    return { baseUrl: LINKEDIN_ME_URL, handle: 'me' };
  }

  private async cropHeroThumbnails(captureDir: string): Promise<{
    avatarPath: string | null;
    bannerPath: string | null;
  }> {
    const wc = this.browser.getWebContents();
    if (!wc) return { avatarPath: null, bannerPath: null };

    let avatarPath: string | null = null;
    let bannerPath: string | null = null;

    // 3-Tier detection works on BOTH 2026 LinkedIn SDUI and legacy DOM classes:
    // 1. Matches LinkedIn CDN URLs (profile-displayphoto / profile-displaybackgroundimage)
    // 2. Falls back to legacy CSS selectors
    // 3. Falls back to hero geometry (square avatar & wide banner in top 550px of <main>)
    const detected = await this.safeEval<{
      avatarUrl: string | null;
      bannerUrl: string | null;
      avatarRect: { x: number; y: number; width: number; height: number } | null;
      bannerRect: { x: number; y: number; width: number; height: number } | null;
    }>(
      `(() => {
        const toRect = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          if (r.width < 30 || r.height < 30 || r.bottom < 0 || r.top > window.innerHeight) return null;
          return {
            x: Math.max(0, Math.round(r.left)),
            y: Math.max(0, Math.round(r.top)),
            width: Math.max(40, Math.round(Math.min(r.width, window.innerWidth - r.left))),
            height: Math.max(40, Math.round(Math.min(r.height, window.innerHeight - r.top))),
          };
        };

        const mainRoot = document.querySelector('main') || document.body;
        const imgs = Array.from(mainRoot.querySelectorAll('img')).filter((img) => {
          const r = img.getBoundingClientRect();
          return r.width >= 40 && r.height >= 40 && r.top >= -20 && r.top <= 620;
        });

        // 1. Profile Photo detection
        let avatarEl =
          imgs.find((img) => /profile-displayphoto/i.test(img.currentSrc || img.src || '')) ||
          document.querySelector(
            'img.pv-top-card-profile-picture__image--show, .pv-top-card-profile-picture__image, button.pv-top-card-profile-picture img, .pv-top-card__photo-wrapper img'
          ) ||
          imgs.find((img) => {
            const r = img.getBoundingClientRect();
            return r.width >= 85 && r.width <= 260 && Math.abs(r.width - r.height) <= 28;
          }) ||
          null;

        // 2. Banner / Cover Image detection
        let bannerEl =
          imgs.find((img) => /profile-displaybackgroundimage/i.test(img.currentSrc || img.src || '')) ||
          document.querySelector(
            'img.profile-background-image__image, .profile-background-image img, .pv-top-card-background-image img'
          ) ||
          imgs.find((img) => {
            const r = img.getBoundingClientRect();
            return r.width >= 380 && r.height >= 75 && r.width / Math.max(1, r.height) >= 2.2;
          }) ||
          null;

        let bannerUrl = bannerEl ? (bannerEl.currentSrc || bannerEl.src || null) : null;
        if (!bannerUrl) {
          // Check CSS background-image on top card hero elements
          const bgEls = Array.from(mainRoot.querySelectorAll('div, section')).slice(0, 60);
          for (const el of bgEls) {
            const r = el.getBoundingClientRect();
            if (r.width >= 380 && r.height >= 75 && r.top <= 420 && r.width / Math.max(1, r.height) >= 2.2) {
              const bg = getComputedStyle(el).backgroundImage || '';
              const m = bg.match(/url\\(["']?(https?:\\/\\/[^"')]+)["']?\\)/i);
              if (m?.[1] && !m[1].includes('data:image')) {
                bannerUrl = m[1];
                if (!bannerEl) bannerEl = el;
                break;
              }
            }
          }
        }

        const avatarUrl = avatarEl ? (avatarEl.currentSrc || avatarEl.src || null) : null;
        return {
          avatarUrl: avatarUrl && avatarUrl.startsWith('http') ? avatarUrl : null,
          bannerUrl: bannerUrl && bannerUrl.startsWith('http') ? bannerUrl : null,
          avatarRect: toRect(avatarEl),
          bannerRect: toRect(bannerEl),
        };
      })()`,
      { avatarUrl: null, bannerUrl: null, avatarRect: null, bannerRect: null },
      6000
    );

    const ses = this.browser.getSession();

    const saveImageFromUrlOrRect = async (
      imgUrl: string | null,
      rect: { x: number; y: number; width: number; height: number } | null,
      outPath: string
    ): Promise<string | null> => {
      if (imgUrl) {
        try {
          const resp = await withTimeout(ses.fetch(imgUrl, { credentials: 'include' }), 7000, null);
          if (resp && resp.ok) {
            const arrBuf = await resp.arrayBuffer();
            const buf = Buffer.from(arrBuf);
            const nImg = nativeImage.createFromBuffer(buf);
            if (!nImg.isEmpty()) {
              fs.writeFileSync(outPath, nImg.toPNG());
              return outPath;
            }
          }
        } catch {
          // Fall back to viewport rect crop
        }
      }
      if (rect) {
        try {
          const img = await withTimeout(wc.capturePage(rect), 5000, null);
          if (img && !img.isEmpty()) {
            fs.writeFileSync(outPath, img.toPNG());
            return outPath;
          }
        } catch {
          // non-fatal
        }
      }
      return null;
    };

    avatarPath = await saveImageFromUrlOrRect(
      detected.avatarUrl,
      detected.avatarRect,
      path.join(captureDir, 'crop_avatar.png')
    );
    bannerPath = await saveImageFromUrlOrRect(
      detected.bannerUrl,
      detected.bannerRect,
      path.join(captureDir, 'crop_banner.png')
    );

    return { avatarPath, bannerPath };
  }

  /**
   * Smoothly scrolls the page from top to bottom so lazy-loaded LinkedIn items
   * (experiences, skills, posts, images) render completely, expanding "see more"
   * controls along the way, then returns smoothly to top for a clean full-page capture.
   */
  private async scrollFullPageAndExpand(maxSteps = 10, expandSeeMore = true): Promise<void> {
    await this.safeEval<void>(`window.scrollTo({ top: 0, behavior: 'instant' })`, undefined, 2500);
    await sleep(300);

    for (let step = 0; step < maxSteps; step++) {
      if (this.cancelRequested) break;

      if (expandSeeMore) {
        await this.safeEval<void>(
          `(() => {
            const btns = Array.from(document.querySelectorAll('button.inline-show-more-text__button, button[aria-expanded="false"]'));
            btns.slice(0, 8).forEach((b) => {
              const t = (b.textContent || '').toLowerCase();
              if (t.includes('see more') || t.includes('…more') || t.includes('بیشتر')) {
                try { b.click(); } catch {}
              }
            });
          })()`,
          undefined,
          3000
        );
      }

      const scrollState = await this.safeEval<{ atBottom: boolean; stepPx: number }>(
        `(() => {
          const vh = window.innerHeight || 800;
          const total = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
          const cur = window.scrollY;
          if (cur + vh >= total - 30) return { atBottom: true, stepPx: 0 };
          const delta = Math.round(vh * 0.78);
          window.scrollBy({ top: delta, behavior: 'smooth' });
          return { atBottom: false, stepPx: delta };
        })()`,
        { atBottom: true, stepPx: 0 },
        3000
      );

      if (scrollState.atBottom) break;
      await sleep(randomBetween(650, 1100));
    }

    // Scroll back to top so sticky/fixed LinkedIn header renders once at top of full-page PNG
    await this.safeEval<void>(`window.scrollTo({ top: 0, behavior: 'instant' })`, undefined, 2500);
    await sleep(450);
  }

  /**
   * Captures either the full scrollable page height via Chromium DevTools Protocol
   * (`Page.captureScreenshot` with `captureBeyondViewport: true`) or the visible viewport.
   */
  private async capturePagePng(fullPage: boolean): Promise<Buffer | null> {
    const wc = this.browser.getWebContents();
    if (!wc) return null;

    if (fullPage) {
      const dims = await this.safeEval<{ width: number; height: number }>(
        `(() => ({
          width: Math.max(800, Math.min(2000, document.documentElement.clientWidth || window.innerWidth || 1280)),
          height: Math.max(600, Math.min(12000, Math.max(document.body.scrollHeight, document.documentElement.scrollHeight)))
        }))()`,
        { width: 1280, height: 1800 },
        3500
      );

      let attachedHere = false;
      try {
        if (!wc.debugger.isAttached()) {
          wc.debugger.attach('1.3');
          attachedHere = true;
        }
        const res = (await withTimeout(
          wc.debugger.sendCommand('Page.captureScreenshot', {
            format: 'png',
            fromSurface: true,
            captureBeyondViewport: true,
            clip: {
              x: 0,
              y: 0,
              width: dims.width,
              height: dims.height,
              scale: 1,
            },
          }),
          14_000,
          null
        )) as { data?: string } | null;

        if (res?.data) {
          return Buffer.from(res.data, 'base64');
        }
      } catch {
        // Fall back to viewport capturePage below
      } finally {
        if (attachedHere && wc.debugger.isAttached()) {
          try {
            wc.debugger.detach();
          } catch {
            // ignore
          }
        }
      }
    }

    const nativeImg = await withTimeout(wc.capturePage(), 7000, null);
    if (nativeImg && !nativeImg.isEmpty()) {
      return nativeImg.toPNG();
    }
    return null;
  }

  private async extractSectionDom(sectionType: SectionType): Promise<{
    textExcerpt: string;
    patch: Partial<ExtractedDomPayload>;
  }> {
    const raw = await this.safeEval<{
      textExcerpt: string;
      patch: Partial<ExtractedDomPayload>;
    }>(
      `(() => {
        const sectionType = ${JSON.stringify(sectionType)};
        const main = document.querySelector('main') || document.body;
        const cleanText = (main?.innerText || '')
          .replace(/\\n{3,}/g, '\\n\\n')
          .trim()
          .slice(0, 7500);

        const patch = {};

        if (sectionType === 'top_fold') {
          const nameEl = document.querySelector('h1.text-heading-xlarge, main h1');
          const headlineEl = document.querySelector('.text-body-medium.break-words, main .text-body-medium');
          const locEl = document.querySelector('.pv-text-details__left-panel .text-body-small.inline.t-black--light');
          const connText = Array.from(document.querySelectorAll('main span, main a'))
            .map((e) => (e.textContent || '').trim())
            .filter((t) => /\\d[\\d,+]*\\s*(connections|followers|ارتباط|دنبال)/i.test(t))
            .slice(0, 3)
            .join(' • ');
          const badges = Array.from(document.querySelectorAll('main .pv-open-to-carousel-card h3, main .pvs-entity__caption-wrapper'))
            .map((e) => (e.textContent || '').trim())
            .filter(Boolean)
            .slice(0, 4);

          patch.fullName = (nameEl?.textContent || '').trim();
          patch.headline = (headlineEl?.textContent || '').trim();
          patch.location = (locEl?.textContent || '').trim();
          patch.connectionsText = connText;
          patch.badges = badges;
        }

        if (sectionType === 'about_featured') {
          const aboutSec = Array.from(document.querySelectorAll('section')).find((s) =>
            /\\bAbout\\b|درباره/i.test((s.querySelector('h2')?.textContent || ''))
          );
          if (aboutSec) {
            patch.aboutText = (aboutSec.innerText || '').trim().slice(0, 4000);
          }
          const featSec = Array.from(document.querySelectorAll('section')).find((s) =>
            /\\bFeatured\\b|برگزیده/i.test((s.querySelector('h2')?.textContent || ''))
          );
          if (featSec) {
            const items = Array.from(featSec.querySelectorAll('li, .pvs-featured-card'))
              .map((el) => (el.innerText || '').replace(/\\s+/g, ' ').trim())
              .filter((t) => t.length > 5)
              .slice(0, 8);
            patch.featuredItems = items;
          }
        }

        if (sectionType === 'experience') {
          const exps = [];
          const listItems = document.querySelectorAll('main li.pvs-list__paged-list-item, main ul > li.artdeco-list__item');
          listItems.forEach((li) => {
            const text = (li.innerText || '').replace(/\\n{2,}/g, '\\n').trim();
            if (!text || text.length < 10) return;
            const lines = text.split('\\n').map((l) => l.trim()).filter(Boolean);
            const logoImg = li.querySelector('img[src*="company-logo"], img.EntityPhoto-square-3, img.ivm-view-attr__img--centered');
            const companyLink = li.querySelector('a[href*="/company/"]');
            const hasRealLogo = Boolean(
              logoImg &&
              logoImg.getAttribute('src') &&
              !String(logoImg.getAttribute('src')).includes('data:image/gif') &&
              !String(logoImg.getAttribute('src')).includes('ghost')
            );
            const dateLine = lines.find((l) => /(19|20)\\d{2}|Present|فعلی|mos|yrs|ماه|سال/i.test(l)) || '';
            const roleTitle = lines[0] || '';
            const companyRaw = lines[1] || '';
            const companyName = companyRaw.split('·')[0].trim();
            exps.push({
              companyName: companyName || 'Unknown Company',
              companyUrl: companyLink?.getAttribute('href') || undefined,
              roleTitle: roleTitle.slice(0, 120),
              dateRange: dateLine.slice(0, 80),
              location: '',
              description: lines.slice(2).join(' | ').slice(0, 900),
              hasCompanyLogo: hasRealLogo,
            });
          });
          patch.experiences = exps.slice(0, 18);
        }

        if (sectionType === 'education') {
          patch.educations = Array.from(document.querySelectorAll('main li.pvs-list__paged-list-item'))
            .map((li) => (li.innerText || '').replace(/\\s+/g, ' ').trim())
            .filter(Boolean)
            .slice(0, 10);
        }

        if (sectionType === 'certifications') {
          patch.certifications = Array.from(document.querySelectorAll('main li.pvs-list__paged-list-item'))
            .map((li) => (li.innerText || '').replace(/\\s+/g, ' ').trim())
            .filter(Boolean)
            .slice(0, 12);
        }

        if (sectionType === 'skills') {
          patch.skills = Array.from(document.querySelectorAll('main li.pvs-list__paged-list-item .mr1 span[aria-hidden="true"], main li.pvs-list__paged-list-item .t-bold span[aria-hidden="true"]'))
            .map((el) => (el.textContent || '').trim())
            .filter((t, i, arr) => t && arr.indexOf(t) === i)
            .slice(0, 40);
        }

        if (sectionType === 'recommendations') {
          const recs = Array.from(document.querySelectorAll('main li.pvs-list__paged-list-item'))
            .map((li) => (li.innerText || '').replace(/\\s+/g, ' ').trim())
            .filter((t) => t.length > 20);
          patch.recommendationsCount = recs.length;
          patch.recommendationsExcerpts = recs.slice(0, 6);
        }

        if (sectionType === 'recent_activity') {
          const posts = [];
          const cards = document.querySelectorAll('.feed-shared-update-v2, div[data-urn*="activity"]');
          cards.forEach((card) => {
            const bodyEl = card.querySelector('.feed-shared-update-v2__description, .update-components-text');
            const excerpt = (bodyEl?.innerText || card.innerText || '').replace(/\\s+/g, ' ').trim();
            if (!excerpt || excerpt.length < 15) return;
            const reactEl = card.querySelector('.social-details-social-counts__reactions-count');
            const commentBtn = Array.from(card.querySelectorAll('button, span')).find((el) =>
              /\\b\\d[\\d,]*\\s*comment/i.test(el.textContent || '')
            );
            const repostBtn = Array.from(card.querySelectorAll('button, span')).find((el) =>
              /\\b\\d[\\d,]*\\s*repost/i.test(el.textContent || '')
            );
            const timeEl = card.querySelector('.update-components-actor__sub-description, time');
            const hasExtLink = Boolean(card.querySelector('.update-components-article, a[data-tracking-control-name*="external"]'));
            const hasDoc = Boolean(card.querySelector('.update-components-document, iframe[title*="Document"]'));
            const hasVideo = Boolean(card.querySelector('video, .update-components-linkedin-video'));
            const hasImage = Boolean(card.querySelector('.update-components-image img'));
            const parseNum = (s) => {
              const m = String(s || '').replace(/,/g, '').match(/\\d+/);
              return m ? Number(m[0]) : 0;
            };
            let mediaType = 'text';
            if (hasDoc) mediaType = 'carousel_doc';
            else if (hasVideo) mediaType = 'video';
            else if (hasImage) mediaType = 'image';
            posts.push({
              excerpt: excerpt.slice(0, 650),
              reactionsCount: parseNum(reactEl?.textContent),
              commentsCount: parseNum(commentBtn?.textContent),
              repostsCount: parseNum(repostBtn?.textContent),
              publishedHint: (timeEl?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 40),
              hasExternalLink: hasExtLink,
              mediaType,
            });
          });
          patch.posts = posts.slice(0, 10);
        }

        if (sectionType === 'analytics') {
          const text = main?.innerText || '';
          const pv = text.match(/([\\d,.]+[KMB]?)\\s*(?:profile views|بازدید پروفایل)/i);
          const pi = text.match(/([\\d,.]+[KMB]?)\\s*(?:post impressions|نمایش پست)/i);
          const sa = text.match(/([\\d,.]+[KMB]?)\\s*(?:search appearances|جستجو)/i);
          patch.analytics = {
            profileViews: pv ? pv[1] : undefined,
            postImpressions: pi ? pi[1] : undefined,
            searchAppearances: sa ? sa[1] : undefined,
          };
        }

        return { textExcerpt: cleanText, patch };
      })()`,
      { textExcerpt: '', patch: {} },
      8000
    );

    return raw;
  }

  public async startFullAutoScan(): Promise<CaptureRunRecord> {
    if (this.isScanning) {
      throw new Error('یک اسکن در حال اجرا است.');
    }
    const wc = this.browser.getWebContents();
    if (!wc) throw new Error('مرورگر داخلی لینکدین آماده نیست.');

    const sessionStatus = await this.browser.getSessionStatus();
    if (!sessionStatus.authenticated) {
      throw new Error(
        'ابتدا وارد حساب لینکدین شوید یا از بخش Import Cookies کوکی li_at را وارد کنید.'
      );
    }

    this.isScanning = true;
    this.cancelRequested = false;

    const speed = (dbRepo.getSetting('scanSpeed', 'balanced') as ScanSpeedMode) || 'balanced';
    const { baseUrl, handle } = await this.resolveBaseProfileUrl();

    const profile = dbRepo.ensureProfile({
      linkedinHandle: handle,
      fullName: sessionStatus.profileName || handle || 'LinkedIn Member',
      headline: sessionStatus.headline || '',
    });

    const run = dbRepo.createCaptureRun(profile.id, 'auto_scan');
    const captureDir = getCapturesDir(run.id);
    const screenshots: CapturedScreenshotRecord[] = [];
    const aggregatedDom: ExtractedDomPayload = {
      profileHandle: handle,
      fullName: profile.fullName,
      headline: profile.headline,
      experiences: [] as ExtractedExperienceItem[],
      posts: [] as ExtractedPostItem[],
    };

    let avatarPath: string | null = null;
    let bannerPath: string | null = null;

    try {
      for (let i = 0; i < AUTO_SCAN_STEPS.length; i++) {
        if (this.cancelRequested) {
          dbRepo.completeCaptureRun(run.id, 'cancelled', aggregatedDom);
          this.emitProgress({
            runId: run.id,
            stage: 'cancelled',
            stepIndex: i,
            totalSteps: AUTO_SCAN_STEPS.length,
            label: 'اسکن توسط کاربر متوقف شد.',
          });
          return { ...run, status: 'cancelled', extractedDom: aggregatedDom, screenshots };
        }

        const step = AUTO_SCAN_STEPS[i];
        const targetUrl = step.buildUrl(baseUrl);

        this.emitProgress({
          runId: run.id,
          stage: 'navigating',
          stepIndex: i + 1,
          totalSteps: AUTO_SCAN_STEPS.length,
          sectionType: step.sectionType,
          label: `در حال باز کردن ${step.label}...`,
        });

        // Avoid redundant reload for about_featured right after top_fold
        if (!(step.sectionType === 'about_featured' && wc.getURL().startsWith(baseUrl))) {
          await this.safeLoadUrl(targetUrl);
        }

        this.emitProgress({
          runId: run.id,
          stage: 'settling',
          stepIndex: i + 1,
          totalSteps: AUTO_SCAN_STEPS.length,
          sectionType: step.sectionType,
          label: `تکمیل بارگذاری و مکث هوشمند (${step.sectionType})...`,
        });

        await this.waitForSettle(speed);
        if (this.cancelRequested) continue;

        // Account-safety circuit breaker: abort immediately if LinkedIn triggers a checkpoint/challenge
        const landedUrl = wc.getURL() || '';
        if (/linkedin\.com\/(checkpoint\/|challenge\/|authwall|login|uas\/login)/i.test(landedUrl)) {
          const safetyMsg =
            'لینکدین صفحه تأیید امنیتی نمایش داد؛ اسکن برای محافظت از اکانت متوقف شد.';
          dbRepo.completeCaptureRun(run.id, 'cancelled', aggregatedDom);
          this.emitProgress({
            runId: run.id,
            stage: 'error',
            stepIndex: i,
            totalSteps: AUTO_SCAN_STEPS.length,
            label: safetyMsg,
            error: safetyMsg,
          });
          return { ...run, status: 'cancelled', extractedDom: aggregatedDom, screenshots };
        }

        if (step.cropHeroAssets) {
          const cropped = await this.cropHeroThumbnails(captureDir);
          avatarPath = cropped.avatarPath;
          bannerPath = cropped.bannerPath;
        }

        const isFullPageStep = step.sectionType !== 'top_fold';
        if (isFullPageStep) {
          this.emitProgress({
            runId: run.id,
            stage: 'scrolling',
            stepIndex: i + 1,
            totalSteps: AUTO_SCAN_STEPS.length,
            sectionType: step.sectionType,
            label: `اسکرول تا انتهای صفحه ${step.label} برای ثبت کامل...`,
          });
          const maxSteps = step.scrollPosts ? 5 : 9;
          await this.scrollFullPageAndExpand(maxSteps, Boolean(step.expandSeeMore || step.sectionType === 'experience'));
        }

        this.emitProgress({
          runId: run.id,
          stage: 'capturing',
          stepIndex: i + 1,
          totalSteps: AUTO_SCAN_STEPS.length,
          sectionType: step.sectionType,
          label: `ثبت اسکرین‌شات ${isFullPageStep ? 'تمام‌صفحه' : 'نمای بالا'} از ${step.label}...`,
        });

        const pngBuf = await this.capturePagePng(isFullPageStep);
        const fileName = `${String(i + 1).padStart(2, '0')}_${step.sectionType}.png`;
        const filePath = path.join(captureDir, fileName);
        if (pngBuf && pngBuf.length > 0) {
          fs.writeFileSync(filePath, pngBuf);
        }

        this.emitProgress({
          runId: run.id,
          stage: 'extracting',
          stepIndex: i + 1,
          totalSteps: AUTO_SCAN_STEPS.length,
          sectionType: step.sectionType,
          label: `استخراج ساختاریافته DOM از ${step.sectionType}...`,
        });

        const domRes = await this.extractSectionDom(step.sectionType);
        Object.assign(aggregatedDom, domRes.patch);

        const shot = dbRepo.addScreenshot({
          runId: run.id,
          sectionType: step.sectionType,
          pageUrl: wc.getURL(),
          filePath: fs.existsSync(filePath) ? filePath : '',
          domTextExcerpt: domRes.textExcerpt,
        });
        screenshots.push(shot);

        this.emitProgress({
          runId: run.id,
          stage: 'capturing',
          stepIndex: i + 1,
          totalSteps: AUTO_SCAN_STEPS.length,
          sectionType: step.sectionType,
          label: `ثبت شد: ${step.label}`,
          latestScreenshot: shot,
        });
      }

      dbRepo.ensureProfile({
        linkedinHandle: handle,
        fullName: aggregatedDom.fullName || profile.fullName,
        headline: aggregatedDom.headline || profile.headline,
        location: aggregatedDom.location || profile.location,
        connectionsText: aggregatedDom.connectionsText || profile.connectionsText,
        avatarPath: avatarPath ?? profile.avatarPath,
        bannerPath: bannerPath ?? profile.bannerPath,
      });

      dbRepo.completeCaptureRun(run.id, 'completed', aggregatedDom);

      // Navigate back to top of profile after finishing
      await this.safeLoadUrl(baseUrl);

      this.emitProgress({
        runId: run.id,
        stage: 'completed',
        stepIndex: AUTO_SCAN_STEPS.length,
        totalSteps: AUTO_SCAN_STEPS.length,
        label: `اسکن کامل پروفایل تمام شد (${screenshots.length} صفحه ثبت شد)`,
      });

      return {
        ...run,
        status: 'completed',
        completedAt: new Date().toISOString(),
        extractedDom: aggregatedDom,
        screenshots,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      dbRepo.completeCaptureRun(run.id, 'failed', aggregatedDom);
      this.emitProgress({
        runId: run.id,
        stage: 'error',
        stepIndex: screenshots.length,
        totalSteps: AUTO_SCAN_STEPS.length,
        label: 'خطا در اجرای اسکن خودکار',
        error: msg,
      });
      throw err;
    } finally {
      this.isScanning = false;
    }
  }

  public async manualSnapCurrentPage(): Promise<{
    run: CaptureRunRecord;
    screenshot: CapturedScreenshotRecord;
  }> {
    const wc = this.browser.getWebContents();
    if (!wc) throw new Error('مرورگر داخلی لینکدین آماده نیست.');

    const sessionStatus = await this.browser.getSessionStatus();
    const profile = dbRepo.ensureProfile({
      linkedinHandle: sessionStatus.profileHandle || 'me',
      fullName: sessionStatus.profileName || 'LinkedIn Member',
      headline: sessionStatus.headline || '',
    });

    // Attach to latest active run if present, otherwise create a manual_snap run
    const recentRuns = dbRepo.getCaptureRuns(1);
    const existingRun = recentRuns[0];
    const targetRun = existingRun ?? dbRepo.createCaptureRun(profile.id, 'manual_snap');
    const captureDir = getCapturesDir(targetRun.id);

    const filePath = path.join(captureDir, `manual_snap_${Date.now()}.png`);
    // Scroll down to load entire page, then capture full-page screenshot
    await this.scrollFullPageAndExpand(7, true);
    const pngBuf = await this.capturePagePng(true);
    if (pngBuf && pngBuf.length > 0) {
      fs.writeFileSync(filePath, pngBuf);
    }

    const domRes = await this.extractSectionDom('manual_snap');
    const screenshot = dbRepo.addScreenshot({
      runId: targetRun.id,
      sectionType: 'manual_snap',
      pageUrl: wc.getURL(),
      filePath,
      domTextExcerpt: domRes.textExcerpt,
    });

    if (!existingRun) {
      dbRepo.completeCaptureRun(targetRun.id, 'completed', {
        fullName: profile.fullName,
        profileHandle: profile.linkedinHandle,
      });
    }

    return {
      run: {
        ...targetRun,
        screenshots: dbRepo.getRunScreenshots(targetRun.id),
      },
      screenshot,
    };
  }
}
