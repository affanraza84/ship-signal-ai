import { useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import {
  COPILOT_SUGGESTED_PROMPTS,
  SAMPLE_COPILOT_MESSAGES,
  SAMPLE_ISSUES,
} from '../data/sampleData';
import type { CopilotMessage } from '../lib/types';
import { EvidenceChip } from '../components/Badges';

function buildPreviewResponse(question: string): { content: string; evidenceKeys: string[] } {
  const q = question.toLowerCase();

  if (q.includes('unassigned')) {
    const unassigned = SAMPLE_ISSUES.filter((issue) => !issue.assignee && issue.status !== 'Done');
    return {
      content: `In the sample snapshot, ${unassigned.length} open issues are unassigned: ${unassigned
        .map((i) => `${i.key} (${i.priority})`)
        .join(', ')}. Assigning owners before freeze reduces triage risk.`,
      evidenceKeys: unassigned.map((i) => i.key),
    };
  }

  if (q.includes('blocker') || q.includes('chain') || q.includes('dependency')) {
    return {
      content:
        'The primary dependency chain runs from external item DEMO-204 (Payments Platform) → DEMO-101 (Blocked webhook retry bug) → DEMO-109 (Blocked QA replay test). A second chain links DEMO-104 (DLQ backoff ceiling) → DEMO-112 (CloudWatch threshold verification).',
      evidenceKeys: ['DEMO-204', 'DEMO-101', 'DEMO-109', 'DEMO-104', 'DEMO-112'],
    };
  }

  if (q.includes('freeze') || q.includes('next') || q.includes('do')) {
    return {
      content:
        'Before release freeze on this sample release: (1) escalate DEMO-204 to unblock DEMO-101 and DEMO-109, (2) complete DEMO-104 to clear the DLQ backoff risk, and (3) assign owners to DEMO-108 and DEMO-112.',
      evidenceKeys: ['DEMO-204', 'DEMO-101', 'DEMO-104', 'DEMO-108', 'DEMO-112'],
    };
  }

  return {
    content:
      'v2.14.0 — Checkout Resilience is rated CAUTION (62/100) in this sample snapshot due to 2 open blockers (DEMO-101, DEMO-104), 3 open high-priority defects, 1 unresolved external dependency (DEMO-204), and 2 unassigned open items (DEMO-108, DEMO-112). Live AI Copilot analysis will connect to your real Jira issues in a later phase.',
    evidenceKeys: ['DEMO-101', 'DEMO-104', 'DEMO-204', 'DEMO-108', 'DEMO-112'],
  };
}

export function AiCopilot() {
  const [messages, setMessages] = useState<CopilotMessage[]>(SAMPLE_COPILOT_MESSAGES);
  const [input, setInput] = useState('');

  const handleAsk = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: CopilotMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      evidenceKeys: [],
      timestamp: 'Just now',
    };

    const reply = buildPreviewResponse(trimmed);
    const assistantMsg: CopilotMessage = {
      id: `assistant-${Date.now() + 1}`,
      role: 'assistant',
      content: reply.content,
      evidenceKeys: reply.evidenceKeys,
      timestamp: 'Preview',
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput('');
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Chat Panel */}
      <section className="flex flex-col rounded-xl border border-navy-800 bg-navy-900/80 lg:col-span-2">
        <div className="flex items-center justify-between border-b border-navy-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-signal-blue" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">Grounded Release Analyst</h2>
          </div>
          <span className="rounded border border-signal-amber/30 bg-signal-amber/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">
            Local Sample Preview
          </span>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 max-h-[420px]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'border border-signal-blue/35 bg-signal-blue/15 text-slate-100'
                    : 'border border-navy-700 bg-navy-950/90 text-slate-200'
                }`}
              >
                <p>{msg.content}</p>
                {msg.evidenceKeys.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-navy-800 pt-2">
                    <span className="text-[10px] uppercase tracking-wider text-slate-500">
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
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            handleAsk(input);
          }}
          className="flex items-center gap-2 border-t border-navy-800 p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about blockers, unassigned work, or readiness..."
            aria-label="Ask AI Copilot"
            className="flex-1 rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-signal-blue focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-signal-blue px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Ask
          </button>
        </form>
      </section>

      {/* Prompt & Grounding Panel */}
      <aside className="space-y-4">
        <div className="rounded-xl border border-navy-800 bg-navy-900/80 p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Suggested Questions
          </h3>
          <div className="mt-3 space-y-2">
            {COPILOT_SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleAsk(prompt)}
                className="w-full rounded-lg border border-navy-700 bg-navy-950/70 px-3 py-2 text-left text-xs text-slate-300 transition-colors hover:border-signal-blue/40 hover:text-white"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-navy-800 bg-navy-900/60 p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Grounding Policy
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            This preview responds deterministically using only the temporary{' '}
            <code className="font-mono text-slate-300">DEMO-*</code> sample snapshot. No external
            LLM calls are made and no credentials are stored in the frontend.
          </p>
        </div>
      </aside>
    </div>
  );
}
