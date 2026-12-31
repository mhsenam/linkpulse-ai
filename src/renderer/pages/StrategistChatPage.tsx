import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Brain,
  Check,
  Copy,
  Download,
  FileText,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { MarkdownPreview } from '../components/MarkdownPreview';
import { formatShortDate } from '../lib/format';
import { useAiJobs } from '../context/AiJobsContext';
import type { ChatMessageRecord } from '@shared/types';

const QUICK_PROMPTS = [
  'بر اساس کل دیتای پروفایلم، مهم‌ترین اصلاحی که امروز باید انجام بدم چیه؟',
  'هدلاین و خلاصه About من رو از دید یک ریکروتر ارشد نقد کن و نسخه بهتر بده.',
  'توی سوابق شغلی من چه چیزی ممکنه مشکوک یا کم‌اعتبار به نظر برسه؟',
  'یک پست لینکدین حرفه‌ای با قلاب قوی و زمان انتشار به وقت نیویورک و تهران برام بچین.',
];

const NODE_COLORS: Record<string, string> = {
  profile_identity: '#0A66C2',
  metric_trend: '#38BDF8',
  strength: '#10B981',
  weakness: '#F43F5E',
  experience_role: '#6366F1',
  post_content: '#F59E0B',
  schedule_rule: '#06B6D4',
  algorithm_signal: '#A855F7',
  idea: '#EC4899',
  chat_fact: '#14B8A6',
};

