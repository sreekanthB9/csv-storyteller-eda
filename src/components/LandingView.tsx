import { useState, type DragEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  ClipboardPaste,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { SAMPLE_DATASETS, type SampleDatasetId } from '../utils/sampleDatasets';

type UploadTab = 'upload' | 'paste';

const PASTE_PLACEHOLDER = `order_id,category,revenue,discount_pct
ORD-101,Electronics,1450,10
ORD-102,Fashion,850,15`;

interface LandingViewProps {
  onFileSelected: (file: File) => void;
  onCsvTextSubmit: (csvText: string) => void;
  onBrowseClick: () => void;
  onSelectSample: (id: SampleDatasetId) => void;
  isAnalyzing: boolean;
  progress: number;
  progressStage: string;
  errorMessage: string | null;
  onClearError: () => void;
}

export function LandingView({
  onFileSelected,
  onCsvTextSubmit,
  onBrowseClick,
  onSelectSample,
  isAnalyzing,
  progress,
  progressStage,
  errorMessage,
  onClearError,
}: LandingViewProps) {
  const [activeTab, setActiveTab] = useState<UploadTab>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [pastedCsv, setPastedCsv] = useState('');

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAnalyzing) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isAnalyzing) return;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      onFileSelected(files[0]);
    }
  };

  const handleSwitchTab = (tab: UploadTab) => {
    if (isAnalyzing) return;
    setActiveTab(tab);
    if (errorMessage) onClearError();
  };

  const handleAnalyzePaste = () => {
    if (isAnalyzing || pastedCsv.trim().length === 0) return;
    onCsvTextSubmit(pastedCsv);
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleAnalyzePaste();
    }
  };

  const lineCount = pastedCsv.trim() ? pastedCsv.trim().split(/\r\n|\r|\n/).length : 0;
  const charCount = pastedCsv.length;

  return (
    <main className="relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center overflow-hidden px-4 py-12 sm:px-6">
      {/* Subtle decorative constellation SVG background */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
        viewBox="0 0 1200 700"
        preserveAspectRatio="xMidYMid slice"
      >
        <g stroke="#38BDF8" strokeOpacity="0.16" strokeWidth="1">
          <line x1="80" y1="180" x2="170" y2="110" />
          <line x1="170" y1="110" x2="290" y2="155" />
          <line x1="940" y1="140" x2="1050" y2="95" />
          <line x1="1050" y1="95" x2="1120" y2="210" />
          <line x1="80" y1="530" x2="195" y2="610" />
          <line x1="980" y1="540" x2="1100" y2="490" />
        </g>
        <circle cx="80" cy="180" r="2.5" fill="#8B5CF6" fillOpacity="0.7" />
        <circle cx="170" cy="110" r="3" fill="#38BDF8" fillOpacity="0.7" />
        <circle cx="290" cy="155" r="2.5" fill="#10B981" fillOpacity="0.7" />
        <circle cx="940" cy="140" r="2.5" fill="#38BDF8" fillOpacity="0.7" />
        <circle cx="1050" cy="95" r="3" fill="#10B981" fillOpacity="0.7" />
        <circle cx="1120" cy="210" r="2.5" fill="#8B5CF6" fillOpacity="0.7" />
        <circle cx="80" cy="530" r="2.5" fill="#10B981" fillOpacity="0.7" />
        <circle cx="195" cy="610" r="3" fill="#38BDF8" fillOpacity="0.7" />
        <circle cx="980" cy="540" r="2.5" fill="#8B5CF6" fillOpacity="0.7" />
        <circle cx="1100" cy="490" r="3" fill="#10B981" fillOpacity="0.7" />
      </svg>

      <div className="relative z-10 flex w-full max-w-3xl flex-col items-center">
        {/* Privacy Trust Badge */}
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-1.5 text-xs font-medium text-[#10B981]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>100% Browser-Based • Your CSV Never Leaves Your Device</span>
        </div>

        {/* Hero Headline */}
        <h1 className="text-center text-4xl font-extrabold tracking-tight text-white sm:text-5xl md:text-[52px] md:leading-[1.12]">
          Turn Raw CSVs into Instant
          <br />
          Plain-English Stories
        </h1>

        <p className="mt-4 max-w-xl text-center text-sm leading-relaxed text-slate-400 sm:text-base">
          Drop any messy dataset or paste raw CSV text to auto-detect anomalies,
          missing values, skewness, and distribution insights in milliseconds.
        </p>

        {/* Two-Tab Upload Card */}
        <div className="mt-8 w-full rounded-2xl border border-[#1E293B] bg-[#131A2A]/90 p-4 sm:p-5 backdrop-blur-md shadow-2xl shadow-black/30">
          {/* Segmented Tab Switcher */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="CSV input mode"
              className="inline-flex w-full sm:w-auto rounded-xl border border-[#1E293B] bg-[#0B0F19] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'upload'}
                disabled={isAnalyzing}
                onClick={() => handleSwitchTab('upload')}
                className={`flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  activeTab === 'upload'
                    ? 'bg-[#38BDF8] text-[#0B0F19] shadow-sm'
                    : 'text-slate-400 hover:text-white'
                } disabled:opacity-60`}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload CSV File</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'paste'}
                disabled={isAnalyzing}
                onClick={() => handleSwitchTab('paste')}
                className={`flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  activeTab === 'paste'
                    ? 'bg-[#38BDF8] text-[#0B0F19] shadow-sm'
                    : 'text-slate-400 hover:text-white'
                } disabled:opacity-60`}
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>Paste Raw CSV</span>
              </button>
            </div>

            <span className="hidden sm:inline font-mono text-[11px] text-slate-500">
              Auto-detects comma, tab &amp; semicolon
            </span>
          </div>

          {/* Tab 1: Upload CSV File */}
          {activeTab === 'upload' ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => {
                if (!isAnalyzing) onBrowseClick();
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isAnalyzing) {
                  e.preventDefault();
                  onBrowseClick();
                }
              }}
              className={`w-full cursor-pointer rounded-xl border-2 border-dashed px-6 py-9 text-center transition-all duration-200 ${
                isDragging
                  ? 'scale-[1.005] border-[#38BDF8] bg-[#38BDF8]/10 shadow-[0_0_32px_rgba(56,189,248,0.16)]'
                  : 'border-[#38BDF8]/40 bg-[#0B0F19]/45 hover:border-[#38BDF8]/75 hover:bg-[#0B0F19]/70'
              }`}
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#38BDF8]/10 text-[#38BDF8] shadow-[0_0_32px_rgba(56,189,248,0.3)] ring-1 ring-[#38BDF8]/25">
                <UploadCloud className={`h-7 w-7 ${isAnalyzing ? 'animate-pulse' : ''}`} />
              </div>

              {!isAnalyzing ? (
                <>
                  <p className="text-sm font-semibold text-white sm:text-base">
                    Drag &amp; drop your CSV or TSV file here, or{' '}
                    <span className="text-[#38BDF8] underline decoration-[#38BDF8]/60 underline-offset-4">
                      Browse Files
                    </span>
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Supports files up to 100,000 rows • Instant Web Worker processing
                  </p>
                </>
              ) : (
                <ProgressBlock progress={progress} progressStage={progressStage} />
              )}
            </div>
          ) : (
            /* Tab 2: Paste Raw CSV */
            <div className="space-y-3">
              {isAnalyzing ? (
                <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19] px-6 py-14 text-center">
                  <ProgressBlock progress={progress} progressStage={progressStage} />
                </div>
              ) : (
                <>
                  <textarea
                    value={pastedCsv}
                    onChange={(e) => {
                      setPastedCsv(e.target.value);
                      if (errorMessage) onClearError();
                    }}
                    onKeyDown={handleTextareaKeyDown}
                    spellCheck={false}
                    aria-label="Paste raw CSV data"
                    placeholder={PASTE_PLACEHOLDER}
                    className="min-h-[220px] w-full resize-y rounded-xl border border-[#1E293B] bg-[#0B0F19] p-4 font-mono text-xs leading-relaxed text-[#F8FAFC] placeholder-slate-500 focus:border-[#38BDF8] focus:outline-none sm:text-[13px]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 font-mono text-[11px] text-slate-400">
                      <span>
                        {lineCount.toLocaleString()} {lineCount === 1 ? 'line' : 'lines'} •{' '}
                        {charCount.toLocaleString()} chars
                      </span>
                      <span className="hidden sm:inline text-slate-600">|</span>
                      <span className="hidden sm:inline text-slate-500">
                        Tip: Press Ctrl/⌘ + Enter to analyze
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {pastedCsv.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPastedCsv('')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Clear</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={pastedCsv.trim().length === 0 || isAnalyzing}
                        onClick={handleAnalyzePaste}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F19] shadow-lg shadow-[#38BDF8]/15 hover:bg-[#38BDF8]/90 disabled:cursor-not-allowed disabled:opacity-40 transition sm:text-sm"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Analyze CSV</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Inline Error Message */}
        {errorMessage && (
          <div className="mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={onClearError}
              className="rounded p-1 text-rose-300 hover:bg-rose-500/20"
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 3 Sample Dataset Cards */}
        <div className="mt-6 grid w-full grid-cols-1 gap-4 md:grid-cols-3">
          {SAMPLE_DATASETS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isAnalyzing}
              onClick={() => onSelectSample(sample.id)}
              className="group rounded-xl border border-[#1E293B] bg-[#131A2A]/90 p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#38BDF8]/50 hover:bg-[#161F33] disabled:opacity-50 disabled:pointer-events-none"
            >
              <div
                className="mb-3 h-1 w-8 rounded-full transition-all group-hover:w-12"
                style={{ backgroundColor: sample.accentColor }}
              />
              <h2 className="text-sm font-bold text-white">{sample.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{sample.subtitle}</p>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}

function ProgressBlock({
  progress,
  progressStage,
}: {
  progress: number;
  progressStage: string;
}) {
  return (
    <div className="mx-auto max-w-md space-y-2.5" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-200">
          {progressStage || 'Analyzing dataset...'}
        </span>
        <span className="font-mono font-semibold text-[#38BDF8]">{progress}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full border border-[#1E293B] bg-[#0B0F19]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#10B981] transition-all duration-200"
          style={{ width: `${Math.max(4, progress)}%` }}
        />
      </div>
      <p className="text-[11px] text-slate-400">
        Streaming inside dedicated Web Worker — UI stays 100% responsive
      </p>
    </div>
  );
}
