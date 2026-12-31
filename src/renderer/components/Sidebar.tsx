import React from 'react';
import {
  LayoutDashboard,
  Globe,
  Eye,
  ShieldCheck,
  PenTool,
  Flame,
  Images,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  KeyRound,
  Settings,
  Loader2,
  Brain,
} from 'lucide-react';
import { useAiJobs } from '../context/AiJobsContext';

export type AppRoute =
  | 'dashboard'
  | 'browser'
  | 'chat'
  | 'visual'
  | 'credibility'
  | 'rewrites'
  | 'content'
  | 'vault';

interface SidebarProps {
  route: AppRoute;
  collapsed: boolean;
  onSelectRoute: (r: AppRoute) => void;
  onToggleCollapse: () => void;
  onOpenCommandPalette: () => void;
  onOpenCookieDrawer: () => void;
  onOpenDiagnostics: () => void;
}

const NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  sub: string;
  icon: React.FC<{ className?: string }>;
  jobKey?: 'fullAudit' | 'visual' | 'credibility' | 'rewrites' | 'posts' | 'ideas';
}> = [
  { id: 'dashboard', label: 'Dashboard', sub: 'Score & Plan', icon: LayoutDashboard, jobKey: 'fullAudit' },
  { id: 'browser', label: 'LinkedIn Browser', sub: 'Live & Auto-Scan', icon: Globe },
  { id: 'chat', label: 'AI Strategist', sub: 'Neural Memory Chat', icon: Brain },
  { id: 'visual', label: 'Visual Branding', sub: 'Photo & Banner', icon: Eye, jobKey: 'visual' },
  { id: 'credibility', label: 'Credibility Audit', sub: 'Red Flags & Trust', icon: ShieldCheck, jobKey: 'credibility' },
  { id: 'rewrites', label: 'Rewrite Studio', sub: 'Before vs After', icon: PenTool, jobKey: 'rewrites' },
  { id: 'content', label: 'Posts & Algorithm', sub: '2027 Signals & Ideas', icon: Flame, jobKey: 'posts' },
  { id: 'vault', label: 'Capture Vault', sub: 'Screenshots & DOM', icon: Images },
];

export const Sidebar: React.FC<SidebarProps> = ({
  route,
  collapsed,
  onSelectRoute,
  onToggleCollapse,
  onOpenCommandPalette,
  onOpenCookieDrawer,
  onOpenDiagnostics,
}) => {
  const { running, chatSending } = useAiJobs();

  return (
    <aside
      className={`shrink-0 flex flex-col gap-2 p-2.5 transition-all duration-200 ${
        collapsed ? 'w-[72px]' : 'w-[238px]'
      }`}
    >
      <div className="glass-card rounded-2xl flex-1 flex flex-col p-2 gap-1.5 overflow-hidden">
        {/* Search / Command Palette */}
        <button
          onClick={onOpenCommandPalette}
          className={`flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-zinc-400 hover:text-white transition cursor-pointer ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
          title="Command Palette (Ctrl+K)"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span className="text-xs truncate">Command...</span>}
          </span>
          {!collapsed && (
            <kbd className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-white/[0.07] text-zinc-400">
              Ctrl+K
            </kbd>
          )}
        </button>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1 mt-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            const busy =
              item.id === 'chat' ? chatSending : item.jobKey ? running[item.jobKey] : false;
            return (
              <button
                key={item.id}
                onClick={() => onSelectRoute(item.id)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl transition cursor-pointer ${
                  collapsed ? 'justify-center' : 'justify-between'
                } ${
                  active
                    ? 'bg-gradient-to-r from-[#0A66C2] to-[#0284C7] text-white shadow-lg shadow-[#0A66C2]/25 keep-white'
                    : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                }`}
                title={collapsed ? item.label : undefined}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && (
                    <span className="text-left min-w-0">
                      <span className="block text-xs font-bold leading-tight truncate">{item.label}</span>
                      <span
                        className={`block text-[10px] truncate ${
                          active ? 'text-white/80' : 'text-zinc-500'
                        }`}
                      >
                        {item.sub}
                      </span>
                    </span>
                  )}
                </span>
                {!collapsed && busy && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              </button>
            );
          })}
        </nav>

        {/* Footer quick actions */}
        <div className="pt-2 border-t border-white/[0.07] space-y-1">
          <button
            onClick={onOpenCookieDrawer}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/[0.06] transition cursor-pointer ${
              collapsed ? 'justify-center' : ''
            }`}
            title="Import Cookies / Manage Session"
          >
            <KeyRound className="w-4 h-4 text-[#10B981] shrink-0" />
            {!collapsed && <span className="text-xs font-semibold">Cookies & Session</span>}
          </button>

          <button
            onClick={onOpenDiagnostics}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/[0.06] transition cursor-pointer ${
              collapsed ? 'justify-center' : ''
            }`}
            title="Settings & AI Engine"
          >
            <Settings className="w-4 h-4 text-[#38BDF8] shrink-0" />
            {!collapsed && <span className="text-xs font-semibold">AI & Settings</span>}
          </button>

          <button
            onClick={onToggleCollapse}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] transition cursor-pointer ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-3.5 h-3.5" />
            ) : (
              <>
                <PanelLeftClose className="w-3.5 h-3.5" />
                <span className="text-[11px]">Collapse</span>
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
};
