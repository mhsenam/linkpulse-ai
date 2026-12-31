import React from 'react';
import {
  Eye,
  Loader2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import type { DashboardSummary } from '@shared/types';
import { useAiJobs } from '../context/AiJobsContext';
import { useLocalImage } from '../lib/imageCache';
import { scoreBadgeClass, scoreColor } from '../lib/format';

interface VisualBrandingPageProps {
  summary?: DashboardSummary;
}

const MetricBar: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs">
      <span className="text-zinc-300 font-medium">{label}</span>
      <span className="font-mono-num font-bold text-white">{value}/100</span>
    </div>
    <div className="h-2 rounded-full progress-track overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.min(100, value)}%`, backgroundColor: scoreColor(value) }}
      />
    </div>
  </div>
);

export const VisualBrandingPage: React.FC<VisualBrandingPageProps> = ({ summary }) => {
  const { running, errors, runJob } = useAiJobs();
  const visual = summary?.latestReport?.visualAudit;
  const profile = summary?.profile;
  const topFoldShot = summary?.latestRun?.screenshots?.find((s) => s.sectionType === 'top_fold');

  const avatarSrc = useLocalImage(profile?.avatarPath);
  const bannerSrc = useLocalImage(profile?.bannerPath);
  const topFoldSrc = useLocalImage(topFoldShot?.filePath);

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0A66C2] to-[#38BDF8] flex items-center justify-center text-white keep-white">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">Visual Branding Audit</h1>
            <p className="text-xs text-zinc-400">
              Multimodal Vision Critique of Profile Photo & Banner Cover Image
            </p>
          </div>
        </div>
        <button
          onClick={() => runJob('visual')}
          disabled={running.visual}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0A66C2] to-[#38BDF8] text-white text-xs font-bold shadow-lg disabled:opacity-60 cursor-pointer keep-white"
        >
          {running.visual ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          {running.visual ? 'در حال بررسی بصری...' : 'Re-Run Visual Audit'}
        </button>
      </div>

      {errors.visual && (
        <div className="glass-card rounded-2xl p-3.5 border-[#F43F5E]/40 bg-[#F43F5E]/10 text-xs text-[#F43F5E] rtl-content">
          {errors.visual}
        </div>
      )}

      {!visual ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-3 rtl-content">
          <Sparkles className="w-8 h-8 text-[#38BDF8] mx-auto" />
          <h3 className="text-base font-bold text-white">هنوز تحلیل بصری ثبت نشده است</h3>
          <p className="text-xs text-zinc-400">
            پس از انجام اسکن پروفایل، روی <strong>Re-Run Visual Audit</strong> یا{' '}
            <strong>Run Full Audit</strong> کلیک کنید.
          </p>
        </div>
      ) : (
        <>
          {/* Overall Verdict */}
          <div className="glass-card rounded-2xl p-4 rtl-content border-[#38BDF8]/25">
            <h2 className="text-xs font-extrabold text-[#38BDF8] mb-1">جمع‌بندی بصری (First Impression)</h2>
            <p className="text-sm text-zinc-100 leading-relaxed">{visual.overallVisualVerdict}</p>
          </div>

          {/* Photo & Banner Side-by-Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Profile Photo */}
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">Profile Photo Score</h3>
                <span
                  className={`text-sm font-mono-num font-extrabold px-3 py-1 rounded-full border ${scoreBadgeClass(
                    visual.profilePhotoScore
                  )}`}
                >
                  {visual.profilePhotoScore} / 100
                </span>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-[#38BDF8]/40 media-frame shrink-0 flex items-center justify-center">
                  {avatarSrc ? (
                    <img src={avatarSrc} alt="Profile Photo" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon className="w-8 h-8 text-zinc-400" />
                  )}
                </div>
                <div className="flex-1 space-y-2.5">
                  <MetricBar label="Lighting" value={visual.profilePhotoBreakdown.lighting} />
                  <MetricBar label="Face Framing" value={visual.profilePhotoBreakdown.framing} />
                  <MetricBar label="Background" value={visual.profilePhotoBreakdown.background} />
                  <MetricBar label="Professionalism" value={visual.profilePhotoBreakdown.professionalism} />
                  <MetricBar label="Eye Contact & Trust" value={visual.profilePhotoBreakdown.eyeContactAndTrust} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 rtl-content pt-2 border-t border-white/[0.08]">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-[#10B981] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> نقاط قوت
                  </h4>
                  <ul className="space-y-1 text-xs text-zinc-300 pr-4 list-disc">
                    {visual.profilePhotoStrengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-[#F59E0B] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> اصلاحات دقیق پیشنهادی
                  </h4>
                  <ul className="space-y-1 text-xs text-zinc-300 pr-4 list-disc">
                    {visual.profilePhotoFixes.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Banner Image */}
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-white">Banner / Cover Image Score</h3>
                  <span className="text-[11px] text-zinc-400">
                    {visual.hasCustomBanner ? 'بنر اختصاصی شناسایی شد ✓' : 'بنر پیش‌فرض لینکدین ⚠'}
                  </span>
                </div>
                <span
                  className={`text-sm font-mono-num font-extrabold px-3 py-1 rounded-full border ${scoreBadgeClass(
                    visual.bannerScore
                  )}`}
                >
                  {visual.bannerScore} / 100
                </span>
              </div>

              <div className="rounded-2xl overflow-hidden media-frame h-40 flex items-center justify-center">
                {bannerSrc ? (
                  <img src={bannerSrc} alt="Banner" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-xs text-zinc-500 flex items-center gap-2">
                    <ImageIcon className="w-4 h-4" /> Banner thumbnail not cropped
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 rtl-content pt-2 border-t border-white/[0.08]">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-[#10B981] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> نقاط قوت بنر
                  </h4>
                  <ul className="space-y-1 text-xs text-zinc-300 pr-4 list-disc">
                    {visual.bannerStrengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-[#F43F5E] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> اصلاحات لازم برای بنر
                  </h4>
                  <ul className="space-y-1 text-xs text-zinc-300 pr-4 list-disc">
                    {visual.bannerFixes.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Full Top Fold Screenshot Reference */}
          {topFoldSrc && (
            <div className="glass-card rounded-3xl p-4 space-y-2">
              <h3 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                Inspected Top Fold Screenshot
              </h3>
              <img
                src={topFoldSrc}
                alt="Top Fold"
                className="w-full max-h-[420px] object-contain rounded-2xl media-frame"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};
