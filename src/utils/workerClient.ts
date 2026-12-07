import type { AnalysisReport, WorkerRequest, WorkerResponse } from '../types/eda';

export interface RunAnalysisParams {
  file?: File;
  csvText?: string;
  fileName: string;
  fileSizeBytes?: number;
  onProgress: (progress: number, stage: string) => void;
}

export interface ActiveWorkerHandle {
  promise: Promise<AnalysisReport>;
  cancel: () => void;
}

/**
 * Instantiates `edaWorker.ts` as an ES Module Web Worker and streams
 * either a raw File or CSV string via structured postMessage.
 */
export function startCsvAnalysisWorker(params: RunAnalysisParams): ActiveWorkerHandle {
  const worker = new Worker(new URL('../workers/edaWorker.ts', import.meta.url), {
    type: 'module',
  });

  let settled = false;

  const cancel = () => {
    if (!settled) {
      settled = true;
      worker.terminate();
    }
  };

  const promise = new Promise<AnalysisReport>((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (!msg) return;

      if (msg.type === 'progress') {
        params.onProgress(msg.progress, msg.stage);
      } else if (msg.type === 'complete') {
        if (!settled) {
          settled = true;
          worker.terminate();
          resolve(msg.report);
        }
      } else if (msg.type === 'error') {
        if (!settled) {
          settled = true;
          worker.terminate();
          reject(new Error(msg.message));
        }
      }
    };

    worker.onerror = (err) => {
      if (!settled) {
        settled = true;
        worker.terminate();
        reject(new Error(err.message || 'Web Worker encountered an unexpected error.'));
      }
    };

    const request: WorkerRequest = {
      type: 'analyze',
      payload: {
        file: params.file,
        csvText: params.csvText,
        fileName: params.fileName,
        fileSizeBytes: params.fileSizeBytes,
      },
    };
    worker.postMessage(request);
  });

  return { promise, cancel };
}
