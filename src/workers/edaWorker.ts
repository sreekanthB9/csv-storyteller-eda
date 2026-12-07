import Papa from 'papaparse';
import type {
  AnalysisReport,
  BinCountOption,
  CategoryCount,
  ColumnProfile,
  ColumnType,
  HeatmapBucket,
  HeatmapMatrix,
  HistogramBin,
  InsightItem,
  InsightSeverity,
  NumericStats,
  PreviewRow,
  WorkerRequest,
  WorkerResponse,
} from '../types/eda';

const MAX_ROWS = 100_000;
const PREVIEW_ROW_LIMIT = 250;
const TYPE_SAMPLE_LIMIT = 1_000;
const MAX_HEATMAP_BUCKETS = 50;

const NULL_TOKENS = new Set(['', 'null', 'na', 'n/a', 'nan', 'undefined', '-']);
const BOOLEAN_TOKENS = new Set(['true', 'false', 'yes', 'no', '0', '1']);

const ISO_DATE_RE =
  /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const SLASH_DATE_RE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const NUMERIC_STRING_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

function isIdHeaderName(colName: string): boolean {
  if (/(?:code|uuid|phone|zip|pincode)/i.test(colName)) {
    return true;
  }
  const spaced = colName.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  const tokens = spaced.split(/[_\-\s]+/).filter(Boolean);
  return tokens.some(
    (t) =>
      /^ids?$/i.test(t) ||
      /^(?:user|order|emp|lead|cust|item|prod|acct|tx|row|doc|session|member|client|account|invoice|ticket|record|visitor|device|campaign|vendor)id$/i.test(
        t
      )
  );
}

export interface AnalyzeInput {
  file?: File;
  csvText?: string;
  fileName: string;
  fileSizeBytes?: number;
}

type ProgressCallback = (progress: number, stage: string) => void;

export function normalizeCellValue(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (trimmed === '' || NULL_TOKENS.has(trimmed.toLowerCase())) {
    return null;
  }
  return trimmed;
}

interface ParsedNumberResult {
  value: number;
  isInt: boolean;
  currency: string | null;
}

export function parseNumericCell(raw: string): ParsedNumberResult | null {
  let working = raw.trim();
  if (!working) return null;

  let sign = '';
  if (working[0] === '-' || working[0] === '+') {
    sign = working[0];
    working = working.slice(1).trim();
  }

  let currency: string | null = null;
  if (working.startsWith('₹') || working.startsWith('$') || working.startsWith('€')) {
    currency = working[0];
    working = working.slice(1).trim();
  }

  if (!sign && (working[0] === '-' || working[0] === '+')) {
    sign = working[0];
    working = working.slice(1).trim();
  }

  const stripped = `${sign}${working.replace(/,/g, '')}`;
  if (!NUMERIC_STRING_RE.test(stripped)) {
    return null;
  }

  const num = Number(stripped);
  if (!Number.isFinite(num)) {
    return null;
  }

  return {
    value: num,
    isInt: Number.isInteger(num) && !stripped.includes('.'),
    currency,
  };
}

