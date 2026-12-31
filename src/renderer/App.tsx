import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import type {
  CapturedScreenshotRecord,
  ContentIdeaStatus,
  FontScale,
  ScanProgressEvent,
  ThemeMode,
} from '@shared/types';
import { api } from './lib/api';
import { AiJobsProvider, useAiJobs } from './context/AiJobsContext';
import { TitleBar } from './components/TitleBar';
import { Sidebar, type AppRoute } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { CookieDrawer } from './components/CookieDrawer';
import { DiagnosticsModal } from './components/DiagnosticsModal';
import { LightboxModal } from './components/LightboxModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LinkedInBrowserPage } from './pages/LinkedInBrowserPage';

// Lazy-load analysis pages for fast startup & Vite chunk splitting
const DashboardPage = React.lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const StrategistChatPage = React.lazy(() =>
  import('./pages/StrategistChatPage').then((m) => ({ default: m.StrategistChatPage }))
);
const VisualBrandingPage = React.lazy(() =>
  import('./pages/VisualBrandingPage').then((m) => ({ default: m.VisualBrandingPage }))
);
const CredibilityAuditPage = React.lazy(() =>
  import('./pages/CredibilityAuditPage').then((m) => ({ default: m.CredibilityAuditPage }))
);
const RewriteStudioPage = React.lazy(() =>
  import('./pages/RewriteStudioPage').then((m) => ({ default: m.RewriteStudioPage }))
);
const ContentAlgorithmPage = React.lazy(() =>
  import('./pages/ContentAlgorithmPage').then((m) => ({ default: m.ContentAlgorithmPage }))
);
const CaptureVaultPage = React.lazy(() =>
  import('./pages/CaptureVaultPage').then((m) => ({ default: m.CaptureVaultPage }))
);

const PageLoader: React.FC = () => (
  <div className="h-full w-full flex items-center justify-center">
    <Loader2 className="w-6 h-6 text-[#38BDF8] animate-spin" />
  </div>
);

const THEME_CYCLE: ThemeMode[] = ['dark', 'light', 'system'];
const FONT_CYCLE: FontScale[] = ['sm', 'md', 'lg', 'xl'];

function resolveTheme(mode: ThemeMode): 'dark' | 'light' {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return mode;
}

