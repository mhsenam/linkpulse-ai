import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Sparkles,
  Globe,
  KeyRound,
  LayoutDashboard,
  Eye,
  ShieldCheck,
  PenTool,
  Flame,
  Images,
  FileText,
  Download,
  Settings,
  Brain,
} from 'lucide-react';
import type { AppRoute } from './Sidebar';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (r: AppRoute) => void;
  onRunFullAudit: () => void;
  onStartAutoScan: () => void;
  onOpenCookies: () => void;
  onOpenDiagnostics: () => void;
  onExport: (format: 'md' | 'pdf') => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  onRunFullAudit,
  onStartAutoScan,
  onOpenCookies,
  onOpenDiagnostics,
  onExport,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  if (!open) return null;

  const commands = [
    { id: 'audit', label: 'Run Full Multimodal Audit (All 5 Modules)', icon: Sparkles, run: onRunFullAudit },
    { id: 'scan', label: 'Start LinkedIn Auto-Scan (Screenshots + DOM)', icon: Globe, run: onStartAutoScan },
    { id: 'cookies', label: 'Import LinkedIn Cookies (li_at / JSON / Netscape)', icon: KeyRound, run: onOpenCookies },
    { id: 'dash', label: 'Go to Executive Dashboard', icon: LayoutDashboard, run: () => onNavigate('dashboard') },
    { id: 'browser', label: 'Go to LinkedIn Browser Workspace', icon: Globe, run: () => onNavigate('browser') },
    { id: 'chat', label: 'Open AI Strategist Chat (Neural Memory)', icon: Brain, run: () => onNavigate('chat') },
    { id: 'visual', label: 'Go to Visual Branding Audit', icon: Eye, run: () => onNavigate('visual') },
    { id: 'cred', label: 'Go to Experience Credibility Audit', icon: ShieldCheck, run: () => onNavigate('credibility') },
    { id: 'rewrite', label: 'Go to Rewrite Studio (Before / After)', icon: PenTool, run: () => onNavigate('rewrites') },
    { id: 'content', label: 'Go to Posts & 2027 Algorithm Audit', icon: Flame, run: () => onNavigate('content') },
    { id: 'vault', label: 'Go to Capture Vault', icon: Images, run: () => onNavigate('vault') },
    { id: 'exp-md', label: 'Export Full Audit as Markdown (.md)', icon: FileText, run: () => onExport('md') },
    { id: 'exp-pdf', label: 'Export Full Audit as Executive PDF (.pdf)', icon: Download, run: () => onExport('pdf') },
    { id: 'settings', label: 'Open AI Diagnostics & Settings', icon: Settings, run: onOpenDiagnostics },
  ];

  const filtered = commands.filter((c) =>
    c.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14 }}
      className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: -12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className="glass-panel rounded-2xl w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-[#38BDF8]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].run();
                onClose();
              }
            }}
            placeholder="جستجو یا اجرای دستور... (Esc برای بستن)"
            className="flex-1 bg-transparent text-sm text-white placeholder-zinc-500 outline-none"
          />
        </div>
        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {filtered.map((cmd) => {
            const Icon = cmd.icon;
            return (
              <button
                key={cmd.id}
                onClick={() => {
                  cmd.run();
                  onClose();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-zinc-200 hover:bg-[#0A66C2]/15 transition cursor-pointer text-left"
              >
                <Icon className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>{cmd.label}</span>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-8 text-center text-xs text-zinc-500">موردی پیدا نشد</div>
          )}
        </div>
        </motion.div>
      </motion.div>
  );
};
