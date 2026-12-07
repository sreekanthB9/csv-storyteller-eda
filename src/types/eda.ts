export type ColumnType = 'int' | 'float' | 'cat' | 'boolean' | 'date' | 'id' | 'text';

export type BinCountOption = 5 | 10 | 20;

export interface HistogramBin {
  start: number;
  end: number;
  label: string;
  count: number;
  percentage: number;
}

export interface CategoryCount {
  value: string;
  count: number;
  percentage: number;
}

export interface NumericStats {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  iqr: number;
  mean: number;
  stdDev: number;
  skewness: number;
  isConstant: boolean;
  outlierCount: number;
  outlierSamples: number[];
  outlierLowerBound: number;
  outlierUpperBound: number;
  currencyPrefix: string | null;
  bins: Record<BinCountOption, HistogramBin[]>;
}

export interface ColumnProfile {
  name: string;
  index: number;
  type: ColumnType;
  totalCount: number;
  nullCount: number;
  nonNullCount: number;
  completenessPct: number;
  uniqueCount: number;
  uniqueRatio: number;
  isConstant: boolean;
  numeric?: NumericStats;
  topValues?: CategoryCount[];
}

export type InsightSeverity = 'critical' | 'warning' | 'info';

export type InsightCategory =
  | 'constant'
  | 'missing'
  | 'duplicates'
  | 'distribution'
  | 'outliers'
  | 'dominance';

export interface InsightItem {
  id: string;
  severity: InsightSeverity;
  category: InsightCategory;
  columnName?: string;
  icon: string;
  message: string;
}

export interface HeatmapBucket {
  bucketIndex: number;
  rowStart: number;
  rowEnd: number;
  rowCount: number;
}

export interface HeatmapMatrix {
  bucketCount: number;
  bucketSize: number;
  buckets: HeatmapBucket[];
  columnNames: string[];
  missingCounts: number[][];
  missingRates: number[][];
  columnsWithMissing: number[];
}

export interface PreviewRow {
  rowIndex: number;
  values: (string | null)[];
  outlierFlags: boolean[];
}

export interface AnalysisReport {
  fileName: string;
  fileSizeBytes: number;
  totalRows: number;
  totalColumns: number;
  duplicateRowCount: number;
  duplicateRowPct: number;
  overallMissingCellPct: number;
  parseTimeMs: number;
  delimiter: string;
  isTruncated: boolean;
  isEmptyFile: boolean;
  isHeaderOnly: boolean;
  healthScore: number;
  healthVerdict: string;
  issueCount: number;
  columns: ColumnProfile[];
  insights: InsightItem[];
  heatmap: HeatmapMatrix;
  previewRows: PreviewRow[];
}

export type WorkerRequest = {
  type: 'analyze';
  payload: {
    file?: File;
    csvText?: string;
    fileName: string;
    fileSizeBytes?: number;
  };
};

export type WorkerResponse =
  | {
      type: 'progress';
      progress: number;
      stage: string;
    }
  | {
      type: 'complete';
      report: AnalysisReport;
    }
  | {
      type: 'error';
      message: string;
    };
