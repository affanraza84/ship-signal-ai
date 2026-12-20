import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertOctagon,
  ArrowRight,
  Bug,
  CheckCircle2,
  Gauge,
  Info,
} from 'lucide-react';
import type { NavSection, ReleaseAnalysisPayload } from '../lib/types';
import { EvidenceChip, ReadinessBadge, SeverityBadge } from '../components/Badges';
import { KpiCard } from '../components/KpiCard';
import { EmptyState } from '../components/StateViews';

const STATUS_BAR_COLORS = [
  'var(--ds-chart-brand, #0c66e4)',
  'var(--ds-chart-success-bold, #1f845a)',
  'var(--ds-chart-warning-bold, #e2b203)',
  'var(--ds-chart-discovery-bold, #6e5dc6)',
  'var(--ds-chart-danger-bold, #c9372c)',
  'var(--ds-chart-neutral, #8590a2)',
];

const SEVERITY_BAR_COLORS: Record<string, string> = {
  critical: 'var(--ds-chart-danger-bold, #c9372c)',
  high: 'var(--ds-chart-warning-bold, #e2b203)',
  medium: 'var(--ds-chart-brand, #0c66e4)',
  low: 'var(--ds-chart-neutral, #8590a2)',
};

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--ds-surface-overlay, #ffffff)',
  border: '1px solid var(--ds-border, rgba(9, 30, 66, 0.14))',
  borderRadius: '6px',
  boxShadow: 'var(--ds-shadow-overlay, 0 8px 12px rgba(9, 30, 66, 0.15))',
  fontSize: '12px',
  color: 'var(--ds-text, #172b4d)',
};

interface CommandCenterProps {
  data: ReleaseAnalysisPayload | null;
  onNavigate: (section: NavSection) => void;
}

export function CommandCenter({ data, onNavigate }: CommandCenterProps) {
  if (!data) {
    return (
      <EmptyState
        title="No Release Analysis Available"
        description="Select a Jira project and version from the header to compute deterministic release readiness and AI-grounded analysis."
      />
    );
  }

  const { risk, analysis } = data;
  const kpiAccent =
    risk.tier === 'GO' ? 'teal' : risk.tier === 'CAUTION' ? 'amber' : 'rose';

  return (
    <div className="space-y-5">
      {/* AI Availability & Executive Summary */}
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-ds-text">Executive Release Brief</h2>
            <ReadinessBadge tier={risk.tier} />
          </div>
          <span className="rounded-[3px] border border-ds-info-border bg-ds-info-bg px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ds-info-text">
            {analysis.aiAvailable ? 'External AI Active' : 'Deterministic Fallback'}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ds-text">
          {analysis.executiveSummary}
        </p>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ds-text-subtlest">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {analysis.availabilityNote}
        </p>
      </section>

      {/* KPI Row */}
      <section
        aria-label="Release readiness metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Readiness Score"
          value={`${risk.readinessScore}/100`}
          detail={`Risk penalty ${risk.totalRiskPenalty} · Confidence ${risk.confidence}%`}
          icon={<Gauge className="h-4 w-4" />}
          accent={kpiAccent}
          meta={<ReadinessBadge tier={risk.tier} />}
          progressPct={risk.readinessScore}
        />
        <KpiCard
          label="Critical Bugs"
          value={risk.metrics.unresolvedCriticalBugs}
          detail="Unresolved Highest/Critical priority bugs."
          icon={<Bug className="h-4 w-4" />}
          accent={risk.metrics.unresolvedCriticalBugs > 0 ? 'rose' : 'teal'}
        />
        <KpiCard
          label="Blocked Issues"
          value={risk.metrics.blockedIssues}
          detail={`${risk.metrics.externalBlockers} external blocker${risk.metrics.externalBlockers === 1 ? '' : 's'} detected.`}
          icon={<AlertOctagon className="h-4 w-4" />}
          accent={risk.metrics.blockedIssues > 0 ? 'amber' : 'teal'}
        />
        <KpiCard
          label="Completion"
          value={`${risk.metrics.completionPct}%`}
          detail={`${risk.metrics.completedIssues} of ${risk.metrics.totalIssues} Jira issues Done.`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="teal"
          progressPct={risk.metrics.completionPct}
        />
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised lg:col-span-2">
          <h2 className="text-sm font-semibold text-ds-text">Weighted Risk Contributions</h2>
          <p className="mt-0.5 text-xs text-ds-text-subtlest">
            Deterministic penalty points by risk category (lower is safer)
          </p>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={risk.factors}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="var(--ds-border, rgba(9, 30, 66, 0.14))"
                  strokeDasharray="3 3"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fill: 'var(--ds-text-subtlest, #626f86)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--ds-border, rgba(9, 30, 66, 0.14))' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={106}
                  tick={{ fill: 'var(--ds-text-subtle, #44546f)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--ds-background-neutral, rgba(9, 30, 66, 0.06))' }}
                  contentStyle={TOOLTIP_STYLE}
                />
                <Bar dataKey="score" name="Risk Points" radius={[0, 3, 3, 0]}>
                  {risk.factors.map((f) => (
                    <Cell
                      key={f.id}
                      fill={SEVERITY_BAR_COLORS[f.severity] ?? 'var(--ds-chart-brand, #0c66e4)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-ds-border pt-2.5 text-[11px] text-ds-text-subtlest">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-ds-danger-bold" aria-hidden="true" />
              Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-ds-warning-bold" aria-hidden="true" />
              High
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-ds-brand-bold" aria-hidden="true" />
              Medium
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-ds-border-bold" aria-hidden="true" />
              Low
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
          <h2 className="text-sm font-semibold text-ds-text">Live Jira Status Breakdown</h2>
          <p className="mt-0.5 text-xs text-ds-text-subtlest">
            {risk.metrics.totalIssues} verified issues fetched
          </p>

          {risk.statusBreakdown.length === 0 ? (
            <div className="mt-6">
              <EmptyState title="No status data" description="No issues were returned." />
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={risk.statusBreakdown}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="var(--ds-border, rgba(9, 30, 66, 0.14))"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="status"
                    tick={{ fill: 'var(--ds-text-subtlest, #626f86)', fontSize: 10 }}
                    axisLine={{ stroke: 'var(--ds-border, rgba(9, 30, 66, 0.14))' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: 'var(--ds-text-subtlest, #626f86)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--ds-background-neutral, rgba(9, 30, 66, 0.06))' }}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Bar dataKey="count" name="Issues" radius={[3, 3, 0, 0]}>
                    {risk.statusBreakdown.map((entry, idx) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_BAR_COLORS[idx % STATUS_BAR_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Top Evidence-Backed Findings */}
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ds-text">Top Evidence-Backed Findings</h2>
            <p className="mt-0.5 text-xs text-ds-text-subtlest">
              Every finding links directly to verified Jira issue keys
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('risk-intelligence')}
            className="inline-flex items-center gap-1 text-xs font-medium text-ds-text-brand hover:underline"
          >
            Inspect full breakdown
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {risk.findings.length === 0 ? (
          <p className="mt-4 text-xs text-ds-text-subtle">
            No critical bugs, blockers, cycles, or unassigned open issues detected in this scope.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-ds-border">
            {risk.findings.slice(0, 5).map((finding) => (
              <div key={finding.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ds-text">{finding.title}</span>
                  <SeverityBadge severity={finding.severity} />
                </div>
                <p className="mt-1 text-xs text-ds-text-subtle">{finding.detail}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {finding.evidenceKeys.map((key) => (
                    <EvidenceChip key={key} issueKey={key} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
