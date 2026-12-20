import {
  Area,
  AreaChart,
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
} from 'lucide-react';
import {
  SAMPLE_ISSUES,
  SAMPLE_RELEASES,
  SAMPLE_RISK_FACTORS,
  SAMPLE_RISK_TREND,
} from '../data/sampleData';
import type { NavSection } from '../lib/types';
import { EvidenceChip, ReadinessBadge, SeverityBadge } from '../components/Badges';
import { KpiCard } from '../components/KpiCard';

const STATUS_COLORS: Record<string, string> = {
  Done: 'var(--ds-chart-success-bold, #1f845a)',
  'In Review': 'var(--ds-chart-discovery-bold, #6e5dc6)',
  'In Progress': 'var(--ds-chart-brand, #0c66e4)',
  Blocked: 'var(--ds-chart-danger-bold, #c9372c)',
  'To Do': 'var(--ds-chart-neutral, #8590a2)',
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
  onNavigate: (section: NavSection) => void;
}

export function CommandCenter({ onNavigate }: CommandCenterProps) {
  const activeRelease = SAMPLE_RELEASES[0]!;
  const completionPct = Math.round(
    (activeRelease.completedIssues / activeRelease.totalIssues) * 100,
  );

  const statusCounts = ['Done', 'In Review', 'In Progress', 'Blocked', 'To Do'].map(
    (status) => ({
      status,
      count: SAMPLE_ISSUES.filter((issue) => issue.status === status).length,
    }),
  );

  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <section
        aria-label="Release readiness metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Readiness Score"
          value={`${activeRelease.readinessScore}/100`}
          detail={`${activeRelease.name} · Target ${activeRelease.releaseDate}`}
          icon={<Gauge className="h-4 w-4" />}
          accent="amber"
          meta={<ReadinessBadge tier={activeRelease.tier} />}
        />
        <KpiCard
          label="Open Blockers"
          value={activeRelease.openBlockers}
          detail="Unresolved blocker defects impacting release freeze."
          icon={<AlertOctagon className="h-4 w-4" />}
          accent="rose"
        />
        <KpiCard
          label="High-Priority Bugs"
          value={activeRelease.highPriorityBugs}
          detail="Highest or High priority bugs still open in scope."
          icon={<Bug className="h-4 w-4" />}
          accent="amber"
        />
        <KpiCard
          label="Release Completion"
          value={`${completionPct}%`}
          detail={`${activeRelease.completedIssues} of ${activeRelease.totalIssues} sample issues marked Done.`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="teal"
        />
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ds-text">Risk Score Trajectory</h2>
              <p className="mt-0.5 text-xs text-ds-text-subtlest">
                14-day release risk trend (lower score indicates safer launch)
              </p>
            </div>
            <span className="rounded-[3px] border border-ds-border bg-ds-surface-sunken px-2 py-0.5 font-mono text-[10px] text-ds-text-subtle">
              Sample Trend
            </span>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={SAMPLE_RISK_TREND}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="riskFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor="var(--ds-chart-brand, #0c66e4)"
                      stopOpacity={0.22}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--ds-chart-brand, #0c66e4)"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="var(--ds-border, rgba(9, 30, 66, 0.14))"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tick={{ fill: 'var(--ds-text-subtlest, #626f86)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--ds-border, rgba(9, 30, 66, 0.14))' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: 'var(--ds-text-subtlest, #626f86)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="riskScore"
                  name="Risk Score"
                  stroke="var(--ds-chart-brand, #0c66e4)"
                  strokeWidth={2}
                  fill="url(#riskFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
          <h2 className="text-sm font-semibold text-ds-text">Issue Status Distribution</h2>
          <p className="mt-0.5 text-xs text-ds-text-subtlest">
            Current sample breakdown ({SAMPLE_ISSUES.length} issues)
          </p>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={statusCounts}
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
                  {statusCounts.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status] ?? 'var(--ds-chart-brand, #0c66e4)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Top Risk Drivers */}
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ds-text">Top Explainable Risk Drivers</h2>
            <p className="mt-0.5 text-xs text-ds-text-subtlest">
              Weighted contributors linked directly to sample issue evidence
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

        <div className="mt-4 divide-y divide-ds-border">
          {SAMPLE_RISK_FACTORS.slice(0, 3).map((factor) => (
            <div
              key={factor.id}
              className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ds-text">{factor.name}</span>
                  <SeverityBadge severity={factor.severity} />
                </div>
                <p className="mt-1 text-xs text-ds-text-subtle">{factor.summary}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {factor.evidenceKeys.map((key) => (
                    <EvidenceChip key={key} issueKey={key} />
                  ))}
                </div>
              </div>

              <div className="shrink-0 sm:text-right">
                <p className="tabular-nums text-sm font-semibold text-ds-text">
                  {factor.score}
                  <span className="text-xs font-normal text-ds-text-subtlest">
                    /{factor.maxScore} pts
                  </span>
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-ds-text-subtlest">
                  Weight {factor.weight}%
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
