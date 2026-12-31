import { eq, desc } from 'drizzle-orm';
import { getDb } from './index';
import {
  profiles,
  captureRuns,
  capturedScreenshots,
  experienceAudits,
  postAudits,
  aiReports,
  contentIdeas,
  appSettings,
} from './schema';
import type {
  ActionPlanItem,
  AiReportRecord,
  AlgorithmAuditResult,
  CaptureRunRecord,
  CapturedScreenshotRecord,
  ContentIdeaRecord,
  ContentIdeaStatus,
  CredibilityStatus,
  DashboardSummary,
  ExperienceAuditRecord,
  ExtractedDomPayload,
  InsightItem,
  PostAuditRecord,
  ProfileRecord,
  ScoresBreakdown,
  SectionRewriteItem,
  SectionType,
  VisualAuditResult,
} from '@shared/types';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const DEFAULT_SCORES: ScoresBreakdown = {
  visualFirstImpression: 0,
  recruiterCredibility: 0,
  seoPositioning: 0,
  contentAuthority: 0,
  profileCompleteness: 0,
};

function mapProfile(row: typeof profiles.$inferSelect): ProfileRecord {
  return {
    id: row.id,
    linkedinHandle: row.linkedinHandle,
    fullName: row.fullName,
    headline: row.headline,
    location: row.location,
    connectionsText: row.connectionsText,
    avatarPath: row.avatarPath,
    bannerPath: row.bannerPath,
    lastScannedAt: row.lastScannedAt,
  };
}

function mapScreenshot(row: typeof capturedScreenshots.$inferSelect): CapturedScreenshotRecord {
  return {
    id: row.id,
    runId: row.runId,
    sectionType: row.sectionType as SectionType,
    pageUrl: row.pageUrl,
    filePath: row.filePath,
    domTextExcerpt: row.domTextExcerpt,
    capturedAt: row.capturedAt,
  };
}

function mapRun(
  row: typeof captureRuns.$inferSelect,
  shots?: CapturedScreenshotRecord[]
): CaptureRunRecord {
  return {
    id: row.id,
    profileId: row.profileId,
    mode: row.mode as CaptureRunRecord['mode'],
    status: row.status as CaptureRunRecord['status'],
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    extractedDom: safeJsonParse<ExtractedDomPayload>(row.extractedDomJson, {}),
    screenshots: shots,
  };
}

function mapAiReport(row: typeof aiReports.$inferSelect): AiReportRecord {
  return {
    id: row.id,
    profileId: row.profileId,
    runId: row.runId,
    overallScore: row.overallScore,
    credibilityScore: row.credibilityScore,
    scoresBreakdown: safeJsonParse<ScoresBreakdown>(row.scoresBreakdownJson, DEFAULT_SCORES),
    visualAudit: row.visualAuditJson
      ? safeJsonParse<VisualAuditResult | null>(row.visualAuditJson, null)
      : null,
    strengths: safeJsonParse<InsightItem[]>(row.strengthsJson, []),
    fixes: safeJsonParse<InsightItem[]>(row.fixesJson, []),
    rewrites: safeJsonParse<SectionRewriteItem[]>(row.rewritesJson, []),
    actionPlan: safeJsonParse<ActionPlanItem[]>(row.actionPlanJson, []),
    algorithmAudit: row.algorithmAuditJson
      ? safeJsonParse<AlgorithmAuditResult | null>(row.algorithmAuditJson, null)
      : null,
    modelUsed: row.modelUsed,
    createdAt: row.createdAt,
  };
}

function mapExpAudit(row: typeof experienceAudits.$inferSelect): ExperienceAuditRecord {
  return {
    id: row.id,
    runId: row.runId,
    companyName: row.companyName,
    roleTitle: row.roleTitle,
    dateRange: row.dateRange,
    hasCompanyLogo: row.hasCompanyLogo === 1,
    credibilityStatus: row.credibilityStatus as CredibilityStatus,
    redFlags: safeJsonParse<string[]>(row.redFlagsJson, []),
    credibilityFixFa: row.credibilityFixFa,
    rewriteSuggestion: row.rewriteSuggestion,
  };
}

