import { useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import {
  MOVE_GRADE_META,
  analyzeMatchFrames,
  type AnalysisProgress,
  type MatchAnalysisReport,
  type MoveGrade,
} from '../analysisEngine';
import type { AnalysisWorkerRequest, AnalysisWorkerResponse } from '../analysisWorker';
import type { PieceColor } from '../boardConfig';
import type { ReplayFrame } from '../matchHistory';
import { MoveGradeBadge } from './MoveGradeBadge';

interface QuickMatchAnalysisProps {
  matchId: string;
  frames: ReplayFrame[];
  playerColor: PieceColor;
  onAnalysisComplete?: (report: MatchAnalysisReport) => void;
}

interface StatItem {
  grade: MoveGrade;
  label: string;
  count: number;
  containerClass: string;
  countClass: string;
}

export function QuickMatchAnalysis({
  matchId,
  frames,
  playerColor,
  onAnalysisComplete,
}: QuickMatchAnalysisProps) {
  const [report, setReport] = useState<MatchAnalysisReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [progress, setProgress] = useState<AnalysisProgress>({
    completed: 0,
    total: 1,
    percent: 0,
  });

  const framesRef = useRef<ReplayFrame[]>(frames);
  const onCompleteRef = useRef(onAnalysisComplete);
  const reqIdRef = useRef<number>(1);

  useEffect(() => {
    framesRef.current = frames;
  }, [frames]);

  useEffect(() => {
    onCompleteRef.current = onAnalysisComplete;
  }, [onAnalysisComplete]);

  useEffect(() => {
    const targetFrames = framesRef.current;
    if (!targetFrames || targetFrames.length <= 1) {
      setReport(null);
      setIsAnalyzing(false);
      return;
    }

    let cancelled = false;
    const reqId = reqIdRef.current++;
    setIsAnalyzing(true);
    setReport(null);
    setProgress({ completed: 0, total: Math.max(1, targetFrames.length), percent: 0 });

    const finish = (result: MatchAnalysisReport) => {
      if (cancelled) return;
      setReport(result);
      setIsAnalyzing(false);
      onCompleteRef.current?.(result);
    };

    if (typeof Worker !== 'undefined') {
      const worker = new Worker(new URL('../analysisWorker.ts', import.meta.url), {
        type: 'module',
      });

      worker.onmessage = (event: MessageEvent<AnalysisWorkerResponse>) => {
        if (cancelled) return;
        const msg = event.data;
        if (msg.id !== reqId) return;
        if (msg.type === 'progress') {
          setProgress(msg.progress);
        } else if (msg.type === 'result') {
          finish(msg.report);
          worker.terminate();
        } else if (msg.type === 'error') {
          try {
            const fallback = analyzeMatchFrames(targetFrames, { maxDepth: 2, moveBudgetMs: 35 });
            finish(fallback);
          } catch {
            if (!cancelled) setIsAnalyzing(false);
          }
          worker.terminate();
        }
      };

      worker.onerror = () => {
        if (cancelled) return;
        try {
          const fallback = analyzeMatchFrames(targetFrames, { maxDepth: 2, moveBudgetMs: 35 });
          finish(fallback);
        } catch {
          if (!cancelled) setIsAnalyzing(false);
        }
        worker.terminate();
      };

      const req: AnalysisWorkerRequest = {
        id: reqId,
        frames: targetFrames,
        maxDepth: 2,
        moveBudgetMs: 45,
      };
      worker.postMessage(req);

      return () => {
        cancelled = true;
        worker.terminate();
      };
    }

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      try {
        const result = analyzeMatchFrames(targetFrames, {
          maxDepth: 2,
          moveBudgetMs: 45,
          onProgress: (p) => {
            if (!cancelled) setProgress(p);
          },
        });
        finish(result);
      } catch {
        if (!cancelled) setIsAnalyzing(false);
      }
    }, 20);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [matchId]);

  if (frames.length <= 1) {
    return (
      <div className="mt-4 rounded-xl bg-white/[0.03] border border-white/[0.08] px-3 py-2.5 text-[11px] text-[#9c9489]">
        Chưa có đủ nước đi để phân tích nhanh.
      </div>
    );
  }

  if (isAnalyzing) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mt-4 rounded-xl bg-[#141210] border border-[#1cb3a5]/30 px-3.5 py-3 text-left"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#d7f5f1]">
            <Loader2 className="w-3.5 h-3.5 text-[#2ad4c0] animate-spin shrink-0" aria-hidden="true" />
            <span>Đang phân tích nhanh...</span>
          </span>
          <span className="font-mono text-[11px] text-[#2ad4c0] tabular-nums">
            {progress.percent}%
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
          <div
            className="h-full bg-[#1cb3a5] transition-all duration-200"
            style={{ width: `${Math.max(4, progress.percent)}%` }}
          />
        </div>
      </div>
    );
  }

  if (!report) return null;

  const counts = playerColor === 'white' ? report.whiteCounts : report.blackCounts;
  const accuracy = playerColor === 'white' ? report.whiteAccuracy : report.blackAccuracy;

  const items: StatItem[] = [];
  if (counts.brilliant > 0) {
    items.push({
      grade: 'brilliant',
      label: MOVE_GRADE_META.brilliant.label,
      count: counts.brilliant,
      containerClass: 'bg-[#1cb3a5]/14 border-[#2ad4c0]/40',
      countClass: 'text-[#5de6d7]',
    });
  }
  if (counts.great > 0) {
    items.push({
      grade: 'great',
      label: MOVE_GRADE_META.great.label,
      count: counts.great,
      containerClass: 'bg-[#3275e0]/14 border-[#5b9dff]/40',
      countClass: 'text-[#84b5ff]',
    });
  }
  items.push({
    grade: 'best',
    label: MOVE_GRADE_META.best.label,
    count: counts.best,
    containerClass: 'bg-[#349e48]/14 border-[#4ade80]/35',
    countClass: 'text-[#8bf09e]',
  });
  items.push({
    grade: 'blunder',
    label: MOVE_GRADE_META.blunder.label,
    count: counts.blunder,
    containerClass: 'bg-[#a82424]/16 border-[#e04848]/35',
    countClass: 'text-[#f28585]',
  });

  return (
    <div className="mt-4 rounded-xl bg-[#141210] border border-white/[0.09] p-3 text-left">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#d5cdc2]">
          <Sparkles className="w-3.5 h-3.5 text-[#2ad4c0]" aria-hidden="true" />
          <span>Phân tích nhanh</span>
        </span>
        <span className="font-mono text-[11px] text-[#e8c16d] tabular-nums">
          Độ chính xác {accuracy}%
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {items.map((item) => (
          <div
            key={item.grade}
            className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 ${item.containerClass}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-5 h-5 shrink-0">
                <MoveGradeBadge grade={item.grade} />
              </span>
              <span className="text-[11px] font-medium text-[#f3efe9] truncate">
                {item.label}
              </span>
            </div>
            <span className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${item.countClass}`}>
              {item.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
