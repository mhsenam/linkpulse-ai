export type SectionType =
  | 'top_fold'
  | 'about_featured'
  | 'experience'
  | 'education'
  | 'certifications'
  | 'skills'
  | 'recommendations'
  | 'recent_activity'
  | 'analytics'
  | 'manual_snap';

export type ScanSpeedMode = 'fast' | 'balanced' | 'stealth';
export type ThemeMode = 'dark' | 'light' | 'system';
export type FontScale = 'sm' | 'md' | 'lg' | 'xl';
export type CredibilityStatus = 'solid' | 'needs_proof' | 'red_flag';
export type ActionBucket = 'fix_today' | 'this_week' | 'ongoing';
export type ContentIdeaStatus = 'backlog' | 'drafting' | 'scheduled' | 'posted';
export type RewriteSection = 'headline' | 'about' | 'experience' | 'featured' | 'skills';

export type AiProviderKind =
  | 'antigravity_cli'
  | 'claude_cli'
  | 'codex_cli'
  | 'gemini_api_key'
  | 'gemini_oauth'
  | 'google_adc'
  | 'none';

export type PreferredProviderSetting =
  | 'auto'
  | 'antigravity_cli'
  | 'claude_cli'
  | 'codex_cli'
  | 'gemini_fallback';

export type CookieImportMode = 'auto' | 'li_at' | 'json' | 'netscape';

export interface LinkedInBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LinkedInSessionStatus {
  authenticated: boolean;
  statusLabel: 'authenticated' | 'expired' | 'unknown';
  currentUrl: string;
  profileHandle?: string;
  profileName?: string;
  headline?: string;
  cookieCount: number;
  hasLiAt: boolean;
  hasLiRm?: boolean;
  hasBscookie?: boolean;
  hasLidc?: boolean;
  liAtExpiresAt?: string | null;
  checkedAt: string;
}

export interface SessionKeepAliveStatus {
  enabled: boolean;
  running: boolean;
  intervalMinutes: number;
  lastRefreshAt: string | null;
  lastResult: 'idle' | 'ok' | 'needs_login' | 'error';
  refreshCount: number;
  message: string;
}

export interface DetectedProviderInfo {
  id: 'antigravity_cli' | 'claude_cli' | 'codex_cli' | 'gemini_fallback';
  name: string;
  available: boolean;
  binaryPath?: string;
  version?: string;
  details: string;
}

export interface AiModelOption {
  id: string;
  label: string;
  provider: 'auto' | DetectedProviderInfo['id'];
}

export interface AiEngineStatus {
  ready: boolean;
  provider: AiProviderKind;
  binaryPath?: string;
  model: string;
  authenticated: boolean;
  details: string;
  detectedProviders: DetectedProviderInfo[];
  checkedAt: string;
}

export interface ProfileRecord {
  id: number;
  linkedinHandle: string;
  fullName: string;
  headline: string;
  location: string;
  connectionsText: string;
  avatarPath: string | null;
  bannerPath: string | null;
  lastScannedAt: string | null;
}

export interface ExtractedExperienceItem {
  companyName: string;
  companyUrl?: string;
  roleTitle: string;
  dateRange: string;
  location?: string;
  description: string;
  hasCompanyLogo: boolean;
}

export interface ExtractedPostItem {
  excerpt: string;
  reactionsCount: number;
  commentsCount: number;
  repostsCount: number;
  publishedHint: string;
  hasExternalLink: boolean;
  mediaType: 'text' | 'image' | 'carousel_doc' | 'video' | 'repost' | 'unknown';
}

export interface ExtractedDomPayload {
  profileHandle?: string;
  fullName?: string;
  headline?: string;
  location?: string;
  connectionsText?: string;
  badges?: string[];
  aboutText?: string;
  featuredItems?: string[];
  experiences?: ExtractedExperienceItem[];
  educations?: string[];
  certifications?: string[];
  skills?: string[];
  recommendationsCount?: number;
  recommendationsExcerpts?: string[];
  posts?: ExtractedPostItem[];
  analytics?: {
    profileViews?: string;
    postImpressions?: string;
    searchAppearances?: string;
  };
}

export interface CapturedScreenshotRecord {
  id: number;
  runId: number;
  sectionType: SectionType;
  pageUrl: string;
  filePath: string;
  domTextExcerpt: string;
  capturedAt: string;
}

export interface CaptureRunRecord {
  id: number;
  profileId: number;
  mode: 'auto_scan' | 'manual_snap';
  status: 'running' | 'completed' | 'cancelled' | 'failed';
  startedAt: string;
  completedAt: string | null;
  extractedDom: ExtractedDomPayload;
  screenshots?: CapturedScreenshotRecord[];
}

export interface ScanProgressEvent {
  runId: number;
  stage: 'navigating' | 'settling' | 'scrolling' | 'capturing' | 'extracting' | 'completed' | 'cancelled' | 'error';
  stepIndex: number;
  totalSteps: number;
  sectionType?: SectionType;
  label: string;
  latestScreenshot?: CapturedScreenshotRecord;
  error?: string;
}

export interface AiStreamEvent {
  taskType:
    | 'full_audit'
    | 'visual_audit'
    | 'credibility_audit'
    | 'rewrites_audit'
    | 'posts_audit'
    | 'content_ideas'
    | 'quick_ask'
    | 'chat';
  status: 'starting' | 'running' | 'completed' | 'error';
  message: string;
  chunk?: string;
}

export interface ScoresBreakdown {
  visualFirstImpression: number;
  recruiterCredibility: number;
  seoPositioning: number;
  contentAuthority: number;
  profileCompleteness: number;
}