const NeuralThinkingBubble: React.FC = () => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    className="flex justify-start"
  >
    <div className="glass-card rounded-2xl px-4 py-3.5 max-w-md border border-[#38BDF8]/35 space-y-2.5">
      <div className="flex items-center gap-3">
        <div className="relative w-8 h-8 flex items-center justify-center shrink-0">
          <motion.span
            animate={{ scale: [1, 1.55, 1], opacity: [0.45, 0, 0.45] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#0A66C2] via-[#38BDF8] to-[#10B981]"
          />
          <motion.div
            animate={{ rotate: [0, 8, -8, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="relative w-7 h-7 rounded-full bg-gradient-to-br from-[#0A66C2] via-[#0284C7] to-[#10B981] flex items-center justify-center shadow-lg shadow-[#0A66C2]/30 keep-white"
          >
            <Brain className="w-3.5 h-3.5 text-white" />
          </motion.div>
        </div>

        <div className="rtl-content space-y-0.5">
          <div className="text-xs font-bold text-white flex items-center gap-2">
            <span>دارم فکر می‌کنم و حافظه عصبی پروفایلت رو وصل می‌کنم</span>
            <span className="inline-flex items-center gap-1" dir="ltr">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  animate={{ y: [0, -4, 0], opacity: [0.35, 1, 0.35] }}
                  transition={{
                    duration: 0.9,
                    repeat: Infinity,
                    delay: i * 0.18,
                    ease: 'easeInOut',
                  }}
                  className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]"
                />
              ))}
            </span>
          </div>
          <div className="text-[10px] text-zinc-400">
            مرور مکالمه قبلی + فعال‌سازی ۲ گامی نورون‌های مرتبط لینکدین...
          </div>
        </div>
      </div>

      {/* Animated Synaptic Pulse Bar */}
      <div className="h-1 w-full rounded-full progress-track overflow-hidden">
        <motion.div
          animate={{ x: ['-100%', '220%'] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          className="h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#38BDF8] to-[#10B981]"
        />
      </div>
    </div>
  </motion.div>
);

interface ChatMessageItemProps {
  message: ChatMessageRecord;
  copied: boolean;
  onCopy: (id: number, content: string) => void;
  onExportMd: (id: number, content: string) => void;
  onExportPdf: (id: number, content: string) => void;
}

const ChatMessageItem = React.memo<ChatMessageItemProps>(
  ({ message: m, copied, onCopy, onExportMd, onExportPdf }) => (
    <div className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[88%] rounded-2xl p-4 text-xs ${
          m.role === 'user'
            ? 'bg-gradient-to-br from-[#0A66C2] to-[#4F46E5] text-white keep-white rtl-content shadow-md shadow-[#0A66C2]/20'
            : 'bg-white/[0.04] border border-white/[0.08] text-zinc-100'
        }`}
      >
        {m.role === 'assistant' ? (
          <>
            <MarkdownPreview content={m.content} />
            <div className="mt-3 pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onCopy(m.id, m.content)}
                  className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Copy reply"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-[#10B981]" />
                      <span className="text-[#10B981]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => onExportMd(m.id, m.content)}
                  className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Export reply as Markdown"
                >
                  <FileText className="w-3 h-3 text-[#38BDF8]" />
                  <span>MD</span>
                </button>
                <button
                  onClick={() => onExportPdf(m.id, m.content)}
                  className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Export reply as PDF"
                >
                  <Download className="w-3 h-3 text-[#10B981]" />
                  <span>PDF</span>
                </button>
              </div>
              <span className="font-mono-num text-zinc-400">
                ⚡ {(m.activatedNeuronIds ?? []).length} neurons • {formatShortDate(m.createdAt)}
              </span>
            </div>
          </>
        ) : (
          <div className="whitespace-pre-wrap">{m.content}</div>
        )}
      </div>
    </div>
  )
);

export const StrategistChatPage: React.FC = () => {
  const qc = useQueryClient();
  const { chatSending: sending, chatStreamText, chatError: error, sendChatMessage } = useAiJobs();

  const [input, setInput] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [factLabel, setFactLabel] = useState('');
  const [factContent, setFactContent] = useState('');
  const [addingFact, setAddingFact] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const { data: messages = [] } = useQuery({
    queryKey: ['chat-messages'],
    queryFn: () => api.chat.getMessages(),
  });

  const { data: brain } = useQuery({
    queryKey: ['neural-memory'],
    queryFn: () => api.memory.getStats(),
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: chatStreamText ? 'auto' : 'smooth' });
  }, [messages.length, sending, chatStreamText]);

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;
    if (!overrideText) setInput('');
    const promise = sendChatMessage(text);
    setTimeout(() => qc.invalidateQueries({ queryKey: ['chat-messages'] }), 120);
    await promise;
  };

  const handleCopy = useCallback(async (id: number, content: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  }, []);

  const handleExportMd = useCallback(async (id: number, content: string) => {
    await api.export.markdown({
      fileName: `linkpulse-chat-reply-${id}.md`,
      content,
    });
  }, []);

  const handleExportPdf = useCallback(async (id: number, content: string) => {
    await api.export.pdf({
      fileName: `linkpulse-chat-reply-${id}.pdf`,
      title: 'پاسخ استراتژیست هوش مصنوعی LinkPulse AI',
      content,
      isRtl: true,
    });
  }, []);

  const handleSyncBrain = async () => {
    setSyncing(true);
    try {
      await api.memory.syncNow();
      await qc.invalidateQueries({ queryKey: ['neural-memory'] });
    } finally {
      setSyncing(false);
    }
  };

  const handleAddFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factContent.trim() || addingFact) return;
    setAddingFact(true);
    try {
      await api.memory.addFact({
        label: factLabel.trim() || 'Career Goal / Preference',
        content: factContent.trim(),
      });
      setFactLabel('');
      setFactContent('');
      await qc.invalidateQueries({ queryKey: ['neural-memory'] });
    } finally {
      setAddingFact(false);
    }
  };

  const handleClearChat = async () => {
    await api.chat.clear();
    await qc.invalidateQueries({ queryKey: ['chat-messages'] });
  };

  const nodePos = useMemo(() => {
    const graphNodes = (brain?.topNeurons || []).slice(0, 14);
    const map = new Map<number, { x: number; y: number; color: string; label: string }>();
    graphNodes.forEach((n, idx) => {
      if (idx === 0) {
        map.set(n.id, {
          x: 150,
          y: 105,
          color: NODE_COLORS[n.nodeType] || '#0A66C2',
          label: n.label,
        });
      } else {
        const angle = ((idx - 1) / Math.max(1, graphNodes.length - 1)) * Math.PI * 2;
        const radius = idx % 2 === 0 ? 78 : 54;
        map.set(n.id, {
          x: 150 + Math.cos(angle) * radius,
          y: 105 + Math.sin(angle) * radius,
          color: NODE_COLORS[n.nodeType] || '#0A66C2',
          label: n.label,
        });
      }
    });
    return map;
  }, [brain]);

  return (
    <div className="p-4 h-full grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden">
      {/* Main AI LinkedIn Strategist Chat Column */}
      <div className="lg:col-span-8 glass-card rounded-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0A66C2] to-[#10B981] flex items-center justify-center shadow-md shadow-[#0A66C2]/25 keep-white">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-white">AI LinkedIn Strategist Chat</h1>
              <p className="text-[11px] text-zinc-400">
                2-Hop Synaptic Neural Memory ({brain?.totalNeurons ?? 0} neurons •{' '}
                {brain?.totalSynapses ?? 0} synapses)
              </p>
            </div>
          </div>

          <button
            onClick={handleClearChat}
            className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-zinc-300 flex items-center gap-1.5 cursor-pointer"
            title="Clear chat history"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && !sending && (
            <div className="py-10 text-center space-y-4">
              <Brain className="w-10 h-10 text-[#38BDF8] mx-auto opacity-85" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-white rtl-content text-center">
                  هر سوالی درباره پروفایل لینکدینت داری بپرس!
                </div>
                <p className="text-xs text-zinc-400 max-w-md mx-auto rtl-content text-center">
                  حافظه عصبی تمام اسکن‌ها، سوابق شغلی، پست‌ها، گزارش‌های ممیزی و مکالمات قبلی ما رو
                  به‌هم وصل کرده تا مثل یک کوچ حرفه‌ای و صمیمی کمکت کنم.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-w-2xl mx-auto pt-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    onClick={() => handleSend(q)}
                    className="p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-zinc-200 rtl-content transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <ChatMessageItem
              key={m.id}
              message={m}
              copied={copiedId === m.id}
              onCopy={handleCopy}
              onExportMd={handleExportMd}
              onExportPdf={handleExportPdf}
            />
          ))}

          {sending &&
            (chatStreamText ? (
              <div className="flex justify-start">
                <div className="max-w-[88%] rounded-2xl p-4 text-xs bg-white/[0.04] border border-[#38BDF8]/30 text-zinc-100">
                  <MarkdownPreview content={chatStreamText} />
                </div>
              </div>
            ) : (
              <NeuralThinkingBubble />
            ))}

          {error && (
            <div className="p-3 rounded-xl bg-[#F43F5E]/10 border border-[#F43F5E]/30 text-xs text-[#F43F5E] rtl-content">
              {error}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 border-t border-white/[0.08] flex gap-2 shrink-0"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            placeholder="سوال خود را درباره پروفایل، هدلاین، سوابق شغلی یا ایده پست بنویسید..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#38BDF8] rtl-content"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0A66C2] to-[#10B981] hover:brightness-110 disabled:opacity-50 text-white keep-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>

      {/* Right Column: Synaptic Neural Memory Inspector */}
      <div className="lg:col-span-4 flex flex-col gap-4 overflow-y-auto">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4 text-[#38BDF8]" />
              <h2 className="text-xs font-bold text-white">Synaptic Neural Memory</h2>
            </div>
            <button
              onClick={handleSyncBrain}
              disabled={syncing}
              className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-zinc-200 flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
              Sync Brain
            </button>
          </div>

          <div className="rounded-xl bg-black/35 border border-white/[0.07] p-2">
            <svg viewBox="0 0 300 210" className="w-full h-44">
              {(brain?.synapses || []).map((syn) => {
                const a = nodePos.get(syn.fromNeuronId);
                const b = nodePos.get(syn.toNeuronId);
                if (!a || !b) return null;
                return (
                  <line
                    key={syn.id}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="rgba(56, 189, 248, 0.36)"
                    strokeWidth={Math.max(1, syn.weight * 2)}
                  />
                );
              })}
              {Array.from(nodePos.entries()).map(([id, pos], idx) => (
                <g key={id}>
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={idx === 0 ? 11 : 6.5}
                    fill={pos.color}
                    fillOpacity={0.92}
                  >
                    <title>{pos.label}</title>
                  </circle>
                </g>
              ))}
            </svg>
            <div className="flex justify-between text-[10px] font-mono-num text-zinc-400 px-1">
              <span>{brain?.totalNeurons ?? 0} Neurons</span>
              <span>{brain?.totalSynapses ?? 0} Synapses</span>
            </div>
          </div>

          <div className="space-y-1.5 max-h-44 overflow-y-auto">
            {(brain?.topNeurons || []).slice(0, 8).map((n) => (
              <div
                key={n.id}
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: NODE_COLORS[n.nodeType] || '#0A66C2' }}
                  />
                  <span className="text-[11px] text-zinc-200 truncate">{n.label}</span>
                </div>
                <span className="text-[10px] font-mono-num text-zinc-500 shrink-0">
                  w:{n.activationWeight.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleAddFact} className="glass-card rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-[#10B981]" />
            Teach Brain a Fact
          </div>
          <input
            value={factLabel}
            onChange={(e) => setFactLabel(e.target.value)}
            placeholder="عنوان (مثلاً: هدف شغلی یا بازار هدف)"
            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white outline-none focus:border-[#10B981] rtl-content"
          />
          <textarea
            rows={2}
            value={factContent}
            onChange={(e) => setFactContent(e.target.value)}
            placeholder="مثلاً: دنبال موقعیت Staff AI Engineer ریموت در استارتاپ‌های آمریکایی هستم."
            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white outline-none focus:border-[#10B981] resize-none rtl-content"
          />
          <button
            type="submit"
            disabled={addingFact || !factContent.trim()}
            className="w-full py-2 rounded-xl bg-[#10B981] hover:brightness-110 disabled:opacity-50 text-xs font-semibold text-white keep-white cursor-pointer"
          >
            {addingFact ? 'Storing Neuron...' : 'Store in Neural Memory'}
          </button>
        </form>
      </div>
    </div>
  );
};
