import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '@shared/channels';
import type {
  AiEngineStatus,
  AiModelOption,
  AiReportRecord,
  AiStreamEvent,
  AlgorithmAuditResult,
  AppSettingsMap,
  CaptureRunRecord,
  CapturedScreenshotRecord,
  ChatMessageRecord,
  CloudBackupRecord,
  ContentIdeaRecord,
  ContentIdeaStatus,
  CookieImportMode,
  DashboardSummary,
  ExperienceAuditRecord,
  GoogleDriveStatus,
  LinkedInBounds,
  LinkedInSessionStatus,
  MemoryNeuronRecord,
  NeuralMemoryStats,
  PostAuditRecord,
  ProfileRecord,
  ScanProgressEvent,
  SectionRewriteItem,
  SessionKeepAliveStatus,
  VisualAuditResult,
} from '@shared/types';

const linkpulseApi = {
  window: {
    minimize: () => ipcRenderer.invoke(IPC.WIN_MINIMIZE) as Promise<void>,
    maximize: () => ipcRenderer.invoke(IPC.WIN_MAXIMIZE) as Promise<boolean>,
    close: () => ipcRenderer.invoke(IPC.WIN_CLOSE) as Promise<void>,
    isMaximized: () => ipcRenderer.invoke(IPC.WIN_IS_MAXIMIZED) as Promise<boolean>,
  },

  linkedin: {
    setBounds: (bounds: LinkedInBounds) =>
      ipcRenderer.invoke(IPC.LINKEDIN_SET_BOUNDS, bounds) as Promise<void>,
    setVisible: (visible: boolean) =>
      ipcRenderer.invoke(IPC.LINKEDIN_SET_VISIBLE, visible) as Promise<void>,
    navigate: (url: string) => ipcRenderer.invoke(IPC.LINKEDIN_NAVIGATE, url) as Promise<void>,
    back: () => ipcRenderer.invoke(IPC.LINKEDIN_BACK) as Promise<void>,
    forward: () => ipcRenderer.invoke(IPC.LINKEDIN_FORWARD) as Promise<void>,
    reload: () => ipcRenderer.invoke(IPC.LINKEDIN_RELOAD) as Promise<void>,
    getStatus: () => ipcRenderer.invoke(IPC.LINKEDIN_STATUS) as Promise<LinkedInSessionStatus>,
    onUrlChanged: (cb: (url: string) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, url: string) => cb(url);
      ipcRenderer.on(IPC.LINKEDIN_URL_CHANGED, handler);
      return () => {
        ipcRenderer.removeListener(IPC.LINKEDIN_URL_CHANGED, handler);
      };
    },
  },

  cookies: {
    importCookies: (payload: string, mode: CookieImportMode = 'auto') =>
      ipcRenderer.invoke(IPC.COOKIES_IMPORT, payload, mode) as Promise<{
        imported: number;
        failed: number;
        hasLiAt: boolean;
        warning?: string;
      }>,
    exportCookies: () => ipcRenderer.invoke(IPC.COOKIES_EXPORT) as Promise<string>,
    clearSession: () => ipcRenderer.invoke(IPC.COOKIES_CLEAR) as Promise<void>,
    switchAccount: () => ipcRenderer.invoke(IPC.COOKIES_SWITCH_ACCOUNT) as Promise<void>,
  },

  keepAlive: {
    getStatus: () =>
      ipcRenderer.invoke(IPC.SESSION_KEEPALIVE_STATUS) as Promise<SessionKeepAliveStatus>,
    triggerNow: () =>
      ipcRenderer.invoke(IPC.SESSION_KEEPALIVE_TRIGGER) as Promise<SessionKeepAliveStatus>,
    toggle: (enabled: boolean) =>
      ipcRenderer.invoke(IPC.SESSION_KEEPALIVE_TOGGLE, enabled) as Promise<SessionKeepAliveStatus>,
  },

  memory: {
    getStats: () => ipcRenderer.invoke(IPC.MEMORY_GET_STATS) as Promise<NeuralMemoryStats>,
    syncNow: () => ipcRenderer.invoke(IPC.MEMORY_SYNC_NOW) as Promise<NeuralMemoryStats>,
    addFact: (payload: { label: string; content: string }) =>
      ipcRenderer.invoke(IPC.MEMORY_ADD_FACT, payload) as Promise<MemoryNeuronRecord>,
  },

  chat: {
    getMessages: () => ipcRenderer.invoke(IPC.CHAT_GET_MESSAGES) as Promise<ChatMessageRecord[]>,
    sendMessage: (message: string) =>
      ipcRenderer.invoke(IPC.CHAT_SEND_MESSAGE, message) as Promise<ChatMessageRecord>,
    clear: () => ipcRenderer.invoke(IPC.CHAT_CLEAR) as Promise<boolean>,
  },

  gdrive: {
    getStatus: () => ipcRenderer.invoke(IPC.GDRIVE_STATUS) as Promise<GoogleDriveStatus>,
    backupNow: (mode?: 'auto' | 'api' | 'desktop') =>
      ipcRenderer.invoke(IPC.GDRIVE_BACKUP_NOW, mode) as Promise<CloudBackupRecord>,
    setToken: (token: string) => ipcRenderer.invoke(IPC.GDRIVE_SET_TOKEN, token) as Promise<boolean>,
    pickFolder: () => ipcRenderer.invoke(IPC.GDRIVE_PICK_FOLDER) as Promise<string | null>,
    openOAuthHelp: () => ipcRenderer.invoke(IPC.GDRIVE_OPEN_OAUTH_HELP) as Promise<boolean>,
  },

  capture: {
    startFullAutoScan: () =>
      ipcRenderer.invoke(IPC.CAPTURE_START_AUTO_SCAN) as Promise<CaptureRunRecord>,
    cancelScan: () => ipcRenderer.invoke(IPC.CAPTURE_CANCEL_SCAN) as Promise<void>,
    manualSnap: () =>
      ipcRenderer.invoke(IPC.CAPTURE_MANUAL_SNAP) as Promise<{
        run: CaptureRunRecord;
        screenshot: CapturedScreenshotRecord;
      }>,
    readImageDataUrl: (filePath: string) =>
      ipcRenderer.invoke(IPC.CAPTURE_READ_IMAGE, filePath) as Promise<string | null>,
    onProgress: (cb: (event: ScanProgressEvent) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, ev: ScanProgressEvent) => cb(ev);
      ipcRenderer.on(IPC.CAPTURE_PROGRESS, handler);
      return () => {
        ipcRenderer.removeListener(IPC.CAPTURE_PROGRESS, handler);
      };
    },
  },

  ai: {
    getStatus: () => ipcRenderer.invoke(IPC.AI_STATUS) as Promise<AiEngineStatus>,
    listModels: (forceRefresh?: boolean) =>
      ipcRenderer.invoke(IPC.AI_LIST_MODELS, forceRefresh) as Promise<AiModelOption[]>,
    runFullAudit: (runId?: number) =>
      ipcRenderer.invoke(IPC.AI_RUN_FULL_AUDIT, runId) as Promise<AiReportRecord>,
    runVisualAudit: (runId?: number) =>
      ipcRenderer.invoke(IPC.AI_RUN_VISUAL_AUDIT, runId) as Promise<VisualAuditResult>,
    runCredibilityAudit: (runId?: number) =>
      ipcRenderer.invoke(IPC.AI_RUN_CREDIBILITY_AUDIT, runId) as Promise<{
        credibilityScore: number;
        experienceAudits: ExperienceAuditRecord[];
      }>,
    runRewritesAudit: (runId?: number) =>
      ipcRenderer.invoke(IPC.AI_RUN_REWRITES_AUDIT, runId) as Promise<SectionRewriteItem[]>,
    runPostsAudit: (runId?: number) =>
      ipcRenderer.invoke(IPC.AI_RUN_POSTS_AUDIT, runId) as Promise<{
        algorithmAudit: AlgorithmAuditResult;
        postAudits: PostAuditRecord[];
      }>,
    generateContentIdeas: (runId?: number) =>
      ipcRenderer.invoke(IPC.AI_GENERATE_CONTENT_IDEAS, runId) as Promise<ContentIdeaRecord[]>,
    askScreenshot: (payload: { screenshotId: number; runId: number; question: string }) =>
      ipcRenderer.invoke(IPC.AI_ASK_SCREENSHOT, payload) as Promise<{
        answer: string;
        modelUsed: string;
      }>,
    onStream: (cb: (event: AiStreamEvent) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, ev: AiStreamEvent) => cb(ev);
      ipcRenderer.on(IPC.AI_STREAM, handler);
      return () => {
        ipcRenderer.removeListener(IPC.AI_STREAM, handler);
      };
    },
  },

  db: {
    getDashboardSummary: () =>
      ipcRenderer.invoke(IPC.DB_GET_DASHBOARD_SUMMARY) as Promise<DashboardSummary>,
    getProfiles: () => ipcRenderer.invoke(IPC.DB_GET_PROFILES) as Promise<ProfileRecord[]>,
    getCaptureRuns: () => ipcRenderer.invoke(IPC.DB_GET_CAPTURE_RUNS) as Promise<CaptureRunRecord[]>,
    getRunScreenshots: (runId: number) =>
      ipcRenderer.invoke(IPC.DB_GET_RUN_SCREENSHOTS, runId) as Promise<CapturedScreenshotRecord[]>,
    getAiReports: () => ipcRenderer.invoke(IPC.DB_GET_AI_REPORTS) as Promise<AiReportRecord[]>,
    getExperienceAudits: (runId?: number) =>
      ipcRenderer.invoke(IPC.DB_GET_EXPERIENCE_AUDITS, runId) as Promise<ExperienceAuditRecord[]>,
    getPostAudits: (runId?: number) =>
      ipcRenderer.invoke(IPC.DB_GET_POST_AUDITS, runId) as Promise<PostAuditRecord[]>,
    getContentIdeas: () =>
      ipcRenderer.invoke(IPC.DB_GET_CONTENT_IDEAS) as Promise<ContentIdeaRecord[]>,
    updateIdeaStatus: (ideaId: number, status: ContentIdeaStatus) =>
      ipcRenderer.invoke(IPC.DB_UPDATE_IDEA_STATUS, ideaId, status) as Promise<ContentIdeaRecord | null>,
    deleteIdea: (ideaId: number) =>
      ipcRenderer.invoke(IPC.DB_DELETE_IDEA, ideaId) as Promise<boolean>,
    toggleActionItem: (reportId: number, itemId: string) =>
      ipcRenderer.invoke(IPC.DB_TOGGLE_ACTION_ITEM, reportId, itemId) as Promise<AiReportRecord | null>,
  },

  settings: {
    get: () => ipcRenderer.invoke(IPC.SETTINGS_GET) as Promise<AppSettingsMap>,
    update: (patch: Partial<AppSettingsMap>) =>
      ipcRenderer.invoke(IPC.SETTINGS_UPDATE, patch) as Promise<boolean>,
    setApiKey: (key: string) =>
      ipcRenderer.invoke(IPC.SETTINGS_SET_API_KEY, key) as Promise<boolean>,
  },

  export: {
    markdown: (payload: { fileName: string; content: string }) =>
      ipcRenderer.invoke(IPC.EXPORT_MARKDOWN, payload) as Promise<{
        saved: boolean;
        filePath?: string;
      }>,
    pdf: (payload: { fileName: string; title: string; content: string; isRtl?: boolean }) =>
      ipcRenderer.invoke(IPC.EXPORT_PDF, payload) as Promise<{
        saved: boolean;
        filePath?: string;
      }>,
    fullReport: (format: 'md' | 'pdf') =>
      ipcRenderer.invoke(IPC.EXPORT_FULL_REPORT, format) as Promise<{
        saved: boolean;
        filePath?: string;
      }>,
  },
};

export type LinkPulseApi = typeof linkpulseApi;

contextBridge.exposeInMainWorld('linkpulse', linkpulseApi);
