import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { DataPreviewDrawer } from './components/DataPreviewDrawer';
import { DistributionChart } from './components/DistributionChart';
import { HealthScorecard } from './components/HealthScorecard';
import { HowItWorksModal } from './components/HowItWorksModal';
import { InsightsFeed } from './components/InsightsFeed';
import { LandingView } from './components/LandingView';
import { MissingHeatmap } from './components/MissingHeatmap';
import { Navbar } from './components/Navbar';
import { SidebarColumns } from './components/SidebarColumns';
import type { AnalysisReport, BinCountOption } from './types/eda';
import { downloadMarkdownReport } from './utils/markdownExport';
import { generateSampleDataset, type SampleDatasetId } from './utils/sampleDatasets';
import { startCsvAnalysisWorker, type ActiveWorkerHandle } from './utils/workerClient';

function pickInitialSelectedColumn(report: AnalysisReport): string {
  if (report.columns.length === 0) return '';
  const prioritizedNumeric = report.columns.find(
    (col) =>
      (col.type === 'float' || col.type === 'int') &&
      (col.nullCount > 0 || (col.numeric && col.numeric.outlierCount > 0))
  );
  if (prioritizedNumeric) return prioritizedNumeric.name;

  const firstNumeric = report.columns.find(
    (col) => col.type === 'float' || col.type === 'int'
  );
  if (firstNumeric) return firstNumeric.name;

  const firstNonId = report.columns.find((col) => col.type !== 'id');
  return (firstNonId ?? report.columns[0]).name;
}

export default function App() {
  // Layer 2 strict state
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [selectedColumn, setSelectedColumn] = useState<string>('');
  const [binCount, setBinCount] = useState<BinCountOption>(10);
  const [missingOnlyFilter, setMissingOnlyFilter] = useState<boolean>(false);

  // Worker & UI control state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeWorkerRef = useRef<ActiveWorkerHandle | null>(null);

  useEffect(() => {
    return () => {
      activeWorkerRef.current?.cancel();
    };
  }, []);

  const runAnalysis = useCallback(
    async (params: { file?: File; csvText?: string; fileName: string; fileSizeBytes?: number }) => {
      activeWorkerRef.current?.cancel();
      setIsAnalyzing(true);
      setProgress(5);
      setProgressStage('Initializing Web Worker...');
      setErrorMessage(null);

      const handle = startCsvAnalysisWorker({
        ...params,
        onProgress: (pct, stage) => {
          setProgress(pct);
          setProgressStage(stage);
        },
      });
      activeWorkerRef.current = handle;

      try {
        const result = await handle.promise;
        setReport(result);
        setSelectedColumn(pickInitialSelectedColumn(result));
        setBinCount(10);
        setMissingOnlyFilter(false);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to parse the selected file.'
        );
      } finally {
        if (activeWorkerRef.current === handle) {
          activeWorkerRef.current = null;
        }
        setIsAnalyzing(false);
      }
    },
    []
  );

  const handleFileSelected = useCallback(
    (file: File) => {
      const lower = file.name.toLowerCase();
      const validExt =
        lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt');
      if (!validExt) {
        setErrorMessage(
          `Unsupported file "${file.name}". Please upload a .csv, .tsv, or .txt file.`
        );
        return;
      }
      void runAnalysis({ file, fileName: file.name, fileSizeBytes: file.size });
    },
    [runAnalysis]
  );

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      handleFileSelected(file);
    }
  };

  const handleSelectSample = useCallback(
    (id: SampleDatasetId) => {
      const { fileName, csvText } = generateSampleDataset(id);
      void runAnalysis({
        csvText,
        fileName,
        fileSizeBytes: new Blob([csvText]).size,
      });
    },
    [runAnalysis]
  );

  const handleCsvTextSubmit = useCallback(
    (csvText: string) => {
      if (!csvText.trim()) {
        setErrorMessage('Please paste CSV or TSV data before analyzing.');
        return;
      }
      void runAnalysis({
        csvText,
        fileName: 'pasted_data.csv',
        fileSizeBytes: new Blob([csvText]).size,
      });
    },
    [runAnalysis]
  );

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleResetHome = () => {
    activeWorkerRef.current?.cancel();
    setReport(null);
    setSelectedColumn('');
    setErrorMessage(null);
    setIsAnalyzing(false);
  };

  const activeColumnProfile = report?.columns.find((c) => c.name === selectedColumn);

  return (
    <div className="ambient-bg min-h-screen text-slate-100 flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <Navbar
        report={report}
        onSelectSample={handleSelectSample}
        onTriggerUpload={handleTriggerUpload}
        onExportMarkdown={() => {
          if (report) downloadMarkdownReport(report);
        }}
        onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
        onResetHome={handleResetHome}
      />

      {/* Subtle progress banner when loading a new file from dashboard view */}
      {report && isAnalyzing && (
        <div className="border-b border-[#1E293B] bg-[#131A2A] px-6 py-2">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 text-xs">
            <span className="text-slate-300">{progressStage || 'Processing file...'}</span>
            <div className="flex items-center gap-3 w-48 sm:w-64">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#0B0F19]">
                <div
                  className="h-full rounded-full bg-[#38BDF8] transition-all duration-150"
                  style={{ width: `${Math.max(5, progress)}%` }}
                />
              </div>
              <span className="font-mono text-[#38BDF8]">{progress}%</span>
            </div>
          </div>
        </div>
      )}

      {!report ? (
        <LandingView
          onFileSelected={handleFileSelected}
          onCsvTextSubmit={handleCsvTextSubmit}
          onBrowseClick={handleTriggerUpload}
          onSelectSample={handleSelectSample}
          isAnalyzing={isAnalyzing}
          progress={progress}
          progressStage={progressStage}
          errorMessage={errorMessage}
          onClearError={() => setErrorMessage(null)}
        />
      ) : (
        <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col lg:flex-row">
          <SidebarColumns
            columns={report.columns}
            selectedColumn={selectedColumn}
            onSelectColumn={setSelectedColumn}
          />

          <main className="flex-1 space-y-5 p-4 sm:p-6 min-w-0">
            {errorMessage && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                {errorMessage}
              </div>
            )}

            {/* 2x2 Main Dashboard Grid */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <HealthScorecard report={report} />

              <InsightsFeed
                insights={report.insights}
                selectedColumn={selectedColumn}
                onSelectColumn={setSelectedColumn}
              />

              <DistributionChart
                column={activeColumnProfile}
                binCount={binCount}
                onBinCountChange={setBinCount}
              />

              <MissingHeatmap
                heatmap={report.heatmap}
                totalRows={report.totalRows}
                missingOnlyFilter={missingOnlyFilter}
                onToggleMissingOnly={setMissingOnlyFilter}
                selectedColumn={selectedColumn}
                onSelectColumn={setSelectedColumn}
              />
            </div>

            {/* Bottom Collapsible Drawer */}
            <DataPreviewDrawer
              columns={report.columns}
              previewRows={report.previewRows}
              totalRows={report.totalRows}
              selectedColumn={selectedColumn}
              onSelectColumn={setSelectedColumn}
            />
          </main>
        </div>
      )}

      <HowItWorksModal
        isOpen={isHowItWorksOpen}
        onClose={() => setIsHowItWorksOpen(false)}
      />
    </div>
  );
}
