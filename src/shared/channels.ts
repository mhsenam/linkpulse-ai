export const IPC = {
  // Window Controls
  WIN_MINIMIZE: 'win:minimize',
  WIN_MAXIMIZE: 'win:maximize',
  WIN_CLOSE: 'win:close',
  WIN_IS_MAXIMIZED: 'win:isMaximized',

  // Embedded LinkedIn Browser
  LINKEDIN_SET_BOUNDS: 'linkedin:setBounds',
  LINKEDIN_SET_VISIBLE: 'linkedin:setVisible',
  LINKEDIN_NAVIGATE: 'linkedin:navigate',
  LINKEDIN_BACK: 'linkedin:back',
  LINKEDIN_FORWARD: 'linkedin:forward',
  LINKEDIN_RELOAD: 'linkedin:reload',
  LINKEDIN_STATUS: 'linkedin:status',
  LINKEDIN_URL_CHANGED: 'linkedin:urlChanged',

  // Cookie Manager
  COOKIES_IMPORT: 'cookies:import',
  COOKIES_EXPORT: 'cookies:export',
  COOKIES_CLEAR: 'cookies:clear',
  COOKIES_SWITCH_ACCOUNT: 'cookies:switchAccount',

  // Session Keep-Alive Worker
  SESSION_KEEPALIVE_STATUS: 'session:keepAliveStatus',
  SESSION_KEEPALIVE_TRIGGER: 'session:keepAliveTrigger',
  SESSION_KEEPALIVE_TOGGLE: 'session:keepAliveToggle',

  // Synaptic Neural Memory & AI Strategist Chat
  MEMORY_GET_STATS: 'memory:getStats',
  MEMORY_SYNC_NOW: 'memory:syncNow',
  MEMORY_ADD_FACT: 'memory:addFact',
  CHAT_GET_MESSAGES: 'chat:getMessages',
  CHAT_SEND_MESSAGE: 'chat:sendMessage',
  CHAT_CLEAR: 'chat:clear',

  // Google Drive Cloud Backup
  GDRIVE_STATUS: 'gdrive:status',
  GDRIVE_BACKUP_NOW: 'gdrive:backupNow',
  GDRIVE_SET_TOKEN: 'gdrive:setToken',
  GDRIVE_PICK_FOLDER: 'gdrive:pickFolder',
  GDRIVE_OPEN_OAUTH_HELP: 'gdrive:openOAuthHelp',

  // Capture Engine
  CAPTURE_START_AUTO_SCAN: 'capture:startAutoScan',
  CAPTURE_CANCEL_SCAN: 'capture:cancelScan',
  CAPTURE_MANUAL_SNAP: 'capture:manualSnap',
  CAPTURE_PROGRESS: 'capture:progress',
  CAPTURE_READ_IMAGE: 'capture:readImage',

  // Local Antigravity Multimodal AI Engine
  AI_STATUS: 'ai:status',
  AI_LIST_MODELS: 'ai:listModels',
  AI_RUN_FULL_AUDIT: 'ai:runFullAudit',
  AI_RUN_VISUAL_AUDIT: 'ai:runVisualAudit',
  AI_RUN_CREDIBILITY_AUDIT: 'ai:runCredibilityAudit',
  AI_RUN_REWRITES_AUDIT: 'ai:runRewritesAudit',
  AI_RUN_POSTS_AUDIT: 'ai:runPostsAudit',
  AI_GENERATE_CONTENT_IDEAS: 'ai:generateContentIdeas',
  AI_ASK_SCREENSHOT: 'ai:askScreenshot',
  AI_STREAM: 'ai:stream',

  // SQLite Database Queries & Mutations
  DB_GET_DASHBOARD_SUMMARY: 'db:getDashboardSummary',
  DB_GET_PROFILES: 'db:getProfiles',
  DB_GET_CAPTURE_RUNS: 'db:getCaptureRuns',
  DB_GET_RUN_SCREENSHOTS: 'db:getRunScreenshots',
  DB_GET_AI_REPORTS: 'db:getAiReports',
  DB_GET_EXPERIENCE_AUDITS: 'db:getExperienceAudits',
  DB_GET_POST_AUDITS: 'db:getPostAudits',
  DB_GET_CONTENT_IDEAS: 'db:getContentIdeas',
  DB_UPDATE_IDEA_STATUS: 'db:updateIdeaStatus',
  DB_DELETE_IDEA: 'db:deleteIdea',
  DB_TOGGLE_ACTION_ITEM: 'db:toggleActionItem',

  // Settings & Encrypted Secrets
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
  SETTINGS_SET_API_KEY: 'settings:setApiKey',

  // Exporters
  EXPORT_MARKDOWN: 'export:markdown',
  EXPORT_PDF: 'export:pdf',
  EXPORT_FULL_REPORT: 'export:fullReport',
} as const;
