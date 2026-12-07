import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Info, Plus, Upload } from 'lucide-react';
import type { AnalysisReport } from '../types/eda';
import { SAMPLE_DATASETS, type SampleDatasetId } from '../utils/sampleDatasets';

interface NavbarProps {
  report: AnalysisReport | null;
  onSelectSample: (id: SampleDatasetId) => void;
  onTriggerUpload: () => void;
  onExportMarkdown: () => void;
  onOpenHowItWorks: () => void;
  onResetHome: () => void;
}

export function Navbar({
  report,
  onSelectSample,
  onTriggerUpload,
  onExportMarkdown,
  onOpenHowItWorks,
  onResetHome,
}: NavbarProps) {
  const [sampleOpen, setSampleOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setSampleOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-[#1E293B] bg-[#0B0F19]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Logo + Title + Context Pill */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onResetHome}
            className="group flex items-center gap-2.5 text-left focus:outline-none"
            title={report ? 'Return to Upload Screen' : 'CSV Storyteller'}
          >
            <span className="flex h-8 w-8 items-end justify-center gap-[3px] rounded-lg bg-[#131A2A] p-1.5 border border-[#1E293B] group-hover:border-[#38BDF8]/50 transition">
              <span className="w-[3px] h-2.5 rounded-full bg-[#10B981]" />
              <span className="w-[3px] h-4 rounded-full bg-[#38BDF8]" />
              <span className="w-[3px] h-3 rounded-full bg-[#8B5CF6]" />
              <span className="w-[3px] h-4.5 rounded-full bg-[#14B8A6]" style={{ height: '17px' }} />
            </span>
            <span className="text-lg font-bold tracking-tight text-white">
              CSV Storyteller
            </span>
          </button>

          {!report ? (
            <span className="hidden sm:inline-flex items-center rounded-full border border-[#1E293B] bg-[#131A2A] px-3 py-1 font-mono text-[11px] font-medium text-slate-300">
              v1.0 • Local-First EDA
            </span>
          ) : (
            <div className="hidden md:flex items-center gap-2 rounded-lg border border-[#1E293B] bg-[#131A2A] px-3 py-1.5 font-mono text-xs text-slate-300 max-w-md truncate">
              <span className="truncate font-medium text-slate-100">{report.fileName}</span>
              <span className="text-slate-500">•</span>
              <span className="whitespace-nowrap text-slate-400">
                {report.totalRows.toLocaleString()} rows × {report.totalColumns} cols
              </span>
              {report.isTruncated && (
                <span className="ml-1 rounded bg-[#F59E0B]/15 px-1.5 py-0.5 text-[10px] text-[#F59E0B]">
                  100k cap
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5">
          {!report && (
            <button
              type="button"
              onClick={onOpenHowItWorks}
              className="rounded-lg border border-[#1E293B] bg-[#131A2A] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white transition"
            >
              How It Works
            </button>
          )}

          {/* Sample Dataset Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setSampleOpen((prev) => !prev)}
              className={
                report
                  ? 'flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131A2A] px-3 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:border-[#38BDF8]/60 hover:text-white transition'
                  : 'flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0B0F19] hover:bg-[#38BDF8]/90 shadow-lg shadow-[#38BDF8]/20 transition'
              }
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Load Sample Dataset</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-75" />
            </button>

            {sampleOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#1E293B] bg-[#131A2A] p-1.5 shadow-2xl shadow-black/60 z-50">
                <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Procedural 2,500-Row Samples
                </div>
                {SAMPLE_DATASETS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setSampleOpen(false);
                      onSelectSample(sample.id);
                    }}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-[#1E293B]/80 transition"
                  >
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: sample.accentColor }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white">{sample.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">{sample.subtitle}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {report && (
            <>
              <button
                type="button"
                onClick={onTriggerUpload}
                className="flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131A2A] px-3 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white transition"
              >
                <Upload className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span className="hidden sm:inline">Upload CSV</span>
              </button>

              <button
                type="button"
                onClick={onExportMarkdown}
                className="flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131A2A] px-3 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:border-[#10B981]/60 hover:text-white transition"
              >
                <Download className="h-3.5 w-3.5 text-[#10B981]" />
                <span className="hidden sm:inline">Export Report (.md)</span>
              </button>

              <button
                type="button"
                onClick={onOpenHowItWorks}
                aria-label="How It Works"
                title="How It Works"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1E293B] bg-[#131A2A] text-slate-300 hover:border-slate-500 hover:text-white transition"
              >
                <Info className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
