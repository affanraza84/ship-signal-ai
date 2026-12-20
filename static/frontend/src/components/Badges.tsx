import type { ReadinessTier, RiskSeverity } from '../lib/types';
import { openExternalUrl } from '../lib/bridge';
import { useSiteUrl } from '../lib/siteUrlContext';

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

export function EvidenceChip({ issueKey }: { issueKey: string }) {
  const siteUrl = useSiteUrl();

  if (siteUrl) {
    const cleanBase = siteUrl.replace(/\/+$/, '');
    const href = `${cleanBase}/browse/${encodeURIComponent(issueKey)}`;
    return (
      <button
        type="button"
        onClick={() => void openExternalUrl(href)}
        title={`Open ${issueKey} in Jira Cloud`}
        className="inline-flex items-center rounded-[3px] border border-ds-border bg-ds-surface-sunken px-1.5 py-0.5 font-mono text-[11px] font-medium text-ds-text-brand transition-colors hover:border-ds-border-selected hover:bg-ds-selected"
      >
        {issueKey}
      </button>
    );
  }

  return (
    <span className="inline-flex items-center rounded-[3px] border border-ds-border bg-ds-surface-sunken px-1.5 py-0.5 font-mono text-[11px] font-medium text-ds-text-brand">
      {issueKey}
    </span>
  );
}

export function PriorityText({ priority }: { priority: string }) {
  const lower = priority.toLowerCase();
  const dotClass =
    lower === 'highest' || lower === 'critical' || lower === 'blocker'
      ? 'bg-ds-danger-bold'
      : lower === 'high'
        ? 'bg-ds-warning-bold'
        : lower === 'medium'
          ? 'bg-ds-brand-bold'
          : 'bg-ds-border-bold';

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ds-text whitespace-nowrap">
      <span className={`h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
      {priority}
    </span>
  );
}
