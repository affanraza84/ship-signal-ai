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
import { SAMPLE_RISK_FACTORS } from '../data/sampleData';
import { EvidenceChip, SeverityBadge } from '../components/Badges';

const SEVERITY_COLORS: Record<string, string> = {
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

export function RiskIntelligence() {
  const totalScore = SAMPLE_RISK_FACTORS.reduce((acc, f) => acc + f.score, 0);
  const totalMax = SAMPLE_RISK_FACTORS.reduce((acc, f) => acc + f.maxScore, 0);

  return (
    <div className="space-y-5">
      {/* Weighted Score Bar Chart */}
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ds-text">
              Deterministic Risk Contribution
            </h2>
            <p className="mt-0.5 text-xs text-ds-text-subtlest">
              Aggregate penalty score from explainable rules (no opaque black-box scoring)
            </p>
          </div>
          <p className="tabular-nums text-sm font-semibold text-ds-text">
            {totalScore}
            <span className="text-xs font-normal text-ds-text-subtlest">
              /{totalMax} risk pts
            </span>
          </p>
        </div>

        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={SAMPLE_RISK_FACTORS}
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
                domain={[0, 30]}
                tick={{ fill: 'var(--ds-text-subtlest, #626f86)', fontSize: 11 }}
                axisLine={{ stroke: 'var(--ds-border, rgba(9, 30, 66, 0.14))' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="category"
                width={96}
                tick={{ fill: 'var(--ds-text-subtle, #44546f)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'var(--ds-background-neutral, rgba(9, 30, 66, 0.06))' }}
                contentStyle={TOOLTIP_STYLE}
              />
              <Bar dataKey="score" name="Risk Points" radius={[0, 3, 3, 0]}>
                {SAMPLE_RISK_FACTORS.map((factor) => (
                  <Cell
                    key={factor.id}
                    fill={SEVERITY_COLORS[factor.severity] ?? 'var(--ds-chart-brand, #0c66e4)'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Factor Breakdown Cards */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {SAMPLE_RISK_FACTORS.map((factor) => {
          const pct = Math.round((factor.score / factor.maxScore) * 100);
          return (
            <article
              key={factor.id}
              className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-ds-text">{factor.name}</h3>
                    <SeverityBadge severity={factor.severity} />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ds-text-subtle">
                    {factor.summary}
                  </p>
                </div>
                <span className="tabular-nums font-mono text-xs font-semibold text-ds-text">
                  {factor.score}/{factor.maxScore}
                </span>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-ds-neutral">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor:
                      SEVERITY_COLORS[factor.severity] ?? 'var(--ds-chart-brand, #0c66e4)',
                  }}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ds-border pt-3">
                <code className="rounded-[3px] bg-ds-surface-sunken px-2 py-0.5 font-mono text-[10px] text-ds-text-subtle">
                  {factor.formula}
                </code>
                <div className="flex flex-wrap items-center gap-1.5">
                  {factor.evidenceKeys.map((key) => (
                    <EvidenceChip key={key} issueKey={key} />
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