const AppShell: React.FC = () => {
  const qc = useQueryClient();
  const { running, liveMessage, anyRunning, runJob } = useAiJobs();

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [cookieDrawerOpen, setCookieDrawerOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [lightboxShot, setLightboxShot] = useState<CapturedScreenshotRecord | null>(null);
  const [toast, setToast] = useState<string>('');

  const [scanEvent, setScanEvent] = useState<ScanProgressEvent | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [filmstrip, setFilmstrip] = useState<CapturedScreenshotRecord[]>([]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }, []);

  const { data: settings, refetch: refetchSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.settings.get(),
  });

  const { data: linkedinStatus, refetch: refetchLinkedIn } = useQuery({
    queryKey: ['linkedin-status'],
    queryFn: () => api.linkedin.getStatus(),
    refetchInterval: 10_000,
  });

  const { data: keepAliveStatus, refetch: refetchKeepAlive } = useQuery({
    queryKey: ['keepalive-status'],
    queryFn: () => api.keepAlive.getStatus(),
    refetchInterval: 30_000,
  });

  const { data: aiStatus, refetch: refetchAi } = useQuery({
    queryKey: ['ai-status'],
    queryFn: () => api.ai.getStatus(),
    refetchInterval: 60_000,
  });

  const { data: summary } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => api.db.getDashboardSummary(),
  });

  const { data: ideas = [] } = useQuery({
    queryKey: ['content-ideas'],
    queryFn: () => api.db.getContentIdeas(),
  });

  useEffect(() => {
    if (filmstrip.length === 0 && summary?.latestRun?.screenshots?.length) {
      setFilmstrip(summary.latestRun.screenshots);
    }
  }, [summary?.latestRun?.screenshots, filmstrip.length]);

  useEffect(() => {
    const mode = settings?.themeMode || 'dark';
    document.documentElement.setAttribute('data-theme', resolveTheme(mode));
    document.documentElement.setAttribute('data-font-scale', settings?.fontScale || 'md');
  }, [settings?.themeMode, settings?.fontScale]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setCookieDrawerOpen(false);
        setDiagnosticsOpen(false);
        setLightboxShot(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const unsub = api.capture.onProgress((ev) => {
      setScanEvent(ev);
      if (ev.latestScreenshot) {
        setFilmstrip((prev) => {
          if (prev.some((s) => s.id === ev.latestScreenshot!.id)) return prev;
          return [...prev, ev.latestScreenshot!];
        });
      }
      if (ev.stage === 'completed' || ev.stage === 'cancelled' || ev.stage === 'error') {
        setIsScanning(false);
        qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
        qc.invalidateQueries({ queryKey: ['linkedin-status'] });
        qc.invalidateQueries({ queryKey: ['neural-memory'] });
        if (ev.stage === 'completed') {
          showToast('اسکن کامل لینکدین با موفقیت انجام شد ✓');
          setTimeout(() => setScanEvent(null), 4000);
        }
      }
    });
    return unsub;
  }, [qc, showToast]);

  const handleStartAutoScan = async () => {
    if (isScanning) return;
    setRoute('browser');
    setIsScanning(true);
    setFilmstrip([]);
    try {
      await api.capture.startFullAutoScan();
    } catch (err) {
      setIsScanning(false);
      showToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleManualSnap = async () => {
    try {
      const res = await api.capture.manualSnap();
      setFilmstrip((prev) => [...prev, res.screenshot]);
      await qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
      showToast('اسکرین‌شات صفحه فعلی ذخیره شد ✓');
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleExport = async (format: 'md' | 'pdf') => {
    try {
      const res = await api.export.fullReport(format);
      if (res.saved) {
        showToast(`گزارش ${format.toUpperCase()} با موفقیت ذخیره شد ✓`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleToggleAction = async (reportId: number, itemId: string) => {
    await api.db.toggleActionItem(reportId, itemId);
    await qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const handleUpdateIdeaStatus = async (id: number, status: ContentIdeaStatus) => {
    await api.db.updateIdeaStatus(id, status);
    await qc.invalidateQueries({ queryKey: ['content-ideas'] });
  };

  const handleDeleteIdea = async (id: number) => {
    await api.db.deleteIdea(id);
    await qc.invalidateQueries({ queryKey: ['content-ideas'] });
  };

  const handleCycleTheme = async () => {
    const cur = settings?.themeMode || 'dark';
    const next = THEME_CYCLE[(THEME_CYCLE.indexOf(cur) + 1) % THEME_CYCLE.length];
    await api.settings.update({ themeMode: next });
    refetchSettings();
  };

  const handleCycleFontScale = async () => {
    const cur = settings?.fontScale || 'md';
    const next = FONT_CYCLE[(FONT_CYCLE.indexOf(cur) + 1) % FONT_CYCLE.length];
    await api.settings.update({ fontScale: next });
    refetchSettings();
  };

  const overlayOpen = commandOpen || cookieDrawerOpen || diagnosticsOpen || Boolean(lightboxShot);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      <TitleBar
        linkedinStatus={linkedinStatus}
        aiStatus={aiStatus}
        themeMode={settings?.themeMode || 'dark'}
        fontScale={settings?.fontScale || 'md'}
        isAuditing={running.fullAudit}
        onRunFullAudit={() => {
          setRoute('dashboard');
          runJob('fullAudit');
        }}
        onOpenCookieDrawer={() => setCookieDrawerOpen(true)}
        onOpenDiagnostics={() => setDiagnosticsOpen(true)}
        onCycleTheme={handleCycleTheme}
        onCycleFontScale={handleCycleFontScale}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <Sidebar
          route={route}
          collapsed={sidebarCollapsed}
          onSelectRoute={setRoute}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onOpenCookieDrawer={() => setCookieDrawerOpen(true)}
          onOpenDiagnostics={() => setDiagnosticsOpen(true)}
        />

        <main className="flex-1 min-w-0 min-h-0 relative overflow-hidden">
          <ErrorBoundary resetKey={route}>
            <Suspense fallback={<PageLoader />}>
              <AnimatePresence mode="wait">
                {route === 'dashboard' && (
                  <motion.div
                    key="dashboard"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="h-full w-full"
                  >
                    <DashboardPage
                      summary={summary}
                      onNavigate={setRoute}
                      onToggleAction={handleToggleAction}
                      onExport={handleExport}
                    />
                  </motion.div>
                )}
                {route === 'chat' && (
                  <motion.div
                    key="chat"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="h-full w-full"
                  >
                    <StrategistChatPage />
                  </motion.div>
                )}
                {route === 'visual' && (
                  <motion.div
                    key="visual"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="h-full w-full"
                  >
                    <VisualBrandingPage summary={summary} />
                  </motion.div>
                )}
                {route === 'credibility' && (
                  <motion.div
                    key="credibility"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="h-full w-full"
                  >
                    <CredibilityAuditPage summary={summary} />
                  </motion.div>
                )}
                {route === 'rewrites' && (
                  <motion.div
                    key="rewrites"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="h-full w-full"
                  >
                    <RewriteStudioPage summary={summary} />
                  </motion.div>
                )}
                {route === 'content' && (
                  <motion.div
                    key="content"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="h-full w-full"
                  >
                    <ContentAlgorithmPage
                      summary={summary}
                      ideas={ideas}
                      onUpdateIdeaStatus={handleUpdateIdeaStatus}
                      onDeleteIdea={handleDeleteIdea}
                    />
                  </motion.div>
                )}
                {route === 'vault' && (
                  <motion.div
                    key="vault"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="h-full w-full"
                  >
                    <CaptureVaultPage
                      runs={summary?.runs || []}
                      onInspectShot={(s) => setLightboxShot(s)}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </Suspense>
            <div className={route === 'browser' ? 'h-full w-full' : 'hidden'}>
              <LinkedInBrowserPage
                active={route === 'browser'}
                overlayOpen={overlayOpen}
                scanEvent={scanEvent}
                isScanning={isScanning}
                filmstrip={filmstrip}
                onStartAutoScan={handleStartAutoScan}
                onCancelScan={() => api.capture.cancelScan()}
                onManualSnap={handleManualSnap}
                onOpenCookieDrawer={() => setCookieDrawerOpen(true)}
                onInspectShot={(s) => setLightboxShot(s)}
              />
            </div>
          </ErrorBoundary>
        </main>
      </div>

      {/* Live AI Stream Pill (never shown for interactive chat!) */}
      <AnimatePresence>
        {(anyRunning || liveMessage) && !overlayOpen && route !== 'chat' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            className="fixed bottom-4 left-4 z-30 glass-panel rounded-full px-4 py-2 flex items-center gap-2 border-[#38BDF8]/30 shadow-2xl"
          >
            {anyRunning ? (
              <Loader2 className="w-3.5 h-3.5 text-[#38BDF8] animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
            )}
            <span className="text-xs font-semibold text-white rtl-content max-w-md truncate">
              {liveMessage || 'در حال پردازش هوشمند...'}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="fixed bottom-4 right-4 z-40 glass-panel rounded-2xl px-4 py-2.5 text-xs font-bold text-white border-[#10B981]/35 rtl-content shadow-2xl"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overlays */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={setRoute}
        onRunFullAudit={() => {
          setRoute('dashboard');
          runJob('fullAudit');
        }}
        onStartAutoScan={handleStartAutoScan}
        onOpenCookies={() => setCookieDrawerOpen(true)}
        onOpenDiagnostics={() => setDiagnosticsOpen(true)}
        onExport={handleExport}
      />

      <CookieDrawer
        open={cookieDrawerOpen}
        sessionStatus={linkedinStatus}
        keepAliveStatus={keepAliveStatus}
        onClose={() => setCookieDrawerOpen(false)}
        onSessionUpdated={() => {
          refetchLinkedIn();
          refetchKeepAlive();
        }}
        onOpenDirectLogin={() => {
          setCookieDrawerOpen(false);
          setRoute('browser');
          if (!linkedinStatus?.authenticated) {
            api.linkedin.navigate('https://www.linkedin.com/login');
          }
        }}
      />

      <DiagnosticsModal
        open={diagnosticsOpen}
        aiStatus={aiStatus}
        settings={settings}
        onClose={() => setDiagnosticsOpen(false)}
        onRefreshAll={() => {
          refetchSettings();
          refetchAi();
          refetchKeepAlive();
        }}
      />

      <LightboxModal shot={lightboxShot} onClose={() => setLightboxShot(null)} />
    </div>
  );
};

export default function App() {
  return (
    <AiJobsProvider>
      <AppShell />
    </AiJobsProvider>
  );
}
