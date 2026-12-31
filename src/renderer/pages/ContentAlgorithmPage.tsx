import React, { useState } from 'react';
import {
  Flame,
  RefreshCw,
  Loader2,
  ThumbsUp,
  MessageSquare,
  Lightbulb,
  Copy,
  Check,
  Trash2,
  Sparkles,
} from 'lucide-react';
import type { ContentIdeaRecord, ContentIdeaStatus, DashboardSummary } from '@shared/types';
import { useAiJobs } from '../context/AiJobsContext';
import { MarkdownPreview } from '../components/MarkdownPreview';
import { copyToClipboard, scoreBadgeClass, scoreColor, formatDualTimeNow } from '../lib/format';

interface ContentAlgorithmPageProps {
  summary?: DashboardSummary;
  ideas: ContentIdeaRecord[];
  onUpdateIdeaStatus: (id: number, status: ContentIdeaStatus) => void;
  onDeleteIdea: (id: number) => void;
}

const FORMAT_LABELS: Record<ContentIdeaRecord['formatType'], string> = {
  carousel: 'Carousel / PDF',
  text_story: 'Text Story',
  technical_breakdown: 'Tech Breakdown',
  poll: 'Interactive Poll',
  video: 'Native Video',
};

export const ContentAlgorithmPage: React.FC<ContentAlgorithmPageProps> = ({
  summary,
  ideas,
  onUpdateIdeaStatus,
  onDeleteIdea,
}) => {
  const { running, errors, runJob } = useAiJobs();
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const algo = summary?.latestReport?.algorithmAudit;
  const posts = summary?.postAudits || [];

  const handleCopy = async (id: number, text: string) => {
    await copyToClipboard(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#F43F5E] flex items-center justify-center text-white keep-white">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">Posts &amp; 2026/2027 Algorithm Audit</h1>
            <p className="text-xs text-zinc-400">
              Dwell Time • Meaningful Comments • Hooks • 5 Ideas •{' '}
              <span className="font-mono-num text-[#38BDF8]">{formatDualTimeNow()}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => runJob('posts')}
            disabled={running.posts}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            {running.posts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Audit Posts
          </button>
          <button
            onClick={() => runJob('ideas')}
            disabled={running.ideas}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#F43F5E] text-white text-xs font-bold shadow-lg disabled:opacity-60 cursor-pointer keep-white"
          >
            {running.ideas ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lightbulb className="w-3.5 h-3.5" />}
            Generate 5 Ideas
          </button>
        </div>
      </div>

      {(errors.posts || errors.ideas) && (
        <div className="glass-card rounded-2xl p-3.5 border-[#F43F5E]/40 bg-[#F43F5E]/10 text-xs text-[#F43F5E] rtl-content">
          {errors.posts || errors.ideas}
        </div>
      )}

      {/* Algorithm Scorecard */}
      {algo && (
        <div className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-white">2026/2027 LinkedIn Algorithm Alignment</h2>
              <p className="text-xs text-zinc-400 rtl-content mt-0.5">
                {algo.postingFrequencyFa} • {algo.contentMixSummaryFa}
              </p>
            </div>
            <span
              className={`text-sm font-mono-num font-extrabold px-3 py-1 rounded-full border ${scoreBadgeClass(
                algo.overallAlgorithmScore
              )}`}
            >
              {algo.overallAlgorithmScore} / 100
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {algo.signals.map((sig, idx) => (
              <div key={idx} className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{sig.signalName}</span>
                  <span className="text-[11px] font-mono-num font-bold" style={{ color: scoreColor(sig.score) }}>
                    {sig.score}
                  </span>
                </div>
                <div className="h-1.5 rounded-full progress-track overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(100, sig.score)}%`, backgroundColor: scoreColor(sig.score) }}
                  />
                </div>
                <div className="rtl-content space-y-1 text-[11px]">
                  <p className="text-zinc-300">{sig.observationFa}</p>
                  <p className="text-[#10B981] font-semibold">راه‌حل: {sig.actionFixFa}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Individual Post Audits */}
      {posts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-extrabold text-white px-1">Recent Captured Posts Audit ({posts.length})</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {posts.map((p) => (
              <div key={p.id} className="glass-card rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs font-mono-num text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <ThumbsUp className="w-3.5 h-3.5 text-[#38BDF8]" /> {p.reactionsCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5 text-[#10B981]" /> {p.commentsCount}
                    </span>
                  </div>
                  <span className={`text-[11px] font-mono-num font-bold px-2.5 py-0.5 rounded-full border ${scoreBadgeClass(p.hookScore)}`}>
                    Hook: {p.hookScore}/100
                  </span>
                </div>
                <p className="text-xs text-zinc-300 bg-black/25 rounded-xl p-3 max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {p.postExcerpt}
                </p>
                <div className="text-xs">
                  <MarkdownPreview content={p.critiqueMd} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5 Ready-to-Post Content Ideas */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-extrabold text-white">Ready-to-Post Content Ideas ({ideas.length})</h2>
        </div>

        {ideas.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center space-y-3 rtl-content">
            <Sparkles className="w-8 h-8 text-[#F59E0B] mx-auto" />
            <h3 className="text-base font-bold text-white">هنوز ایده‌ای تولید نشده است</h3>
            <p className="text-xs text-zinc-400">
              روی <strong>Generate 5 Ideas</strong> بزنید تا ۵ پست اختصاصی منطبق با سابقه شما طراحی شود.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {ideas.map((idea) => (
              <div key={idea.id} className="glass-card rounded-3xl p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#38BDF8]/15 text-[#38BDF8]">
                      {FORMAT_LABELS[idea.formatType] || idea.formatType}
                    </span>
                    <span className="text-[11px] text-zinc-400 rtl-content">{idea.targetGoal}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      value={idea.status}
                      onChange={(e) => onUpdateIdeaStatus(idea.id, e.target.value as ContentIdeaStatus)}
                      className="rounded-lg bg-black/40 border border-white/15 px-2 py-1 text-[10px] font-semibold text-white outline-none"
                    >
                      <option value="backlog">Backlog</option>
                      <option value="drafting">Drafting</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="posted">Posted</option>
                    </select>
                    <button
                      onClick={() => handleCopy(idea.id, `${idea.hook}\n\n${idea.outlineMd}`)}
                      className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 cursor-pointer"
                      title="Copy Hook & Outline"
                    >
                      {copiedId === idea.id ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => onDeleteIdea(idea.id)}
                      className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-[#F43F5E]/25 text-zinc-400 hover:text-[#F43F5E] cursor-pointer"
                      title="Delete Idea"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="ltr-content rounded-2xl bg-[#0A66C2]/10 border border-[#38BDF8]/25 p-3">
                  <span className="text-[10px] font-bold text-[#38BDF8] uppercase block mb-1">Hook</span>
                  <p className="text-xs font-bold text-white leading-relaxed">{idea.hook}</p>
                </div>

                <div className="text-xs max-h-56 overflow-y-auto pr-1">
                  <MarkdownPreview content={idea.outlineMd} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
