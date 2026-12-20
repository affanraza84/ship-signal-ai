import type {
  IssuePriority,
  IssueStatusCategory,
  ReadinessTier,
  RiskSeverity,
} from '../lib/types';

const READINESS_STYLES: Record<ReadinessTier, string> = {
  GO: 'border-ds-success-border bg-ds-success-bg text-ds-success-text',
  CAUTION: 'border-ds-warning-border bg-ds-warning-bg text-ds-warning-text',
  HOLD: 'border-ds-danger-border bg-ds-danger-bg text-ds-danger-text',
};

export function ReadinessBadge({ tier }: { tier: ReadinessTier }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${READINESS_STYLES[tier]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {tier}
    </span>
  );
}

const SEVERITY_STYLES: Record<RiskSeverity, string> = {
  critical: 'border-ds-danger-border bg-ds-danger-bg text-ds-danger-text',
  high: 'border-ds-warning-border bg-ds-warning-bg text-ds-warning-text',
  medium: 'border-ds-info-border bg-ds-info-bg text-ds-info-text',
  low: 'border-ds-border bg-ds-neutral text-ds-text-subtle',
};

export function SeverityBadge({ severity }: { severity: RiskSeverity }) {
  return (
    <span
      className={`inline-flex items-center rounded-[3px] border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${SEVERITY_STYLES[severity]}`}
    >
      {severity}
    </span>
  );
}

const STATUS_STYLES: Record<IssueStatusCategory, string> = {
  Done: 'border-ds-success-border bg-ds-success-bg text-ds-success-text',
  'In Review': 'border-ds-discovery-border bg-ds-discovery-bg text-ds-discovery-text',
  'In Progress': 'border-ds-info-border bg-ds-info-bg text-ds-info-text',
  Blocked: 'border-ds-danger-border bg-ds-danger-bg text-ds-danger-text',
  'To Do': 'border-ds-border bg-ds-neutral text-ds-text-subtle',
};

export function IssueStatusBadge({ status }: { status: IssueStatusCategory }) {
  return (
    <span
      className={`inline-flex items-center rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

const PRIORITY_DOT: Record<IssuePriority, string> = {
  Highest: 'bg-ds-danger-bold',
  High: 'bg-ds-warning-bold',
  Medium: 'bg-ds-brand-bold',
  Low: 'bg-ds-border-bold',
};

export function PriorityLabel({ priority }: { priority: IssuePriority }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ds-text whitespace-nowrap">
      <span className={`h-2 w-2 rounded-full ${PRIORITY_DOT[priority]}`} aria-hidden="true" />
      {priority}
    </span>
  );
}

export function EvidenceChip({ issueKey }: { issueKey: string }) {
  return (
    <span
      title="Sample preview issue key (not a live Jira link)"
      className="inline-flex items-center rounded-[3px] border border-ds-border bg-ds-surface-sunken px-1.5 py-0.5 font-mono text-[11px] font-medium text-ds-text"
    >
      {issueKey}
    </span>
  );
}
