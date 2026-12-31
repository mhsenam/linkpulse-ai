import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export type AiJobKey = 'fullAudit' | 'visual' | 'credibility' | 'rewrites' | 'posts' | 'ideas';

interface AiJobsContextValue {
  running: Record<AiJobKey, boolean>;
  errors: Record<AiJobKey, string>;
  liveMessage: string;
  anyRunning: boolean;
  chatSending: boolean;
  chatStreamText: string;
  chatError: string;
  runJob: (key: AiJobKey, runId?: number) => Promise<void>;
  sendChatMessage: (text: string) => Promise<void>;
  clearError: (key: AiJobKey) => void;
}

const AiJobsContext = createContext<AiJobsContextValue | null>(null);

export const AiJobsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const qc = useQueryClient();
  const [running, setRunning] = useState<Record<AiJobKey, boolean>>({
    fullAudit: false,
    visual: false,
    credibility: false,
    rewrites: false,
    posts: false,
    ideas: false,
  });
  const [errors, setErrors] = useState<Record<AiJobKey, string>>({
    fullAudit: '',
    visual: '',
    credibility: '',
    rewrites: '',
    posts: '',
    ideas: '',
  });
  const [liveMessage, setLiveMessage] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatStreamText, setChatStreamText] = useState('');
  const [chatError, setChatError] = useState('');

  useEffect(() => {
    const unsub = api.ai.onStream((ev) => {
      // NEVER pop up the global bottom toast/pill during interactive chat!
      if (ev.taskType === 'chat') {
        if (ev.status === 'starting') {
          setChatStreamText('');
        } else if (ev.chunk) {
          setChatStreamText(ev.chunk);
        } else if (ev.status === 'completed' || ev.status === 'error') {
          setChatStreamText('');
        }
        return;
      }

      if (ev.status === 'completed' || ev.status === 'error') {
        setLiveMessage(ev.status === 'completed' ? ev.message : '');
        if (ev.status === 'completed') {
          setTimeout(() => setLiveMessage(''), 3500);
        }
      } else {
        setLiveMessage(ev.message);
      }
    });
    return unsub;
  }, []);

  const clearError = useCallback((key: AiJobKey) => {
    setErrors((prev) => ({ ...prev, [key]: '' }));
  }, []);

  const invalidateAll = useCallback(async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] }),
      qc.invalidateQueries({ queryKey: ['ai-reports'] }),
      qc.invalidateQueries({ queryKey: ['experience-audits'] }),
      qc.invalidateQueries({ queryKey: ['post-audits'] }),
      qc.invalidateQueries({ queryKey: ['content-ideas'] }),
      qc.invalidateQueries({ queryKey: ['neural-memory'] }),
    ]);
  }, [qc]);

  const sendChatMessage = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      let busy = false;
      setChatSending((prev) => {
        if (prev) {
          busy = true;
          return prev;
        }
        return true;
      });
      if (busy) return;

      setChatError('');
      setChatStreamText('');
      try {
        await api.chat.sendMessage(clean);
        await qc.invalidateQueries({ queryKey: ['chat-messages'] });
        await qc.invalidateQueries({ queryKey: ['neural-memory'] });
      } catch (err) {
        setChatError(err instanceof Error ? err.message : String(err));
      } finally {
        setChatSending(false);
        setChatStreamText('');
      }
    },
    [qc]
  );

  const runJob = useCallback(
    async (key: AiJobKey, runId?: number) => {
      let alreadyRunning = false;
      setRunning((prev) => {
        if (prev[key]) {
          alreadyRunning = true;
          return prev;
        }
        return { ...prev, [key]: true };
      });
      if (alreadyRunning) return;

      setErrors((prev) => ({ ...prev, [key]: '' }));

      try {
        if (key === 'fullAudit') {
          await api.ai.runFullAudit(runId);
        } else if (key === 'visual') {
          await api.ai.runVisualAudit(runId);
        } else if (key === 'credibility') {
          await api.ai.runCredibilityAudit(runId);
        } else if (key === 'rewrites') {
          await api.ai.runRewritesAudit(runId);
        } else if (key === 'posts') {
          await api.ai.runPostsAudit(runId);
        } else if (key === 'ideas') {
          await api.ai.generateContentIdeas(runId);
        }
        await invalidateAll();
      } catch (err) {
        setErrors((prev) => ({
          ...prev,
          [key]: err instanceof Error ? err.message : String(err),
        }));
      } finally {
        setRunning((prev) => ({ ...prev, [key]: false }));
      }
    },
    [invalidateAll]
  );

  const anyRunning = Object.values(running).some(Boolean);

  return (
    <AiJobsContext.Provider
      value={{
        running,
        errors,
        liveMessage,
        anyRunning,
        chatSending,
        chatStreamText,
        chatError,
        runJob,
        sendChatMessage,
        clearError,
      }}
    >
      {children}
    </AiJobsContext.Provider>
  );
};

export function useAiJobs(): AiJobsContextValue {
  const ctx = useContext(AiJobsContext);
  if (!ctx) throw new Error('useAiJobs must be used inside AiJobsProvider');
  return ctx;
}
