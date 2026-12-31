import React, { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  RefreshCw,
  Loader2,
  Building2,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import type { CredibilityStatus, DashboardSummary, ExperienceAuditRecord } from '@shared/types';
import { useAiJobs } from '../context/AiJobsContext';
import { copyToClipboard, scoreBadgeClass } from '../lib/format';

interface CredibilityAuditPageProps {
  summary?: DashboardSummary;
}

const colHelper = createColumnHelper<ExperienceAuditRecord>();

function statusBadge(status: CredibilityStatus) {
  if (status === 'solid') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
        <ShieldCheck className="w-3 h-3" /> Solid
      </span>
    );
  }
  if (status === 'red_flag') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F43F5E]/15 text-[#F43F5E] border border-[#F43F5E]/30">
        <ShieldAlert className="w-3 h-3" /> Red Flag
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30">
      <AlertTriangle className="w-3 h-3" /> Needs Proof
    </span>
  );
}

export const CredibilityAuditPage: React.FC<CredibilityAuditPageProps> = ({ summary }) => {
  const { running, errors, runJob } = useAiJobs();
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const audits = summary?.experienceAudits || [];
  const credibilityScore = summary?.latestReport?.credibilityScore ?? 0;

  const columns = useMemo(
    () => [
      colHelper.accessor('roleTitle', {
        header: 'Role & Company',
        cell: (info) => (
          <div>
            <div className="font-bold text-white text-xs">{info.getValue()}</div>
            <div className="text-[11px] text-zinc-400 flex items-center gap-1 mt-0.5">
              <Building2 className="w-3 h-3" />
              {info.row.original.companyName}
            </div>
          </div>
        ),
      }),
      colHelper.accessor('dateRange', {
        header: 'Dates',
        cell: (info) => (
          <span className="text-[11px] font-mono-num text-zinc-300">{info.getValue() || '—'}</span>
        ),
      }),
      colHelper.accessor('hasCompanyLogo', {
        header: 'Company Page',
        cell: (info) =>
          info.getValue() ? (
            <span className="text-[11px] font-semibold text-[#10B981]">Real Logo ✓</span>
          ) : (
            <span className="text-[11px] font-semibold text-[#F43F5E]">Gray Placeholder ⚠</span>
          ),
      }),
      colHelper.accessor('credibilityStatus', {
        header: 'Trust Status',
        cell: (info) => statusBadge(info.getValue()),
      }),
    ],
    []
  );

  const table = useReactTable({
    data: audits,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const handleCopy = async (id: number, text: string) => {
    await copyToClipboard(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#10B981] to-[#0A66C2] flex items-center justify-center text-white keep-white">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">Experience Credibility Audit</h1>
            <p className="text-xs text-zinc-400">
              Strict Senior Technical Recruiter Reality Check & Red-Flag Detection
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {audits.length > 0 && (
            <span
              className={`text-sm font-mono-num font-extrabold px-3 py-1.5 rounded-full border ${scoreBadgeClass(
                credibilityScore
              )}`}
            >
              Credibility: {credibilityScore}/100
            </span>
          )}
          <button
            onClick={() => runJob('credibility')}
            disabled={running.credibility}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#0A66C2] text-white text-xs font-bold shadow-lg disabled:opacity-60 cursor-pointer keep-white"
          >
            {running.credibility ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            {running.credibility ? 'در حال بررسی اعتبار...' : 'Re-Run Credibility Check'}
          </button>
        </div>
      </div>

      {errors.credibility && (
        <div className="glass-card rounded-2xl p-3.5 border-[#F43F5E]/40 bg-[#F43F5E]/10 text-xs text-[#F43F5E] rtl-content">
          {errors.credibility}
        </div>
      )}

      {audits.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-3 rtl-content">
          <Sparkles className="w-8 h-8 text-[#10B981] mx-auto" />
          <h3 className="text-base font-bold text-white">هنوز ممیزی سوابق شغلی انجام نشده است</h3>
          <p className="text-xs text-zinc-400">
            برای تشخیص پرچم‌های قرمز (Red Flags)، لوگوهای خاکستری و ضعف مستندات، روی دکمه بالا کلیک کنید.
          </p>
        </div>
      ) : (
        <>
          {/* Summary Matrix Table */}
          <div className="glass-card rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  {table.getHeaderGroups().map((hg) => (
                    <tr key={hg.id} className="bg-white/[0.04] border-b border-white/[0.08]">
                      {hg.headers.map((header) => (
                        <th
                          key={header.id}
                          className="px-4 py-3 text-[11px] font-bold text-zinc-400 uppercase tracking-wider"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b last:border-b-0 border-white/[0.06] hover:bg-white/[0.03]"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-3">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Per-Role Detailed Critique & Rewrite Cards */}
          <div className="space-y-3">
            {audits.map((exp) => (
              <div key={exp.id} className="glass-card rounded-3xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      {exp.roleTitle}{' '}
                      <span className="text-zinc-400 font-semibold">@ {exp.companyName}</span>
                    </h3>
                    <span className="text-[11px] font-mono-num text-zinc-400">{exp.dateRange}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {!exp.hasCompanyLogo && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F43F5E]/15 text-[#F43F5E]">
                        بدون لوگوی واقعی
                      </span>
                    )}
                    {statusBadge(exp.credibilityStatus)}
                  </div>
                </div>

                {exp.redFlags.length > 0 && (
                  <div className="rtl-content bg-[#F43F5E]/8 border border-[#F43F5E]/25 rounded-2xl p-3 space-y-1">
                    <h4 className="text-xs font-bold text-[#F43F5E]">نکات مشکوک یا کم‌اعتبار از دید ریکروتر:</h4>
                    <ul className="list-disc pr-4 text-xs text-zinc-200 space-y-0.5">
                      {exp.redFlags.map((flag, idx) => (
                        <li key={idx}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rtl-content bg-white/[0.03] border border-white/[0.08] rounded-2xl p-3">
                  <h4 className="text-xs font-bold text-[#38BDF8] mb-1">چطور این سابقه را کاملاً واقعی و پراعتبار کنیم؟</h4>
                  <p className="text-xs text-zinc-200 leading-relaxed">{exp.credibilityFixFa}</p>
                </div>

                {exp.rewriteSuggestion && (
                  <div className="ltr-content bg-[#10B981]/8 border border-[#10B981]/25 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#10B981] uppercase tracking-wider">
                        Suggested High-Trust English Bullets
                      </span>
                      <button
                        onClick={() => handleCopy(exp.id, exp.rewriteSuggestion)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/30 text-[#10B981] text-[11px] font-bold cursor-pointer"
                      >
                        {copiedId === exp.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedId === exp.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-zinc-100 leading-relaxed">
                      {exp.rewriteSuggestion}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
