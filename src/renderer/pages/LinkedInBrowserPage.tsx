import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Home,
  KeyRound,
  Camera,
  Radar,
  Loader2,
  Globe,
} from 'lucide-react';
import type { CapturedScreenshotRecord, ScanProgressEvent } from '@shared/types';
import { api } from '../lib/api';
import { ScanProgressHud } from '../components/ScanProgressHud';
import { useLocalImage } from '../lib/imageCache';
import { SECTION_LABELS } from '../lib/format';

interface LinkedInBrowserPageProps {
  active: boolean;
  overlayOpen: boolean;
  scanEvent: ScanProgressEvent | null;
  isScanning: boolean;
  filmstrip: CapturedScreenshotRecord[];
  onStartAutoScan: () => void;
  onCancelScan: () => void;
  onManualSnap: () => Promise<void>;
  onOpenCookieDrawer: () => void;
  onInspectShot: (shot: CapturedScreenshotRecord) => void;
}

const FilmThumb: React.FC<{
  shot: CapturedScreenshotRecord;
  onClick: () => void;
}> = ({ shot, onClick }) => {
  const src = useLocalImage(shot.filePath);
  return (
    <button
      onClick={onClick}
      className="w-24 h-14 rounded-xl overflow-hidden border border-white/15 hover:border-[#38BDF8] bg-black/40 shrink-0 relative group cursor-pointer transition"
      title={shot.pageUrl}
    >
      {src ? (
        <img src={src} alt={shot.sectionType} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-500">...</div>
      )}
      <span className="absolute inset-x-0 bottom-0 bg-black/70 text-[9px] text-white keep-white text-center px-1 truncate">
        {SECTION_LABELS[shot.sectionType]?.en || shot.sectionType}
      </span>
    </button>
  );
};

export const LinkedInBrowserPage: React.FC<LinkedInBrowserPageProps> = ({
  active,
  overlayOpen,
  scanEvent,
  isScanning,
  filmstrip,
  onStartAutoScan,
  onCancelScan,
  onManualSnap,
  onOpenCookieDrawer,
  onInspectShot,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [urlInput, setUrlInput] = useState('https://www.linkedin.com/in/me/');
  const [snapping, setSnapping] = useState(false);

  useEffect(() => {
    const unsub = api.linkedin.onUrlChanged((u) => setUrlInput(u));
    return unsub;
  }, []);

  // Sync WebContentsView visibility & bounds cleanly (hide whenever route != browser OR any modal/drawer is open)
  useEffect(() => {
    const shouldShow = active && !overlayOpen;
    api.linkedin.setVisible(shouldShow).catch(() => {});

    if (!shouldShow) return;

    const updateBounds = () => {
      const el = mountRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width > 50 && r.height > 50) {
        api.linkedin.setBounds({
          x: r.left,
          y: r.top,
          width: r.width,
          height: r.height,
        });
      }
    };

    updateBounds();
    const ro = new ResizeObserver(updateBounds);
    if (mountRef.current) ro.observe(mountRef.current);
    window.addEventListener('resize', updateBounds);
    const t = setTimeout(updateBounds, 120);

    return () => {
      clearTimeout(t);
      ro.disconnect();
      window.removeEventListener('resize', updateBounds);
    };
  }, [active, overlayOpen, scanEvent, filmstrip.length]);

  useEffect(() => {
    return () => {
      api.linkedin.setVisible(false).catch(() => {});
    };
  }, []);

  const handleGo = () => {
    const u = urlInput.trim();
    if (!u) return;
    api.linkedin.navigate(u);
  };

  const handleSnap = async () => {
    setSnapping(true);
    try {
      await onManualSnap();
    } finally {
      setSnapping(false);
    }
  };

  return (
    <div className="h-full flex flex-col gap-2.5 p-3">
      {/* Floating Glass HUD Bar */}
      <div className="glass-card rounded-2xl px-3 py-2 flex flex-wrap items-center gap-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => api.linkedin.back()}
            className="p-1.5 rounded-lg text-zinc-300 hover:bg-white/[0.08] cursor-pointer"
            title="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => api.linkedin.forward()}
            className="p-1.5 rounded-lg text-zinc-300 hover:bg-white/[0.08] cursor-pointer"
            title="Forward"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => api.linkedin.reload()}
            className="p-1.5 rounded-lg text-zinc-300 hover:bg-white/[0.08] cursor-pointer"
            title="Reload"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => api.linkedin.navigate('https://www.linkedin.com/in/me/')}
            className="p-1.5 rounded-lg text-[#38BDF8] hover:bg-[#38BDF8]/15 cursor-pointer"
            title="My Profile (/in/me/)"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-w-[200px] flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/35 border border-white/10">
          <Globe className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleGo()}
            dir="ltr"
            className="flex-1 bg-transparent text-xs font-mono-num text-zinc-200 outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onOpenCookieDrawer}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/30 text-[#10B981] text-xs font-bold cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Import Cookies
          </button>

          <button
            onClick={handleSnap}
            disabled={snapping || isScanning}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {snapping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
            Snap Screen
          </button>

          <button
            onClick={onStartAutoScan}
            disabled={isScanning}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#0A66C2] to-[#38BDF8] text-white text-xs font-bold shadow-lg shadow-[#0A66C2]/25 hover:opacity-95 disabled:opacity-60 cursor-pointer keep-white"
          >
            {isScanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Radar className="w-3.5 h-3.5" />}
            {isScanning ? 'Scanning...' : 'Start Full Auto-Scan'}
          </button>
        </div>
      </div>

      {/* Live Scan Progress HUD */}
      {scanEvent && (
        <ScanProgressHud event={scanEvent} filmstrip={filmstrip} onCancel={onCancelScan} />
      )}

      {/* Embedded WebContentsView Mount Frame */}
      <div
        ref={mountRef}
        className="flex-1 min-h-0 rounded-2xl overflow-hidden browser-viewport-surface relative flex items-center justify-center"
      >
        {overlayOpen && (
          <div className="px-4 py-2 rounded-full glass-card text-xs text-zinc-400 rtl-content">
            مرورگر به‌طور موقت پشت پنجره بازشده مخفی شده است...
          </div>
        )}
      </div>

      {/* Capture Filmstrip */}
      {filmstrip.length > 0 && !scanEvent && (
        <div className="glass-card rounded-2xl px-3 py-2 flex items-center gap-2 overflow-x-auto shrink-0">
          <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider shrink-0">
            Captures ({filmstrip.length})
          </span>
          {filmstrip.map((shot) => (
            <FilmThumb key={shot.id} shot={shot} onClick={() => onInspectShot(shot)} />
          ))}
        </div>
      )}
    </div>
  );
};
