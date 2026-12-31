import { desc, eq, and } from 'drizzle-orm';
import { getDb } from '../db/index';
import { memoryNeurons, memorySynapses, chatMessages } from '../db/schema';
import { dbRepo } from '../db/repository';
import type {
  ChatMessageRecord,
  MemoryNeuronRecord,
  MemorySynapseRecord,
  NeuralMemoryStats,
  NeuronType,
} from '@shared/types';

function tokenize(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  return Array.from(new Set(cleaned)).slice(0, 40);
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const neuralMemory = {
  upsertNeuron(input: {
    accountId: number;
    nodeType: NeuronType;
    label: string;
    content: string;
    sourceRef: string;
    weight?: number;
  }): number {
    const db = getDb();
    const now = new Date().toISOString();
    const keywords = tokenize(`${input.label} ${input.content}`);

    const existing = db
      .select()
      .from(memoryNeurons)
      .where(
        and(
          eq(memoryNeurons.accountId, input.accountId),
          eq(memoryNeurons.sourceRef, input.sourceRef)
        )
      )
      .get();

    if (existing) {
      db.update(memoryNeurons)
        .set({
          label: input.label,
          content: input.content,
          keywordsJson: JSON.stringify(keywords),
          activationWeight: Math.min(5, Math.max(existing.activationWeight, input.weight ?? 1.2)),
          lastActivatedAt: now,
        })
        .where(eq(memoryNeurons.id, existing.id))
        .run();
      return existing.id;
    }

    const row = db
      .insert(memoryNeurons)
      .values({
        accountId: input.accountId,
        nodeType: input.nodeType,
        label: input.label,
        content: input.content,
        activationWeight: input.weight ?? 1.0,
        accessCount: 1,
        keywordsJson: JSON.stringify(keywords),
        sourceRef: input.sourceRef,
        lastActivatedAt: now,
        createdAt: now,
      })
      .returning()
      .get();

    return row.id;
  },

  connectSynapse(fromId: number, toId: number, relationType: string, weight = 0.7): void {
    if (fromId === toId) return;
    const db = getDb();
    const existing = db
      .select()
      .from(memorySynapses)
      .where(
        and(eq(memorySynapses.fromNeuronId, fromId), eq(memorySynapses.toNeuronId, toId))
      )
      .get();

    if (existing) {
      const boosted = Math.min(1.0, Number((existing.weight + 0.05).toFixed(3)));
      db.update(memorySynapses)
        .set({ weight: boosted, relationType })
        .where(eq(memorySynapses.id, existing.id))
        .run();
      return;
    }

    db.insert(memorySynapses)
      .values({
        fromNeuronId: fromId,
        toNeuronId: toId,
        relationType,
        weight,
        createdAt: new Date().toISOString(),
      })
      .run();
  },

  /**
   * Synchronizes all LinkedIn profile data (identity, latest scans, experience audits,
   * post audits, visual branding, algorithm signals, and content ideas) into the
   * Synaptic Neural Memory Graph.
   */
  syncProfileBrain(): NeuralMemoryStats {
    const profile = dbRepo.getPrimaryProfile();
    if (!profile) {
      return this.getStats();
    }

    const runs = dbRepo.getCaptureRuns(10);
    const latestRun = runs[0];
    const reports = dbRepo.getAiReports(10);
    const latestReport = reports[0];
    const expAudits = dbRepo.getExperienceAudits(latestReport?.runId ?? latestRun?.id);
    const postAudits = dbRepo.getPostAudits(latestReport?.runId ?? latestRun?.id);
    const ideas = dbRepo.getContentIdeas();
    const dom = latestRun?.extractedDom || {};

    // 1. Core Profile Identity Hub Neuron
    const hubId = this.upsertNeuron({
      accountId: profile.id,
      nodeType: 'profile_identity',
      label: `Profile: ${profile.fullName}`,
      content: `پروفایل لینکدین ${profile.fullName} (/in/${profile.linkedinHandle}) | هدلاین: ${
        profile.headline || 'ندارد'
      } | لوکیشن: ${profile.location || 'نامشخص'} | ارتباطات: ${
        profile.connectionsText || 'نامشخص'
      } | بازدید پروفایل: ${dom.analytics?.profileViews || 'نامشخص'} | نمایش پست: ${
        dom.analytics?.postImpressions || 'نامشخص'
      } | جستجو: ${dom.analytics?.searchAppearances || 'نامشخص'}`,
      sourceRef: `profile:${profile.id}`,
      weight: 2.6,
    });

    // 2. Experience Role Neurons
    const roleIds: Array<{ id: number; key: string }> = [];
    for (const exp of expAudits.slice(0, 20)) {
      const rid = this.upsertNeuron({
        accountId: profile.id,
        nodeType: 'experience_role',
        label: `${exp.roleTitle} @ ${exp.companyName}`,
        content: `سابقه شغلی: ${exp.roleTitle} در ${exp.companyName} (${exp.dateRange}) | لوگوی واقعی: ${
          exp.hasCompanyLogo ? 'بله' : 'خیر (خاکستری)'
        } | وضعیت اعتبار: ${exp.credibilityStatus} | پرچم قرمز: ${
          exp.redFlags.join('، ') || 'ندارد'
        } | اصلاح پیشنهادی: ${exp.credibilityFixFa}`,
        sourceRef: `exp:${exp.id}`,
        weight: exp.credibilityStatus === 'red_flag' ? 2.0 : 1.4,
      });
      this.connectSynapse(hubId, rid, 'has_experience', 0.8);
      roleIds.push({ id: rid, key: exp.companyName.toLowerCase() });
    }

    // 3. Report Summary, Visual Branding, Strengths, Weaknesses & Schedule Rules
    if (latestReport) {
      const metricId = this.upsertNeuron({
        accountId: profile.id,
        nodeType: 'metric_trend',
        label: `Strength Score ${latestReport.overallScore}/100`,
        content: `امتیاز کل لینکدین: ${latestReport.overallScore}/100 | اعتبار ریکروتر: ${latestReport.credibilityScore}/100 | بصری: ${latestReport.scoresBreakdown.visualFirstImpression} | سئو: ${latestReport.scoresBreakdown.seoPositioning} | محتوا: ${latestReport.scoresBreakdown.contentAuthority} | تکمیل: ${latestReport.scoresBreakdown.profileCompleteness}`,
        sourceRef: `report:${latestReport.id}:scores`,
        weight: 2.3,
      });
      this.connectSynapse(hubId, metricId, 'scored_as', 0.94);

      if (latestReport.visualAudit) {
        const va = latestReport.visualAudit;
        const vid = this.upsertNeuron({
          accountId: profile.id,
          nodeType: 'metric_trend',
          label: `Visual: Photo ${va.profilePhotoScore} / Banner ${va.bannerScore}`,
          content: `عکس پروفایل: ${va.profilePhotoScore}/100 | بنر: ${va.bannerScore}/100 (${
            va.hasCustomBanner ? 'اختصاصی' : 'پیش‌فرض'
          }) | جمع‌بندی: ${va.overallVisualVerdict} | اصلاحات: ${[
            ...va.profilePhotoFixes,
            ...va.bannerFixes,
          ]
            .slice(0, 4)
            .join('؛ ')}`,
          sourceRef: `report:${latestReport.id}:visual`,
          weight: 1.85,
        });
        this.connectSynapse(metricId, vid, 'visual_branding', 0.86);
      }

      latestReport.strengths.forEach((s, idx) => {
        const sid = this.upsertNeuron({
          accountId: profile.id,
          nodeType: 'strength',
          label: s.title,
          content: `نقطه قوت (${s.impact}): ${s.title} — ${s.evidence}`,
          sourceRef: `report:${latestReport.id}:str:${idx}`,
          weight: 1.65,
        });
        this.connectSynapse(metricId, sid, 'boosts', 0.84);
        for (const r of roleIds) {
          if (r.key.length > 3 && s.evidence.toLowerCase().includes(r.key)) {
            this.connectSynapse(sid, r.id, 'evidenced_by', 0.88);
          }
        }
      });

      latestReport.fixes.forEach((f, idx) => {
        const wid = this.upsertNeuron({
          accountId: profile.id,
          nodeType: 'weakness',
          label: f.title,
          content: `نقطه ضعف و اصلاح (${f.impact}): ${f.title} — ${f.evidence}`,
          sourceRef: `report:${latestReport.id}:fix:${idx}`,
          weight: 1.85,
        });
        this.connectSynapse(metricId, wid, 'needs_fix', 0.88);
        for (const r of roleIds) {
          if (r.key.length > 3 && f.evidence.toLowerCase().includes(r.key)) {
            this.connectSynapse(wid, r.id, 'linked_role', 0.88);
          }
        }
      });

      if (latestReport.algorithmAudit) {
        const algo = latestReport.algorithmAudit;
        const schedId = this.upsertNeuron({
          accountId: profile.id,
          nodeType: 'schedule_rule',
          label: 'Posting Cadence & ET/Tehran Schedule',
          content: `ریتم انتشار: ${algo.postingFrequencyFa} | ترکیب محتوا: ${algo.contentMixSummaryFa} | امتیاز الگوریتم: ${algo.overallAlgorithmScore}/100 | منطقه زمانی پیش‌فرض: America/New_York (ET) با نمایش معادل تهران در پرانتز.`,
          sourceRef: `report:${latestReport.id}:cadence`,
          weight: 1.75,
        });
        this.connectSynapse(hubId, schedId, 'posting_rhythm', 0.82);

        algo.signals.forEach((sig, idx) => {
          const aid = this.upsertNeuron({
            accountId: profile.id,
            nodeType: 'algorithm_signal',
            label: `Algo: ${sig.signalName} (${sig.score})`,
            content: `سیگنال الگوریتم ${sig.signalName} (${sig.status} • ${sig.score}/100): ${sig.observationFa} | راه‌حل: ${sig.actionFixFa}`,
            sourceRef: `report:${latestReport.id}:sig:${idx}`,
            weight: 1.55,
          });
          this.connectSynapse(schedId, aid, 'algorithm_factor', 0.78);
        });
      }
    }

    // 4. Recent Post Neurons
    for (const p of postAudits.slice(0, 15)) {
      const pid = this.upsertNeuron({
        accountId: profile.id,
        nodeType: 'post_content',
        label: `Post (Hook ${p.hookScore}): ${p.postExcerpt.slice(0, 36)}`,
        content: `پست لینکدین | قلاب: ${p.hookScore}/100 | لایک: ${p.reactionsCount} | کامنت: ${
          p.commentsCount
        }\nمتن: ${p.postExcerpt.slice(0, 260)}\nنقد: ${p.critiqueMd.slice(0, 260)}`,
        sourceRef: `post:${p.id}`,
        weight: 1.45,
      });
      this.connectSynapse(hubId, pid, 'published_post', 0.74);
    }

    // 5. Content Idea Neurons
    for (const idea of ideas.slice(0, 20)) {
      const iid = this.upsertNeuron({
        accountId: profile.id,
        nodeType: 'idea',
        label: `Idea [${idea.formatType}]: ${idea.hook.slice(0, 38)}`,
        content: `ایده پست (${idea.status} • ${idea.formatType}) | هدف: ${idea.targetGoal} | Hook: ${
          idea.hook
        }\n${idea.outlineMd.slice(0, 260)}`,
        sourceRef: `idea:${idea.id}`,
        weight: 1.35,
      });
      this.connectSynapse(hubId, iid, 'content_idea', 0.72);
    }

    dbRepo.setSetting('lastMemorySyncAt', new Date().toISOString());
    return this.getStats();
  },

  addUserFact(label: string, content: string): MemoryNeuronRecord {
    const profile =
      dbRepo.getPrimaryProfile() ??
      dbRepo.ensureProfile({
        linkedinHandle: 'me',
        fullName: 'LinkedIn Profile',
      });
    const id = this.upsertNeuron({
      accountId: profile.id,
      nodeType: 'chat_fact',
      label: label.trim() || 'User Goal / Preference',
      content: content.trim(),
      sourceRef: `fact:${Date.now()}`,
      weight: 2.1,
    });
    const db = getDb();
    const hub = db
      .select()
      .from(memoryNeurons)
      .where(
        and(eq(memoryNeurons.accountId, profile.id), eq(memoryNeurons.nodeType, 'profile_identity'))
      )
      .get();
    if (hub) {
      this.connectSynapse(hub.id, id, 'user_taught', 0.85);
    }
    const row = db.select().from(memoryNeurons).where(eq(memoryNeurons.id, id)).get()!;
    return {
      ...row,
      nodeType: row.nodeType as NeuronType,
      keywords: safeJson(row.keywordsJson, []),
    };
  },

  /**
   * 2-Hop Spreading Activation Retrieval + Hebbian Reinforcement.
   */
  activateSubgraph(query: string, topK = 9): MemoryNeuronRecord[] {
    const db = getDb();
    const allNeurons = db.select().from(memoryNeurons).all();
    if (allNeurons.length === 0) return [];

    const allSynapses = db.select().from(memorySynapses).all();
    const queryTokens = tokenize(query);
    const scores = new Map<number, number>();

    // Hop 0: Direct lexical + baseline salience activation
    for (const n of allNeurons) {
      const kws = safeJson<string[]>(n.keywordsJson, []);
      const hay = `${n.label} ${n.content}`.toLowerCase();
      let matchScore = 0;

      for (const qt of queryTokens) {
        if (kws.includes(qt)) matchScore += 2.2;
        else if (hay.includes(qt)) matchScore += 1.3;
      }

      const baseSalience =
        n.nodeType === 'profile_identity'
          ? 2.8
          : n.nodeType === 'metric_trend'
          ? 1.7
          : n.nodeType === 'chat_fact'
          ? 1.3
          : 0.15;

      const total = (matchScore + baseSalience) * (0.7 + Math.min(n.activationWeight, 3) * 0.25);
      scores.set(n.id, total);
    }

    // Hop 1 & Hop 2: Spreading activation along weighted synapses
    for (let hop = 0; hop < 2; hop++) {
      const decay = hop === 0 ? 0.55 : 0.3;
      const delta = new Map<number, number>();
      for (const syn of allSynapses) {
        const sFrom = scores.get(syn.fromNeuronId) ?? 0;
        const sTo = scores.get(syn.toNeuronId) ?? 0;
        if (sFrom > 0.8) {
          delta.set(syn.toNeuronId, (delta.get(syn.toNeuronId) ?? 0) + sFrom * syn.weight * decay);
        }
        if (sTo > 0.8) {
          delta.set(syn.fromNeuronId, (delta.get(syn.fromNeuronId) ?? 0) + sTo * syn.weight * decay);
        }
      }
      for (const [id, add] of delta.entries()) {
        scores.set(id, (scores.get(id) ?? 0) + add);
      }
    }

    const ranked = allNeurons
      .map((n) => ({ neuron: n, score: scores.get(n.id) ?? 0 }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    // Hebbian reinforcement for top fired neurons
    const now = new Date().toISOString();
    for (const item of ranked.slice(0, 6)) {
      db.update(memoryNeurons)
        .set({
          accessCount: item.neuron.accessCount + 1,
          activationWeight: Math.min(5, Number((item.neuron.activationWeight + 0.05).toFixed(2))),
          lastActivatedAt: now,
        })
        .where(eq(memoryNeurons.id, item.neuron.id))
        .run();
    }

    return ranked.map(({ neuron }) => ({
      ...neuron,
      nodeType: neuron.nodeType as NeuronType,
      keywords: safeJson(neuron.keywordsJson, []),
    }));
  },

  getStats(): NeuralMemoryStats {
    const db = getDb();
    const neurons = db
      .select()
      .from(memoryNeurons)
      .orderBy(desc(memoryNeurons.activationWeight), desc(memoryNeurons.accessCount))
      .all();
    const synapses = db.select().from(memorySynapses).all();

    const byType: Record<string, number> = {};
    for (const n of neurons) {
      byType[n.nodeType] = (byType[n.nodeType] || 0) + 1;
    }

    return {
      totalNeurons: neurons.length,
      totalSynapses: synapses.length,
      byType,
      topNeurons: neurons.slice(0, 28).map((n) => ({
        ...n,
        nodeType: n.nodeType as NeuronType,
        keywords: safeJson(n.keywordsJson, []),
      })),
      synapses: synapses.slice(0, 64).map((s) => ({
        id: s.id,
        fromNeuronId: s.fromNeuronId,
        toNeuronId: s.toNeuronId,
        relationType: s.relationType,
        weight: s.weight,
      })) as MemorySynapseRecord[],
      lastSyncedAt: dbRepo.getSetting('lastMemorySyncAt', '') || null,
    };
  },

  getChatMessages(limit = 60): ChatMessageRecord[] {
    const db = getDb();
    const rows = db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, 1))
      .orderBy(desc(chatMessages.id))
      .limit(limit)
      .all()
      .reverse();

    return rows.map((r) => ({
      id: r.id,
      sessionId: r.sessionId,
      role: r.role as 'user' | 'assistant',
      content: r.content,
      activatedNeuronIds: safeJson(r.activatedNeuronIdsJson, []),
      modelUsed: r.modelUsed,
      createdAt: r.createdAt,
    }));
  },

  saveChatMessage(input: {
    role: 'user' | 'assistant';
    content: string;
    activatedNeuronIds?: number[];
    modelUsed?: string;
  }): ChatMessageRecord {
    const db = getDb();
    const row = db
      .insert(chatMessages)
      .values({
        sessionId: 1,
        role: input.role,
        content: input.content,
        activatedNeuronIdsJson: JSON.stringify(input.activatedNeuronIds || []),
        modelUsed: input.modelUsed || null,
        createdAt: new Date().toISOString(),
      })
      .returning()
      .get();

    return {
      id: row.id,
      sessionId: row.sessionId,
      role: row.role as 'user' | 'assistant',
      content: row.content,
      activatedNeuronIds: input.activatedNeuronIds || [],
      modelUsed: row.modelUsed,
      createdAt: row.createdAt,
    };
  },

  clearChat(): void {
    const db = getDb();
    db.delete(chatMessages).where(eq(chatMessages.sessionId, 1)).run();
  },
};
