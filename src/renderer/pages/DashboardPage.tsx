import React from 'react';
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import {
  Sparkles,
  Download,
  FileText,
  CheckCircle2,
  Circle,
  Loader2,
  TrendingUp,
  Eye,
  ShieldCheck,
  PenTool,
  Flame,
  ArrowUpRight,
  Clock,
  Calendar,
  Repeat,
  User,
} from 'lucide-react';
import type { ActionBucket, DashboardSummary } from '@shared/types';
import { useAiJobs } from '../context/AiJobsContext';
import { useLocalImage } from '../lib/imageCache';
import { scoreBadgeClass, scoreColor, formatShortDate, formatDualTimeNow } from '../lib/format';
import type { AppRoute } from '../components/Sidebar';

interface DashboardPageProps {
  summary?: DashboardSummary;
  onNavigate: (r: AppRoute) => void;
  onToggleAction: (reportId: number, itemId: string) => void;
  onExport: (format: 'md' | 'pdf') => void;
}

const BUCKET_META: Record<
  ActionBucket,
  { title: string; subtitle: string; color: string; icon: React.FC<{ className?: string }> }
> = {
  fix_today: {
    title: 'اصلاح فوری امروز (۱۵ دقیقه)',
    subtitle: 'بیشترین اثر در کمترین زمان',
    color: '#F43F5E',
    icon: Clock,
  },
  this_week: {
    title: 'این هفته (بازنویسی و مدیا)',
    subtitle: 'ارتقای بنر، هدلاین و سوابق',
    color: '#F59E0B',
    icon: Calendar,
  },
  ongoing: {
    title: 'استراتژی مداوم محتوا',
    subtitle: 'ریتم پست‌گذاری و اقتدار تخصصی',
    color: '#38BDF8',
    icon: Repeat,
  },
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  summary,
  onNavigate,
  onToggleAction,
  onExport,
}) => {
  const { running, errors, runJob } = useAiJobs();
  const report = summary?.latestReport;
  const prevReport = summary?.previousReport;
  const profile = summary?.profile;
  const avatarSrc = useLocalImage(profile?.avatarPath);
  const bannerSrc = useLocalImage(profile?.bannerPath);

  const delta =
    report && prevReport ? report.overallScore - prevReport.overallScore : null;

  const radarData = report
    ? [
        { axis: 'Visual', score: report.scoresBreakdown.visualFirstImpression },
        { axis: 'Credibility', score: report.scoresBreakdown.recruiterCredibility },
        { axis: 'SEO', score: report.scoresBreakdown.seoPositioning },
        { axis: 'Content', score: report.scoresBreakdown.contentAuthority },
        { axis: 'Complete', score: report.scoresBreakdown.profileCompleteness },
      ]
    : [
        { axis: 'Visual', score: 0 },
        { axis: 'Credibility', score: 0 },
        { axis: 'SEO', score: 0 },
        { axis: 'Content', score: 0 },
        { axis: 'Complete', score: 0 },
      ];

  const completedCount = report?.actionPlan.filter((a) => a.completed).length ?? 0;
  const totalCount = report?.actionPlan.length ?? 0;

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      {/* Top Executive Banner */}
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-white/15 bg-gradient-to-br from-[#0A66C2] to-[#10B981] text-white keep-white shadow-md flex items-center justify-center shrink-0">
            {avatarSrc ? (
              <img src={avatarSrc} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <span className="text-xl font-extrabold text-white">
                {(profile?.fullName || 'LP').slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold text-white truncate">
              {profile?.fullName || 'LinkPulse AI Command Center'}
            </h1>
            <p className="text-xs text-zinc-400 truncate max-w-xl">
              {profile?.headline ||
                'Connect LinkedIn via Cookie Manager or Browser, then run Auto-Scan & Full Audit.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-mono-num text-zinc-400">
              <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[#38BDF8]">
                /in/{profile?.linkedinHandle || '—'}
              </span>
              {profile?.lastScannedAt && (
                <span>Last scan: {formatShortDate(profile.lastScannedAt)}</span>
              )}
              {report?.modelUsed && (
                <span className="text-zinc-500">• {report.modelUsed}</span>
              )}
              <span className="text-zinc-500">• {formatDualTimeNow()}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onExport('md')}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-zinc-200 disabled:opacity-40 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Export Full Scan (MD)
          </button>
          <button
            onClick={() => onExport('pdf')}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-zinc-200 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Full Scan (PDF)
          </button>
          <button
            onClick={() => runJob('fullAudit')}
            disabled={running.fullAudit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0A66C2] via-[#0284C7] to-[#10B981] text-white text-xs font-bold shadow-lg shadow-[#0A66C2]/25 hover:opacity-95 disabled:opacity-60 cursor-pointer keep-white"
          >
            {running.fullAudit ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {running.fullAudit ? 'در حال ممیزی کامل...' : 'Run Full Audit'}
          </button>
        </div>
      </div>

      {errors.fullAudit && (
        <div className="glass-card rounded-2xl p-3.5 border-[#F43F5E]/40 bg-[#F43F5E]/10 text-xs text-[#F43F5E] rtl-content">
          {errors.fullAudit}
        </div>
      )}

      {/* Main Bento Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Overall Score Card */}
        <div className="xl:col-span-3 glass-card rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-300">Overall LinkedIn Score</span>
            {delta !== null && (
              <span
                className={`text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-full ${
                  delta >= 0
                    ? 'bg-[#10B981]/15 text-[#10B981]'
                    : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                }`}
              >
                {delta >= 0 ? `+${delta}` : delta} pts
              </span>
            )}
          </div>

          <div className="flex flex-col items-center justify-center py-2">
            <div
              className="w-36 h-36 rounded-full flex items-center justify-center relative"
              style={{
                background: `conic-gradient(${scoreColor(report?.overallScore ?? 0)} ${
                  (report?.overallScore ?? 0) * 3.6
                }deg, var(--ring-track) 0deg)`,
              }}
            >
              <div className="w-28 h-28 rounded-full donut-inner flex flex-col items-center justify-center">
                <span className="text-4xl font-extrabold font-mono-num text-white">
                  {report?.overallScore ?? '—'}
                </span>
                <span className="text-[10px] font-mono-num text-zinc-400">/ 100</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-white/[0.04] p-2">
              <div className="text-[10px] text-zinc-400">Credibility</div>
              <div className="text-sm font-bold font-mono-num text-[#10B981]">
                {report?.credibilityScore ?? '—'}
              </div>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-2">
              <div className="text-[10px] text-zinc-400">Action Done</div>
              <div className="text-sm font-bold font-mono-num text-[#38BDF8]">
                {completedCount}/{totalCount}
              </div>
            </div>
          </div>
        </div>

        {/* 5-Axis Radar Chart */}
        <div className="xl:col-span-5 glass-card rounded-3xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-bold text-white">5-Axis Strength Radar</h2>
              <p className="text-[11px] text-zinc-400">Visual • Credibility • SEO • Content • Complete</p>
            </div>
            <span className="text-[11px] font-mono-num text-[#38BDF8]">
              {summary?.runs.length ?? 0} scans stored
            </span>
          </div>
          <div className="h-[230px] w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={report ? radarData : radarData.map((d) => ({ ...d, score: 50 }))}>
                <PolarGrid stroke="var(--chart-grid)" />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{ fill: 'var(--chart-tick)', fontSize: 11, fontWeight: 600 }}
                />
                <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
                <Radar
                  dataKey="score"
                  stroke={report ? '#38BDF8' : '#0A66C2'}
                  strokeDasharray={report ? undefined : '4 4'}
                  fill="#0A66C2"
                  fillOpacity={report ? 0.42 : 0.08}
                  strokeWidth={report ? 2 : 1.5}
                />
              </RadarChart>
            </ResponsiveContainer>
            {!report && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/[0.06] border border-white/10 text-zinc-400">
                  Run Full Audit to populate
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Visual Branding Snapshot */}
        <div className="xl:col-span-4 glass-card rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Visual Branding Snapshot</h2>
            <button
              onClick={() => onNavigate('visual')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#38BDF8] hover:underline cursor-pointer"
            >
              Open <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-white/10 h-28 bg-white/[0.04]">
            {bannerSrc ? (
              <img src={bannerSrc} alt="Banner" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                No Banner Captured Yet
              </div>
            )}
            <div className="w-14 h-14 rounded-full overflow-hidden avatar-well absolute bottom-2 left-3 shadow-xl flex items-center justify-center">
              {avatarSrc ? (
                <img src={avatarSrc} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <User className="w-6 h-6 text-zinc-400" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-white/[0.04] p-3 flex items-center justify-between">
              <span className="text-xs text-zinc-300">Photo</span>
              <span
                className={`text-xs font-mono-num font-bold px-2 py-0.5 rounded-full border ${scoreBadgeClass(
                  report?.visualAudit?.profilePhotoScore ?? 0
                )}`}
              >
                {report?.visualAudit?.profilePhotoScore ?? '—'}
              </span>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-3 flex items-center justify-between">
              <span className="text-xs text-zinc-300">Banner</span>
              <span
                className={`text-xs font-mono-num font-bold px-2 py-0.5 rounded-full border ${scoreBadgeClass(
                  report?.visualAudit?.bannerScore ?? 0
                )}`}
              >
                {report?.visualAudit?.bannerScore ?? '—'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[
              { r: 'visual' as const, icon: Eye, label: 'Visual' },
              { r: 'credibility' as const, icon: ShieldCheck, label: 'Trust' },
              { r: 'rewrites' as const, icon: PenTool, label: 'Rewrites' },
              { r: 'content' as const, icon: Flame, label: 'Posts' },
            ].map((q) => {
              const Icon = q.icon;
              return (
                <button
                  key={q.r}
                  onClick={() => onNavigate(q.r)}
                  className="flex flex-col items-center gap-1 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-zinc-300 hover:text-white transition cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span className="text-[10px] font-semibold">{q.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Historical Trend + Empty CTA */}
      {summary && summary.scoreHistory.length > 0 && (
        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-[#10B981]" />
            <h2 className="text-sm font-bold text-white">Historical Score Progress (Offline SQLite)</h2>
          </div>
          <div className="h-[170px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.scoreHistory}>
                <defs>
                  <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#0A66C2" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="dateLabel" stroke="#64748b" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--tooltip-bg)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="overallScore"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#scoreGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Prioritized Action Checklist */}
      {report && report.actionPlan.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(['fix_today', 'this_week', 'ongoing'] as ActionBucket[]).map((bucket) => {
            const meta = BUCKET_META[bucket];
            const Icon = meta.icon;
            const items = report.actionPlan.filter((i) => i.bucket === bucket);
            return (
              <div key={bucket} className="glass-card rounded-3xl p-4 space-y-3 rtl-content">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                  <div className="flex items-center gap-2">
                    <span style={{ color: meta.color }} className="inline-flex shrink-0">
                      <Icon className="w-4 h-4 shrink-0" />
                    </span>
                    <div>
                      <h3 className="text-xs font-extrabold text-white">{meta.title}</h3>
                      <p className="text-[10px] text-zinc-400">{meta.subtitle}</p>
                    </div>
                  </div>
                  <span
                    className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-full"
                    style={{ background: `${meta.color}22`, color: meta.color }}
                  >
                    {items.length}
                  </span>
                </div>

                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => onToggleAction(report.id, item.id)}
                      className={`w-full text-right rounded-2xl p-3 border transition cursor-pointer flex items-start gap-2.5 ${
                        item.completed
                          ? 'bg-[#10B981]/8 border-[#10B981]/25 opacity-75'
                          : 'bg-white/[0.03] border-white/[0.07] hover:border-[#38BDF8]/30'
                      }`}
                    >
                      {item.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div
                          className={`text-xs font-bold ${
                            item.completed ? 'line-through text-zinc-400' : 'text-white'
                          }`}
                        >
                          {item.title}
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          {item.description}
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-[#38BDF8] font-semibold">
                          <span>{item.expectedImpact}</span>
                          <span className="font-mono-num text-zinc-500">{item.estimatedTime}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                  {items.length === 0 && (
                    <p className="text-xs text-zinc-500 text-center py-4">موردی در این دسته نیست.</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-card rounded-3xl p-8 text-center space-y-3 rtl-content">
          <Sparkles className="w-8 h-8 text-[#38BDF8] mx-auto" />
          <h3 className="text-base font-extrabold text-white">هنوز گزارشی تولید نشده است</h3>
          <p className="text-xs text-zinc-400 max-w-lg mx-auto">
            ابتدا از تب <strong>LinkedIn Browser</strong> وارد حساب لینکدین شوید (یا کوکی{' '}
            <span dir="ltr" className="font-mono-num text-[#38BDF8]">li_at</span> را وارد کنید)، سپس{' '}
            <strong>Full Auto-Scan</strong> و در نهایت <strong>Run Full Audit</strong> را بزنید.
          </p>
          <button
            onClick={() => onNavigate('browser')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-white text-xs font-bold cursor-pointer keep-white"
          >
            رفتن به LinkedIn Browser
          </button>
        </div>
      )}
    </div>
  );
};
