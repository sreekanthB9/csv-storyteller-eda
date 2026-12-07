import type { AnalysisReport } from '../types/eda';
import { formatNumericDisplay } from '../workers/edaWorker';

export function buildMarkdownReport(report: AnalysisReport): string {
  const lines: string[] = [
    `# CSV Storyteller — EDA Report: \`${report.fileName}\``,
    '',
    `> Generated locally in-browser on ${new Date().toISOString()}`,
    '',
    '## Summary & Data Health',
    '',
    `- **Health Score:** ${report.healthScore}/100 (${report.healthVerdict})`,
    `- **Rows Analyzed:** ${report.totalRows.toLocaleString()}${report.isTruncated ? ' (capped at 100,000 rows)' : ''}`,
    `- **Columns:** ${report.totalColumns}`,
    `- **Exact Duplicate Rows:** ${report.duplicateRowCount.toLocaleString()} (${report.duplicateRowPct.toFixed(1)}%)`,
    `- **Overall Missing Cells:** ${report.overallMissingCellPct.toFixed(1)}%`,
    `- **Worker Parse Time:** ${report.parseTimeMs}ms`,
    '',
    '## Automated Insights',
    '',
    ...report.insights.map((insight) => `- **[${insight.severity.toUpperCase()}]** ${insight.message}`),
    '',
    '## Column Summary',
    '',
    '| Column | Type | Completeness | Unique | Mean / Top Value | Median | Outliers | Skewness |',
    '| --- | --- | ---: | ---: | --- | --- | ---: | ---: |',
  ];

  for (const col of report.columns) {
    if (col.numeric) {
      const n = col.numeric;
      const meanStr = col.nonNullCount > 0 ? formatNumericDisplay(n.mean, n.currencyPrefix) : '—';
      const medStr = col.nonNullCount > 0 ? formatNumericDisplay(n.median, n.currencyPrefix) : '—';
      const skewStr = n.isConstant ? '0.00 (const)' : n.skewness.toFixed(2);
      lines.push(
        `| \`${col.name}\` | \`${col.type}\` | ${col.completenessPct.toFixed(1)}% | ${col.uniqueCount.toLocaleString()} | ${meanStr} | ${medStr} | ${n.outlierCount.toLocaleString()} | ${skewStr} |`
      );
    } else {
      const topVal = col.topValues?.[0]
        ? `${col.topValues[0].value} (${col.topValues[0].percentage.toFixed(1)}%)`
        : '—';
      lines.push(
        `| \`${col.name}\` | \`${col.type}\` | ${col.completenessPct.toFixed(1)}% | ${col.uniqueCount.toLocaleString()} | ${topVal} | — | — | — |`
      );
    }
  }

  lines.push('');
  return lines.join('\n');
}

export function downloadMarkdownReport(report: AnalysisReport): void {
  const markdown = buildMarkdownReport(report);
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const baseName = report.fileName.replace(/\.[^/.]+$/, '');
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${baseName}_eda_report.md`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
