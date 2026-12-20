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
  critical: '#f43f5e',
  high: '#f59e0b',
  medium: '#3b82f6',
  low: '#64748b',
};

export function RiskIntelligence() {
  const totalScore = SAMPLE_RISK_FACTORS.reduce((acc, f) => acc + f.score, 0);
  const totalMax = SAMPLE_RISK_FACTORS.reduce((acc, f) => acc + f.maxScore, 0);

  return (
    <div className="space-y-6">
      {/* Weighted Score Bar Chart */}
      <section className="rounded-xl border border-navy-800 bg-navy-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Deterministic Risk Contribution
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Aggregate penalty score from explainable rules (no opaque black-box scoring)
            </p>
          </div>
          <p className="tabular-nums text-sm font-semibold text-white">
            {totalScore}
            <span className="text-xs font-normal text-slate-400">/{totalMax} risk pts</span>
          </p>
        </div>

        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={SAMPLE_RISK_FACTORS}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
            >
              <CartesianGrid stroke="#1e2f52" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 30]}
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={{ stroke: '#1e2f52' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="category"
                width={96}
                tick={{ fill: '#cbd5e1', fontSize: 11 }}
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
              <Bar dataKey="score" name="Risk Points" radius={[0, 4, 4, 0]}>
                {SAMPLE_RISK_FACTORS.map((factor) => (
                  <Cell
                    key={factor.id}
                    fill={SEVERITY_COLORS[factor.severity] ?? '#3b82f6'}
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
              className="rounded-xl border border-navy-800 bg-navy-900/80 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">{factor.name}</h3>
                    <SeverityBadge severity={factor.severity} />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {factor.summary}
                  </p>
                </div>
                <span className="tabular-nums font-mono text-xs font-semibold text-slate-200">
                  {factor.score}/{factor.maxScore}
                </span>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-navy-800">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: SEVERITY_COLORS[factor.severity] ?? '#3b82f6',
                  }}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-navy-800/80 pt-3">
                <code className="rounded bg-navy-950 px-2 py-0.5 font-mono text-[10px] text-slate-400">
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
