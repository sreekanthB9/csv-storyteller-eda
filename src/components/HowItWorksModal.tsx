import { useEffect } from 'react';
import { Cpu, Layers, ShieldCheck, Sparkles, X } from 'lucide-react';

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HowItWorksModal({ isOpen, onClose }: HowItWorksModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[#1E293B] bg-[#131A2A] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1E293B] pb-4">
          <div>
            <h2 id="how-it-works-title" className="text-lg font-bold text-white">
              How CSV Storyteller Works
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              3-Layer Local-First Architecture &amp; Statistical Engine
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-1.5 text-slate-400 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19]/80 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#10B981]">
              <ShieldCheck className="h-4 w-4" />
              <span>100% Zero-Upload Privacy</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Your CSV never leaves your device. Files are streamed directly from browser memory
              into an isolated ES Module Web Worker with zero backend API calls.
            </p>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19]/80 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#38BDF8]">
              <Cpu className="h-4 w-4" />
              <span>Streaming Parse &amp; Deduplication</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Uses chunked PapaParse inside <code className="font-mono text-[#38BDF8]">edaWorker.ts</code>,
              strips UTF-8 BOMs, auto-detects delimiters, normalizes null tokens, and tracks exact
              row duplicates up to 100,000 rows.
            </p>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19]/80 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#8B5CF6]">
              <Sparkles className="h-4 w-4" />
              <span>IQR Outliers &amp; Skewness</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Computes linear-interpolated Q1/Median/Q3 quartiles, flags Tukey IQR outliers
              (&lt; Q1 − 1.5·IQR or &gt; Q3 + 1.5·IQR), guards against zero-variance division by
              zero, and scores overall dataset health (0–100).
            </p>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19]/80 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#F59E0B]">
              <Layers className="h-4 w-4" />
              <span>Pure SVG 60fps Cross-Filtering</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Histogram bins (5 / 10 / 20) and the 50-bucket Missing Data Heatmap matrix are
              pre-computed inside the worker so switching columns updates custom SVGs instantaneously.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F19] hover:bg-[#38BDF8]/90 transition"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
