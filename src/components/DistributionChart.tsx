import { useState } from 'react';
import type { BinCountOption, ColumnProfile } from '../types/eda';
import { formatNumericDisplay } from '../workers/edaWorker';

interface DistributionChartProps {
  column: ColumnProfile | undefined;
  binCount: BinCountOption;
  onBinCountChange: (bins: BinCountOption) => void;
}

const BIN_OPTIONS: BinCountOption[] = [5, 10, 20];

export function DistributionChart({
  column,
  binCount,
  onBinCountChange,
}: DistributionChartProps) {
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  if (!column) {
    return (
      <section className="flex flex-col justify-center rounded-2xl border border-[#1E293B] bg-[#131A2A]/95 p-5 min-h-[300px]">
        <p className="text-center text-xs text-slate-400">
          Select a column from the sidebar to inspect its distribution.
        </p>
      </section>
    );
  }

  const isNumeric = (column.type === 'int' || column.type === 'float') && Boolean(column.numeric);

  // Build subtitle cleanly
  let subtitle = '';
  if (column.nonNullCount === 0) {
    subtitle = `0 non-null values • 100% missing`;
  } else if (isNumeric && column.numeric) {
    const { isConstant, skewness, min, currencyPrefix } = column.numeric;
    if (isConstant) {
      subtitle = `${column.nonNullCount.toLocaleString()} values • constant at ${formatNumericDisplay(min, currencyPrefix)}`;
    } else {
      const tailText =
        Math.abs(skewness) > 1.0
          ? skewness > 0
            ? 'skew shows as a long right tail'
            : 'skew shows as a long left tail'
          : 'balanced distribution';
      subtitle = `${binCount} bins • ${column.nonNullCount.toLocaleString()} values • ${tailText}`;
    }
  } else {
    subtitle = `Top values • ${column.nonNullCount.toLocaleString()} values • ${column.uniqueCount.toLocaleString()} unique`;
  }

  return (
    <section className="relative flex flex-col justify-between rounded-2xl border border-[#1E293B] bg-[#131A2A]/95 p-5">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-white">
            Distribution: {column.name}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
        </div>

        {/* Bin Selector for Numeric Columns */}
        {isNumeric && column.numeric && !column.numeric.isConstant && column.nonNullCount > 0 && (
          <div className="flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B0F19] p-1">
            {BIN_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setHoveredBarIdx(null);
                  onBinCountChange(opt);
                }}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition ${
                  binCount === opt
                    ? 'bg-[#38BDF8] text-[#0B0F19]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt}
              </button>
            ))}
            <span className="px-1.5 text-[11px] font-medium text-slate-400">Bins</span>
          </div>
        )}
      </div>

      {/* Empty Null Column Guard */}
      {column.nonNullCount === 0 ? (
        <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-[#1E293B] bg-[#0B0F19]/50 p-4 text-center text-xs text-slate-400">
          All values in &ldquo;{column.name}&rdquo; are null or missing.
        </div>
      ) : isNumeric && column.numeric ? (
        <NumericHistogramSvg
          column={column}
          binCount={binCount}
          hoveredBarIdx={hoveredBarIdx}
          onHoverBar={setHoveredBarIdx}
        />
      ) : (
        <CategoricalBarSvg
          column={column}
          hoveredBarIdx={hoveredBarIdx}
          onHoverBar={setHoveredBarIdx}
        />
      )}
    </section>
  );
}

interface NumericHistogramSvgProps {
  column: ColumnProfile;
  binCount: BinCountOption;
  hoveredBarIdx: number | null;
  onHoverBar: (idx: number | null) => void;
}

