import { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import type { ColumnProfile, PreviewRow } from '../types/eda';

interface DataPreviewDrawerProps {
  columns: ColumnProfile[];
  previewRows: PreviewRow[];
  totalRows: number;
  selectedColumn: string;
  onSelectColumn: (colName: string) => void;
}

const PAGE_SIZE = 25;

export function DataPreviewDrawer({
  columns,
  previewRows,
  totalRows,
  selectedColumn,
  onSelectColumn,
}: DataPreviewDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [page, setPage] = useState(1);

  const totalPreview = previewRows.length;
  const totalPages = Math.max(1, Math.ceil(totalPreview / PAGE_SIZE));

  // Reset pagination whenever dataset changes
  useEffect(() => {
    setPage(1);
  }, [previewRows]);

  const startIdx = (page - 1) * PAGE_SIZE;
  const pageRows = previewRows.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <section className="rounded-2xl border border-[#1E293B] bg-[#131A2A]/95 overflow-hidden">
      {/* Drawer Header Bar */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-5 py-3.5 text-left hover:bg-[#162035] transition"
      >
        <div className="flex items-center gap-2.5 text-xs sm:text-sm">
          {isOpen ? (
            <ChevronDown className="h-4 w-4 text-slate-300" />
          ) : (
            <ChevronUp className="h-4 w-4 text-slate-300" />
          )}
          <span className="font-semibold text-white">Raw Data Preview</span>
          <span className="text-slate-400">
            (First {Math.min(250, totalRows).toLocaleString()} Rows • Outliers Highlighted)
          </span>
        </div>

        <span className="text-xs font-medium text-[#38BDF8]">
          {isOpen ? 'Hide' : 'Show'}
        </span>
      </button>

      {/* Expanded Table */}
      {isOpen && (
        <div className="border-t border-[#1E293B]">
          {totalPreview === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No data rows available for preview.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B0F19]/60 px-5 py-2.5 text-xs text-slate-400">
                <div className="font-mono">
                  Showing rows {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, totalPreview)} of{' '}
                  {totalPreview} previewed
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-md border border-[#1E293B] bg-[#131A2A] px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500 disabled:opacity-40 disabled:pointer-events-none"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="font-mono text-slate-300">
                    Page {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-md border border-[#1E293B] bg-[#131A2A] px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500 disabled:opacity-40 disabled:pointer-events-none"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="max-h-80 overflow-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-[#0B0F19] text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="border-b border-[#1E293B] px-4 py-2.5 font-mono">#</th>
                      {columns.map((col) => (
                        <th
                          key={col.name}
                          onClick={() => onSelectColumn(col.name)}
                          className={`cursor-pointer border-b border-[#1E293B] px-4 py-2.5 font-semibold whitespace-nowrap transition hover:text-white ${
                            col.name === selectedColumn ? 'text-[#38BDF8]' : 'text-slate-300'
                          }`}
                        >
                          {col.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/60">
                    {pageRows.map((row) => (
                      <tr key={row.rowIndex} className="hover:bg-[#1E293B]/35">
                        <td className="px-4 py-2 font-mono text-[11px] text-slate-500">
                          {row.rowIndex}
                        </td>
                        {row.values.map((val, colIdx) => {
                          const isOutlier = row.outlierFlags[colIdx];
                          return (
                            <td
                              key={colIdx}
                              className="px-4 py-2 whitespace-nowrap text-slate-200"
                            >
                              {val === null ? (
                                <span className="inline-block rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-500">
                                  null
                                </span>
                              ) : isOutlier ? (
                                <span
                                  title="Statistical IQR Outlier"
                                  className="inline-block rounded border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#F59E0B]"
                                >
                                  {val}
                                </span>
                              ) : (
                                <span className="font-mono text-[11.5px]">{val}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
