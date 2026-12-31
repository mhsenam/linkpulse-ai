import { app, BrowserWindow, ipcMain } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { initDatabase, closeDatabase } from './db/index';
import { dbRepo } from './db/repository';
import { secureStore } from './security/secureStore';
import { LinkedInBrowserManager } from './browser/linkedinBrowser';
import { cookieManager } from './browser/cookieManager';
import { SessionKeepAliveWorker } from './browser/sessionKeepAlive';
import { CaptureEngine } from './browser/captureEngine';
import { neuralMemory } from './memory/neuralMemory';
import { googleDriveBackup } from './backup/googleDriveBackup';
import { AiProviderService } from './ai/aiProvider';
import {
  CONTENT_IDEAS_JSON_SCHEMA,
  CREDIBILITY_AUDIT_JSON_SCHEMA,
  FULL_AUDIT_JSON_SCHEMA,
  POSTS_ALGORITHM_JSON_SCHEMA,
  REWRITES_AUDIT_JSON_SCHEMA,
  VISUAL_AUDIT_JSON_SCHEMA,
} from './ai/schemas';
import {
  buildContentIdeasPrompt,
  buildCredibilityAuditPrompt,
  buildFullAuditPrompt,
  buildPostsAlgorithmPrompt,
  buildQuickAskPrompt,
  buildRewritesAuditPrompt,
  buildVisualAuditPrompt,
} from './ai/prompts';
import { exporter } from './export/exporter';
import { IPC } from '@shared/channels';
import type {
  ActionPlanItem,
  AlgorithmAuditResult,
  AppSettingsMap,
  ContentIdeaRecord,
  ContentIdeaStatus,
  CookieImportMode,
  ExperienceAuditRecord,
  InsightItem,
  LinkedInBounds,
  PostAuditRecord,
  ScoresBreakdown,
  SectionRewriteItem,
  VisualAuditResult,
} from '@shared/types';

// Disable AutomationControlled flag to prevent login friction & bot detection inside embedded Chromium
app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');

// Keep native Chromium build version 100% consistent across UA, Client Hints & TLS —
// only strip the Electron and app-name tokens from Electron's own native User-Agent.
app.userAgentFallback = app.userAgentFallback
  .replace(/\s*Electron\/\S+/gi, '')
  .replace(/\s*linkpulse-ai\/\S+/gi, '');

let mainWindow: BrowserWindow | null = null;
let linkedinBrowser: LinkedInBrowserManager | null = null;
let sessionKeepAlive: SessionKeepAliveWorker | null = null;
let captureEngine: CaptureEngine | null = null;
let aiProvider: AiProviderService | null = null;