export interface VisualAuditResult {
  profilePhotoScore: number;
  profilePhotoBreakdown: {
    lighting: number;
    framing: number;
    background: number;
    professionalism: number;
    eyeContactAndTrust: number;
  };
  profilePhotoStrengths: string[];
  profilePhotoFixes: string[];
  bannerScore: number;
  hasCustomBanner: boolean;
  bannerStrengths: string[];
  bannerFixes: string[];
  overallVisualVerdict: string;
}

export interface ExperienceAuditRecord {
  id: number;
  runId: number;
  companyName: string;
  roleTitle: string;
  dateRange: string;
  hasCompanyLogo: boolean;
  credibilityStatus: CredibilityStatus;
  redFlags: string[];
  credibilityFixFa: string;
  rewriteSuggestion: string;
}

export interface SectionRewriteItem {
  section: RewriteSection;
  workingWellFa: string[];
  changeImmediatelyFa: string[];
  beforeEn: string;
  afterEn: string;
  headlineOptionsEn?: string[];
  recruiterSeoNotesFa: string;
}

export interface AlgorithmSignalItem {
  signalName: string;
  status: 'strong' | 'moderate' | 'weak' | 'missing';
  score: number;
  weightLabel: string;
  observationFa: string;
  actionFixFa: string;
}

export interface AlgorithmAuditResult {
  postingFrequencyFa: string;
  contentMixSummaryFa: string;
  overallAlgorithmScore: number;
  signals: AlgorithmSignalItem[];
}

export interface PostAuditRecord {
  id: number;
  runId: number;
  postExcerpt: string;
  reactionsCount: number;
  commentsCount: number;
  hookScore: number;
  critiqueMd: string;
  capturedAt: string;
}

export interface InsightItem {
  title: string;
  evidence: string;
  impact: 'high' | 'medium' | 'low';
}

export interface ActionPlanItem {
  id: string;
  bucket: ActionBucket;
  title: string;
  description: string;
  expectedImpact: string;
  estimatedTime: string;
  completed: boolean;
}

export interface AiReportRecord {
  id: number;
  profileId: number;
  runId: number;
  overallScore: number;
  credibilityScore: number;
  scoresBreakdown: ScoresBreakdown;
  visualAudit: VisualAuditResult | null;
  strengths: InsightItem[];
  fixes: InsightItem[];
  rewrites: SectionRewriteItem[];
  actionPlan: ActionPlanItem[];
  algorithmAudit: AlgorithmAuditResult | null;
  modelUsed: string;
  createdAt: string;
}

export interface ContentIdeaRecord {
  id: number;
  profileId: number;
  hook: string;
  outlineMd: string;
  formatType: 'carousel' | 'text_story' | 'technical_breakdown' | 'poll' | 'video';
  targetGoal: string;
  status: ContentIdeaStatus;
  createdAt: string;
}

export interface AppSettingsMap {
  timezone: string;
  reportLanguage: 'fa' | 'en';
  targetRole: string;
  targetIndustry: string;
  scanSpeed: ScanSpeedMode;
  preferredProvider: PreferredProviderSetting;
  preferredModel: string;
  themeMode: ThemeMode;
  fontScale: FontScale;
  keepAliveEnabled: boolean;
  hasGeminiApiKey: boolean;
}

export type NeuronType =
  | 'profile_identity'
  | 'metric_trend'
  | 'strength'
  | 'weakness'
  | 'experience_role'
  | 'post_content'
  | 'schedule_rule'
  | 'algorithm_signal'
  | 'idea'
  | 'chat_fact';

export interface MemoryNeuronRecord {
  id: number;
  accountId: number;
  nodeType: NeuronType;
  label: string;
  content: string;
  activationWeight: number;
  accessCount: number;
  keywords: string[];
  sourceRef: string | null;
  lastActivatedAt: string;
  createdAt: string;
}

export interface MemorySynapseRecord {
  id: number;
  fromNeuronId: number;
  toNeuronId: number;
  relationType: string;
  weight: number;
}

export interface NeuralMemoryStats {
  totalNeurons: number;
  totalSynapses: number;
  byType: Record<string, number>;
  topNeurons: MemoryNeuronRecord[];
  synapses: MemorySynapseRecord[];
  lastSyncedAt: string | null;
}

export interface ChatMessageRecord {
  id: number;
  sessionId: number;
  role: 'user' | 'assistant';
  content: string;
  activatedNeuronIds: number[];
  modelUsed: string | null;
  createdAt: string;
}

export interface CloudBackupRecord {
  id: number;
  provider: 'google_drive_desktop' | 'google_drive_api';
  destination: string;
  fileName: string;
  remoteUrl: string | null;
  status: 'completed' | 'failed';
  createdAt: string;
}

export interface GoogleDriveStatus {
  desktopDrivePath: string | null;
  hasApiToken: boolean;
  autoBackupEnabled: boolean;
  lastBackupAt: string | null;
  backups: CloudBackupRecord[];
}

export interface DashboardSummary {
  profile: ProfileRecord | null;
  latestRun: CaptureRunRecord | null;
  previousRun: CaptureRunRecord | null;
  runs: CaptureRunRecord[];
  latestReport: AiReportRecord | null;
  previousReport: AiReportRecord | null;
  experienceAudits: ExperienceAuditRecord[];
  postAudits: PostAuditRecord[];
  contentIdeasCount: number;
  scoreHistory: Array<{
    reportId: number;
    runId: number;
    dateLabel: string;
    overallScore: number;
    visual: number;
    credibility: number;
    seo: number;
    content: number;
    completeness: number;
  }>;
}
