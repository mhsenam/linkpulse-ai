import React, { useState } from 'react';
import { Images, Maximize2, FileText } from 'lucide-react';
import type { CaptureRunRecord, CapturedScreenshotRecord } from '@shared/types';
import { useLocalImage } from '../lib/imageCache';
import { formatShortDate, SECTION_LABELS } from '../lib/format';

interface CaptureVaultPageProps {
  runs: CaptureRunRecord[];
  onInspectShot: (shot: CapturedScreenshotRecord) => void;
}

const VaultCard: React.FC<{
  shot: CapturedScreenshotRecord;
  onInspect: () => void;
}> = ({ shot, onInspect }) => {
  const src = useLocalImage(shot.filePath);
  const [showDom, setShowDom] = useState(false);

  return (
    <div className="glass-card rounded-3xl overflow-hidden flex flex-col">
      <div
        className="h-44 media-frame relative group cursor-pointer overflow-hidden"
        onClick={onInspect}
      >
        {src ? (
          <img src={src} alt={shot.sectionType} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
            No image saved
          </div>
        )}
        <div className="absolute inset-0 bg-black/40 scrim-dark opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 text-white keep-white text-xs font-bold">
            <Maximize2 className="w-3.5 h-3.5" /> Inspect &amp; Ask AI
          </span>
        </div>
      </div>

      <div className="p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-white">
            {SECTION_LABELS[shot.sectionType]?.en || shot.sectionType}
          </span>
          <button
            onClick={() => setShowDom((v) => !v)}
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#38BDF8] hover:underline cursor-pointer"
          >
            <FileText className="w-3 h-3" />
            {showDom ? 'Hide DOM' : 'View DOM'}
          </button>
        </div>
        <p className="text-[10px] font-mono-num text-zinc-500 truncate" dir="ltr">
          {shot.pageUrl}
        </p>
        {showDom && (
          <pre
            dir="ltr"
            className="text-[10px] font-mono-num text-zinc-300 bg-black/35 rounded-xl p-2.5 max-h-40 overflow-y-auto whitespace-pre-wrap"
          >
            {shot.domTextExcerpt || '(Empty DOM excerpt)'}
          </pre>
        )}
      </div>
    </div>
  );
};

export const CaptureVaultPage: React.FC<CaptureVaultPageProps> = ({ runs, onInspectShot }) => {
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const activeRun = runs.find((r) => r.id === selectedRunId) || runs[0];
  const screenshots = activeRun?.screenshots || [];

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#38BDF8] to-[#0A66C2] flex items-center justify-center text-white keep-white">
            <Images className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">Capture Vault</h1>
            <p className="text-xs text-zinc-400">
              High-DPI Screenshots &amp; Extracted DOM Stored Locally in SQLite
            </p>
          </div>
        </div>

        {runs.length > 0 && (
          <select
            value={activeRun?.id || ''}
            onChange={(e) => setSelectedRunId(Number(e.target.value))}
            className="rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white font-mono-num outline-none"
          >
            {runs.map((r) => (
              <option key={r.id} value={r.id}>
                Run #{r.id} — {r.mode} ({formatShortDate(r.startedAt)}) [{r.screenshots?.length ?? 0} shots]
              </option>
            ))}
          </select>
        )}
      </div>

      {screenshots.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center text-xs text-zinc-400 rtl-content">
          هنوز اسکرین‌شاتی در دیتابیس محلی ذخیره نشده است.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {screenshots.map((shot) => (
            <VaultCard key={shot.id} shot={shot} onInspect={() => onInspectShot(shot)} />
          ))}
        </div>
      )}
    </div>
  );
};