function createMainWindow(): void {
  const iconCandidates = [
    path.join(process.resourcesPath, 'build', 'icon.ico'),
    path.join(__dirname, '../../build/icon.ico'),
    path.join(__dirname, '../../build/icon.png'),
  ];
  const windowIcon = iconCandidates.find((p) => fs.existsSync(p));

  mainWindow = new BrowserWindow({
    width: 1500,
    height: 940,
    minWidth: 1140,
    minHeight: 720,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#07070A',
    icon: windowIcon,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // Auto-recover from unexpected renderer crash (prevents black screen)
  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    if (details.reason !== 'clean-exit' && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.reload();
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  linkedinBrowser = new LinkedInBrowserManager(mainWindow);
  captureEngine = new CaptureEngine(linkedinBrowser, mainWindow);
  sessionKeepAlive = new SessionKeepAliveWorker(
    linkedinBrowser,
    () => captureEngine?.isBusy() ?? false
  );
  aiProvider = new AiProviderService(mainWindow);

  // Restore encrypted DPAPI cookies BEFORE the embedded browser makes its first request
  sessionKeepAlive
    .initAndRestore()
    .then((hasAuth) => linkedinBrowser?.loadInitialPage(hasAuth))
    .catch(() => linkedinBrowser?.loadInitialPage(false));

  // Sync Synaptic Neural Memory Graph on startup so AI Strategist Chat is instantly ready
  try {
    neuralMemory.syncProfileBrain();
  } catch {
    // non-fatal on fresh DB
  }

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    sessionKeepAlive?.stop();
    sessionKeepAlive = null;
    linkedinBrowser?.destroy();
    linkedinBrowser = null;
    captureEngine = null;
    aiProvider = null;
    mainWindow = null;
  });
}

function getRunContext(runId?: number) {
  const runs = dbRepo.getCaptureRuns(15);
  const run = runId ? runs.find((r) => r.id === runId) : runs[0];
  if (!run) {
    throw new Error(
      'هنوز هیچ اسکنی ثبت نشده است. وارد تب LinkedIn Browser شوید و «اسکن کامل خودکار» یا «اسنپ صفحه» را بزنید.'
    );
  }
  const screenshots = dbRepo.getRunScreenshots(run.id);
  const targetRole = dbRepo.getSetting('targetRole', '');
  const targetIndustry = dbRepo.getSetting('targetIndustry', '');
  return { run, screenshots, dom: run.extractedDom, targetRole, targetIndustry };
}

function registerIpcHandlers(): void {
  // Window Controls
  ipcMain.handle(IPC.WIN_MINIMIZE, () => mainWindow?.minimize());
  ipcMain.handle(IPC.WIN_MAXIMIZE, () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle(IPC.WIN_CLOSE, () => mainWindow?.close());
  ipcMain.handle(IPC.WIN_IS_MAXIMIZED, () => mainWindow?.isMaximized() ?? false);

  // Embedded LinkedIn Browser
  ipcMain.handle(IPC.LINKEDIN_SET_BOUNDS, (_e, bounds: LinkedInBounds) => {
    linkedinBrowser?.setBounds(bounds);
  });
  ipcMain.handle(IPC.LINKEDIN_SET_VISIBLE, (_e, visible: boolean) => {
    linkedinBrowser?.setVisible(visible);
  });
  ipcMain.handle(IPC.LINKEDIN_NAVIGATE, (_e, url: string) => linkedinBrowser?.navigate(url));
  ipcMain.handle(IPC.LINKEDIN_BACK, () => linkedinBrowser?.goBack());
  ipcMain.handle(IPC.LINKEDIN_FORWARD, () => linkedinBrowser?.goForward());
  ipcMain.handle(IPC.LINKEDIN_RELOAD, () => linkedinBrowser?.reload());
  ipcMain.handle(IPC.LINKEDIN_STATUS, () => linkedinBrowser?.getSessionStatus());

  // Cookie Manager
  ipcMain.handle(
    IPC.COOKIES_IMPORT,
    (_e, payload: string, mode?: CookieImportMode) => {
      if (!linkedinBrowser) throw new Error('مرورگر لینکدین در دسترس نیست.');
      return cookieManager.importCookies(payload, linkedinBrowser, mode || 'auto');
    }
  );
  ipcMain.handle(IPC.COOKIES_EXPORT, () => cookieManager.exportCookies());
  ipcMain.handle(IPC.COOKIES_CLEAR, () => {
    if (!linkedinBrowser) throw new Error('مرورگر لینکدین در دسترس نیست.');
    return cookieManager.clearSession(linkedinBrowser);
  });
  ipcMain.handle(IPC.COOKIES_SWITCH_ACCOUNT, () => {
    if (!linkedinBrowser) throw new Error('مرورگر لینکدین در دسترس نیست.');
    return cookieManager.switchAccount(linkedinBrowser);
  });

  // Session Keep-Alive Worker
  ipcMain.handle(IPC.SESSION_KEEPALIVE_STATUS, () => sessionKeepAlive?.getStatus());
  ipcMain.handle(IPC.SESSION_KEEPALIVE_TRIGGER, () => sessionKeepAlive?.refreshNow());
  ipcMain.handle(IPC.SESSION_KEEPALIVE_TOGGLE, (_e, enabled: boolean) =>
    sessionKeepAlive?.setEnabled(Boolean(enabled))
  );

  // Synaptic Neural Memory Graph & AI Strategist Chat
  ipcMain.handle(IPC.MEMORY_GET_STATS, () => neuralMemory.getStats());
  ipcMain.handle(IPC.MEMORY_SYNC_NOW, () => neuralMemory.syncProfileBrain());
  ipcMain.handle(IPC.MEMORY_ADD_FACT, (_e, payload: { label: string; content: string }) =>
    neuralMemory.addUserFact(payload.label, payload.content)
  );
  ipcMain.handle(IPC.CHAT_GET_MESSAGES, () => neuralMemory.getChatMessages(60));
  ipcMain.handle(IPC.CHAT_CLEAR, () => {
    neuralMemory.clearChat();
    dbRepo.setSetting('chatAgyConversationId', '');
    return true;
  });
  ipcMain.handle(IPC.CHAT_SEND_MESSAGE, async (_e, userMessage: string) => {
    if (!aiProvider) throw new Error('سرویس هوش مصنوعی در دسترس نیست.');
    const cleanMsg = userMessage.trim();
    if (!cleanMsg) throw new Error('پیام نمی‌تواند خالی باشد.');

    if (neuralMemory.getStats().totalNeurons === 0) {
      neuralMemory.syncProfileBrain();
    }

    const priorHistory = neuralMemory.getChatMessages(10);
    neuralMemory.saveChatMessage({ role: 'user', content: cleanMsg });

    // Include END of previous messages so AI follow-up questions are always captured
    const activationQuery = [
      cleanMsg,
      ...priorHistory.slice(-2).map((m) => m.content.slice(-300)),
    ].join(' ');

    const savedConvId = dbRepo.getSetting('chatAgyConversationId', '').trim();
    const isContinuing = Boolean(savedConvId && priorHistory.length > 0);

    // Low-latency retrieval: 5 top neurons when resuming cached CLI session, 9 on fresh turn
    const activeNeurons = neuralMemory.activateSubgraph(activationQuery, isContinuing ? 5 : 9);
    const tz = dbRepo.getSetting('timezone', 'America/New_York');

    const memoryBlock = activeNeurons
      .map(
        (n) =>
          `- [${n.nodeType} | ${n.label}]: ${n.content.replace(/\s+/g, ' ').slice(0, 260)}`
      )
      .join('\n');

    const toneRule =
      'لحن: خیلی هوشمند، صمیمی، خودمونی و محاوره‌ای تمیز فارسی با Markdown؛ دقیق، کاربردی و بدون حاشیه. هر پیشنهاد متن انگلیسی لینکدین (Headline/About/Experience/Post Hook) را تمیز داخل کوتیشن یا کدبلوک انگلیسی بگذار.';

    let prompt: string;
    if (isContinuing) {
      prompt = `${toneRule}
Timezone: ${tz} (show Tehran time in parentheses).
[Relevant LinkedIn Neural Memory]:
${memoryBlock}

[User]: ${cleanMsg}`;
    } else {
      const historyBlock = priorHistory
        .slice(-6)
        .map((m) => `[${m.role === 'user' ? 'User' : 'AI'}]: ${m.content.slice(-1200)}`)
        .join('\n');

      prompt = `You are LinkPulse AI — the user's smart, friendly LinkedIn career & personal-brand strategist buddy. Timezone: ${tz} (always show New York ET time with Tehran converted time in parentheses).
${toneRule}

=== USER MESSAGE ===
${cleanMsg}

=== RECENT CHAT ===
${historyBlock || '(New chat)'}

=== LINKEDIN PROFILE NEURAL MEMORY ===
${memoryBlock || 'No LinkedIn profile data scanned yet.'}`;
    }

    let result: { answer: string; modelUsed: string; conversationId?: string };
    try {
      result = await aiProvider.runMemoryChat({
        prompt,
        conversationId: isContinuing ? savedConvId : undefined,
        effort: 'low',
      });
    } catch {
      // Fallback: retry fresh with trailing history if cached conversation failed
      dbRepo.setSetting('chatAgyConversationId', '');
      const fallbackHistory = priorHistory
        .slice(-6)
        .map((m) => `[${m.role === 'user' ? 'User' : 'AI'}]: ${m.content.slice(-1200)}`)
        .join('\n');
      result = await aiProvider.runMemoryChat({
        prompt: `${toneRule}\n\n=== USER MESSAGE ===\n${cleanMsg}\n\n=== RECENT CHAT ===\n${fallbackHistory}\n\n=== LINKEDIN PROFILE NEURAL MEMORY ===\n${memoryBlock}`,
        effort: 'low',
      });
    }

    if (result.conversationId) {
      dbRepo.setSetting('chatAgyConversationId', result.conversationId);
    }

    const saved = neuralMemory.saveChatMessage({
      role: 'assistant',
      content: result.answer,
      activatedNeuronIds: activeNeurons.map((n) => n.id),
      modelUsed: result.modelUsed,
    });

    // Consolidate Q&A turn into a new chat_fact neuron connected to activated neurons
    try {
      const profile =
        dbRepo.getPrimaryProfile() ??
        dbRepo.ensureProfile({ linkedinHandle: 'me', fullName: 'LinkedIn Profile' });
      const turnNeuronId = neuralMemory.upsertNeuron({
        accountId: profile.id,
        nodeType: 'chat_fact',
        label: `Chat: ${cleanMsg.slice(0, 48)}`,
        content: `سوال: ${cleanMsg}\nپاسخ: ${result.answer.slice(0, 380)}`,
        sourceRef: `chat:${saved.id}`,
        weight: 1.45,
      });
      for (const n of activeNeurons.slice(0, 3)) {
        neuralMemory.connectSynapse(turnNeuronId, n.id, 'remembers', 0.8);
      }
    } catch {
      // non-fatal
    }

    return saved;
  });

  // Google Drive Cloud Backup
  ipcMain.handle(IPC.GDRIVE_STATUS, () => googleDriveBackup.getStatus());
  ipcMain.handle(IPC.GDRIVE_BACKUP_NOW, (_e, mode?: 'auto' | 'api' | 'desktop') =>
    googleDriveBackup.backupNow(mode || 'auto')
  );
  ipcMain.handle(IPC.GDRIVE_SET_TOKEN, (_e, token: string) =>
    googleDriveBackup.setApiToken(token)
  );
  ipcMain.handle(IPC.GDRIVE_PICK_FOLDER, () => {
    if (!mainWindow) throw new Error('پنجره اصلی در دسترس نیست.');
    return googleDriveBackup.pickSyncFolder(mainWindow);
  });
  ipcMain.handle(IPC.GDRIVE_OPEN_OAUTH_HELP, () => {
    googleDriveBackup.openOAuthHelper();
    return true;
  });

  // Capture Engine
  ipcMain.handle(IPC.CAPTURE_START_AUTO_SCAN, async () => {
    if (!captureEngine) throw new Error('موتور اسکن در دسترس نیست.');
    const res = await captureEngine.startFullAutoScan();
    try {
      neuralMemory.syncProfileBrain();
    } catch {
      // non-fatal
    }
    return res;
  });
  ipcMain.handle(IPC.CAPTURE_CANCEL_SCAN, () => {
    captureEngine?.cancelScan();
  });
  ipcMain.handle(IPC.CAPTURE_MANUAL_SNAP, () => {
    if (!captureEngine) throw new Error('موتور اسکن در دسترس نیست.');
    return captureEngine.manualSnapCurrentPage();
  });
  ipcMain.handle(IPC.CAPTURE_READ_IMAGE, (_e, filePath: string) => {
    if (!filePath || !fs.existsSync(filePath)) return null;
    const b64 = fs.readFileSync(filePath).toString('base64');
    return `data:image/png;base64,${b64}`;
  });

  // AI Engine Status & Model List
  ipcMain.handle(IPC.AI_STATUS, () => aiProvider?.getStatus());
  ipcMain.handle(IPC.AI_LIST_MODELS, (_e, forceRefresh?: boolean) =>
    aiProvider?.listModels(Boolean(forceRefresh))
  );

  // Full Unified Multimodal Audit (All 5 Modules)
  ipcMain.handle(IPC.AI_RUN_FULL_AUDIT, async (_e, runId?: number) => {
    if (!aiProvider) throw new Error('سرویس هوش مصنوعی در دسترس نیست.');
    const { run, screenshots, dom, targetRole, targetIndustry } = getRunContext(runId);
    const prompt = buildFullAuditPrompt(dom, screenshots, targetRole, targetIndustry);

    const { data, modelUsed } = await aiProvider.runStructuredAnalysis<{
      overallScore: number;
      credibilityScore: number;
      scoresBreakdown: ScoresBreakdown;
      visualAudit: VisualAuditResult;
      experienceAudits: Array<Omit<ExperienceAuditRecord, 'id' | 'runId'>>;
      rewrites: SectionRewriteItem[];
      algorithmAudit: AlgorithmAuditResult;
      postAudits: Array<Omit<PostAuditRecord, 'id' | 'runId' | 'capturedAt'>>;
      strengths: InsightItem[];
      fixes: InsightItem[];
      actionPlan: ActionPlanItem[];
      contentIdeas: Array<Omit<ContentIdeaRecord, 'id' | 'profileId' | 'createdAt' | 'status'>>;
    }>({
      taskType: 'full_audit',
      prompt,
      schema: FULL_AUDIT_JSON_SCHEMA,
      screenshots,
    });

    if (data.experienceAudits?.length) {
      dbRepo.replaceExperienceAudits(run.id, data.experienceAudits);
    }
    if (data.postAudits?.length) {
      dbRepo.replacePostAudits(run.id, data.postAudits);
    }
    if (data.contentIdeas?.length) {
      dbRepo.saveContentIdeas(
        run.profileId,
        data.contentIdeas.map((i) => ({ ...i, status: 'backlog' as ContentIdeaStatus }))
      );
    }

    const savedReport = dbRepo.saveAiReport({
      profileId: run.profileId,
      runId: run.id,
      overallScore: data.overallScore,
      credibilityScore: data.credibilityScore,
      scoresBreakdown: data.scoresBreakdown,
      visualAudit: data.visualAudit || null,
      strengths: data.strengths || [],
      fixes: data.fixes || [],
      rewrites: data.rewrites || [],
      actionPlan: (data.actionPlan || []).map((item, idx) => ({
        ...item,
        id: item.id || `act_${Date.now()}_${idx}`,
        completed: Boolean(item.completed),
      })),
      algorithmAudit: data.algorithmAudit || null,
      modelUsed,
    });
    try {
      neuralMemory.syncProfileBrain();
    } catch {
      // non-fatal
    }
    return savedReport;
  });

  // Individual Module 1: Visual Branding Audit
  ipcMain.handle(IPC.AI_RUN_VISUAL_AUDIT, async (_e, runId?: number) => {
    if (!aiProvider) throw new Error('سرویس هوش مصنوعی در دسترس نیست.');
    const { run, screenshots, dom, targetRole, targetIndustry } = getRunContext(runId);
    const focusShots = screenshots.filter((s) => s.sectionType === 'top_fold');
    const shots = focusShots.length > 0 ? focusShots : screenshots.slice(0, 2);
    const prompt = buildVisualAuditPrompt(dom, shots, targetRole, targetIndustry);

    const { data, modelUsed } = await aiProvider.runStructuredAnalysis<VisualAuditResult>({
      taskType: 'visual_audit',
      prompt,
      schema: VISUAL_AUDIT_JSON_SCHEMA,
      screenshots: shots,
    });

    dbRepo.patchLatestReport(run.profileId, run.id, {
      visualAudit: data,
      modelUsed,
    });
    try { neuralMemory.syncProfileBrain(); } catch {}
    return data;
  });

  // Individual Module 2: Experience Credibility Audit
  ipcMain.handle(IPC.AI_RUN_CREDIBILITY_AUDIT, async (_e, runId?: number) => {
    if (!aiProvider) throw new Error('سرویس هوش مصنوعی در دسترس نیست.');
    const { run, screenshots, dom, targetRole, targetIndustry } = getRunContext(runId);
    const focusShots = screenshots.filter((s) =>
      ['experience', 'education', 'certifications', 'skills'].includes(s.sectionType)
    );
    const shots = focusShots.length > 0 ? focusShots : screenshots.slice(0, 4);
    const prompt = buildCredibilityAuditPrompt(dom, shots, targetRole, targetIndustry);

    const { data, modelUsed } = await aiProvider.runStructuredAnalysis<{
      credibilityScore: number;
      experienceAudits: Array<Omit<ExperienceAuditRecord, 'id' | 'runId'>>;
    }>({
      taskType: 'credibility_audit',
      prompt,
      schema: CREDIBILITY_AUDIT_JSON_SCHEMA,
      screenshots: shots,
    });

    const saved = dbRepo.replaceExperienceAudits(run.id, data.experienceAudits || []);
    dbRepo.patchLatestReport(run.profileId, run.id, {
      credibilityScore: data.credibilityScore,
      modelUsed,
    });
    try { neuralMemory.syncProfileBrain(); } catch {}
    return { credibilityScore: data.credibilityScore, experienceAudits: saved };
  });

  // Individual Module 3: Section-by-Section Rewrites
  ipcMain.handle(IPC.AI_RUN_REWRITES_AUDIT, async (_e, runId?: number) => {
    if (!aiProvider) throw new Error('سرویس هوش مصنوعی در دسترس نیست.');
    const { run, screenshots, dom, targetRole, targetIndustry } = getRunContext(runId);
    const prompt = buildRewritesAuditPrompt(dom, screenshots.slice(0, 6), targetRole, targetIndustry);

    const { data, modelUsed } = await aiProvider.runStructuredAnalysis<{
      rewrites: SectionRewriteItem[];
    }>({
      taskType: 'rewrites_audit',
      prompt,
      schema: REWRITES_AUDIT_JSON_SCHEMA,
      screenshots: screenshots.slice(0, 6),
    });

    dbRepo.patchLatestReport(run.profileId, run.id, {
      rewrites: data.rewrites || [],
      modelUsed,
    });
    try { neuralMemory.syncProfileBrain(); } catch {}
    return data.rewrites || [];
  });

  // Individual Module 4: Posts & Algorithm Audit
  ipcMain.handle(IPC.AI_RUN_POSTS_AUDIT, async (_e, runId?: number) => {
    if (!aiProvider) throw new Error('سرویس هوش مصنوعی در دسترس نیست.');
    const { run, screenshots, dom, targetRole, targetIndustry } = getRunContext(runId);
    const focusShots = screenshots.filter((s) =>
      ['recent_activity', 'analytics', 'top_fold'].includes(s.sectionType)
    );
    const shots = focusShots.length > 0 ? focusShots : screenshots.slice(0, 3);
    const prompt = buildPostsAlgorithmPrompt(dom, shots, targetRole, targetIndustry);

    const { data, modelUsed } = await aiProvider.runStructuredAnalysis<{
      algorithmAudit: AlgorithmAuditResult;
      postAudits: Array<Omit<PostAuditRecord, 'id' | 'runId' | 'capturedAt'>>;
    }>({
      taskType: 'posts_audit',
      prompt,
      schema: POSTS_ALGORITHM_JSON_SCHEMA,
      screenshots: shots,
    });

    const savedPosts = dbRepo.replacePostAudits(run.id, data.postAudits || []);
    dbRepo.patchLatestReport(run.profileId, run.id, {
      algorithmAudit: data.algorithmAudit,
      modelUsed,
    });
    try { neuralMemory.syncProfileBrain(); } catch {}
    return { algorithmAudit: data.algorithmAudit, postAudits: savedPosts };
  });

  // Generate 5 Ready-to-Post Content Ideas
  ipcMain.handle(IPC.AI_GENERATE_CONTENT_IDEAS, async (_e, runId?: number) => {
    if (!aiProvider) throw new Error('سرویس هوش مصنوعی در دسترس نیست.');
    const { run, screenshots, dom, targetRole, targetIndustry } = getRunContext(runId);
    const prompt = buildContentIdeasPrompt(dom, screenshots.slice(0, 4), targetRole, targetIndustry);

    const { data } = await aiProvider.runStructuredAnalysis<{
      ideas: Array<Omit<ContentIdeaRecord, 'id' | 'profileId' | 'createdAt' | 'status'>>;
    }>({
      taskType: 'content_ideas',
      prompt,
      schema: CONTENT_IDEAS_JSON_SCHEMA,
      screenshots: screenshots.slice(0, 4),
    });

    const savedIdeas = dbRepo.saveContentIdeas(
      run.profileId,
      (data.ideas || []).map((i) => ({ ...i, status: 'backlog' as ContentIdeaStatus }))
    );
    try { neuralMemory.syncProfileBrain(); } catch {}
    return savedIdeas;
  });

  // Quick Ask on a specific Screenshot
  ipcMain.handle(
    IPC.AI_ASK_SCREENSHOT,
    async (_e, payload: { screenshotId: number; runId: number; question: string }) => {
      if (!aiProvider) throw new Error('سرویس هوش مصنوعی در دسترس نیست.');
      const shots = dbRepo.getRunScreenshots(payload.runId);
      const shot = shots.find((s) => s.id === payload.screenshotId);
      if (!shot) throw new Error('اسکرین‌شات پیدا نشد.');
      const targetRole = dbRepo.getSetting('targetRole', '');
      const prompt = buildQuickAskPrompt(shot, payload.question, targetRole);
      return aiProvider.runFreeformQuestion({ prompt, screenshot: shot });
    }
  );

  // Database Queries
  ipcMain.handle(IPC.DB_GET_DASHBOARD_SUMMARY, () => dbRepo.getDashboardSummary());
  ipcMain.handle(IPC.DB_GET_PROFILES, () => dbRepo.getProfiles());
  ipcMain.handle(IPC.DB_GET_CAPTURE_RUNS, () => dbRepo.getCaptureRuns(30));
  ipcMain.handle(IPC.DB_GET_RUN_SCREENSHOTS, (_e, runId: number) => dbRepo.getRunScreenshots(runId));
  ipcMain.handle(IPC.DB_GET_AI_REPORTS, () => dbRepo.getAiReports(25));
  ipcMain.handle(IPC.DB_GET_EXPERIENCE_AUDITS, (_e, runId?: number) =>
    dbRepo.getExperienceAudits(runId)
  );
  ipcMain.handle(IPC.DB_GET_POST_AUDITS, (_e, runId?: number) => dbRepo.getPostAudits(runId));
  ipcMain.handle(IPC.DB_GET_CONTENT_IDEAS, () => dbRepo.getContentIdeas());
  ipcMain.handle(IPC.DB_UPDATE_IDEA_STATUS, (_e, ideaId: number, status: ContentIdeaStatus) =>
    dbRepo.updateContentIdeaStatus(ideaId, status)
  );
  ipcMain.handle(IPC.DB_DELETE_IDEA, (_e, ideaId: number) => dbRepo.deleteContentIdea(ideaId));
  ipcMain.handle(IPC.DB_TOGGLE_ACTION_ITEM, (_e, reportId: number, itemId: string) =>
    dbRepo.toggleActionItem(reportId, itemId)
  );

  // Settings
  ipcMain.handle(IPC.SETTINGS_GET, (): AppSettingsMap => ({
    timezone: dbRepo.getSetting('timezone', 'America/New_York'),
    reportLanguage: (dbRepo.getSetting('reportLanguage', 'fa') as 'fa' | 'en') || 'fa',
    targetRole: dbRepo.getSetting('targetRole', ''),
    targetIndustry: dbRepo.getSetting('targetIndustry', ''),
    scanSpeed: (dbRepo.getSetting('scanSpeed', 'balanced') as AppSettingsMap['scanSpeed']) || 'balanced',
    preferredProvider:
      (dbRepo.getSetting('preferredProvider', 'auto') as AppSettingsMap['preferredProvider']) ||
      'auto',
    preferredModel: dbRepo.getSetting('preferredModel', 'auto'),
    themeMode: (dbRepo.getSetting('themeMode', 'dark') as AppSettingsMap['themeMode']) || 'dark',
    fontScale: (dbRepo.getSetting('fontScale', 'md') as AppSettingsMap['fontScale']) || 'md',
    keepAliveEnabled: dbRepo.getSetting('keepAliveEnabled', 'true') !== 'false',
    hasGeminiApiKey: secureStore.hasSecret('gemini_api_key'),
  }));

  ipcMain.handle(IPC.SETTINGS_UPDATE, (_e, patch: Partial<AppSettingsMap>) => {
    if (patch.timezone !== undefined) dbRepo.setSetting('timezone', patch.timezone);
    if (patch.reportLanguage !== undefined) dbRepo.setSetting('reportLanguage', patch.reportLanguage);
    if (patch.targetRole !== undefined) dbRepo.setSetting('targetRole', patch.targetRole);
    if (patch.targetIndustry !== undefined) dbRepo.setSetting('targetIndustry', patch.targetIndustry);
    if (patch.scanSpeed !== undefined) dbRepo.setSetting('scanSpeed', patch.scanSpeed);
    if (patch.preferredProvider !== undefined)
      dbRepo.setSetting('preferredProvider', patch.preferredProvider);
    if (patch.preferredModel !== undefined) dbRepo.setSetting('preferredModel', patch.preferredModel);
    if (patch.themeMode !== undefined) dbRepo.setSetting('themeMode', patch.themeMode);
    if (patch.fontScale !== undefined) dbRepo.setSetting('fontScale', patch.fontScale);
    if (patch.keepAliveEnabled !== undefined) sessionKeepAlive?.setEnabled(patch.keepAliveEnabled);
    return true;
  });

  ipcMain.handle(IPC.SETTINGS_SET_API_KEY, (_e, key: string) => {
    secureStore.setSecret('gemini_api_key', key.trim());
    return secureStore.hasSecret('gemini_api_key');
  });

  // Exporters
  ipcMain.handle(IPC.EXPORT_MARKDOWN, (_e, payload: { fileName: string; content: string }) => {
    if (!mainWindow) throw new Error('پنجره اصلی در دسترس نیست.');
    return exporter.exportMarkdown(mainWindow, payload.fileName, payload.content);
  });
  ipcMain.handle(
    IPC.EXPORT_PDF,
    (_e, payload: { fileName: string; title: string; content: string; isRtl?: boolean }) => {
      if (!mainWindow) throw new Error('پنجره اصلی در دسترس نیست.');
      return exporter.exportPdf(
        mainWindow,
        payload.fileName,
        payload.title,
        payload.content,
        payload.isRtl ?? true
      );
    }
  );
  ipcMain.handle(IPC.EXPORT_FULL_REPORT, (_e, format: 'md' | 'pdf') => {
    if (!mainWindow) throw new Error('پنجره اصلی در دسترس نیست.');
    const summary = dbRepo.getDashboardSummary();
    return exporter.exportFullReport(mainWindow, format, {
      profile: summary.profile,
      latestRun: summary.latestRun,
      latestReport: summary.latestReport,
      experienceAudits: summary.experienceAudits,
      postAudits: summary.postAudits,
      contentIdeas: dbRepo.getContentIdeas(),
    });
  });
}

app.whenReady().then(() => {
  initDatabase();
  registerIpcHandlers();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  closeDatabase();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
