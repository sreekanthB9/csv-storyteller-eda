import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { InsightItem } from '../types/eda';

export type InsightFilter = 'all' | 'warnings' | 'distributions';

interface InsightsFeedProps {
  insights: InsightItem[];
  selectedColumn: string;
  onSelectColumn: (colName: string) => void;
}

export function InsightsFeed({
  insights,
  selectedColumn,
  onSelectColumn,
}: InsightsFeedProps) {
  const [filter, setFilter] = useState<InsightFilter>('all');

  const filteredInsights = insights.filter((item) => {
    if (filter === 'warnings') {
      return item.severity === 'critical' || item.severity === 'warning';
    }
    if (filter === 'distributions') {
      return item.category === 'distribution' || item.category === 'dominance';
    }
    return true;
  });

  return (
    <section className="flex flex-col rounded-2xl border border-[#1E293B] bg-[#131A2A]/95 p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">Automated Data Insights</h2>
          <p className="text-xs text-slate-400">Findings from your file</p>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center gap-1.5">
          <div className="relative">
            <select
              aria-label="Filter insights"
              value={filter}
              onChange={(e) => setFilter(e.target.value as InsightFilter)}
              className="appearance-none rounded-lg bg-[#38BDF8] py-1.5 pl-3 pr-7 text-xs font-semibold text-[#0B0F19] focus:outline-none cursor-pointer"
            >
              <option value="all">All Insights</option>
              <option value="warnings">Warnings Only</option>
              <option value="distributions">Distributions</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#0B0F19]" />
          </div>

          <button
            type="button"
            onClick={() => setFilter((prev) => (prev === 'warnings' ? 'all' : 'warnings'))}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              filter === 'warnings'
                ? 'border-[#F59E0B]/60 bg-[#F59E0B]/15 text-[#F59E0B]'
                : 'border-[#1E293B] bg-[#0B0F19] text-slate-300 hover:border-slate-500'
            }`}
          >
            Warnings
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1 max-h-[225px]">
        {filteredInsights.length === 0 ? (
          <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-[#1E293B] bg-[#0B0F19]/50 px-4 text-center text-xs text-slate-400">
            No insights match the selected filter.
          </div>
        ) : (
          filteredInsights.map((insight) => {
            const isLinked = Boolean(insight.columnName);
            const isActiveColumn =
              insight.columnName && insight.columnName === selectedColumn;
            const accentClass =
              insight.severity === 'critical'
                ? 'border-l-rose-500'
                : insight.severity === 'warning'
                  ? 'border-l-[#F59E0B]'
                  : 'border-l-[#38BDF8]';

            return (
              <button
                key={insight.id}
                type="button"
                disabled={!isLinked}
                onClick={() => {
                  if (insight.columnName) {
                    onSelectColumn(insight.columnName);
                  }
                }}
                className={`w-full rounded-xl border border-l-[3px] px-3.5 py-2.5 text-left text-xs leading-relaxed transition ${accentClass} ${
                  isActiveColumn
                    ? 'border-[#38BDF8]/60 bg-[#152036] text-slate-100'
                    : 'border-[#1E293B] bg-[#0B0F19]/85 text-slate-200 hover:border-slate-600'
                } ${isLinked ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span>{insight.message}</span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
