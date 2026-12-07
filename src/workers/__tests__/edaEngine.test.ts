import { describe, expect, it } from 'vitest';
import { generateSampleDataset } from '../../utils/sampleDatasets';
import { analyzeCsvInput } from '../edaWorker';

describe('Sample Dataset Generators & EDA Worker Statistical Engine', () => {
  it('analyzes E-Commerce Orders (2,500 rows, right-skewed revenue, ~12% missing, 15 duplicates)', async () => {
    const sample = generateSampleDataset('ecommerce');
    const report = await analyzeCsvInput({
      csvText: sample.csvText,
      fileName: sample.fileName,
    });

    expect(report.totalRows).toBe(2500);
    expect(report.totalColumns).toBe(6);
    expect(report.duplicateRowCount).toBe(15);
    expect(report.healthScore).toBeGreaterThan(0);
    expect(report.healthScore).toBeLessThan(100);

    const orderId = report.columns.find((c) => c.name === 'order_id');
    const orderDate = report.columns.find((c) => c.name === 'order_date');
    const category = report.columns.find((c) => c.name === 'category');
    const revenue = report.columns.find((c) => c.name === 'revenue');
    const discountPct = report.columns.find((c) => c.name === 'discount_pct');
    const isReturned = report.columns.find((c) => c.name === 'is_returned');

    expect(orderId?.type).toBe('id');
    expect(orderId?.numeric).toBeUndefined();
    expect(orderDate?.type).toBe('date');
    expect(category?.type).toBe('cat');
    expect(revenue?.type).toBe('float');
    expect(discountPct?.type).toBe('float');
    expect(isReturned?.type).toBe('boolean');

    // ~12% missing in revenue & discount_pct
    const revMissingPct = (revenue!.nullCount / report.totalRows) * 100;
    const discMissingPct = (discountPct!.nullCount / report.totalRows) * 100;
    expect(revMissingPct).toBeGreaterThan(8);
    expect(revMissingPct).toBeLessThan(16);
    expect(discMissingPct).toBeGreaterThan(8);
    expect(discMissingPct).toBeLessThan(16);

    // Heavily right-skewed revenue + B2B outliers + pre-computed 5/10/20 bins
    expect(revenue!.numeric!.skewness).toBeGreaterThan(1.5);
    expect(revenue!.numeric!.max).toBeGreaterThanOrEqual(150_000);
    expect(revenue!.numeric!.outlierCount).toBeGreaterThan(0);
    expect(revenue!.numeric!.currencyPrefix).toBe('₹');
    expect(revenue!.numeric!.bins[5]).toHaveLength(5);
    expect(revenue!.numeric!.bins[10]).toHaveLength(10);
    expect(revenue!.numeric!.bins[20]).toHaveLength(20);
    expect(report.heatmap.bucketCount).toBe(50);
    expect(report.previewRows).toHaveLength(250);
  });

  it('analyzes HR Employee Attrition (2,500 rows, executive outliers, 84/16 imbalance)', async () => {
    const sample = generateSampleDataset('hr');
    const report = await analyzeCsvInput({
      csvText: sample.csvText,
      fileName: sample.fileName,
    });

    expect(report.totalRows).toBe(2500);
    const salary = report.columns.find((c) => c.name === 'monthly_salary');
    const age = report.columns.find((c) => c.name === 'age');
    const attrition = report.columns.find((c) => c.name === 'attrition');

    expect(salary?.type).toBe('int');
    expect(salary?.numeric?.currencyPrefix).toBe('$');
    expect(salary?.numeric?.outlierCount).toBeGreaterThan(0);
    expect(age?.type).toBe('int');
    expect(Math.abs(age!.numeric!.skewness)).toBeLessThan(0.6);
    expect(attrition?.type).toBe('boolean');
    expect(attrition?.topValues?.[0].value).toBe('No');
    expect(attrition?.topValues?.[0].percentage).toBeCloseTo(84, 1);

    const dominanceInsight = report.insights.find(
      (i) => i.columnName === 'attrition' && i.category === 'dominance'
    );
    expect(dominanceInsight).toBeDefined();
  });

  it('analyzes SaaS Marketing Funnel (2,500 rows, contiguous outage block rows 800-1150)', async () => {
    const sample = generateSampleDataset('saas');
    const report = await analyzeCsvInput({
      csvText: sample.csvText,
      fileName: sample.fileName,
    });

    expect(report.totalRows).toBe(2500);
    expect(report.duplicateRowCount).toBe(12);

    const utmIdx = report.heatmap.columnNames.indexOf('utm_source');
    expect(utmIdx).toBeGreaterThanOrEqual(0);
    // Bucket 17 covers rows ~851-900 inside the 800-1150 outage
    expect(report.heatmap.missingRates[utmIdx][17]).toBe(1);
    expect(report.heatmap.missingRates[utmIdx][18]).toBe(1);
  });

  it('handles 0-byte empty file and header-only CSV gracefully', async () => {
    const emptyReport = await analyzeCsvInput({
      csvText: '',
      fileName: 'empty.csv',
    });
    expect(emptyReport.isEmptyFile).toBe(true);
    expect(emptyReport.totalRows).toBe(0);
    expect(emptyReport.healthScore).toBe(0);

    const headerOnly = await analyzeCsvInput({
      csvText: 'id,amount,status\n',
      fileName: 'header_only.csv',
    });
    expect(headerOnly.isEmptyFile).toBe(false);
    expect(headerOnly.isHeaderOnly).toBe(true);
    expect(headerOnly.totalColumns).toBe(3);
    expect(headerOnly.totalRows).toBe(0);
  });

  it('handles UTF-8 BOM, duplicate headers, null tokens, delimiters, single column, and zero-variance', async () => {
    const bomSemicolonCsv =
      '\uFEFFcol;col;width;all_null;const_num;event_date\n' +
      '1;A;10;null;42;25/01/2025\n' +
      '2;B;20;N/A;42;26/01/2025\n' +
      '3;A;30;NaN;42;27/01/2025\n' +
      '4;C;40;undefined;42;28/01/2025\n' +
      '5;A;50;-;42;29/01/2025\n';

    const report = await analyzeCsvInput({
      csvText: bomSemicolonCsv,
      fileName: 'messy.csv',
    });

    expect(report.columns.map((c) => c.name)).toEqual([
      'col',
      'col_2',
      'width',
      'all_null',
      'const_num',
      'event_date',
    ]);
    // width contains "id" substring but must NOT be misclassified as id
    expect(report.columns[2].type).toBe('int');
    // col is strictly sequential 1..5 with 100% uniqueRatio
    expect(report.columns[0].type).toBe('id');
    // all_null normalized to 5/5 null
    expect(report.columns[3].nonNullCount).toBe(0);
    expect(report.columns[3].completenessPct).toBe(0);
    // const_num has zero variance guarded safely
    expect(report.columns[4].numeric?.isConstant).toBe(true);
    expect(report.columns[4].numeric?.skewness).toBe(0);
    expect(report.columns[4].numeric?.bins[10]).toHaveLength(1);
    // DD/MM/YYYY detected as date
    expect(report.columns[5].type).toBe('date');

    // Single-column TSV / CSV
    const singleCol = await analyzeCsvInput({
      csvText: 'score\n10\n20\n30\n',
      fileName: 'single.csv',
    });
    expect(singleCol.totalColumns).toBe(1);
    expect(singleCol.totalRows).toBe(3);
    expect(singleCol.columns[0].numeric?.median).toBe(20);
  });

  it('caps parsing at 100,000 rows and sets isTruncated = true', async () => {
    const lines = ['idx,val'];
    for (let i = 1; i <= 100_050; i++) {
      lines.push(`${i},${i % 50}`);
    }
    const report = await analyzeCsvInput({
      csvText: lines.join('\n'),
      fileName: 'huge.csv',
    });

    expect(report.totalRows).toBe(100_000);
    expect(report.isTruncated).toBe(true);
    expect(report.heatmap.bucketCount).toBe(50);
  });

  it('detects id columns even when dataset contains many duplicate rows or >=0.90 ID uniqueness', async () => {
    // 10 rows with 4 exact duplicates (raw uniqueRatio = 0.60, dedupUniqueRatio = 1.00)
    const exactDupCsv = [
      'seq,order_id,zip_code,amount',
      '1,ORD-101,94107,120',
      '1,ORD-101,94107,120',
      '2,ORD-102,94107,200',
      '2,ORD-102,94107,200',
      '3,ORD-103,10001,310',
      '3,ORD-103,10001,310',
      '4,ORD-104,10001,450',
      '4,ORD-104,10001,450',
      '5,ORD-105,94107,500',
      '6,ORD-106,10001,600',
    ].join('\n');

    const dupReport = await analyzeCsvInput({
      csvText: exactDupCsv,
      fileName: 'dups.csv',
    });

    expect(dupReport.duplicateRowCount).toBe(4);
    expect(dupReport.columns.find((c) => c.name === 'seq')?.type).toBe('id');
    expect(dupReport.columns.find((c) => c.name === 'order_id')?.type).toBe('id');
    // zip_code only has 2 unique values across 6 deduplicated rows (0.33 < 0.90)
    expect(dupReport.columns.find((c) => c.name === 'zip_code')?.type).toBe('int');

    // 10 distinct rows where order_id has 9/10 unique values (dedupUniqueRatio = 0.90)
    const lineItemCsv = [
      'order_id,item,price',
      'ORD-1,A,10',
      'ORD-1,B,15',
      'ORD-2,C,20',
      'ORD-3,D,25',
      'ORD-4,E,30',
      'ORD-5,F,35',
      'ORD-6,G,40',
      'ORD-7,H,45',
      'ORD-8,I,50',
      'ORD-9,J,55',
    ].join('\n');

    const lineItemReport = await analyzeCsvInput({
      csvText: lineItemCsv,
      fileName: 'line_items.csv',
    });
    expect(lineItemReport.columns.find((c) => c.name === 'order_id')?.type).toBe('id');
  });
});
