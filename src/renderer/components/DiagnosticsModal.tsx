import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  Cpu,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Key,
  Save,
  Briefcase,
  Gauge,
  CloudUpload,
  FolderOpen,
  ExternalLink,
  Clock,
} from 'lucide-react';
import type {
  AiEngineStatus,
  AiModelOption,
  AppSettingsMap,
  FontScale,
  GoogleDriveStatus,
  PreferredProviderSetting,
  ScanSpeedMode,
  ThemeMode,
} from '@shared/types';
import { api } from '../lib/api';

interface DiagnosticsModalProps {
  open: boolean;
  aiStatus?: AiEngineStatus;
  settings?: AppSettingsMap;
  onClose: () => void;
  onRefreshAll: () => void;
}

export const DiagnosticsModal: React.FC<DiagnosticsModalProps> = ({
  open,
  aiStatus,
  settings,
  onClose,
  onRefreshAll,
}) => {
  const [models, setModels] = useState<AiModelOption[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [preferredProvider, setPreferredProvider] = useState<PreferredProviderSetting>('auto');
  const [preferredModel, setPreferredModel] = useState('auto');
  const [timezone, setTimezone] = useState('America/New_York');
  const [targetRole, setTargetRole] = useState('');
  const [targetIndustry, setTargetIndustry] = useState('');
  const [scanSpeed, setScanSpeed] = useState<ScanSpeedMode>('balanced');
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [fontScale, setFontScale] = useState<FontScale>('md');
  const [keepAliveEnabled, setKeepAliveEnabled] = useState(true);
  const [apiKey, setApiKey] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [driveStatus, setDriveStatus] = useState<GoogleDriveStatus | null>(null);
  const [driveToken, setDriveToken] = useState('');
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveMsg, setDriveMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadDriveStatus = async () => {
    try {
      const st = await api.gdrive.getStatus();
      setDriveStatus(st);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!open) return;
    setPreferredProvider(settings?.preferredProvider || 'auto');
    setPreferredModel(settings?.preferredModel || 'auto');
    setTimezone(settings?.timezone || 'America/New_York');
    setTargetRole(settings?.targetRole || '');
    setTargetIndustry(settings?.targetIndustry || '');
    setScanSpeed(settings?.scanSpeed || 'balanced');
    setThemeMode(settings?.themeMode || 'dark');
    setFontScale(settings?.fontScale || 'md');
    setKeepAliveEnabled(settings?.keepAliveEnabled ?? true);
    loadModels(false);
    loadDriveStatus();
  }, [open, settings]);

  const loadModels = async (force: boolean) => {
    setLoadingModels(true);
    try {
      const list = await api.ai.listModels(force);
      setModels(list || []);
    } catch {
      setModels([{ id: 'auto', label: 'Auto (Recommended Default)', provider: 'auto' }]);
    } finally {
      setLoadingModels(false);
    }
  };

  if (!open) return null;

  const handleSave = async () => {
    await api.settings.update({
      preferredProvider,
      preferredModel,
      timezone,
      targetRole,
      targetIndustry,
      scanSpeed,
      themeMode,
      fontScale,
      keepAliveEnabled,
    });
    if (apiKey.trim()) {
      await api.settings.setApiKey(apiKey.trim());
      setApiKey('');
    }
    setSavedNotice('تنظیمات ذخیره شد ✓');
    onRefreshAll();
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleDrivePickFolder = async () => {
    const picked = await api.gdrive.pickFolder();
    if (picked) {
      await loadDriveStatus();
      setDriveMsg({ ok: true, text: `پوشه Google Drive ذخیره شد: ${picked}` });
    }
  };

  const handleDriveSaveToken = async () => {
    if (!driveToken.trim()) return;
    await api.gdrive.setToken(driveToken.trim());
    setDriveToken('');
    await loadDriveStatus();
    setDriveMsg({ ok: true, text: 'توکن Google Drive با DPAPI رمزنگاری و ذخیره شد ✓' });
  };

  const handleDriveBackupNow = async () => {
    setDriveBusy(true);
    setDriveMsg(null);
    try {
      const rec = await api.gdrive.backupNow('auto');
      await loadDriveStatus();
      setDriveMsg({
        ok: true,
        text: `بکاپ کامل با موفقیت ذخیره شد: ${rec.fileName}`,
      });
    } catch (err) {
      setDriveMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setDriveBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="glass-panel rounded-3xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0A66C2] to-[#38BDF8] flex items-center justify-center text-white keep-white">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Antigravity Engine & Settings</h2>
              <p className="text-[11px] text-zinc-400">Local AI providers, target role & preferences</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Detected Providers */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                Detected Local AI Engines
              </h3>
              <button
                onClick={() => loadModels(true)}
                disabled={loadingModels}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#38BDF8] hover:underline cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingModels ? 'animate-spin' : ''}`} />
                Refresh Models
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(aiStatus?.detectedProviders || []).map((p) => (
                <div
                  key={p.id}
                  className={`rounded-xl p-3 border ${
                    p.available
                      ? 'bg-[#10B981]/8 border-[#10B981]/25'
                      : 'bg-white/[0.03] border-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-white">{p.name}</span>
                    {p.available ? (
                      <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                    ) : (
                      <XCircle className="w-4 h-4 text-zinc-500" />
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-400 font-mono-num truncate">{p.details}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Provider & Model Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-200 block">
                Preferred AI Engine
              </label>
              <select
                value={preferredProvider}
                onChange={(e) => setPreferredProvider(e.target.value as PreferredProviderSetting)}
                className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2.5 text-xs text-white outline-none focus:border-[#38BDF8]"
              >
                <option value="auto">Auto (Best Available)</option>
                <option value="antigravity_cli">Antigravity CLI (agy)</option>
                <option value="claude_cli">Claude Code CLI (claude)</option>
                <option value="codex_cli">OpenAI Codex CLI (codex)</option>
                <option value="gemini_fallback">Gemini API / OAuth</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-200 block">
                Preferred Model (Live List)
              </label>
              <select
                value={preferredModel}
                onChange={(e) => setPreferredModel(e.target.value)}
                className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2.5 text-xs text-white outline-none focus:border-[#38BDF8]"
              >
                {models.length === 0 && <option value="auto">Auto (Recommended Default)</option>}
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Default Timezone */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
              Default Timezone (Tehran time shown in parentheses)
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#38BDF8]"
            >
              <option value="America/New_York">America/New_York (ET) + (Tehran)</option>
              <option value="America/Los_Angeles">America/Los_Angeles (PT) + (Tehran)</option>
              <option value="Europe/London">Europe/London (GMT/BST) + (Tehran)</option>
              <option value="Europe/Berlin">Europe/Berlin (CET) + (Tehran)</option>
              <option value="Asia/Tehran">Asia/Tehran (IRST)</option>
            </select>
          </div>

          {/* Target Positioning */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#38BDF8]" />
                Target Role (Optional)
              </label>
              <input
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Senior AI Engineer"
                className="w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#38BDF8]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-200 block">
                Target Industry (Optional)
              </label>
              <input
                value={targetIndustry}
                onChange={(e) => setTargetIndustry(e.target.value)}
                placeholder="e.g. FinTech / SaaS / AI"
                className="w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#38BDF8]"
              />
            </div>
          </div>

          {/* Scan Speed, Theme, Font */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-[#10B981]" />
                Scan Speed
              </label>
              <select
                value={scanSpeed}
                onChange={(e) => setScanSpeed(e.target.value as ScanSpeedMode)}
                className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="fast">Fast (1.5–2.4s)</option>
                <option value="balanced">Balanced (2.2–3.8s)</option>
                <option value="stealth">Stealth (3.4–5.2s)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-200 block">Theme</label>
              <select
                value={themeMode}
                onChange={(e) => setThemeMode(e.target.value as ThemeMode)}
                className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="dark">Dark Obsidian</option>
                <option value="light">Light Glass</option>
                <option value="system">System Default</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-200 block">Font Scale</label>
              <select
                value={fontScale}
                onChange={(e) => setFontScale(e.target.value as FontScale)}
                className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="sm">Compact (14px)</option>
                <option value="md">Default (16px)</option>
                <option value="lg">Large (18px)</option>
                <option value="xl">Extra Large (20px)</option>
              </select>
            </div>
          </div>

          {/* Keep-alive toggle */}
          <label className="flex items-center justify-between glass-card rounded-xl px-4 py-3 cursor-pointer">
            <div className="rtl-content">
              <span className="text-xs font-bold text-white block">نگهبان خودکار نشست لینکدین</span>
              <span className="text-[11px] text-zinc-400">
                کوکی‌ها را رمزنگاری‌شده با DPAPI نگه می‌دارد تا نشست منقضی نشود.
              </span>
            </div>
            <input
              type="checkbox"
              checked={keepAliveEnabled}
              onChange={(e) => setKeepAliveEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#10B981]"
            />
          </label>

          {/* Optional Gemini API Key */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-[#F59E0B]" />
              Optional Fallback GEMINI_API_KEY
              {settings?.hasGeminiApiKey && (
                <span className="text-[10px] text-[#10B981] font-mono-num">(saved ✓)</span>
              )}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIza... (Encrypted via Windows DPAPI)"
              className="w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-xs font-mono-num text-white placeholder-zinc-500 outline-none focus:border-[#38BDF8]"
            />
          </div>

          {/* Google Drive Cloud Backup */}
          <div className="glass-card rounded-2xl p-4 space-y-3 border-[#38BDF8]/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CloudUpload className="w-4 h-4 text-[#38BDF8]" />
                <div>
                  <h3 className="text-xs font-bold text-white">Google Drive Cloud Backup</h3>
                  <p className="text-[10px] text-zinc-400">
                    Desktop Sync (no token) or Direct Drive REST API v3 (DPAPI token)
                  </p>
                </div>
              </div>
              <button
                onClick={handleDriveBackupNow}
                disabled={driveBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10B981] hover:opacity-95 text-white keep-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                {driveBusy ? 'Backing up...' : 'Backup Now'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-zinc-400">Desktop Folder:</span>
              <span className="font-mono-num text-zinc-200 truncate max-w-[260px]" dir="ltr">
                {driveStatus?.desktopDrivePath || 'Not detected'}
              </span>
              <button
                onClick={handleDrivePickFolder}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#38BDF8] font-semibold cursor-pointer"
              >
                <FolderOpen className="w-3 h-3" />
                Pick Folder
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="password"
                value={driveToken}
                onChange={(e) => setDriveToken(e.target.value)}
                placeholder={
                  driveStatus?.hasApiToken
                    ? 'OAuth Token saved ✓ (paste to replace)'
                    : 'Optional Google Drive OAuth Access Token'
                }
                className="flex-1 rounded-xl bg-black/35 border border-white/12 px-3 py-1.5 text-[11px] font-mono-num text-white placeholder-zinc-500 outline-none focus:border-[#38BDF8]"
              />
              <button
                onClick={handleDriveSaveToken}
                disabled={!driveToken.trim()}
                className="px-3 py-1.5 rounded-xl bg-[#0A66C2] text-white keep-white text-[11px] font-bold disabled:opacity-40 cursor-pointer"
              >
                Save
              </button>
              <button
                onClick={() => api.gdrive.openOAuthHelp()}
                className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                title="Open Google OAuth Playground"
              >
                <ExternalLink className="w-3 h-3" />
                Token
              </button>
            </div>

            {driveMsg && (
              <div
                className={`text-[11px] rtl-content px-3 py-2 rounded-xl border ${
                  driveMsg.ok
                    ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]'
                    : 'bg-[#F43F5E]/10 border-[#F43F5E]/30 text-[#F43F5E]'
                }`}
              >
                {driveMsg.text}
              </div>
            )}

            {driveStatus && driveStatus.backups.length > 0 && (
              <div className="max-h-24 overflow-y-auto space-y-1 text-[10px] font-mono-num text-zinc-400">
                {driveStatus.backups.slice(0, 4).map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white/[0.03]"
                  >
                    <span className="truncate">{b.fileName}</span>
                    <span className="text-[#10B981] shrink-0">{b.provider.replace('google_drive_', '')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-between">
          <span className="text-xs text-[#10B981] font-semibold">{savedNotice}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-xs font-bold text-white cursor-pointer keep-white"
            >
              <Save className="w-3.5 h-3.5" />
              Save Settings
            </button>
          </div>
        </div>
        </motion.div>
      </motion.div>
  );
};
