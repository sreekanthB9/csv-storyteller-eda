import { useState } from 'react';
import { Search } from 'lucide-react';
import type { ColumnProfile, ColumnType } from '../types/eda';

interface SidebarColumnsProps {
  columns: ColumnProfile[];
  selectedColumn: string;
  onSelectColumn: (colName: string) => void;
}

const TYPE_BADGE_MAP: Record<ColumnType, { label: string; classes: string }> = {
  id: {
    label: '[id]',
    classes: 'text-[#A78BFA] bg-[#8B5CF6]/15 border-[#8B5CF6]/30',
  },
  date: {
    label: '[date]',
    classes: 'text-[#38BDF8] bg-[#38BDF8]/15 border-[#38BDF8]/30',
  },
  cat: {
    label: '[cat]',
    classes: 'text-[#F59E0B] bg-[#F59E0B]/15 border-[#F59E0B]/30',
  },
  int: {
    label: '[int]',
    classes: 'text-[#10B981] bg-[#10B981]/15 border-[#10B981]/30',
  },
  float: {
    label: '[float]',
    classes: 'text-[#10B981] bg-[#10B981]/15 border-[#10B981]/30',
  },
  boolean: {
    label: '[bool]',
    classes: 'text-[#C084FC] bg-[#8B5CF6]/15 border-[#8B5CF6]/30',
  },
  text: {
    label: '[text]',
    classes: 'text-slate-300 bg-slate-700/30 border-slate-600/40',
  },
};

export function SidebarColumns({
  columns,
  selectedColumn,
  onSelectColumn,
}: SidebarColumnsProps) {
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? columns.filter((col) => col.name.toLowerCase().includes(normalizedQuery))
    : columns;

  return (
    <aside className="flex w-full flex-col border-b border-[#1E293B] bg-[#0B0F19]/60 lg:w-72 lg:shrink-0 lg:border-b-0 lg:border-r">
      <div className="p-4 pb-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            Detected Columns
          </h2>
          <span className="font-mono text-[11px] text-slate-500">{columns.length}</span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter columns..."
            aria-label="Filter columns"
            className="w-full rounded-lg border border-[#1E293B] bg-[#131A2A] py-2 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-[#38BDF8] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 pb-4 max-h-64 lg:max-h-[calc(100vh-12rem)]">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#1E293B] bg-[#131A2A]/50 p-4 text-center text-xs text-slate-400">
            No columns matching &ldquo;{query}&rdquo;
          </div>
        ) : (
          filtered.map((col) => {
            const isSelected = col.name === selectedColumn;
            const badge = TYPE_BADGE_MAP[col.type];
            const barColor =
              col.completenessPct >= 98
                ? '#10B981'
                : col.completenessPct >= 50
                  ? '#F59E0B'
                  : '#EF4444';

            return (
              <button
                key={col.name}
                type="button"
                onClick={() => onSelectColumn(col.name)}
                className={`w-full rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? 'border-[#38BDF8] bg-[#152036] shadow-[0_0_0_1px_rgba(56,189,248,0.28)]'
                    : 'border-[#1E293B] bg-[#131A2A] hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-white">{col.name}</span>
                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F19]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, col.completenessPct))}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Completeness</span>
                  <span className="font-mono font-medium text-slate-200">
                    {col.completenessPct.toFixed(1)}%
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
