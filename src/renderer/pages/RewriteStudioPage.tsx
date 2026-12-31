import React, { useState } from 'react';
import {
  PenTool,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Sparkles,
  Search,
} from 'lucide-react';
import type { DashboardSummary, RewriteSection } from '@shared/types';
import { useAiJobs } from '../context/AiJobsContext';
import { copyToClipboard } from '../lib/format';

interface RewriteStudioPageProps {
  summary?: DashboardSummary;
}

const TABS: Array<{ id: RewriteSection; label: string }> = [
  { id: 'headline', label: 'Headline' },
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Experience' },
  { id: 'featured', label: 'Featured' },
  { id: 'skills', label: 'Skills' },
];

export const RewriteStudioPage: React.FC<RewriteStudioPageProps> = ({ summary }) => {
  const { running, errors, runJob } = useAiJobs();
  const [activeTab, setActiveTab] = useState<RewriteSection>('headline');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const rewrites = summary?.latestReport?.rewrites || [];
  const activeItem = rewrites.find((r) => r.section === activeTab) || rewrites[0];

  const handleCopy = async (key: string, text: string) => {
    await copyToClipboard(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0A66C2] to-[#818CF8] flex items-center justify-center text-white keep-white">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">Rewrite & Optimization Studio</h1>
            <p className="text-xs text-zinc-400">
              Persian Critique + Copy-Pasteable Professional English Before vs. After Rewrites
            </p>
          </div>
        </div>
        <button
          onClick={() => runJob('rewrites')}
          disabled={running.rewrites}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0A66C2] to-[#38BDF8] text-white text-xs font-bold shadow-lg disabled:opacity-60 cursor-pointer keep-white"
        >
          {running.rewrites ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          {running.rewrites ? 'در حال بازنویسی...' : 'Regenerate Rewrites'}
        </button>
      </div>

      {errors.rewrites && (
        <div className="glass-card rounded-2xl p-3.5 border-[#F43F5E]/40 bg-[#F43F5E]/10 text-xs text-[#F43F5E] rtl-content">
          {errors.rewrites}
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const exists = rewrites.some((r) => r.section === t.id);
          const selected = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                selected
                  ? 'bg-[#0A66C2] border-[#38BDF8]/40 text-white keep-white shadow-lg'
                  : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:text-white'
              } ${!exists && !selected ? 'opacity-50' : ''}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {!activeItem ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-3 rtl-content">
          <Sparkles className="w-8 h-8 text-[#38BDF8] mx-auto" />
          <h3 className="text-base font-bold text-white">هنوز بازنویسی بخش‌به‌بخش تولید نشده است</h3>
          <p className="text-xs text-zinc-400">
            با زدن <strong>Regenerate Rewrites</strong> یا <strong>Run Full Audit</strong>، نسخه بهینه انگلیسی برای تمام بخش‌ها ساخته می‌شود.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Working Well vs Change Immediately */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 rtl-content">
            <div className="glass-card rounded-3xl p-4 border-[#10B981]/25 space-y-2">
              <h3 className="text-xs font-extrabold text-[#10B981] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                نکات مثبت فعلی (What&apos;s Working Well)
              </h3>
              <ul className="list-disc pr-4 space-y-1 text-xs text-zinc-200 leading-relaxed">
                {activeItem.workingWellFa.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>

            <div className="glass-card rounded-3xl p-4 border-[#F43F5E]/25 space-y-2">
              <h3 className="text-xs font-extrabold text-[#F43F5E] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                تغییرات فوری لازم (Change Immediately)
              </h3>
              <ul className="list-disc pr-4 space-y-1 text-xs text-zinc-200 leading-relaxed">
                {activeItem.changeImmediatelyFa.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* 3 Headline Options */}
          {activeItem.section === 'headline' && activeItem.headlineOptionsEn && activeItem.headlineOptionsEn.length > 0 && (
            <div className="glass-card rounded-3xl p-5 space-y-3 ltr-content">
              <h3 className="text-xs font-extrabold text-[#38BDF8] uppercase tracking-wider">
                3 Recruiter-Optimized Headline Options (Copy &amp; Paste)
              </h3>
              <div className="space-y-2">
                {activeItem.headlineOptionsEn.map((opt, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[#0A66C2]/10 border border-[#38BDF8]/25 p-3.5"
                  >
                    <div className="text-xs font-semibold text-white leading-relaxed">
                      <span className="text-[#38BDF8] font-mono-num mr-2">#{idx + 1}</span>
                      {opt}
                    </div>
                    <button
                      onClick={() => handleCopy(`hl-${idx}`, opt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0A66C2] text-white text-[11px] font-bold shrink-0 cursor-pointer keep-white"
                    >
                      {copiedKey === `hl-${idx}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedKey === `hl-${idx}` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Before vs After Diff Viewer (English LTR) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 ltr-content">
            <div className="glass-card rounded-3xl p-5 space-y-3 border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/[0.08] text-zinc-300">
                  Before (Current EN)
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-zinc-300 leading-relaxed max-h-[380px] overflow-y-auto bg-black/25 p-3.5 rounded-2xl">
                {activeItem.beforeEn || 'No current text captured for this section.'}
              </pre>
            </div>

            <div className="glass-card rounded-3xl p-5 space-y-3 border-[#10B981]/35 bg-[#10B981]/[0.04]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#10B981]/20 text-[#10B981]">
                  After (Optimized EN)
                </span>
                <button
                  onClick={() => handleCopy(`after-${activeItem.section}`, activeItem.afterEn)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#10B981] text-white text-[11px] font-bold cursor-pointer keep-white"
                >
                  {copiedKey === `after-${activeItem.section}` ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedKey === `after-${activeItem.section}` ? 'Copied!' : 'Copy English Rewrite'}
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-white leading-relaxed max-h-[380px] overflow-y-auto bg-black/25 p-3.5 rounded-2xl">
                {activeItem.afterEn}
              </pre>
            </div>
          </div>

          {/* Recruiter SEO Notes */}
          <div className="glass-card rounded-2xl p-4 rtl-content border-[#38BDF8]/20">
            <h4 className="text-xs font-bold text-[#38BDF8] flex items-center gap-1.5 mb-1">
              <Search className="w-3.5 h-3.5" />
              نکات سئو لینکدین و جستجوی ریکروترها
            </h4>
            <p className="text-xs text-zinc-200 leading-relaxed">{activeItem.recruiterSeoNotesFa}</p>
          </div>
        </div>
      )}
    </div>
  );
};