function NumericHistogramSvg({
  column,
  binCount,
  hoveredBarIdx,
  onHoverBar,
}: NumericHistogramSvgProps) {
  const stats = column.numeric!;
  const bins = stats.bins[binCount];
  const maxCount = Math.max(1, ...bins.map((b) => b.count));

  const svgW = 600;
  const svgH = 225;
  const margin = { top: 24, right: 18, bottom: 36, left: 54 };
  const plotW = svgW - margin.left - margin.right;
  const plotH = svgH - margin.top - margin.bottom;

  const yTicks = 4;
  const slotW = plotW / Math.max(1, bins.length);
  const barW = Math.max(6, slotW - (bins.length >= 20 ? 3 : 6));

  // Position Mean & Median vertical dashed lines along [min, max]
  const range = stats.max - stats.min;
  const valueToX = (val: number) => {
    if (range <= 0) return margin.left + plotW / 2;
    const ratio = Math.max(0, Math.min(1, (val - stats.min) / range));
    return margin.left + ratio * plotW;
  };

  const medianX = valueToX(stats.median);
  const meanX = valueToX(stats.mean);
  const linesClose = Math.abs(medianX - meanX) < 42;

  const hoveredBin = hoveredBarIdx !== null ? bins[hoveredBarIdx] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="h-56 w-full select-none overflow-visible"
        role="img"
        aria-label={`Histogram for ${column.name}`}
      >
        <defs>
          <linearGradient id="histBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
          <linearGradient id="histBarGradHover" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#7DD3FC" />
          </linearGradient>
        </defs>

        {/* Y-Axis Label */}
        <text
          x={14}
          y={margin.top + plotH / 2}
          transform={`rotate(-90 14 ${margin.top + plotH / 2})`}
          textAnchor="middle"
          fill="#64748B"
          fontSize="10"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          Rows
        </text>

        {/* Horizontal Gridlines & Y Ticks */}
        {Array.from({ length: yTicks + 1 }, (_, i) => {
          const frac = i / yTicks;
          const y = margin.top + plotH - frac * plotH;
          const tickVal = Math.round(frac * maxCount);
          return (
            <g key={i}>
              <line
                x1={margin.left}
                x2={margin.left + plotW}
                y1={y}
                y2={y}
                stroke="#1E293B"
                strokeWidth="1"
              />
              <text
                x={margin.left - 8}
                y={y + 3}
                textAnchor="end"
                fill="#94A3B8"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {tickVal.toLocaleString()}
              </text>
            </g>
          );
        })}

        {/* Histogram Bars */}
        {bins.map((bin, idx) => {
          const barH = Math.max(bin.count > 0 ? 3 : 0, (bin.count / maxCount) * plotH);
          const x = margin.left + idx * slotW + (slotW - barW) / 2;
          const y = margin.top + plotH - barH;
          const isHovered = hoveredBarIdx === idx;

          // Skip dense X-axis labels cleanly for 20-bin mode
          const showLabel =
            bins.length <= 10 || idx % 2 === 0 || idx === bins.length - 1;

          return (
            <g key={idx}>
              {/* Invisible full-height hover column for smooth tooltip UX */}
              <rect
                x={margin.left + idx * slotW}
                y={margin.top}
                width={slotW}
                height={plotH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => onHoverBar(idx)}
                onMouseLeave={() => onHoverBar(null)}
              />
              {barH > 0 && (
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx="3"
                  fill={isHovered ? 'url(#histBarGradHover)' : 'url(#histBarGrad)'}
                  opacity={hoveredBarIdx === null || isHovered ? 0.95 : 0.45}
                  className="pointer-events-none transition-opacity duration-150"
                />
              )}
              {showLabel && (
                <text
                  x={x + barW / 2}
                  y={margin.top + plotH + 18}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {bin.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Median & Mean Reference Lines */}
        {!stats.isConstant && (
          <g className="pointer-events-none">
            <line
              x1={medianX}
              x2={medianX}
              y1={margin.top - 4}
              y2={margin.top + plotH}
              stroke="#10B981"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x={Math.min(margin.left + plotW - 22, medianX + 4)}
              y={margin.top + 6}
              fill="#10B981"
              fontSize="10"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              Median
            </text>

            <line
              x1={meanX}
              x2={meanX}
              y1={margin.top - 4}
              y2={margin.top + plotH}
              stroke="#F59E0B"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x={Math.min(margin.left + plotW - 18, meanX + 4)}
              y={linesClose ? margin.top + 20 : margin.top + 6}
              fill="#F59E0B"
              fontSize="10"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              Mean
            </text>
          </g>
        )}
      </svg>

      {/* Hover Tooltip */}
      {hoveredBin && (
        <div className="pointer-events-none absolute right-3 top-2 rounded-lg border border-[#38BDF8]/40 bg-[#0B0F19]/95 px-3 py-2 text-[11px] shadow-xl">
          <div className="font-mono font-semibold text-white">
            {formatNumericDisplay(hoveredBin.start, stats.currencyPrefix)} –{' '}
            {formatNumericDisplay(hoveredBin.end, stats.currencyPrefix)}
          </div>
          <div className="mt-0.5 text-slate-300">
            <span className="font-mono font-semibold text-[#38BDF8]">
              {hoveredBin.count.toLocaleString()}
            </span>{' '}
            rows ({hoveredBin.percentage.toFixed(1)}%)
          </div>
        </div>
      )}

      {/* Compact Numeric Summary Strip */}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E293B]/70 pt-2 font-mono text-[10.5px] text-slate-400">
        <span>Min: {formatNumericDisplay(stats.min, stats.currencyPrefix)}</span>
        <span className="text-[#10B981]">
          Median: {formatNumericDisplay(stats.median, stats.currencyPrefix)}
        </span>
        <span className="text-[#F59E0B]">
          Mean: {formatNumericDisplay(stats.mean, stats.currencyPrefix)}
        </span>
        <span>Max: {formatNumericDisplay(stats.max, stats.currencyPrefix)}</span>
      </div>
    </div>
  );
}

interface CategoricalBarSvgProps {
  column: ColumnProfile;
  hoveredBarIdx: number | null;
  onHoverBar: (idx: number | null) => void;
}

function CategoricalBarSvg({
  column,
  hoveredBarIdx,
  onHoverBar,
}: CategoricalBarSvgProps) {
  const items = column.topValues ?? [];
  if (items.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-[#1E293B] bg-[#0B0F19]/50 text-xs text-slate-400">
        No categorical values to display.
      </div>
    );
  }

  const maxCount = Math.max(1, ...items.map((item) => item.count));
  const rowH = 22;
  const gap = 4;
  const svgW = 600;
  const svgH = Math.max(185, items.length * (rowH + gap) + 12);
  const labelW = 148;
  const rightMetaW = 104;
  const barAreaW = svgW - labelW - rightMetaW;

  const hoveredItem = hoveredBarIdx !== null ? items[hoveredBarIdx] : null;

  return (
    <div className="relative">
      <div className="max-h-56 overflow-y-auto pr-1">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full select-none"
          role="img"
          aria-label={`Top values for ${column.name}`}
        >
          <defs>
            <linearGradient id="catBarGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>

          {items.map((item, idx) => {
            const y = 6 + idx * (rowH + gap);
            const barW = Math.max(4, (item.count / maxCount) * barAreaW);
            const isOther = item.value === 'Other';
            const isHovered = hoveredBarIdx === idx;
            const displayLabel =
              item.value.length > 20 ? `${item.value.slice(0, 19)}…` : item.value;

            return (
              <g
                key={`${item.value}-${idx}`}
                className="cursor-pointer"
                onMouseEnter={() => onHoverBar(idx)}
                onMouseLeave={() => onHoverBar(null)}
              >
                <rect
                  x={0}
                  y={y}
                  width={svgW}
                  height={rowH}
                  rx="4"
                  fill={isHovered ? '#1E293B' : 'transparent'}
                  fillOpacity={0.45}
                />
                <text
                  x={labelW - 10}
                  y={y + rowH / 2 + 4}
                  textAnchor="end"
                  fill={isOther ? '#94A3B8' : '#E2E8F0'}
                  fontSize="11"
                  fontFamily="Plus Jakarta Sans, Inter, sans-serif"
                >
                  {displayLabel}
                </text>
                <rect
                  x={labelW}
                  y={y + 3}
                  width={barAreaW}
                  height={rowH - 6}
                  rx="4"
                  fill="#0B0F19"
                />
                <rect
                  x={labelW}
                  y={y + 3}
                  width={barW}
                  height={rowH - 6}
                  rx="4"
                  fill={isOther ? '#64748B' : 'url(#catBarGrad)'}
                  opacity={hoveredBarIdx === null || isHovered ? 0.95 : 0.5}
                />
                <text
                  x={labelW + barAreaW + 10}
                  y={y + rowH / 2 + 4}
                  fill="#CBD5E1"
                  fontSize="10.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {item.count.toLocaleString()} ({item.percentage.toFixed(1)}%)
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {hoveredItem && (
        <div className="pointer-events-none absolute right-3 top-2 rounded-lg border border-[#38BDF8]/40 bg-[#0B0F19]/95 px-3 py-1.5 text-[11px] shadow-xl">
          <div className="font-semibold text-white max-w-[220px] truncate">{hoveredItem.value}</div>
          <div className="font-mono text-slate-300">
            {hoveredItem.count.toLocaleString()} rows • {hoveredItem.percentage.toFixed(1)}%
          </div>
        </div>
      )}
    </div>
  );
}
