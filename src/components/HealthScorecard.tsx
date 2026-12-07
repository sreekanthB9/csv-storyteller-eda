import type { AnalysisReport } from '../types/eda';

interface HealthScorecardProps {
  report: AnalysisReport;
}

export function HealthScorecard({ report }: HealthScorecardProps) {
  const score = report.healthScore;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference - (clampedPct / 100) * circumference;

  const gaugeColor =
    score >= 75 ? '#10B981' : score >= 55 ? '#F59E0B' : '#EF4444';

  const kpis = [
    { label: 'Rows', value: report.totalRows.toLocaleString() },
    { label: 'Cols', value: report.totalColumns.toLocaleString() },
    { label: 'Duplicates', value: report.duplicateRowCount.toLocaleString() },
    { label: 'Parse', value: `${report.parseTimeMs}ms` },
  ];

  return (
    <section className="flex flex-col justify-between rounded-2xl border border-[#1E293B] bg-[#131A2A]/95 p-5">
      <div>
        <h2 className="text-base font-bold text-white">Data Health Scoreboard</h2>
        <p className="text-xs text-slate-400">Overall completeness and quality</p>
      </div>

      {/* Gauge + Verdict */}
      <div className="my-4 flex flex-wrap items-center gap-5">
        <div className="relative h-[132px] w-[132px] shrink-0">
          <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="#1E293B"
              strokeWidth="12"
            />
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke={gaugeColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <div className="font-mono text-2xl font-extrabold tracking-tight text-white">
              {score}
              <span className="text-base font-semibold text-slate-400">/100</span>
            </div>
            <span className="text-[11px] text-slate-400">health score</span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-xl font-bold text-white">{report.healthVerdict}</div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {report.issueCount === 0
              ? 'Zero quality anomalies detected across columns.'
              : `${report.issueCount} ${
                  report.issueCount === 1 ? 'data issue' : 'minor data issues'
                } detected.`}
          </p>
          {report.totalRows > 0 && (
            <p className="mt-1.5 font-mono text-[11px] text-slate-500">
              Missing cells: {report.overallMissingCellPct.toFixed(1)}%
            </p>
          )}
        </div>
      </div>

      {/* 4 Compact KPI Pills */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-[#1E293B] bg-[#0B0F19]/85 px-3 py-2.5"
          >
            <div className="font-mono text-sm font-bold text-white sm:text-base">
              {kpi.value}
            </div>
            <div className="text-[11px] text-slate-400">{kpi.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
