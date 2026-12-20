import { useState } from 'react';
import { Loader2, Send, Sparkles, User } from 'lucide-react';
import { askCopilot } from '../lib/bridge';
import type { ReleaseAnalysisPayload } from '../lib/types';
import { EvidenceChip } from '../components/Badges';
import { EmptyState } from '../components/StateViews';

const SUGGESTED_PROMPTS = [
  'Summarize release readiness and top risks.',
  'Which open issues are unassigned?',
  'Explain the blocked dependencies and cycles.',
  'Are there any unresolved critical bugs?',
  'What should we do before shipping?',
];

interface ChatEntry {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  evidenceKeys: string[];
}

interface AiCopilotProps {
  data: ReleaseAnalysisPayload | null;
  projectKey: string | null;
  versionId: string | null;
}

export function AiCopilot({ data, projectKey, versionId }: AiCopilotProps) {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const [asking, setAsking] = useState(false);

  if (!data || !projectKey) {
    return (
      <EmptyState
        title="No Release Context Loaded"
        description="Select a Jira project and version to ask evidence-grounded questions against live Jira data."
      />
    );
  }

  const initialMessage: ChatEntry = {
    id: 'initial-brief',
    role: 'assistant',
    content: data.analysis.executiveSummary,
    evidenceKeys: Array.from(
      new Set(data.analysis.evidence.map((e) => e.issueKey)),
    ).slice(0, 8),
  };

  const allMessages = [initialMessage, ...messages];

  const handleAsk = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || asking) return;

    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      evidenceKeys: [],
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setAsking(true);

    try {
      const res = await askCopilot({ projectKey, versionId, question: trimmed });
      if (res.ok && res.data) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: res.data!.answer,
            evidenceKeys: res.data!.evidenceKeys,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: res.error?.message ?? 'Unable to answer question right now.',
            evidenceKeys: [],
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Unable to reach askCopilot resolver.',
          evidenceKeys: [],
        },
      ]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Chat Panel */}
      <section className="flex flex-col rounded-lg border border-ds-border bg-ds-surface-raised shadow-ds-raised lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ds-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-ds-text-brand" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ds-text">Grounded Release Analyst</h2>
          </div>
          <span className="rounded-[3px] border border-ds-info-border bg-ds-info-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-ds-info-text">
            {data.analysis.aiAvailable ? 'External AI Active' : 'Deterministic Fallback'}
          </span>
        </div>

        <div className="max-h-[420px] flex-1 space-y-3.5 overflow-y-auto p-5">
          {allMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${
                msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                  msg.role === 'user'
                    ? 'border-ds-border-selected bg-ds-selected text-ds-text-selected'
                    : 'border-ds-border bg-ds-neutral text-ds-text-subtle'
                }`}
              >
                {msg.role === 'user' ? (
                  <User className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
              </span>

              <div
                className={`max-w-[82%] rounded-lg border px-4 py-3 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'border-ds-border-selected bg-ds-selected text-ds-text'
                    : 'border-ds-border bg-ds-surface-sunken text-ds-text'
                }`}
              >
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-ds-text-subtlest">
                  {msg.role === 'user' ? 'You' : 'ShipSignal Analyst'}
                </p>
                <p>{msg.content}</p>
                {msg.evidenceKeys.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-ds-border pt-2">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-ds-text-subtlest">
                      Evidence:
                    </span>
                    {msg.evidenceKeys.map((key) => (
                      <EvidenceChip key={key} issueKey={key} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {asking && (
            <div className="flex items-start gap-2.5" role="status" aria-live="polite">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ds-border bg-ds-neutral text-ds-text-subtle"
              >
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div className="inline-flex items-center gap-2 rounded-lg border border-ds-border bg-ds-surface-sunken px-3.5 py-2.5 text-xs text-ds-text-subtle">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-ds-text-brand" />
                Analyzing verified Jira snapshot…
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleAsk(input);
          }}
          className="flex items-center gap-2 border-t border-ds-border p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about blockers, unassigned issues, or readiness..."
            aria-label="Ask AI Copilot"
            className="flex-1 rounded-[3px] border border-ds-border bg-ds-surface-input px-3 py-2 text-xs text-ds-text placeholder:text-ds-text-subtlest focus:border-ds-border-focused focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || asking}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-ds-brand-bold px-3.5 py-2 text-xs font-medium text-ds-text-inverse transition-colors hover:bg-ds-brand-bold-hovered disabled:cursor-not-allowed disabled:opacity-50"
          >
            {asking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Ask
          </button>
        </form>
      </section>

      {/* Prompt & Grounding Panel */}
      <aside className="space-y-4">
        <div className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
            Suggested Questions
          </h3>
          <div className="mt-3 space-y-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={asking}
                onClick={() => void handleAsk(prompt)}
                className="w-full rounded-md border border-ds-border bg-ds-surface-sunken px-3 py-2 text-left text-xs text-ds-text transition-colors hover:border-ds-border-selected hover:bg-ds-selected/50 disabled:opacity-60"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
            Grounding & AI Availability
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-ds-text-subtle">
            {data.analysis.availabilityNote}
          </p>
        </div>
      </aside>
    </div>
  );
}
