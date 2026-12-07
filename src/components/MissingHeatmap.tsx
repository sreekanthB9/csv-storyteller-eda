import { useState } from 'react';
import type { HeatmapMatrix } from '../types/eda';

interface MissingHeatmapProps {
  heatmap: HeatmapMatrix;
  totalRows: number;
  missingOnlyFilter: boolean;
  onToggleMissingOnly: (missingOnly: boolean) => void;
  selectedColumn: string;
  onSelectColumn: (colName: string) => void;
}

interface HoveredCell {
  colName: string;
  rowStart: number;
  rowEnd: number;
  rowCount: number;
  missingCount: number;
  rate: number;
}

export function MissingHeatmap({
  heatmap,
  totalRows,
  missingOnlyFilter,
  onToggleMissingOnly,
  selectedColumn,
  onSelectColumn,
}: MissingHeatmapProps) {
  const [hoveredCell, setHoveredCell] = useState<HoveredCell | null>(null);

  const visibleColIndices = missingOnlyFilter
    ? heatmap.columnsWithMissing
    : heatmap.columnNames.map((_, idx) => idx);

  const subtitle =
    totalRows > 0 && heatmap.bucketCount > 0
      ? `Each cell is a block of ${heatmap.bucketSize.toLocaleString()} rows (${heatmap.bucketCount} buckets)`
      : 'No data rows to analyze';

  const svgW = 560;
  const labelW = 108;
  const gridW = svgW - labelW - 8;
  const rowH = 22;
  const rowGap = 6;
  const bucketCount = Math.max(1, heatmap.bucketCount);
  const cellSlotW = gridW / bucketCount;
  const cellW = Math.max(2, cellSlotW - (bucketCount > 25 ? 1.5 : 3));
  const svgH = Math.max(168, visibleColIndices.length * (rowH + rowGap) + 12);

  return (
    <section className="relative flex flex-col justify-between rounded-2xl border border-[#1E293B] bg-[#131A2A]/95 p-5">
      {/* Header + Toggle */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">Missing Data Heatmap</h2>
          <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
        </div>

        <div className="flex items-center rounded-lg border border-[#1E293B] bg-[#0B0F19] p-1">
          <button
            type="button"
            onClick={() => onToggleMissingOnly(false)}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
              !missingOnlyFilter
                ? 'bg-[#38BDF8] text-[#0B0F19]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => onToggleMissingOnly(true)}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
              missingOnlyFilter
                ? 'bg-[#38BDF8] text-[#0B0F19]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Missing Only
          </button>
        </div>
      </div>

      {/* Heatmap Body */}
      {totalRows === 0 || heatmap.bucketCount === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#1E293B] bg-[#0B0F19]/50 text-xs text-slate-400">
          Upload a dataset with data rows to render the missingness grid.
        </div>
      ) : visibleColIndices.length === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#10B981]/30 bg-[#10B981]/5 p-4 text-center text-xs text-[#10B981]">
          ✨ 100% Complete — Zero missing values found in any column!
        </div>
      ) : (
        <div className="relative max-h-56 overflow-y-auto pr-1">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full select-none"
            role="img"
            aria-label="Missing data heatmap across row buckets"
          >
            {visibleColIndices.map((colIdx, displayRow) => {
              const colName = heatmap.columnNames[colIdx];
              const rates = heatmap.missingRates[colIdx];
              const counts = heatmap.missingCounts[colIdx];
              const y = 6 + displayRow * (rowH + rowGap);
              const isSelected = colName === selectedColumn;
              const shortLabel =
                colName.length > 14 ? `${colName.slice(0, 13)}…` : colName;

              return (
                <g key={colName}>
                  <text
                    x={labelW - 8}
                    y={y + rowH / 2 + 3.5}
                    textAnchor="end"
                    fill={isSelected ? '#38BDF8' : '#CBD5E1'}
                    fontSize="10.5"
                    fontWeight={isSelected ? '700' : '500'}
                    fontFamily="JetBrains Mono, monospace"
                    className="cursor-pointer hover:fill-white"
                    onClick={() => onSelectColumn(colName)}
                  >
                    {shortLabel}
                  </text>

                  {rates.map((rate, bIdx) => {
                    const bucket = heatmap.buckets[bIdx];
                    const x = labelW + bIdx * cellSlotW;
                    let fill = '#1E293B';
                    if (rate >= 0.5) {
                      fill = '#F59E0B';
                    } else if (rate > 0) {
                      fill = '#8B5CF6';
                    }

                    const isHovered =
                      hoveredCell?.colName === colName &&
                      hoveredCell?.rowStart === bucket.rowStart;

                    return (
                      <rect
                        key={bIdx}
                        x={x}
                        y={y + 2}
                        width={cellW}
                        height={rowH - 4}
                        rx="2.5"
                        fill={fill}
                        stroke={isHovered ? '#FFFFFF' : 'transparent'}
                        strokeWidth={isHovered ? 1.2 : 0}
                        className="cursor-pointer transition-opacity"
                        opacity={rate === 0 ? 0.65 : 0.95}
                        onMouseEnter={() =>
                          setHoveredCell({
                            colName,
                            rowStart: bucket.rowStart,
                            rowEnd: bucket.rowEnd,
                            rowCount: bucket.rowCount,
                            missingCount: counts[bIdx],
                            rate,
                          })
                        }
                        onMouseLeave={() => setHoveredCell(null)}
                        onClick={() => onSelectColumn(colName)}
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Hover Tooltip */}
      {hoveredCell && (
        <div className="pointer-events-none absolute right-5 bottom-11 z-20 rounded-lg border border-[#38BDF8]/40 bg-[#0B0F19]/95 px-3 py-2 text-[11px] shadow-2xl">
          <div className="font-mono font-semibold text-white">
            {hoveredCell.colName} • Rows {hoveredCell.rowStart.toLocaleString()}–
            {hoveredCell.rowEnd.toLocaleString()}
          </div>
          <div className="mt-0.5 text-slate-300">
            Missing:{' '}
            <span
              className={`font-mono font-semibold ${
                hoveredCell.rate >= 0.5
                  ? 'text-[#F59E0B]'
                  : hoveredCell.rate > 0
                    ? 'text-[#A78BFA]'
                    : 'text-slate-400'
              }`}
            >
              {(hoveredCell.rate * 100).toFixed(1)}%
            </span>{' '}
            ({hoveredCell.missingCount}/{hoveredCell.rowCount} cells)
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#1E293B]/70 pt-2.5 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm border border-slate-600 bg-[#1E293B]" />
          0%
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#8B5CF6]" />
          1–49% Partial
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#F59E0B]" />
          &ge;50% missing
        </span>
      </div>
    </section>
  );
}
