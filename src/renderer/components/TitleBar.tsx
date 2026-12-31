import React from 'react';
import {
  Minus,
  Square,
  X,
  Sparkles,
  Loader2,
  Sun,
  Moon,
  Monitor,
  Type,
  Globe,
  Cpu,
} from 'lucide-react';
import type { AiEngineStatus, FontScale, LinkedInSessionStatus, ThemeMode } from '@shared/types';
import appIcon from '../assets/icon.png';
import { api } from '../lib/api';

interface TitleBarProps {
  linkedinStatus?: LinkedInSessionStatus;
  aiStatus?: AiEngineStatus;
  themeMode: ThemeMode;
  fontScale: FontScale;
  isAuditing: boolean;
  onRunFullAudit: () => void;
  onOpenCookieDrawer: () => void;
  onOpenDiagnostics: () => void;
  onCycleTheme: () => void;
  onCycleFontScale: () => void;
}

const FONT_LABELS: Record<FontScale, string> = { sm: 'S', md: 'M', lg: 'L', xl: 'XL' };

export const TitleBar: React.FC<TitleBarProps> = ({
  linkedinStatus,
  aiStatus,
  themeMode,
  fontScale,
  isAuditing,
  onRunFullAudit,
  onOpenCookieDrawer,
  onOpenDiagnostics,
  onCycleTheme,
  onCycleFontScale,
}) => {
  const isAuth = Boolean(linkedinStatus?.authenticated);
  const aiReady = Boolean(aiStatus?.ready);

  return (
    <header className="h-12 shrink-0 titlebar-glass border-b border-white/[0.08] flex items-center justify-between px-3 gap-2 app-drag z-40">
      {/* Brand */}
      <div className="flex items-center gap-2.5 shrink-0">
        <img src={appIcon} alt="LinkPulse AI" className="w-6 h-6 rounded-lg shadow-sm" />
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-extrabold tracking-tight text-white">LinkPulse</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gradient-to-r from-[#0A66C2] to-[#38BDF8] text-white keep-white">
            AI
          </span>
        </div>
      </div>

      {/* Center Status Pills */}
      <div className="flex items-center gap-2 app-no-drag min-w-0">
        <button
          onClick={onOpenCookieDrawer}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
            isAuth
              ? 'bg-[#10B981]/12 border-[#10B981]/30 text-[#10B981] hover:bg-[#10B981]/20'
              : 'bg-[#F59E0B]/12 border-[#F59E0B]/30 text-[#F59E0B] hover:bg-[#F59E0B]/20'
          }`}
          title="مدیریت نشست و کوکی لینکدین"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isAuth ? 'bg-[#10B981] animate-pulse' : 'bg-[#F59E0B]'}`} />
          <Globe className="w-3 h-3" />
          <span className="truncate max-w-[140px]">
            {isAuth ? linkedinStatus?.profileName || 'LinkedIn Connected' : 'Session Expired'}
          </span>
        </button>

        <button
          onClick={onOpenDiagnostics}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
            aiReady
              ? 'bg-[#38BDF8]/12 border-[#38BDF8]/30 text-[#38BDF8] hover:bg-[#38BDF8]/20'
              : 'bg-[#F43F5E]/12 border-[#F43F5E]/30 text-[#F43F5E] hover:bg-[#F43F5E]/20'
          }`}
          title="تنظیمات و وضعیت موتور هوش مصنوعی"
        >
          <Cpu className="w-3 h-3" />
          <span className="truncate max-w-[130px]">
            {aiReady ? aiStatus?.provider.replace('_cli', '').toUpperCase() : 'AI Offline'}
          </span>
        </button>

        <button
          onClick={onRunFullAudit}
          disabled={isAuditing}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-[#0A66C2] via-[#0284C7] to-[#10B981] hover:opacity-95 text-white shadow-lg shadow-[#0A66C2]/25 transition disabled:opacity-60 cursor-pointer keep-white"
        >
          {isAuditing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
          <span>{isAuditing ? 'Auditing...' : 'Run Full Audit'}</span>
        </button>
      </div>

      {/* Right Tools & Window Controls */}
      <div className="flex items-center gap-1 app-no-drag shrink-0">
        <button
          onClick={onCycleFontScale}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono-num text-zinc-300 hover:bg-white/[0.08] transition cursor-pointer"
          title="تغییر اندازه فونت"
        >
          <Type className="w-3 h-3" />
          {FONT_LABELS[fontScale]}
        </button>

        <button
          onClick={onCycleTheme}
          className="p-1.5 rounded-lg text-zinc-300 hover:bg-white/[0.08] transition cursor-pointer"
          title={`تم فعلی: ${themeMode}`}
        >
          {themeMode === 'dark' ? (
            <Moon className="w-3.5 h-3.5" />
          ) : themeMode === 'light' ? (
            <Sun className="w-3.5 h-3.5" />
          ) : (
            <Monitor className="w-3.5 h-3.5" />
          )}
        </button>

        <div className="w-px h-4 bg-white/10 mx-1" />

        <button
          onClick={() => api.window.minimize()}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => api.window.maximize()}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
        >
          <Square className="w-3 h-3" />
        </button>
        <button
          onClick={() => api.window.close()}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#F43F5E] transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
