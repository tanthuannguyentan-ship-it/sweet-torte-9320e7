import {
  analyzeMatchFrames,
  type AnalysisProgress,
  type MatchAnalysisReport,
} from './analysisEngine';
import type { ReplayFrame } from './matchHistory';

export interface AnalysisWorkerRequest {
  id: number;
  frames: ReplayFrame[];
  threads?: number;
  hashMb?: number;
  multiPv?: number;
  maxDepth?: number;
  moveBudgetMs?: number;
}

export type AnalysisWorkerResponse =
  | {
      type: 'progress';
      id: number;
      progress: AnalysisProgress;
    }
  | {
      type: 'result';
      id: number;
      report: MatchAnalysisReport;
    }
  | {
      type: 'error';
      id: number;
      message: string;
    };

self.onmessage = (event: MessageEvent<AnalysisWorkerRequest>) => {
  const {
    id,
    frames,
    threads,
    hashMb,
    multiPv,
    maxDepth = 5,
    moveBudgetMs = 150,
  } = event.data;
  try {
    const report = analyzeMatchFrames(frames, {
      threads,
      hashMb,
      multiPv,
      maxDepth,
      moveBudgetMs,
      onProgress: (progress) => {
        const msg: AnalysisWorkerResponse = { type: 'progress', id, progress };
        self.postMessage(msg);
      },
    });
    const done: AnalysisWorkerResponse = { type: 'result', id, report };
    self.postMessage(done);
  } catch (err) {
    const fail: AnalysisWorkerResponse = {
      type: 'error',
      id,
      message: err instanceof Error ? err.message : 'Lỗi phân tích ván đấu',
    };
    self.postMessage(fail);
  }
};
