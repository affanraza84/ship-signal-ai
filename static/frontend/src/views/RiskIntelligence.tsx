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
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import type { ReleaseAnalysisPayload, RiskWeights } from '../lib/types';
import { EvidenceChip, ReadinessBadge, SeverityBadge } from '../components/Badges';
import { EmptyState } from '../components/StateViews';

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

interface RiskIntelligenceProps {
  data: ReleaseAnalysisPayload | null;
  onRecalculateWeights: (weights: RiskWeights) => void;
  isAnalyzing: boolean;
}

const DEFAULT_WEIGHTS: RiskWeights = {
  criticalBugs: 30,
  blockedDependencies: 25,
  highPriorityOpen: 20,
  incompleteRequirements: 15,
  ownershipAndStaleness: 10,
};

export function RiskIntelligence({
  data,
  onRecalculateWeights,
  isAnalyzing,
}: RiskIntelligenceProps) {
  const [draftWeights, setDraftWeights] = useState<RiskWeights | null>(null);

  if (!data) {
    return (
      <EmptyState
        title="No Risk Assessment Available"
        description="Select a Jira project and version to calculate deterministic, weighted risk scores."
      />
    );
  }

  const { risk, analysis } = data;
  const activeWeights = draftWeights ?? risk.weights;
  const isDirty = draftWeights !== null;

  const updateWeight = (key: keyof RiskWeights, value: number) => {
    setDraftWeights({ ...activeWeights, [key]: value });
  };

  return (
    <div className="space-y-5">
      {/* Weighted Score Bar Chart */}
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-ds-text">
                Deterministic Risk Contribution
              </h2>
              <ReadinessBadge tier={risk.tier} />
            </div>
            <p className="mt-0.5 text-xs text-ds-text-subtlest">
              Normalized penalty × configurable weight · Readiness = 100 − {risk.totalRiskPenalty} ={' '}
              <strong className="text-ds-text">{risk.readinessScore}/100</strong>
            </p>
          </div>
          <span className="tabular-nums font-mono text-xs text-ds-text-subtle">
            Confidence: {risk.confidence}%
          </span>
        </div>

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
                {risk.factors.map((factor) => (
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

      {/* Configurable Weights Panel */}
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ds-text">Configurable Risk Weights</h3>
            <p className="mt-0.5 text-xs text-ds-text-subtlest">
              Weights are automatically normalized to sum to 100 on the backend.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isDirty && (
              <span className="rounded-[3px] border border-ds-warning-border bg-ds-warning-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-ds-warning-text">
                Unsaved
              </span>
            )}
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => {
                setDraftWeights(null);
                onRecalculateWeights(DEFAULT_WEIGHTS);
              }}
              className="rounded-[3px] border border-ds-border bg-ds-neutral px-3 py-1.5 text-xs font-medium text-ds-text transition-colors hover:bg-ds-neutral-hovered disabled:opacity-60"
            >
              Reset defaults
            </button>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => {
                onRecalculateWeights(activeWeights);
                setDraftWeights(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-[3px] bg-ds-brand-bold px-3 py-1.5 text-xs font-medium text-ds-text-inverse transition-colors hover:bg-ds-brand-bold-hovered disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
              Recalculate
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {risk.factors.map((factor) => (
            <label key={factor.id} className="block space-y-1">
              <span className="flex items-center justify-between text-[11px] font-medium text-ds-text-subtle">
                <span>{factor.category}</span>
                <span className="tabular-nums font-mono text-ds-text">
                  {activeWeights[factor.id]}
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={activeWeights[factor.id]}
                onChange={(event) => updateWeight(factor.id, Number(event.target.value))}
                className="w-full accent-[var(--ds-background-brand-bold,#0c66e4)]"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Factor Breakdown Cards */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {risk.factors.map((factor) => {
          const pct = Math.round(factor.normalizedPenalty * 100);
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
                  {factor.evidenceKeys.slice(0, 6).map((key) => (
                    <EvidenceChip key={key} issueKey={key} />
                  ))}
                  {factor.evidenceKeys.length > 6 && (
                    <span className="text-[10px] text-ds-text-subtlest">
                      +{factor.evidenceKeys.length - 6} more
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Uncertainty & Unanswered Questions */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ds-text-subtle">
            Analysis Uncertainty ({analysis.uncertainty.length})
          </h3>
          {analysis.uncertainty.length === 0 ? (
            <p className="mt-2 text-xs text-ds-text-subtlest">No major data gaps flagged.</p>
          ) : (
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-ds-text">
              {analysis.uncertainty.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ds-text-subtle">
            Unanswered Questions ({analysis.unansweredQuestions.length})
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-ds-text">
            {analysis.unansweredQuestions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
