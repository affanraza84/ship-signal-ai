import type {
  IssuePriority,
  IssueStatusCategory,
  ReadinessTier,
  RiskSeverity,
} from '../lib/types';

const READINESS_STYLES: Record<ReadinessTier, string> = {
  GO: 'border-signal-teal/35 bg-signal-teal/10 text-signal-teal',
  CAUTION: 'border-signal-amber/35 bg-signal-amber/10 text-signal-amber',
  HOLD: 'border-signal-rose/35 bg-signal-rose/10 text-signal-rose',
};

export function ReadinessBadge({ tier }: { tier: ReadinessTier }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${READINESS_STYLES[tier]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {tier}
    </span>
  );
}

const SEVERITY_STYLES: Record<RiskSeverity, string> = {
  critical: 'border-signal-rose/35 bg-signal-rose/10 text-signal-rose',
  high: 'border-signal-amber/35 bg-signal-amber/10 text-signal-amber',
  medium: 'border-signal-blue/35 bg-signal-blue/10 text-blue-300',
  low: 'border-navy-600 bg-navy-800/80 text-slate-300',
};

export function SeverityBadge({ severity }: { severity: RiskSeverity }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider ${SEVERITY_STYLES[severity]}`}
    >
      {severity}
    </span>
  );
}

const STATUS_STYLES: Record<IssueStatusCategory, string> = {
  Done: 'border-signal-teal/30 bg-signal-teal/10 text-signal-teal',
  'In Review': 'border-signal-cyan/30 bg-signal-cyan/10 text-signal-cyan',
  'In Progress': 'border-signal-blue/30 bg-signal-blue/10 text-blue-300',
  Blocked: 'border-signal-rose/30 bg-signal-rose/10 text-signal-rose',
  'To Do': 'border-navy-600 bg-navy-800 text-slate-300',
};

export function IssueStatusBadge({ status }: { status: IssueStatusCategory }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

const PRIORITY_DOT: Record<IssuePriority, string> = {
  Highest: 'bg-signal-rose',
  High: 'bg-signal-amber',
  Medium: 'bg-signal-blue',
  Low: 'bg-slate-400',
};

export function PriorityLabel({ priority }: { priority: IssuePriority }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-200 whitespace-nowrap">
      <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT[priority]}`} aria-hidden="true" />
      {priority}
    </span>
  );
}

export function EvidenceChip({ issueKey }: { issueKey: string }) {
  return (
    <span
      title="Temporary sample issue key (not a live Jira link yet)"
      className="inline-flex items-center rounded border border-navy-600 bg-navy-850 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-200"
    >
      {issueKey}
    </span>
  );
}
