import React from 'react';
import { Loader2, StopCircle, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { CapturedScreenshotRecord, ScanProgressEvent } from '@shared/types';
import { useLocalImage } from '../lib/imageCache';
import { SECTION_LABELS } from '../lib/format';

const MiniThumb: React.FC<{ shot: CapturedScreenshotRecord }> = ({ shot }) => {
  const src = useLocalImage(shot.filePath);
  return (
    <div className="w-16 h-11 rounded-lg overflow-hidden media-frame shrink-0 relative">
      {src ? (
        <img src={src} alt={shot.sectionType} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[9px] text-zinc-500">...</div>
      )}
      <span className="absolute inset-x-0 bottom-0 text-[8px] font-mono-num bg-black/70 text-white keep-white text-center truncate px-0.5">
        {SECTION_LABELS[shot.sectionType]?.en.split(' ')[0] || shot.sectionType}
      </span>
    </div>
  );
};

interface ScanProgressHudProps {
  event: ScanProgressEvent | null;
  filmstrip: CapturedScreenshotRecord[];
  onCancel: () => void;
}

export const ScanProgressHud: React.FC<ScanProgressHudProps> = ({
  event,
  filmstrip,
  onCancel,
}) => {
  if (!event) return null;
  const pct =
    event.totalSteps > 0 ? Math.min(100, Math.round((event.stepIndex / event.totalSteps) * 100)) : 0;
  const active = ['navigating', 'settling', 'scrolling', 'capturing', 'extracting'].includes(
    event.stage
  );

  return (
    <div className="glass-panel rounded-2xl p-3.5 border border-[#38BDF8]/30 shadow-2xl space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 rtl-content">
          {active && <Loader2 className="w-4 h-4 text-[#38BDF8] animate-spin shrink-0" />}
          {event.stage === 'completed' && <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />}
          {(event.stage === 'error' || event.stage === 'cancelled') && (
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
          )}
          <span className="text-xs font-bold text-white truncate">{event.label}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-mono-num text-[#38BDF8] font-bold">
            {event.stepIndex}/{event.totalSteps} ({pct}%)
          </span>
          {active && (
            <button
              onClick={onCancel}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F43F5E]/20 hover:bg-[#F43F5E]/30 text-[#F43F5E] text-[11px] font-bold cursor-pointer"
            >
              <StopCircle className="w-3.5 h-3.5" />
              توقف
            </button>
          )}
        </div>
      </div>

      <div className="h-1.5 rounded-full progress-track overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            event.stage === 'error'
              ? 'bg-[#F43F5E]'
              : event.stage === 'completed'
              ? 'bg-[#10B981]'
              : 'bg-gradient-to-r from-[#0A66C2] via-[#38BDF8] to-[#10B981]'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {filmstrip.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {filmstrip.map((shot) => (
            <MiniThumb key={shot.id} shot={shot} />
          ))}
        </div>
      )}

      {event.error && (
        <p className="text-[11px] text-[#F43F5E] rtl-content bg-[#F43F5E]/10 rounded-lg p-2">
          {event.error}
        </p>
      )}
    </div>
  );
};