function isValidStrictDate(raw: string): boolean {
  if (ISO_DATE_RE.test(raw)) {
    return !Number.isNaN(Date.parse(raw));
  }
  const slashMatch = raw.match(SLASH_DATE_RE);
  if (!slashMatch) return false;

  const p1 = Number(slashMatch[1]);
  const p2 = Number(slashMatch[2]);
  const year = Number(slashMatch[3]);
  if (year < 1900 || year > 2100) return false;

  // Support both MM/DD/YYYY and DD/MM/YYYY cleanly.
  let month: number;
  let day: number;
  if (p1 > 12 && p2 >= 1 && p2 <= 12) {
    day = p1;
    month = p2;
  } else if (p1 >= 1 && p1 <= 12 && p2 >= 1 && p2 <= 31) {
    month = p1;
    day = p2;
  } else {
    return false;
  }

  const isoCandidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const parsed = new Date(`${isoCandidate}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() + 1 === month &&
    parsed.getUTCDate() === day
  );
}

function areStrictlySequentialIntegers(values: string[]): boolean {
  if (values.length < 3) return false;
  let prev: number | null = null;
  for (const val of values) {
    const parsed = parseNumericCell(val);
    if (!parsed || !parsed.isInt) return false;
    if (prev !== null && parsed.value - prev !== 1) return false;
    prev = parsed.value;
  }
  return true;
}

function inferColumnType(
  colName: string,
  sampleNonNull: string[],
  uniqueCount: number,
  uniqueRatio: number,
  dedupUniqueRatio: number,
  dedupSampleNonNull: string[],
  nonNullCount: number
): ColumnType {
  if (nonNullCount === 0 || sampleNonNull.length === 0) {
    return 'text';
  }

  // 1. Boolean check
  if (uniqueCount <= 2 && sampleNonNull.every((v) => BOOLEAN_TOKENS.has(v.toLowerCase()))) {
    return 'boolean';
  }

  // 2. ID check evaluated on deduplicated rows (excluded from histogram/skewness downstream)
  if (
    (isIdHeaderName(colName) && dedupUniqueRatio >= 0.9) ||
    (dedupUniqueRatio > 0.95 && areStrictlySequentialIntegers(dedupSampleNonNull))
  ) {
    return 'id';
  }

  // 3. Numeric check (>=90% finite numbers after stripping currency & commas)
  let numericMatches = 0;
  let allInts = true;
  for (const v of sampleNonNull) {
    const parsed = parseNumericCell(v);
    if (parsed) {
      numericMatches++;
      if (!parsed.isInt) {
        allInts = false;
      }
    }
  }
  if (numericMatches / sampleNonNull.length >= 0.9) {
    return allInts ? 'int' : 'float';
  }

  // 4. Date check (>=85% strict date patterns + valid Date)
  let dateMatches = 0;
  for (const v of sampleNonNull) {
    if (isValidStrictDate(v)) {
      dateMatches++;
    }
  }
  if (dateMatches / sampleNonNull.length >= 0.85) {
    return 'date';
  }

  // 5. Categorical vs Free Text
  if (uniqueCount <= 50 || uniqueRatio < 0.2) {
    return 'cat';
  }

  return 'text';
}

function linearQuantile(sorted: number[], p: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  if (n === 1) return sorted[0];
  const pos = p * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const frac = pos - lo;
  return sorted[lo] + frac * (sorted[hi] - sorted[lo]);
}

export function formatNumericDisplay(
  value: number,
  currencyPrefix: string | null,
  compact = false
): string {
  const prefix = currencyPrefix ?? '';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);

  if (compact) {
    if (abs >= 1_000_000) {
      return `${sign}${prefix}${(abs / 1_000_000).toFixed(1)}M`;
    }
    if (abs >= 10_000) {
      return `${sign}${prefix}${Math.round(abs / 1_000)}k`;
    }
  }

  const locale = currencyPrefix === '₹' ? 'en-IN' : 'en-US';
  const maxFrac = Number.isInteger(abs) ? 0 : abs >= 100 ? 0 : 2;
  return `${sign}${prefix}${abs.toLocaleString(locale, {
    maximumFractionDigits: maxFrac,
  })}`;
}

function buildHistogramBins(
  sorted: number[],
  min: number,
  max: number,
  currencyPrefix: string | null
): Record<BinCountOption, HistogramBin[]> {
  const total = sorted.length;
  const result = {} as Record<BinCountOption, HistogramBin[]>;
  const options: BinCountOption[] = [5, 10, 20];

  if (total === 0) {
    for (const opt of options) {
      result[opt] = [];
    }
    return result;
  }

  if (min === max) {
    const singleBin: HistogramBin = {
      start: min,
      end: max,
      label: formatNumericDisplay(min, currencyPrefix, true),
      count: total,
      percentage: 100,
    };
    for (const opt of options) {
      result[opt] = [singleBin];
    }
    return result;
  }

  const range = max - min;
  for (const binCount of options) {
    const width = range / binCount;
    const counts = new Array<number>(binCount).fill(0);
    for (let i = 0; i < total; i++) {
      const idx = Math.min(binCount - 1, Math.max(0, Math.floor((sorted[i] - min) / width)));
      counts[idx]++;
    }

    const bins: HistogramBin[] = [];
    for (let b = 0; b < binCount; b++) {
      const start = min + b * width;
      const end = b === binCount - 1 ? max : min + (b + 1) * width;
      bins.push({
        start,
        end,
        label: formatNumericDisplay(start, currencyPrefix, true),
        count: counts[b],
        percentage: (counts[b] / total) * 100,
      });
    }
    result[binCount] = bins;
  }

  return result;
}

function computeNumericStats(rawValues: (string | null)[]): NumericStats {
  const numbers: number[] = [];
  const currencyCounts = new Map<string, number>();

  for (let i = 0; i < rawValues.length; i++) {
    const raw = rawValues[i];
    if (raw === null) continue;
    const parsed = parseNumericCell(raw);
    if (parsed) {
      numbers.push(parsed.value);
      if (parsed.currency) {
        currencyCounts.set(parsed.currency, (currencyCounts.get(parsed.currency) ?? 0) + 1);
      }
    }
  }

  let dominantCurrency: string | null = null;
  let maxCurrencyCount = 0;
  for (const [symbol, count] of currencyCounts.entries()) {
    if (count > maxCurrencyCount) {
      maxCurrencyCount = count;
      dominantCurrency = symbol;
    }
  }

  const n = numbers.length;
  if (n === 0) {
    return {
      min: 0,
      q1: 0,
      median: 0,
      q3: 0,
      max: 0,
      iqr: 0,
      mean: 0,
      stdDev: 0,
      skewness: 0,
      isConstant: true,
      outlierCount: 0,
      outlierSamples: [],
      outlierLowerBound: 0,
      outlierUpperBound: 0,
      currencyPrefix: dominantCurrency,
      bins: { 5: [], 10: [], 20: [] },
    };
  }

  const sorted = numbers.slice().sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];
  const q1 = linearQuantile(sorted, 0.25);
  const median = linearQuantile(sorted, 0.5);
  const q3 = linearQuantile(sorted, 0.75);
  const iqr = q3 - q1;

  let sum = 0;
  for (let i = 0; i < n; i++) sum += sorted[i];
  const mean = sum / n;

  let sumSq = 0;
  let sumCube = 0;
  for (let i = 0; i < n; i++) {
    const diff = sorted[i] - mean;
    const sq = diff * diff;
    sumSq += sq;
    sumCube += sq * diff;
  }

  const variance = sumSq / n;
  const stdDev = Math.sqrt(variance);

  // Zero-variance guard: never divide by zero
  const isConstant = stdDev === 0 || min === max;
  const skewness =
    stdDev === 0 || n < 3 ? 0 : sumCube / n / (stdDev * stdDev * stdDev);

  const outlierLowerBound = q1 - 1.5 * iqr;
  const outlierUpperBound = q3 + 1.5 * iqr;
  const outlierList: number[] = [];

  if (iqr > 0) {
    for (let i = 0; i < n; i++) {
      const val = sorted[i];
      if (val < outlierLowerBound || val > outlierUpperBound) {
        outlierList.push(val);
      }
    }
  }

  // Pick up to 5 representative extreme outliers (sorted by distance from median)
  const uniqueOutliers = Array.from(new Set(outlierList)).sort(
    (a, b) => Math.abs(b - median) - Math.abs(a - median)
  );

  return {
    min,
    q1,
    median,
    q3,
    max,
    iqr,
    mean,
    stdDev,
    skewness,
    isConstant,
    outlierCount: outlierList.length,
    outlierSamples: uniqueOutliers.slice(0, 5),
    outlierLowerBound,
    outlierUpperBound,
    currencyPrefix: dominantCurrency,
    bins: buildHistogramBins(sorted, min, max, dominantCurrency),
  };
}

function buildTopValues(
  valueCounts: Map<string, number>,
  nonNullCount: number
): CategoryCount[] {
  if (nonNullCount === 0) return [];
  const entries = Array.from(valueCounts.entries()).sort((a, b) => b[1] - a[1]);
  const top = entries.slice(0, 10).map(([value, count]) => ({
    value,
    count,
    percentage: (count / nonNullCount) * 100,
  }));

  if (entries.length > 10) {
    let otherCount = 0;
    for (let i = 10; i < entries.length; i++) {
      otherCount += entries[i][1];
    }
    top.push({
      value: 'Other',
      count: otherCount,
      percentage: (otherCount / nonNullCount) * 100,
    });
  }

  return top;
}

function buildHeatmap(
  columnNames: string[],
  columnCells: (string | null)[][],
  totalRows: number
): HeatmapMatrix {
  if (totalRows === 0 || columnNames.length === 0) {
    return {
      bucketCount: 0,
      bucketSize: 0,
      buckets: [],
      columnNames,
      missingCounts: [],
      missingRates: [],
      columnsWithMissing: [],
    };
  }

  const bucketCount = Math.min(MAX_HEATMAP_BUCKETS, totalRows);
  const bucketSize = Math.ceil(totalRows / bucketCount);
  const buckets: HeatmapBucket[] = [];

  for (let b = 0; b < bucketCount; b++) {
    const startIdx = Math.floor((b * totalRows) / bucketCount);
    const endIdx = Math.floor(((b + 1) * totalRows) / bucketCount) - 1;
    buckets.push({
      bucketIndex: b,
      rowStart: startIdx + 1,
      rowEnd: Math.max(startIdx + 1, endIdx + 1),
      rowCount: Math.max(1, endIdx - startIdx + 1),
    });
  }

  const missingCounts: number[][] = [];
  const missingRates: number[][] = [];
  const columnsWithMissing: number[] = [];

  for (let c = 0; c < columnNames.length; c++) {
    const colVals = columnCells[c];
    const counts = new Array<number>(bucketCount).fill(0);
    let colMissingTotal = 0;

    for (let r = 0; r < totalRows; r++) {
      if (colVals[r] === null) {
        const b = Math.min(bucketCount - 1, Math.floor((r * bucketCount) / totalRows));
        counts[b]++;
        colMissingTotal++;
      }
    }

    const rates = counts.map((cnt, bIdx) => cnt / buckets[bIdx].rowCount);
    missingCounts.push(counts);
    missingRates.push(rates);
    if (colMissingTotal > 0) {
      columnsWithMissing.push(c);
    }
  }

  return {
    bucketCount,
    bucketSize,
    buckets,
    columnNames,
    missingCounts,
    missingRates,
    columnsWithMissing,
  };
}

function generateInsights(
  columns: ColumnProfile[],
  totalRows: number,
  duplicateRowCount: number,
  duplicateRowPct: number
): InsightItem[] {
  const insights: InsightItem[] = [];
  let seq = 0;

  // 1. Constant or 100% Empty Columns
  for (const col of columns) {
    if (totalRows > 0 && col.nonNullCount === 0) {
      insights.push({
        id: `insight-${++seq}`,
        severity: 'critical',
        category: 'constant',
        columnName: col.name,
        icon: '🛑',
        message: `🛑 '${col.name}' has 0 values across all rows — provides zero analytical signal.`,
      });
    } else if (totalRows > 1 && col.isConstant) {
      insights.push({
        id: `insight-${++seq}`,
        severity: 'critical',
        category: 'constant',
        columnName: col.name,
        icon: '🛑',
        message: `🛑 '${col.name}' has only 1 unique value across all rows — provides zero analytical signal.`,
      });
    }
  }

  // 2. Missing Data (>5%)
  for (const col of columns) {
    if (totalRows > 0 && col.nonNullCount > 0) {
      const missingPct = (col.nullCount / totalRows) * 100;
      if (missingPct > 5) {
        insights.push({
          id: `insight-${++seq}`,
          severity: missingPct >= 50 ? 'critical' : 'warning',
          category: 'missing',
          columnName: col.name,
          icon: '⚠️',
          message: `⚠️ '${col.name}' is missing ${missingPct.toFixed(1)}% of values (${col.nullCount.toLocaleString()} rows) — averages or downstream models may be biased.`,
        });
      }
    }
  }

  // 3. Duplicate Rows (>0)
  if (duplicateRowCount > 0) {
    insights.push({
      id: `insight-${++seq}`,
      severity: 'warning',
      category: 'duplicates',
      icon: '📋',
      message: `📋 Found ${duplicateRowCount.toLocaleString()} exact duplicate rows (${duplicateRowPct.toFixed(1)}% of dataset) that should be removed before analysis.`,
    });
  }

  // 4. IQR Outliers (>0)
  for (const col of columns) {
    if (col.numeric && col.numeric.outlierCount > 0) {
      const { outlierCount, q1, q3, outlierSamples, currencyPrefix } = col.numeric;
      const samplesFormatted = outlierSamples
        .slice(0, 3)
        .map((v) => formatNumericDisplay(v, currencyPrefix))
        .join(', ');
      insights.push({
        id: `insight-${++seq}`,
        severity: 'warning',
        category: 'outliers',
        columnName: col.name,
        icon: '🚨',
        message: `🚨 Detected ${outlierCount.toLocaleString()} outliers in '${col.name}' outside the normal ${formatNumericDisplay(q1, currencyPrefix)}–${formatNumericDisplay(q3, currencyPrefix)} range (e.g., ${samplesFormatted}).`,
      });
    }
  }

  // 5. Heavy Skewness (|skew| > 1.0)
  for (const col of columns) {
    if (col.numeric && !col.numeric.isConstant && Math.abs(col.numeric.skewness) > 1.0) {
      const direction = col.numeric.skewness > 0 ? 'right' : 'left';
      const meanStr = formatNumericDisplay(col.numeric.mean, col.numeric.currencyPrefix);
      const medianStr = formatNumericDisplay(col.numeric.median, col.numeric.currencyPrefix);
      insights.push({
        id: `insight-${++seq}`,
        severity: 'info',
        category: 'distribution',
        columnName: col.name,
        icon: '📊',
        message: `📊 '${col.name}' is heavily ${direction}-skewed (Mean: ${meanStr} vs Median: ${medianStr}). Use Median as your baseline.`,
      });
    }
  }

  // 6. Category Dominance (>75%)
  for (const col of columns) {
    if (
      (col.type === 'cat' || col.type === 'boolean') &&
      !col.isConstant &&
      col.topValues &&
      col.topValues.length > 0
    ) {
      const top = col.topValues[0];
      if (top.percentage > 75) {
        insights.push({
          id: `insight-${++seq}`,
          severity: 'info',
          category: 'dominance',
          columnName: col.name,
          icon: '⚖️',
          message: `⚖️ '${col.name}' is heavily dominated by '${top.value}' (${top.percentage.toFixed(1)}% of all rows).`,
        });
      }
    }
  }

  const severityOrder: Record<InsightSeverity, number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  insights.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  if (insights.length === 0 && totalRows > 0) {
    insights.push({
      id: 'insight-clean',
      severity: 'info',
      category: 'distribution',
      icon: '✅',
      message:
        '✅ Dataset looks clean — no missing bursts, duplicate rows, constant columns, or heavy skew detected.',
    });
  }

  return insights;
}

function buildEmptyReport(
  fileName: string,
  fileSizeBytes: number,
  parseTimeMs: number,
  delimiter: string,
  headers: string[],
  isEmptyFile: boolean
): AnalysisReport {
  const columns: ColumnProfile[] = headers.map((name, idx) => ({
    name,
    index: idx,
    type: 'text',
    totalCount: 0,
    nullCount: 0,
    nonNullCount: 0,
    completenessPct: 0,
    uniqueCount: 0,
    uniqueRatio: 0,
    isConstant: false,
  }));

  return {
    fileName,
    fileSizeBytes,
    totalRows: 0,
    totalColumns: headers.length,
    duplicateRowCount: 0,
    duplicateRowPct: 0,
    overallMissingCellPct: 0,
    parseTimeMs,
    delimiter,
    isTruncated: false,
    isEmptyFile,
    isHeaderOnly: !isEmptyFile && headers.length > 0,
    healthScore: 0,
    healthVerdict: isEmptyFile ? 'Empty file' : 'No data rows',
    issueCount: 1,
    columns,
    insights: [
      {
        id: 'insight-empty',
        severity: 'warning',
        category: 'missing',
        icon: 'ℹ️',
        message: isEmptyFile
          ? 'ℹ️ This file is empty (0 bytes or whitespace only). Upload a CSV with headers and rows to begin analysis.'
          : `ℹ️ Detected ${headers.length} header column${headers.length === 1 ? '' : 's'}, but 0 data rows were found.`,
      },
    ],
    heatmap: {
      bucketCount: 0,
      bucketSize: 0,
      buckets: [],
      columnNames: headers,
      missingCounts: [],
      missingRates: [],
      columnsWithMissing: [],
    },
    previewRows: [],
  };
}

export async function analyzeCsvInput(
  input: AnalyzeInput,
  onProgress?: ProgressCallback
): Promise<AnalysisReport> {
  const startTime = performance.now();
  const fileSizeBytes = input.file ? input.file.size : (input.fileSizeBytes ?? input.csvText?.length ?? 0);

  onProgress?.(5, 'Reading CSV stream...');

  // Handle 0-byte or blank inputs immediately
  if (input.file && input.file.size === 0) {
    return buildEmptyReport(input.fileName, 0, Math.round(performance.now() - startTime), ',', [], true);
  }

  let normalizedCsvText: string | undefined;
  if (input.csvText !== undefined) {
    normalizedCsvText = input.csvText.replace(/^\uFEFF/, '');
    if (normalizedCsvText.trim().length === 0) {
      return buildEmptyReport(
        input.fileName,
        fileSizeBytes,
        Math.round(performance.now() - startTime),
        ',',
        [],
        true
      );
    }
  }

  const usedHeaders = new Set<string>();
  const rawHeaderCount = new Map<string, number>();
  const headers: string[] = [];

  const transformHeader = (rawHeader: string, index: number): string => {
    const cleaned = rawHeader.replace(/^\uFEFF/, '').trim() || `column_${index + 1}`;
    const count = (rawHeaderCount.get(cleaned) ?? 0) + 1;
    rawHeaderCount.set(cleaned, count);

    let candidate = count === 1 ? cleaned : `${cleaned}_${count}`;
    let suffix = count;
    while (usedHeaders.has(candidate)) {
      suffix++;
      candidate = `${cleaned}_${suffix}`;
    }
    usedHeaders.add(candidate);
    headers.push(candidate);
    return candidate;
  };

  let columnCells: (string | null)[][] = [];
  let initializedColumns = false;
  let totalRows = 0;
  let duplicateRowCount = 0;
  let isTruncated = false;
  let detectedDelimiter = ',';
  const rowSignatures = new Set<string>();
  const isDuplicateRow: boolean[] = [];

  const ensureColumnsInitialized = (fieldNames: string[]) => {
    if (initializedColumns) return;
    const cols = headers.length > 0 ? headers : fieldNames;
    if (headers.length === 0 && fieldNames.length > 0) {
      fieldNames.forEach((f, idx) => transformHeader(f, idx));
    }
    columnCells = cols.map(() => []);
    initializedColumns = true;
  };

  await new Promise<void>((resolve, reject) => {
    const source = input.file ?? normalizedCsvText ?? '';
    let lastReportedProgress = 5;

    Papa.parse<Record<string, unknown>>(source as unknown as File, {
      header: true,
      skipEmptyLines: 'greedy',
      delimitersToGuess: [',', '\t', '|', ';', Papa.RECORD_SEP, Papa.UNIT_SEP],
      transformHeader,
      chunkSize: 256 * 1024,
      chunk: (results, parser) => {
        if (isTruncated) return;
        if (results.meta.delimiter) {
          detectedDelimiter = results.meta.delimiter;
        }
        ensureColumnsInitialized(results.meta.fields ?? []);

        const rows = results.data;
        const colCount = headers.length;
        if (colCount === 0) return;

        for (let r = 0; r < rows.length; r++) {
          if (totalRows >= MAX_ROWS) {
            isTruncated = true;
            parser.abort();
            return;
          }

          const rowObj = rows[r];
          const signatureParts = new Array<string>(colCount);

          for (let c = 0; c < colCount; c++) {
            const colName = headers[c];
            const normalized = normalizeCellValue(rowObj[colName]);
            columnCells[c].push(normalized);
            signatureParts[c] = normalized === null ? '\x00' : normalized;
          }

          const signature = signatureParts.join('\x1F');
          if (rowSignatures.has(signature)) {
            duplicateRowCount++;
            isDuplicateRow.push(true);
          } else {
            rowSignatures.add(signature);
            isDuplicateRow.push(false);
          }

          totalRows++;
        }

        if (fileSizeBytes > 0 && typeof results.meta.cursor === 'number') {
          const pct = Math.min(70, Math.max(10, Math.round((results.meta.cursor / fileSizeBytes) * 65) + 5));
          if (pct - lastReportedProgress >= 5) {
            lastReportedProgress = pct;
            onProgress?.(pct, `Parsed ${totalRows.toLocaleString()} rows...`);
          }
        }
      },
      complete: (results) => {
        if (results?.meta?.delimiter) {
          detectedDelimiter = results.meta.delimiter;
        }
        if (!initializedColumns && results?.meta?.fields && results.meta.fields.length > 0) {
          ensureColumnsInitialized(results.meta.fields);
        }
        resolve();
      },
      error: (err) => {
        reject(new Error(err?.message || 'Failed to parse CSV file.'));
      },
    });
  });

  if (headers.length === 0) {
    return buildEmptyReport(
      input.fileName,
      fileSizeBytes,
      Math.round(performance.now() - startTime),
      detectedDelimiter,
      [],
      true
    );
  }

  if (totalRows === 0) {
    return buildEmptyReport(
      input.fileName,
      fileSizeBytes,
      Math.round(performance.now() - startTime),
      detectedDelimiter,
      headers,
      false
    );
  }

  onProgress?.(78, 'Inferring column types & distributions...');

  const columns: ColumnProfile[] = [];
  let totalMissingCells = 0;

  for (let c = 0; c < headers.length; c++) {
    const colName = headers[c];
    const values = columnCells[c];
    let nullCount = 0;
    let dedupNonNullCount = 0;
    const sampleNonNull: string[] = [];
    const dedupSampleNonNull: string[] = [];
    const valueCounts = new Map<string, number>();

    for (let r = 0; r < totalRows; r++) {
      const v = values[r];
      if (v === null) {
        nullCount++;
      } else {
        if (sampleNonNull.length < TYPE_SAMPLE_LIMIT) {
          sampleNonNull.push(v);
        }
        if (!isDuplicateRow[r]) {
          dedupNonNullCount++;
          if (dedupSampleNonNull.length < TYPE_SAMPLE_LIMIT) {
            dedupSampleNonNull.push(v);
          }
        }
        valueCounts.set(v, (valueCounts.get(v) ?? 0) + 1);
      }
    }

    totalMissingCells += nullCount;
    const nonNullCount = totalRows - nullCount;
    const completenessPct = (nonNullCount / totalRows) * 100;
    const uniqueCount = valueCounts.size;
    const uniqueRatio = nonNullCount > 0 ? uniqueCount / nonNullCount : 0;
    const dedupUniqueRatio = dedupNonNullCount > 0 ? uniqueCount / dedupNonNullCount : 0;

    const colType = inferColumnType(
      colName,
      sampleNonNull,
      uniqueCount,
      uniqueRatio,
      dedupUniqueRatio,
      dedupSampleNonNull,
      nonNullCount
    );

    let numeric: NumericStats | undefined;
    if (colType === 'int' || colType === 'float') {
      numeric = computeNumericStats(values);
    }

    const isConstant =
      nonNullCount === 0 || uniqueCount <= 1 || (numeric ? numeric.isConstant : false);

    let topValues: CategoryCount[] | undefined;
    if (colType !== 'int' && colType !== 'float') {
      topValues = buildTopValues(valueCounts, nonNullCount);
    }

    columns.push({
      name: colName,
      index: c,
      type: colType,
      totalCount: totalRows,
      nullCount,
      nonNullCount,
      completenessPct,
      uniqueCount,
      uniqueRatio,
      isConstant,
      numeric,
      topValues,
    });
  }

  onProgress?.(88, 'Computing health score & heatmap...');

  const totalCells = totalRows * headers.length;
  const overallMissingCellPct = totalCells > 0 ? (totalMissingCells / totalCells) * 100 : 0;
  const duplicateRowPct = totalRows > 0 ? (duplicateRowCount / totalRows) * 100 : 0;

  let constantColumnCount = 0;
  let highOutlierColumnCount = 0;
  let severelySkewedColumnCount = 0;

  for (const col of columns) {
    if (col.isConstant) {
      constantColumnCount++;
    }
    if (col.numeric) {
      if (col.nonNullCount > 0 && col.numeric.outlierCount / col.nonNullCount > 0.05) {
        highOutlierColumnCount++;
      }
      if (!col.numeric.isConstant && Math.abs(col.numeric.skewness) > 1.5) {
        severelySkewedColumnCount++;
      }
    }
  }

  const rawScore =
    100 -
    Math.min(35, overallMissingCellPct * 1.5) -
    Math.min(20, duplicateRowPct * 2.0) -
    Math.min(15, constantColumnCount * 5) -
    Math.min(15, highOutlierColumnCount * 3) -
    Math.min(15, severelySkewedColumnCount * 3);

  const healthScore = Math.max(0, Math.min(100, Math.round(rawScore)));
  const healthVerdict =
    healthScore >= 90
      ? 'Excellent shape!'
      : healthScore >= 75
        ? 'Good shape!'
        : healthScore >= 55
          ? 'Needs cleanup'
          : 'Critical data issues';

  const insights = generateInsights(columns, totalRows, duplicateRowCount, duplicateRowPct);
  const issueCount = insights.filter((i) => i.id !== 'insight-clean').length;
  const heatmap = buildHeatmap(headers, columnCells, totalRows);

  // Pre-compute first 250 preview rows with outlier flags (zero math in React)
  const previewLimit = Math.min(PREVIEW_ROW_LIMIT, totalRows);
  const previewRows: PreviewRow[] = [];
  for (let r = 0; r < previewLimit; r++) {
    const values = new Array<string | null>(headers.length);
    const outlierFlags = new Array<boolean>(headers.length).fill(false);

    for (let c = 0; c < headers.length; c++) {
      const cell = columnCells[c][r];
      values[c] = cell;
      const numStats = columns[c].numeric;
      if (cell !== null && numStats && numStats.iqr > 0) {
        const parsed = parseNumericCell(cell);
        if (
          parsed &&
          (parsed.value < numStats.outlierLowerBound || parsed.value > numStats.outlierUpperBound)
        ) {
          outlierFlags[c] = true;
        }
      }
    }

    previewRows.push({
      rowIndex: r + 1,
      values,
      outlierFlags,
    });
  }

  const parseTimeMs = Math.max(1, Math.round(performance.now() - startTime));
  onProgress?.(100, 'Analysis complete');

  return {
    fileName: input.fileName,
    fileSizeBytes,
    totalRows,
    totalColumns: headers.length,
    duplicateRowCount,
    duplicateRowPct,
    overallMissingCellPct,
    parseTimeMs,
    delimiter: detectedDelimiter,
    isTruncated,
    isEmptyFile: false,
    isHeaderOnly: false,
    healthScore,
    healthVerdict,
    issueCount,
    columns,
    insights,
    heatmap,
    previewRows,
  };
}

const isWorkerGlobal =
  typeof WorkerGlobalScope !== 'undefined' &&
  typeof self !== 'undefined' &&
  self instanceof WorkerGlobalScope;

if (isWorkerGlobal) {
  self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
    const msg = event.data;
    if (!msg || msg.type !== 'analyze') return;

    try {
      const report = await analyzeCsvInput(msg.payload, (progress, stage) => {
        const progressMsg: WorkerResponse = { type: 'progress', progress, stage };
        self.postMessage(progressMsg);
      });
      const completeMsg: WorkerResponse = { type: 'complete', report };
      self.postMessage(completeMsg);
    } catch (error) {
      const errorMsg: WorkerResponse = {
        type: 'error',
        message: error instanceof Error ? error.message : 'Unexpected error while analyzing CSV.',
      };
      self.postMessage(errorMsg);
    }
  };
}