function mapPostAudit(row: typeof postAudits.$inferSelect): PostAuditRecord {
  return {
    id: row.id,
    runId: row.runId,
    postExcerpt: row.postExcerpt,
    reactionsCount: row.reactionsCount,
    commentsCount: row.commentsCount,
    hookScore: row.hookScore,
    critiqueMd: row.critiqueMd,
    capturedAt: row.capturedAt,
  };
}

function mapContentIdea(row: typeof contentIdeas.$inferSelect): ContentIdeaRecord {
  return {
    id: row.id,
    profileId: row.profileId,
    hook: row.hook,
    outlineMd: row.outlineMd,
    formatType: row.formatType as ContentIdeaRecord['formatType'],
    targetGoal: row.targetGoal,
    status: row.status as ContentIdeaStatus,
    createdAt: row.createdAt,
  };
}

export const dbRepo = {
  getSetting(key: string, fallback = ''): string {
    const db = getDb();
    const row = db.select().from(appSettings).where(eq(appSettings.key, key)).get();
    return row ? row.value : fallback;
  },

  setSetting(key: string, value: string): void {
    const db = getDb();
    db.insert(appSettings)
      .values({ key, value })
      .onConflictDoUpdate({ target: appSettings.key, set: { value } })
      .run();
  },

  getProfiles(): ProfileRecord[] {
    const db = getDb();
    return db.select().from(profiles).orderBy(desc(profiles.lastScannedAt)).all().map(mapProfile);
  },

  getPrimaryProfile(): ProfileRecord | null {
    const list = this.getProfiles();
    return list[0] ?? null;
  },

  ensureProfile(input: {
    linkedinHandle: string;
    fullName: string;
    headline?: string;
    location?: string;
    connectionsText?: string;
    avatarPath?: string | null;
    bannerPath?: string | null;
  }): ProfileRecord {
    const db = getDb();
    const handle = (input.linkedinHandle || 'me').trim().toLowerCase();
    const now = new Date().toISOString();
    const existing = db.select().from(profiles).where(eq(profiles.linkedinHandle, handle)).get();

    if (existing) {
      db.update(profiles)
        .set({
          fullName: input.fullName || existing.fullName,
          headline: input.headline ?? existing.headline,
          location: input.location ?? existing.location,
          connectionsText: input.connectionsText ?? existing.connectionsText,
          avatarPath: input.avatarPath !== undefined ? input.avatarPath : existing.avatarPath,
          bannerPath: input.bannerPath !== undefined ? input.bannerPath : existing.bannerPath,
          lastScannedAt: now,
        })
        .where(eq(profiles.id, existing.id))
        .run();
      const updated = db.select().from(profiles).where(eq(profiles.id, existing.id)).get()!;
      return mapProfile(updated);
    }

    const inserted = db
      .insert(profiles)
      .values({
        linkedinHandle: handle,
        fullName: input.fullName || 'LinkedIn Member',
        headline: input.headline || '',
        location: input.location || '',
        connectionsText: input.connectionsText || '',
        avatarPath: input.avatarPath ?? null,
        bannerPath: input.bannerPath ?? null,
        lastScannedAt: now,
      })
      .returning()
      .get();
    return mapProfile(inserted);
  },

  createCaptureRun(profileId: number, mode: 'auto_scan' | 'manual_snap'): CaptureRunRecord {
    const db = getDb();
    const inserted = db
      .insert(captureRuns)
      .values({
        profileId,
        mode,
        status: 'running',
        startedAt: new Date().toISOString(),
        extractedDomJson: '{}',
      })
      .returning()
      .get();
    return mapRun(inserted, []);
  },

  completeCaptureRun(
    runId: number,
    status: CaptureRunRecord['status'],
    extractedDom: ExtractedDomPayload
  ): void {
    const db = getDb();
    db.update(captureRuns)
      .set({
        status,
        completedAt: new Date().toISOString(),
        extractedDomJson: JSON.stringify(extractedDom),
      })
      .where(eq(captureRuns.id, runId))
      .run();
  },

  addScreenshot(input: {
    runId: number;
    sectionType: SectionType;
    pageUrl: string;
    filePath: string;
    domTextExcerpt: string;
  }): CapturedScreenshotRecord {
    const db = getDb();
    const inserted = db
      .insert(capturedScreenshots)
      .values({
        runId: input.runId,
        sectionType: input.sectionType,
        pageUrl: input.pageUrl,
        filePath: input.filePath,
        domTextExcerpt: input.domTextExcerpt,
        capturedAt: new Date().toISOString(),
      })
      .returning()
      .get();
    return mapScreenshot(inserted);
  },

  getCaptureRuns(limit = 25): CaptureRunRecord[] {
    const db = getDb();
    const rows = db.select().from(captureRuns).orderBy(desc(captureRuns.id)).limit(limit).all();
    return rows.map((r) => {
      const shots = db
        .select()
        .from(capturedScreenshots)
        .where(eq(capturedScreenshots.runId, r.id))
        .all()
        .map(mapScreenshot);
      return mapRun(r, shots);
    });
  },

  getRunScreenshots(runId: number): CapturedScreenshotRecord[] {
    const db = getDb();
    return db
      .select()
      .from(capturedScreenshots)
      .where(eq(capturedScreenshots.runId, runId))
      .all()
      .map(mapScreenshot);
  },

  getAiReports(limit = 25): AiReportRecord[] {
    const db = getDb();
    return db
      .select()
      .from(aiReports)
      .orderBy(desc(aiReports.id))
      .limit(limit)
      .all()
      .map(mapAiReport);
  },

  getLatestReportForRun(runId?: number): AiReportRecord | null {
    const db = getDb();
    const row = runId
      ? db.select().from(aiReports).where(eq(aiReports.runId, runId)).orderBy(desc(aiReports.id)).get()
      : db.select().from(aiReports).orderBy(desc(aiReports.id)).get();
    return row ? mapAiReport(row) : null;
  },

  saveAiReport(input: {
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
  }): AiReportRecord {
    const db = getDb();
    const inserted = db
      .insert(aiReports)
      .values({
        profileId: input.profileId,
        runId: input.runId,
        overallScore: Math.max(0, Math.min(100, Math.round(input.overallScore || 0))),
        credibilityScore: Math.max(0, Math.min(100, Math.round(input.credibilityScore || 0))),
        scoresBreakdownJson: JSON.stringify(input.scoresBreakdown || DEFAULT_SCORES),
        visualAuditJson: input.visualAudit ? JSON.stringify(input.visualAudit) : null,
        strengthsJson: JSON.stringify(input.strengths || []),
        fixesJson: JSON.stringify(input.fixes || []),
        rewritesJson: JSON.stringify(input.rewrites || []),
        actionPlanJson: JSON.stringify(input.actionPlan || []),
        algorithmAuditJson: input.algorithmAudit ? JSON.stringify(input.algorithmAudit) : null,
        modelUsed: input.modelUsed,
        createdAt: new Date().toISOString(),
      })
      .returning()
      .get();
    return mapAiReport(inserted);
  },

  patchLatestReport(
    profileId: number,
    runId: number,
    patch: Partial<{
      overallScore: number;
      credibilityScore: number;
      scoresBreakdown: ScoresBreakdown;
      visualAudit: VisualAuditResult;
      strengths: InsightItem[];
      fixes: InsightItem[];
      rewrites: SectionRewriteItem[];
      actionPlan: ActionPlanItem[];
      algorithmAudit: AlgorithmAuditResult;
      modelUsed: string;
    }>
  ): AiReportRecord {
    const db = getDb();
    const existing = this.getLatestReportForRun(runId) || this.getLatestReportForRun();
    if (!existing) {
      return this.saveAiReport({
        profileId,
        runId,
        overallScore: patch.overallScore ?? 0,
        credibilityScore: patch.credibilityScore ?? 0,
        scoresBreakdown: patch.scoresBreakdown ?? DEFAULT_SCORES,
        visualAudit: patch.visualAudit ?? null,
        strengths: patch.strengths ?? [],
        fixes: patch.fixes ?? [],
        rewrites: patch.rewrites ?? [],
        actionPlan: patch.actionPlan ?? [],
        algorithmAudit: patch.algorithmAudit ?? null,
        modelUsed: patch.modelUsed ?? 'antigravity',
      });
    }

    const mergedBreakdown = patch.scoresBreakdown ?? existing.scoresBreakdown;
    db.update(aiReports)
      .set({
        overallScore:
          patch.overallScore !== undefined
            ? Math.max(0, Math.min(100, Math.round(patch.overallScore)))
            : existing.overallScore,
        credibilityScore:
          patch.credibilityScore !== undefined
            ? Math.max(0, Math.min(100, Math.round(patch.credibilityScore)))
            : existing.credibilityScore,
        scoresBreakdownJson: JSON.stringify(mergedBreakdown),
        visualAuditJson:
          patch.visualAudit !== undefined
            ? JSON.stringify(patch.visualAudit)
            : existing.visualAudit
            ? JSON.stringify(existing.visualAudit)
            : null,
        strengthsJson:
          patch.strengths !== undefined
            ? JSON.stringify(patch.strengths)
            : JSON.stringify(existing.strengths),
        fixesJson:
          patch.fixes !== undefined ? JSON.stringify(patch.fixes) : JSON.stringify(existing.fixes),
        rewritesJson:
          patch.rewrites !== undefined
            ? JSON.stringify(patch.rewrites)
            : JSON.stringify(existing.rewrites),
        actionPlanJson:
          patch.actionPlan !== undefined
            ? JSON.stringify(patch.actionPlan)
            : JSON.stringify(existing.actionPlan),
        algorithmAuditJson:
          patch.algorithmAudit !== undefined
            ? JSON.stringify(patch.algorithmAudit)
            : existing.algorithmAudit
            ? JSON.stringify(existing.algorithmAudit)
            : null,
        modelUsed: patch.modelUsed ?? existing.modelUsed,
      })
      .where(eq(aiReports.id, existing.id))
      .run();

    const updated = db.select().from(aiReports).where(eq(aiReports.id, existing.id)).get()!;
    return mapAiReport(updated);
  },

  toggleActionItem(reportId: number, itemId: string): AiReportRecord | null {
    const db = getDb();
    const row = db.select().from(aiReports).where(eq(aiReports.id, reportId)).get();
    if (!row) return null;
    const plan = safeJsonParse<ActionPlanItem[]>(row.actionPlanJson, []);
    const next = plan.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );
    db.update(aiReports)
      .set({ actionPlanJson: JSON.stringify(next) })
      .where(eq(aiReports.id, reportId))
      .run();
    const updated = db.select().from(aiReports).where(eq(aiReports.id, reportId)).get()!;
    return mapAiReport(updated);
  },

  replaceExperienceAudits(
    runId: number,
    items: Array<Omit<ExperienceAuditRecord, 'id' | 'runId'>>
  ): ExperienceAuditRecord[] {
    const db = getDb();
    db.delete(experienceAudits).where(eq(experienceAudits.runId, runId)).run();
    const saved: ExperienceAuditRecord[] = [];
    for (const item of items) {
      const inserted = db
        .insert(experienceAudits)
        .values({
          runId,
          companyName: item.companyName,
          roleTitle: item.roleTitle,
          dateRange: item.dateRange || '',
          hasCompanyLogo: item.hasCompanyLogo ? 1 : 0,
          credibilityStatus: item.credibilityStatus || 'needs_proof',
          redFlagsJson: JSON.stringify(item.redFlags || []),
          credibilityFixFa: item.credibilityFixFa || '',
          rewriteSuggestion: item.rewriteSuggestion || '',
        })
        .returning()
        .get();
      saved.push(mapExpAudit(inserted));
    }
    return saved;
  },

  getExperienceAudits(runId?: number): ExperienceAuditRecord[] {
    const db = getDb();
    if (runId) {
      return db
        .select()
        .from(experienceAudits)
        .where(eq(experienceAudits.runId, runId))
        .all()
        .map(mapExpAudit);
    }
    const latestRun = db
      .select()
      .from(experienceAudits)
      .orderBy(desc(experienceAudits.runId))
      .get();
    if (!latestRun) return [];
    return db
      .select()
      .from(experienceAudits)
      .where(eq(experienceAudits.runId, latestRun.runId))
      .all()
      .map(mapExpAudit);
  },

  replacePostAudits(
    runId: number,
    items: Array<Omit<PostAuditRecord, 'id' | 'runId' | 'capturedAt'>>
  ): PostAuditRecord[] {
    const db = getDb();
    db.delete(postAudits).where(eq(postAudits.runId, runId)).run();
    const now = new Date().toISOString();
    const saved: PostAuditRecord[] = [];
    for (const item of items) {
      const inserted = db
        .insert(postAudits)
        .values({
          runId,
          postExcerpt: item.postExcerpt,
          reactionsCount: Math.max(0, Math.round(item.reactionsCount || 0)),
          commentsCount: Math.max(0, Math.round(item.commentsCount || 0)),
          hookScore: Math.max(0, Math.min(100, Math.round(item.hookScore || 0))),
          critiqueMd: item.critiqueMd || '',
          capturedAt: now,
        })
        .returning()
        .get();
      saved.push(mapPostAudit(inserted));
    }
    return saved;
  },

  getPostAudits(runId?: number): PostAuditRecord[] {
    const db = getDb();
    if (runId) {
      return db
        .select()
        .from(postAudits)
        .where(eq(postAudits.runId, runId))
        .all()
        .map(mapPostAudit);
    }
    const latest = db.select().from(postAudits).orderBy(desc(postAudits.runId)).get();
    if (!latest) return [];
    return db
      .select()
      .from(postAudits)
      .where(eq(postAudits.runId, latest.runId))
      .all()
      .map(mapPostAudit);
  },

  saveContentIdeas(
    profileId: number,
    items: Array<Omit<ContentIdeaRecord, 'id' | 'profileId' | 'createdAt'>>
  ): ContentIdeaRecord[] {
    const db = getDb();
    const now = new Date().toISOString();
    const saved: ContentIdeaRecord[] = [];
    for (const item of items) {
      const inserted = db
        .insert(contentIdeas)
        .values({
          profileId,
          hook: item.hook,
          outlineMd: item.outlineMd || '',
          formatType: item.formatType || 'carousel',
          targetGoal: item.targetGoal || '',
          status: item.status || 'backlog',
          createdAt: now,
        })
        .returning()
        .get();
      saved.push(mapContentIdea(inserted));
    }
    return saved;
  },

  getContentIdeas(): ContentIdeaRecord[] {
    const db = getDb();
    return db
      .select()
      .from(contentIdeas)
      .orderBy(desc(contentIdeas.id))
      .all()
      .map(mapContentIdea);
  },

  updateContentIdeaStatus(ideaId: number, status: ContentIdeaStatus): ContentIdeaRecord | null {
    const db = getDb();
    db.update(contentIdeas).set({ status }).where(eq(contentIdeas.id, ideaId)).run();
    const row = db.select().from(contentIdeas).where(eq(contentIdeas.id, ideaId)).get();
    return row ? mapContentIdea(row) : null;
  },

  deleteContentIdea(ideaId: number): boolean {
    const db = getDb();
    db.delete(contentIdeas).where(eq(contentIdeas.id, ideaId)).run();
    return true;
  },

  getDashboardSummary(): DashboardSummary {
    const profile = this.getPrimaryProfile();
    const runs = this.getCaptureRuns(15);
    const reports = this.getAiReports(20);
    const latestReport = reports[0] ?? null;
    const previousReport = reports[1] ?? null;
    const targetRunId = latestReport?.runId ?? runs[0]?.id;

    const expAudits = this.getExperienceAudits(targetRunId);
    const pAudits = this.getPostAudits(targetRunId);
    const ideas = this.getContentIdeas();

    const scoreHistory = [...reports]
      .reverse()
      .slice(-10)
      .map((r) => ({
        reportId: r.id,
        runId: r.runId,
        dateLabel: new Date(r.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        overallScore: r.overallScore,
        visual: r.scoresBreakdown.visualFirstImpression,
        credibility: r.scoresBreakdown.recruiterCredibility,
        seo: r.scoresBreakdown.seoPositioning,
        content: r.scoresBreakdown.contentAuthority,
        completeness: r.scoresBreakdown.profileCompleteness,
      }));

    return {
      profile,
      latestRun: runs[0] ?? null,
      previousRun: runs[1] ?? null,
      runs,
      latestReport,
      previousReport,
      experienceAudits: expAudits,
      postAudits: pAudits,
      contentIdeasCount: ideas.length,
      scoreHistory,
    };
  },
};
