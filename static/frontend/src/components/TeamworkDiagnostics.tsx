import { useState } from 'react';
import { Activity, AlertTriangle, Loader2, Play } from 'lucide-react';
import { getTeamworkOwnershipSample } from '../lib/bridge';
import {
  formatSafeErrorSummary,
  getTeamworkStatusLabel,
  isValidDiagnosticResponse,
} from '../lib/diagnosticsFormat';
import type {
  TeamworkDiagnosticQueryResult,
  TeamworkOwnershipDiagnosticResponse,
  TeamworkStatus,
} from '../lib/types';

function statusBadgeClass(status: TeamworkStatus): string {
  switch (status) {
    case 'verified':
      return 'border-ds-success-border bg-ds-success-bg text-ds-success-text';
    case 'partial':
    case 'not_configured':
      return 'border-ds-warning-border bg-ds-warning-bg text-ds-warning-text';
    case 'forbidden':
    case 'error':
    case 'invalid_input':
      return 'border-ds-danger-border bg-ds-danger-bg text-ds-danger-text';
    case 'empty':
      return 'border-ds-border bg-ds-neutral text-ds-text-subtle';
  }
}

function QuerySummaryCard({
  title,
  result,
  showItems,
}: {
  title: string;
  result: TeamworkDiagnosticQueryResult;
  showItems?: boolean;
}) {
  const safeError = formatSafeErrorSummary(result);

  return (
    <div className="rounded-md border border-ds-border bg-ds-surface-sunken p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-ds-text">{title}</span>
        <div className="flex items-center gap-1.5">
          {result.partial && (
            <span className="rounded-[3px] border border-ds-warning-border bg-ds-warning-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ds-warning-text">
              Partial response
            </span>
          )}
          <span
            className={`rounded-[3px] border px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(result.status)}`}
          >
            {getTeamworkStatusLabel(result.status)}
          </span>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ds-text-subtle">
        <span>
          Returned items: <strong className="tabular-nums text-ds-text">{result.items.length}</strong>
        </span>
        <span>
          Has next page:{' '}
          <strong className="text-ds-text">
            {result.pageInfo ? String(result.pageInfo.hasNextPage) : 'unknown'}
          </strong>
        </span>
      </div>

      {result.status === 'empty' && (
        <p className="mt-2 text-[11px] text-ds-text-subtlest">
          Empty response does not prove that no data exists (scopes, indexing, or user access may limit visibility).
        </p>
      )}

      {safeError && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] text-ds-danger-text">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{safeError}</span>
        </p>
      )}

      {showItems && result.items.length > 0 && (
        <ul className="mt-2.5 space-y-1.5 border-t border-ds-border pt-2">
          {result.items.slice(0, 10).map((item) => (
            <li
              key={`${item.objectType}-${item.id}`}
              className="rounded-[3px] border border-ds-border bg-ds-surface px-2.5 py-1.5 text-[11px]"
            >
              <p className="font-medium text-ds-text">{item.title}</p>
              <p className="mt-0.5 font-mono text-[10px] text-ds-text-subtlest">
                {item.objectType} · {item.sourceProduct} · {item.relationshipType}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TeamworkDiagnostics() {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<TeamworkOwnershipDiagnosticResponse | null>(null);
  const [invokeError, setInvokeError] = useState<string | null>(null);

  const handleRun = async () => {
    if (running) return;
    setRunning(true);
    setInvokeError(null);

    try {
      const response = await getTeamworkOwnershipSample();
      if (!isValidDiagnosticResponse(response)) {
        setResult(null);
        setInvokeError('Received an invalid response shape from getTeamworkOwnershipSample.');
        return;
      }
      setResult(response);
    } catch (err) {
      setResult(null);
      setInvokeError(
        err instanceof Error
          ? err.message
          : 'Unable to invoke getTeamworkOwnershipSample resolver.',
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <section
      aria-label="Teamwork Graph Diagnostics"
      className="rounded-lg border border-dashed border-ds-warning-border bg-ds-surface-raised p-4 shadow-ds-raised"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-ds-warning-text" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-ds-text">Teamwork Graph Diagnostics</h2>
            <p className="text-[11px] text-ds-text-subtlest">
              Temporary dev-only panel invoking <code className="font-mono">getTeamworkOwnershipSample</code>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleRun()}
          disabled={running}
          className="inline-flex h-8 items-center gap-1.5 rounded-[3px] bg-ds-brand-bold px-3 text-xs font-medium text-ds-text-inverse transition-colors hover:bg-ds-brand-bold-hovered disabled:opacity-60"
        >
          {running ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Run Diagnostic
        </button>
      </div>

      {invokeError && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-md border border-ds-danger-border bg-ds-danger-bg px-3 py-2 text-xs text-ds-danger-text"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{invokeError}</span>
        </div>
      )}

      {result && (
        <div className="mt-3.5 space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ds-text-subtlest">
            <span>
              Execution: <strong className="font-mono text-ds-text">{result.diagnostic.executionStatus}</strong>
            </span>
            <span>
              Timestamp: <strong className="font-mono text-ds-text">{result.diagnostic.timestamp}</strong>
            </span>
            {result.diagnostic.errorSummary && (
              <span className="text-ds-warning-text">
                Summary: {result.diagnostic.errorSummary}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <QuerySummaryCard
              title="Assigned Jira Work Items"
              result={result.assigned}
              showItems
            />
            <QuerySummaryCard
              title="User Content (ConfluencePage scope absent)"
              result={result.content}
            />
          </div>
        </div>
      )}
    </section>
  );
}
