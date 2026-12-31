import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Download,
  Trash2,
  RefreshCw,
  Shield,
  ShieldCheck,
  Users,
  Globe,
  ArrowLeft,
} from 'lucide-react';
import type { CookieImportMode, LinkedInSessionStatus, SessionKeepAliveStatus } from '@shared/types';
import { api } from '../lib/api';

interface CookieDrawerProps {
  open: boolean;
  sessionStatus?: LinkedInSessionStatus;
  keepAliveStatus?: SessionKeepAliveStatus;
  onClose: () => void;
  onSessionUpdated: () => void;
  onOpenDirectLogin: () => void;
}

const HealthBadge: React.FC<{ name: string; ok?: boolean; hint: string }> = ({
  name,
  ok,
  hint,
}) => (
  <div
    title={hint}
    className={`rounded-xl px-2.5 py-2 border flex items-center justify-between text-[10px] font-mono-num ${
      ok
        ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]'
        : 'bg-white/[0.04] border-white/10 text-zinc-400'
    }`}
  >
    <span className="font-bold" dir="ltr">
      {name}
    </span>
    <span>{ok ? '✓' : '—'}</span>
  </div>
);

export const CookieDrawer: React.FC<CookieDrawerProps> = ({
  open,
  sessionStatus,
  keepAliveStatus,
  onClose,
  onSessionUpdated,
  onOpenDirectLogin,
}) => {
  const [mode, setMode] = useState<CookieImportMode>('li_at');
  const [payload, setPayload] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  if (!open) return null;

  const handleImport = async () => {
    if (!payload.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.cookies.importCookies(payload, mode);
      if (res.warning && !res.hasLiAt) {
        setFeedback({ ok: false, msg: res.warning });
      } else if (res.warning) {
        setFeedback({ ok: true, msg: res.warning });
      } else {
        setFeedback({
          ok: res.hasLiAt,
          msg: `${res.imported} کوکی با موفقیت تزریق و با DPAPI ذخیره شد (${
            res.hasLiAt ? 'li_at تأیید شد ✓' : 'بدون li_at'
          }). در حال بارگذاری پروفایل...`,
        });
        setPayload('');
      }
      onSessionUpdated();
      setTimeout(onSessionUpdated, 2200);
    } catch (err) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    try {
      const json = await api.cookies.exportCookies();
      await navigator.clipboard.writeText(json);
      setFeedback({ ok: true, msg: 'کوکی‌های فعال لینکدین در کلیپ‌بورد کپی شدند.' });
    } catch (err) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : String(err) });
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await api.cookies.clearSession();
      setFeedback({ ok: true, msg: 'نشست لینکدین پاک شد. می‌توانید حساب دیگری متصل کنید.' });
      onSessionUpdated();
    } catch (err) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshKeepAlive = async () => {
    setBusy(true);
    try {
      const st = await api.keepAlive.triggerNow();
      setFeedback({ ok: st.lastResult === 'ok', msg: st.message });
      onSessionUpdated();
    } catch (err) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const expiryLabel = sessionStatus?.liAtExpiresAt
    ? new Date(sessionStatus.liAtExpiresAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ x: 42, opacity: 0.6 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="glass-panel w-full max-w-md h-full p-5 flex flex-col gap-3.5 border-l border-white/15 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0A66C2] to-[#10B981] flex items-center justify-center text-white keep-white">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Cookie Manager &amp; Session</h2>
              <p className="text-[11px] text-zinc-400">Dual DPAPI Vault • Anti-Bot Safe</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Recommended Direct Login Card */}
        <div className="glass-card rounded-2xl p-3.5 rtl-content border-[#10B981]/30 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#10B981]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>ورود مستقیم در مرورگر داخلی (امن‌ترین روش)</span>
          </div>
          <p className="text-[11px] text-zinc-300 leading-relaxed">
            بدون تداخل با نشست کروم شما! با یک‌بار ورود داخل اپ، یک نشست اختصاصی شامل{' '}
            <span dir="ltr" className="font-mono-num text-[#38BDF8]">li_at + li_rm + bscookie</span>{' '}
            ساخته می‌شود و با چرخه طبیعی ۴۵ تا ۷۵ دقیقه همیشه زنده می‌ماند.
          </p>
          <button
            onClick={onOpenDirectLogin}
            className="w-full py-2 rounded-xl bg-[#10B981] hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer keep-white"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>باز کردن صفحه ورود لینکدین در اپ</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Live Session Status & Cookie Health */}
        <div className="glass-card rounded-2xl p-3.5 rtl-content space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">وضعیت و سلامت نشست لینکدین</span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                sessionStatus?.authenticated
                  ? 'bg-[#10B981]/15 text-[#10B981]'
                  : 'bg-[#F59E0B]/15 text-[#F59E0B]'
              }`}
            >
              {sessionStatus?.authenticated ? 'متصل (Authenticated)' : 'نیاز به ورود (Expired)'}
            </span>
          </div>
          {sessionStatus?.profileName && (
            <p className="text-xs text-zinc-300">
              پروفایل فعال: <strong className="text-white">{sessionStatus.profileName}</strong>
            </p>
          )}

          <div className="grid grid-cols-4 gap-1.5" dir="ltr">
            <HealthBadge name="li_at" ok={sessionStatus?.hasLiAt} hint="Primary auth cookie" />
            <HealthBadge name="li_rm" ok={sessionStatus?.hasLiRm} hint="Remember-me renewal token" />
            <HealthBadge name="bscookie" ok={sessionStatus?.hasBscookie} hint="Device binding cookie" />
            <HealthBadge name="lidc" ok={sessionStatus?.hasLidc} hint="24h routing cookie" />
          </div>

          <p className="text-[10px] text-zinc-400 font-mono-num" dir="ltr">
            cookies: {sessionStatus?.cookieCount ?? 0}
            {expiryLabel ? ` • li_at exp: ${expiryLabel}` : ''}
          </p>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
          {[
            { id: 'li_at' as const, label: 'Quick li_at' },
            { id: 'json' as const, label: 'JSON Cookies' },
            { id: 'netscape' as const, label: 'Netscape .txt' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setMode(tab.id)}
              className={`py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                mode === tab.id
                  ? 'bg-[#0A66C2] text-white keep-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Instructions */}
        <div className="text-[11px] text-zinc-300 rtl-content bg-[#0A66C2]/10 border border-[#38BDF8]/20 rounded-xl p-3">
          {mode === 'li_at' && (
            <p>
              در مرورگر خود روی لینکدین <strong>F12</strong> بزنید ← تب{' '}
              <span dir="ltr" className="font-mono-num text-[#38BDF8]">Application → Cookies → linkedin.com</span>{' '}
              ← مقدار <span dir="ltr" className="font-mono-num text-[#38BDF8]">li_at</span> را کپی و اینجا پیست کنید.
            </p>
          )}
          {mode === 'json' && (
            <p>
              خروجی <strong>JSON</strong> از افزونه <span dir="ltr">Cookie-Editor</span> یا{' '}
              <span dir="ltr">EditThisCookie</span> را مستقیماً اینجا قرار دهید.
            </p>
          )}
          {mode === 'netscape' && (
            <p>
              محتوای فایل <span dir="ltr" className="font-mono-num">cookies.txt</span> با فرمت Netscape را اینجا پیست کنید.
            </p>
          )}
        </div>

        <textarea
          value={payload}
          onChange={(e) => setPayload(e.target.value)}
          dir="ltr"
          rows={5}
          placeholder={
            mode === 'li_at'
              ? 'AQEDARx... (Paste raw li_at value or li_at=...)'
              : mode === 'json'
              ? '[{"name":"li_at","value":"...","domain":".linkedin.com"}]'
              : '.linkedin.com\tTRUE\t/\tTRUE\t1800000000\tli_at\tAQED...'
          }
          className="w-full rounded-xl bg-black/35 border border-white/12 p-3 text-xs font-mono-num text-white placeholder-zinc-500 outline-none focus:border-[#38BDF8] resize-y"
        />

        <button
          onClick={handleImport}
          disabled={busy || !payload.trim()}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0A66C2] to-[#10B981] text-white text-xs font-bold shadow-lg hover:opacity-95 disabled:opacity-50 transition cursor-pointer keep-white"
        >
          {busy ? (
            'در حال تزریق کوکی...'
          ) : (
            <span className="inline-flex items-center justify-center gap-1.5" dir="rtl">
              <span>تزریق کوکی و باز کردن</span>
              <span dir="ltr" className="font-mono-num">/in/me/</span>
            </span>
          )}
        </button>

        {feedback && (
          <div
            className={`flex items-start gap-2 p-3 rounded-xl text-xs rtl-content border ${
              feedback.ok
                ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]'
                : 'bg-[#F43F5E]/10 border-[#F43F5E]/30 text-[#F43F5E]'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.msg}</span>
          </div>
        )}

        {/* Session Keep-Alive & Anti-Bot Shield */}
        <div className="glass-card rounded-2xl p-3.5 space-y-2 rtl-content">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Shield className="w-3.5 h-3.5 text-[#38BDF8]" />
              نگهبان ضدربات و حفظ خودکار نشست
            </span>
            <button
              onClick={handleRefreshKeepAlive}
              disabled={busy}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[10px] text-[#38BDF8] font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              تازه‌سازی
            </button>
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            {keepAliveStatus?.message || 'فعال'}
          </p>
          <p className="text-[10px] text-zinc-500">
            اثر انگشت بومی Chromium • مکث تصادفی ۴۵ تا ۷۵ دقیقه • بدون درخواست API مصنوعی • بکاپ دوگانه DPAPI
          </p>
        </div>

        {/* Utility Actions */}
        <div className="grid grid-cols-2 gap-2 mt-auto pt-2 border-t border-white/[0.08]">
          <button
            onClick={handleExport}
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            onClick={handleClear}
            disabled={busy}
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F43F5E]/15 hover:bg-[#F43F5E]/25 text-xs font-semibold text-[#F43F5E] cursor-pointer"
          >
            {sessionStatus?.authenticated ? (
              <Users className="w-3.5 h-3.5" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            Switch / Clear
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
