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
  Done: '#14b8a6',
  'In Review': '#22d3ee',
  'In Progress': '#3b82f6',
  Blocked: '#f43f5e',
  'To Do': '#64748b',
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
    <div className="space-y-6">
      {/* KPI Row */}
      <section aria-label="Release readiness metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
        <div className="rounded-xl border border-navy-800 bg-navy-900/80 p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Risk Score Trajectory</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                14-day release risk trend (lower score indicates safer launch)
              </p>
            </div>
            <span className="rounded border border-navy-700 bg-navy-950 px-2 py-0.5 font-mono text-[10px] text-slate-400">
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
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1e2f52" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={{ stroke: '#1e2f52' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1324',
                    border: '1px solid #21345a',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="riskScore"
                  name="Risk Score"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#riskFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-navy-800 bg-navy-900/80 p-5">
          <h2 className="text-sm font-semibold text-white">Issue Status Distribution</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Current sample breakdown ({SAMPLE_ISSUES.length} issues)
          </p>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={statusCounts}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              >
                <CartesianGrid stroke="#1e2f52" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="status"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  axisLine={{ stroke: '#1e2f52' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(59, 130, 246, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0b1324',
                    border: '1px solid #21345a',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                />
                <Bar dataKey="count" name="Issues" radius={[4, 4, 0, 0]}>
                  {statusCounts.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status] ?? '#3b82f6'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Top Risk Drivers */}
      <section className="rounded-xl border border-navy-800 bg-navy-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Top Explainable Risk Drivers</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Weighted contributors linked directly to sample issue evidence
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('risk-intelligence')}
            className="inline-flex items-center gap-1 text-xs font-medium text-signal-blue hover:text-blue-300"
          >
            Inspect full breakdown
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-navy-800">
          {SAMPLE_RISK_FACTORS.slice(0, 3).map((factor) => (
            <div
              key={factor.id}
              className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-slate-100">{factor.name}</span>
                  <SeverityBadge severity={factor.severity} />
                </div>
                <p className="mt-1 text-xs text-slate-400">{factor.summary}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {factor.evidenceKeys.map((key) => (
                    <EvidenceChip key={key} issueKey={key} />
                  ))}
                </div>
              </div>

              <div className="shrink-0 sm:text-right">
                <p className="tabular-nums text-sm font-semibold text-white">
                  {factor.score}
                  <span className="text-xs font-normal text-slate-500">
                    /{factor.maxScore} pts
                  </span>
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-slate-500">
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
