import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Loader2, Sparkles, Maximize2, Minimize2 } from 'lucide-react';
import type { CapturedScreenshotRecord } from '@shared/types';
import { useLocalImage } from '../lib/imageCache';
import { SECTION_LABELS } from '../lib/format';
import { api } from '../lib/api';
import { MarkdownPreview } from './MarkdownPreview';

interface LightboxModalProps {
  shot: CapturedScreenshotRecord | null;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({ shot, onClose }) => {
  const src = useLocalImage(shot?.filePath);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [fitMode, setFitMode] = useState<'scroll' | 'fit'>('scroll');

  if (!shot) return null;

  const handleAsk = async () => {
    if (!question.trim() || loading) return;
    setLoading(true);
    setError('');
    setAnswer('');
    try {
      const res = await api.ai.askScreenshot({
        screenshotId: shot.id,
        runId: shot.runId,
        question: question.trim(),
      });
      setAnswer(res.answer);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-5"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="glass-panel rounded-3xl w-full max-w-6xl h-[86vh] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08]">
          <div>
            <h3 className="text-sm font-bold text-white">
              {SECTION_LABELS[shot.sectionType]?.en || shot.sectionType}
            </h3>
            <p className="text-[11px] font-mono-num text-zinc-400 truncate max-w-xl" dir="ltr">
              {shot.pageUrl}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFitMode((m) => (m === 'scroll' ? 'fit' : 'scroll'))}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium text-zinc-300 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] cursor-pointer"
              title={fitMode === 'scroll' ? 'Fit entire screenshot to screen' : 'Full width vertical scroll'}
            >
              {fitMode === 'scroll' ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Fit Screen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Full Scroll</span>
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 min-h-0">
          <div
            className={`lg:col-span-2 media-frame p-4 overflow-auto flex justify-center ${
              fitMode === 'scroll' ? 'items-start' : 'items-center'
            }`}
          >
            {src ? (
              <img
                src={src}
                alt={shot.sectionType}
                className={
                  fitMode === 'scroll'
                    ? 'w-full h-auto rounded-xl border border-white/10 shadow-2xl'
                    : 'max-w-full max-h-full rounded-xl border border-white/10 shadow-2xl object-contain'
                }
              />
            ) : (
              <div className="text-zinc-500 text-xs">Loading screenshot...</div>
            )}
          </div>

          <div className="border-r border-white/[0.08] p-4 flex flex-col gap-3 min-h-0">
            <div className="flex items-center gap-2 text-xs font-bold text-[#38BDF8]">
              <Sparkles className="w-4 h-4" />
              <span>Ask AI about this Screenshot</span>
            </div>

            <div className="flex-1 overflow-y-auto rounded-xl bg-black/30 border border-white/[0.06] p-3 text-xs">
              {loading && (
                <div className="flex items-center gap-2 text-[#38BDF8] rtl-content">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال تحلیل بصری اسکرین‌شات...</span>
                </div>
              )}
              {error && <p className="text-[#F43F5E] rtl-content">{error}</p>}
              {answer ? (
                <MarkdownPreview content={answer} />
              ) : (
                !loading && (
                  <p className="text-zinc-400 rtl-content">
                    هر سوالی درباره طراحی، متن، لوگوها یا قلاب پست موجود در این اسکرین‌شات بپرسید.
                  </p>
                )
              )}
            </div>

            <div className="flex gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
                dir="rtl"
                placeholder="مثلاً: این بنر یا عکس پروفایل چه ضعفی دارد؟"
                className="flex-1 rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#38BDF8]"
              />
              <button
                onClick={handleAsk}
                disabled={loading || !question.trim()}
                className="px-3 py-2 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-white disabled:opacity-50 cursor-pointer keep-white"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
