import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Bot,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  GraduationCap,
  History,
  Lightbulb,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Target,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  BOARD_RANKS,
  BOARD_THEMES,
  FILES,
  isLightSquare,
  parseSquare,
  type BoardPiecesMap,
  type BoardThemeId,
  type ChessPieceData,
  type MainBoardMove,
  type PromotionPieceType,
} from '../boardConfig';
import {
  MOVE_GRADE_META,
  MOVE_GRADE_ORDER,
  analyzeMatchFrames,
  formatAnalysisMove,
  type AnalysisProgress,
  type FrameAnalysis,
  type MatchAnalysisReport,
} from '../analysisEngine';
import type { AnalysisWorkerRequest, AnalysisWorkerResponse } from '../analysisWorker';
import {
  formatDuration,
  formatMatchResult,
  type MatchRecord,
} from '../matchHistory';
import { ChessPiece } from './ChessPiece';
import { MoveGradeBadge } from './MoveGradeBadge';
import {
  formatActorLabel,
  requestAiCoach,
  summarizeBoardForCoach,
  type CoachFeedback,
} from '../coachService';

interface MatchHistoryModalProps {
  records: MatchRecord[];
  themeId: BoardThemeId;
  initialSelectedId?: string | null;
  autoAnalyze?: boolean;
  onClose: () => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onAnalysisComplete?: (record: MatchRecord, report: MatchAnalysisReport) => void;
  memorableIds?: Set<string>;
  onToggleMemorable?: (record: MatchRecord) => void;
}

const REPLAY_RANKS = Array.from({ length: BOARD_RANKS }, (_, i) => BOARD_RANKS - i);

function coordToGridCenter(coord: string): { x: number; y: number } | null {
  const pos = parseSquare(coord);
  if (!pos) return null;
  const x = pos.fileIndex + 0.5;
  const y = BOARD_RANKS - pos.rank + 0.5;
  return { x, y };
}

function ReplayBestMoveArrow({ move }: { move: MainBoardMove }) {
  const from = coordToGridCenter(move.from);
  const to = coordToGridCenter(move.to);
  if (!from || !to) return null;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return null;
  const ux = dx / len;
  const uy = dy / len;
  const headLen = 0.38;
  const shaftEndX = to.x - ux * headLen * 0.72;
  const shaftEndY = to.y - uy * headLen * 0.72;
  const perpX = -uy;
  const perpY = ux;
  const halfWidth = 0.24;

  const headPoints = [
    `${to.x},${to.y}`,
    `${to.x - ux * headLen + perpX * halfWidth},${to.y - uy * headLen + perpY * halfWidth}`,
    `${to.x - ux * headLen - perpX * halfWidth},${to.y - uy * headLen - perpY * halfWidth}`,
  ].join(' ');

  return (
    <svg
      viewBox={`0 0 ${FILES.length} ${BOARD_RANKS}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-10"
    >
      <line
        x1={from.x}
        y1={from.y}
        x2={shaftEndX}
        y2={shaftEndY}
        stroke="#4ade80"
        strokeWidth="0.22"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
      <polygon points={headPoints} fill="#4ade80" fillOpacity="0.95" />
    </svg>
  );
}

const REPLAY_PROMO_SHORT: Record<PromotionPieceType, string> = {
  queen: 'H',
  rook: 'X',
  bishop: 'T',
  knight: 'M',
};

type ReplayTransition =
  | {
      kind: 'move';
      from: string;
      to: string;
      isKnight: boolean;
      capturedPiece?: ChessPieceData;
    }
  | {
      kind: 'summon';
      sq: string;
    }
  | {
      kind: 'unsummon';
      sq: string;
    };

function detectReplayTransition(
  before: BoardPiecesMap,
  after: BoardPiecesMap
): ReplayTransition | null {
  const vacated: Array<{ sq: string; piece: ChessPieceData }> = [];
  const arrived: Array<{ sq: string; piece: ChessPieceData; prevPiece?: ChessPieceData }> = [];

  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const sq of keys) {
    const bp = before[sq];
    const ap = after[sq];
    if (bp && !ap) {
      vacated.push({ sq, piece: bp });
    } else if (ap && (!bp || bp.color !== ap.color || bp.type !== ap.type)) {
      arrived.push({ sq, piece: ap, prevPiece: bp });
    }
  }

  if (
    vacated.length === 1 &&
    arrived.length === 1 &&
    vacated[0].piece.color === arrived[0].piece.color
  ) {
    return {
      kind: 'move',
      from: vacated[0].sq,
      to: arrived[0].sq,
      isKnight:
        arrived[0].piece.type === 'knight' || vacated[0].piece.type === 'knight',
      capturedPiece: arrived[0].prevPiece,
    };
  }

  // Stepping backwards over a capture: moving piece returns to vacated empty square & captured piece reappears
  if (vacated.length === 0 && arrived.length === 2) {
    const emptySlot = arrived.find((a) => !a.prevPiece);
    const replacedSlot = arrived.find((a) => Boolean(a.prevPiece));
    if (
      emptySlot &&
      replacedSlot &&
      replacedSlot.prevPiece &&
      emptySlot.piece.color === replacedSlot.prevPiece.color
    ) {
      return {
        kind: 'move',
        from: replacedSlot.sq,
        to: emptySlot.sq,
        isKnight: emptySlot.piece.type === 'knight',
      };
    }
  }

  if (vacated.length === 0 && arrived.length === 1 && !arrived[0].prevPiece) {
    return { kind: 'summon', sq: arrived[0].sq };
  }

  if (vacated.length === 1 && arrived.length === 0) {
    return { kind: 'unsummon', sq: vacated[0].sq };
  }

  return null;
}

interface ReplaySlideState {
  from: string;
  to: string;
  isKnight: boolean;
  nonce: number;
}

interface ReplayCaptureState {
  sq: string;
  piece: ChessPieceData;
  nonce: number;
}

function ReplayBoard({
  recordId,
  frameIdx,
  board,
  prevFrameBoard,
  themeId,
  analysis,
}: {
  recordId: string;
  frameIdx: number;
  board: BoardPiecesMap;
  prevFrameBoard?: BoardPiecesMap;
  themeId: BoardThemeId;
  analysis?: FrameAnalysis;
}) {
  const theme = BOARD_THEMES[themeId] ?? BOARD_THEMES.walnut;
  const gridRef = useRef<HTMLDivElement | null>(null);
  const pieceElRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const slideWaapiRef = useRef<Animation | null>(null);
  const animNonceRef = useRef<number>(1);
  const prevSnapRef = useRef<{
    recordId: string;
    frameIdx: number;
    board: BoardPiecesMap;
  }>({ recordId, frameIdx, board });

  const [slideAnim, setSlideAnim] = useState<ReplaySlideState | null>(null);
  const [captureAnim, setCaptureAnim] = useState<ReplayCaptureState | null>(null);
  const [originFadeAnim, setOriginFadeAnim] = useState<{ sq: string; nonce: number } | null>(null);
  const [summonAnim, setSummonAnim] = useState<{ sq: string; nonce: number } | null>(null);

  const stepDiff = useMemo(
    () => (prevFrameBoard ? detectReplayTransition(prevFrameBoard, board) : null),
    [prevFrameBoard, board]
  );

  const fromSq =
    analysis?.from ?? (stepDiff?.kind === 'move' ? stepDiff.from : undefined);
  const toSq =
    analysis?.to ??
    (stepDiff?.kind === 'move'
      ? stepDiff.to
      : stepDiff?.kind === 'summon'
        ? stepDiff.sq
        : undefined);
  const grade = analysis?.grade;

  useLayoutEffect(() => {
    const prev = prevSnapRef.current;
    prevSnapRef.current = { recordId, frameIdx, board };

    if (prev.recordId !== recordId) {
      slideWaapiRef.current?.cancel();
      setSlideAnim(null);
      setCaptureAnim(null);
      setOriginFadeAnim(null);
      setSummonAnim(null);
      return;
    }

    if (prev.frameIdx === frameIdx && prev.board === board) return;

    const transition = detectReplayTransition(prev.board, board);
    if (!transition) {
      slideWaapiRef.current?.cancel();
      setSlideAnim(null);
      setCaptureAnim(null);
      setOriginFadeAnim(null);
      setSummonAnim(null);
      return;
    }

    const nonce = animNonceRef.current++;
    if (transition.kind === 'summon') {
      slideWaapiRef.current?.cancel();
      setSlideAnim(null);
      setCaptureAnim(null);
      setOriginFadeAnim(null);
      setSummonAnim({ sq: transition.sq, nonce });
      return;
    }

    if (transition.kind === 'unsummon') {
      slideWaapiRef.current?.cancel();
      setSlideAnim(null);
      setCaptureAnim(null);
      setSummonAnim(null);
      setOriginFadeAnim({ sq: transition.sq, nonce });
      return;
    }

    setSummonAnim(null);
    setOriginFadeAnim({ sq: transition.from, nonce });
    if (transition.capturedPiece) {
      setCaptureAnim({ sq: transition.to, piece: transition.capturedPiece, nonce });
    } else {
      setCaptureAnim(null);
    }
    setSlideAnim({
      from: transition.from,
      to: transition.to,
      isKnight: transition.isKnight,
      nonce,
    });
  }, [recordId, frameIdx, board]);

  useEffect(() => {
    if (!captureAnim) return;
    const timer = window.setTimeout(() => setCaptureAnim(null), 310);
    return () => window.clearTimeout(timer);
  }, [captureAnim]);

  useEffect(() => {
    if (!originFadeAnim) return;
    const timer = window.setTimeout(() => setOriginFadeAnim(null), 350);
    return () => window.clearTimeout(timer);
  }, [originFadeAnim]);

  useEffect(() => {
    if (!summonAnim) return;
    const timer = window.setTimeout(() => setSummonAnim(null), 390);
    return () => window.clearTimeout(timer);
  }, [summonAnim]);

  useLayoutEffect(() => {
    if (!slideAnim) return;
    const el = pieceElRefs.current[slideAnim.to];
    const grid = gridRef.current;
    if (!el || !grid) return;

    const fromPos = parseSquare(slideAnim.from);
    const toPos = parseSquare(slideAnim.to);
    if (!fromPos || !toPos) return;

    const fromCol = fromPos.fileIndex;
    const fromRow = BOARD_RANKS - fromPos.rank;
    const toCol = toPos.fileIndex;
    const toRow = BOARD_RANKS - toPos.rank;

    const cellSize = grid.getBoundingClientRect().width / FILES.length;
    const dx = (fromCol - toCol) * cellSize;
    const dy = (fromRow - toRow) * cellSize;
    const sqDist = Math.hypot(fromCol - toCol, fromRow - toRow);
    const duration = Math.round(Math.min(340, Math.max(210, 175 + sqDist * 26)));

    slideWaapiRef.current?.cancel();
    const keyframes = slideAnim.isKnight
      ? [
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.06)` },
          {
            transform: `translate3d(${dx * 0.45}px, ${dy * 0.45 - cellSize * 0.24}px, 0) scale(1.18)`,
            offset: 0.48,
          },
          { transform: 'translate3d(0, 0, 0) scale(1)' },
        ]
      : [
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.09)` },
          { transform: 'translate3d(0, 0, 0) scale(1)' },
        ];

    const anim = el.animate(keyframes, {
      duration,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
    slideWaapiRef.current = anim;
    const clearSlide = () => {
      if (slideWaapiRef.current === anim) slideWaapiRef.current = null;
      setSlideAnim((prev) => (prev && prev.nonce === slideAnim.nonce ? null : prev));
    };
    anim.onfinish = clearSlide;
    anim.oncancel = clearSlide;
    return () => anim.cancel();
  }, [slideAnim]);

  return (
    <div
      data-board-theme={themeId}
      className={`board-frame rounded-md border p-[2px] mx-auto w-[212px] sm:w-[232px] shrink-0 overflow-visible ${theme.frameClass}`}
    >
      <div
        ref={gridRef}
        className="board-inlay relative grid grid-cols-8 grid-rows-[repeat(20,minmax(0,1fr))] aspect-[8/20] w-full rounded-[2px] border overflow-visible"
      >
        {REPLAY_RANKS.map((rank) =>
          FILES.map((file, colIdx) => {
            const coord = `${file}${rank}`;
            const light = isLightSquare(colIdx, rank);
            const piece = board[coord];
            const isZoneBorder = rank === 8 || rank === 12;
            const isFrom = coord === fromSq;
            const isTo = coord === toSq;
            const showBadge = Boolean(isTo && grade);
            const isTopEdge = rank === BOARD_RANKS;
            const isRightEdge = file === 'h';
            const isSlidingHere = slideAnim?.to === coord;
            const isSummonedHere = summonAnim?.sq === coord;
            const isOriginFading = originFadeAnim?.sq === coord;
            const isCaptureHere = captureAnim?.sq === coord;

            return (
              <div
                key={coord}
                className={`relative flex items-center justify-center ${
                  isSlidingHere ? 'z-40' : ''
                } ${
                  light ? 'board-sq-light' : 'board-sq-dark'
                } ${theme.surfaceClass} ${isZoneBorder ? 'border-t border-[#d4a853]/55' : ''}`}
              >
                {(isFrom || isTo) && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 transition-colors ${
                      grade
                        ? isTo
                          ? MOVE_GRADE_META[grade].squareToClass
                          : MOVE_GRADE_META[grade].squareFromClass
                        : isTo
                          ? 'bg-[#d4a853]/36'
                          : 'bg-[#d4a853]/20'
                    }`}
                  />
                )}
                {isOriginFading && (
                  <div
                    key={`rfade-${originFadeAnim.nonce}`}
                    aria-hidden="true"
                    className="animate-origin-fade pointer-events-none absolute inset-[12%] rounded-[4px] z-[1]"
                  />
                )}
                {isSummonedHere && (
                  <div
                    key={`rsring-${summonAnim.nonce}`}
                    aria-hidden="true"
                    className="animate-summon-ring pointer-events-none absolute inset-[8%] rounded-full border-2 z-[2]"
                  />
                )}
                {isCaptureHere && (
                  <>
                    <div
                      key={`rcghost-${captureAnim.nonce}`}
                      aria-hidden="true"
                      className="animate-captured-ghost pointer-events-none absolute inset-[4%] flex items-center justify-center z-[1]"
                    >
                      <ChessPiece type={captureAnim.piece.type} color={captureAnim.piece.color} />
                    </div>
                    <div
                      key={`rcburst-${captureAnim.nonce}`}
                      aria-hidden="true"
                      className="animate-capture-burst pointer-events-none absolute inset-[6%] rounded-full border-2 z-[2]"
                    />
                  </>
                )}
                {piece && (
                  <div
                    ref={(node) => {
                      if (node) {
                        pieceElRefs.current[coord] = node;
                      } else {
                        delete pieceElRefs.current[coord];
                      }
                    }}
                    className={`relative w-[92%] h-[92%] flex items-center justify-center ${
                      isSlidingHere ? 'z-40 puzzle-piece-sliding' : 'z-[3]'
                    } ${isSummonedHere ? 'animate-summon-pop' : ''}`}
                  >
                    <ChessPiece type={piece.type} color={piece.color} />
                  </div>
                )}
                {showBadge && grade && (
                  <div
                    key={`rbadge-${frameIdx}-${grade}`}
                    className={`animate-badge-pop pointer-events-none absolute z-20 w-[18px] h-[18px] ${
                      isTopEdge ? 'top-[2%]' : '-top-[26%]'
                    } ${isRightEdge ? 'right-[2%]' : '-right-[26%]'}`}
                  >
                    <MoveGradeBadge grade={grade} />
                  </div>
                )}
              </div>
            );
          })
        )}

        {analysis?.bestMove && <ReplayBestMoveArrow move={analysis.bestMove} />}
      </div>
    </div>
  );
}

function formatEvalText(evalWhite: number): string {
  if (evalWhite >= 500) return 'M+';
  if (evalWhite <= -500) return 'M-';
  const sign = evalWhite > 0.05 ? '+' : '';
  return `${sign}${evalWhite.toFixed(1)}`;
}

function EvalBar({ evalWhite }: { evalWhite: number }) {
  const whiteShare =
    evalWhite >= 500
      ? 100
      : evalWhite <= -500
        ? 0
        : Math.round(((Math.tanh(evalWhite / 8) + 1) / 2) * 100);

  return (
    <div className="w-full flex flex-col gap-1">
      <div className="flex items-center justify-between text-[10px] text-[#9c9489] tabular-nums">
        <span>Trắng</span>
        <span className="font-mono font-semibold text-[#f3efe9]">
          {formatEvalText(evalWhite)}
        </span>
        <span>Đen</span>
      </div>
      <div className="w-full h-2.5 rounded-full bg-[#2a2520] border border-white/[0.1] overflow-hidden flex">
        <div
          className="h-full bg-[#f0ebe2] transition-all duration-300"
          style={{ width: `${whiteShare}%` }}
        />
        <div
          className="h-full bg-[#36312c] transition-all duration-300"
          style={{ width: `${100 - whiteShare}%` }}
        />
      </div>
    </div>
  );
}

export function MatchHistoryModal({
  records,
  themeId,
  initialSelectedId = null,
  autoAnalyze = false,
  onClose,
  onDelete,
  onClearAll,
  onAnalysisComplete,
  memorableIds,
  onToggleMemorable,
}: MatchHistoryModalProps) {
  const onAnalysisCompleteRef = useRef(onAnalysisComplete);
  useEffect(() => {
    onAnalysisCompleteRef.current = onAnalysisComplete;
  }, [onAnalysisComplete]);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [frameIdx, setFrameIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [analyzeMode, setAnalyzeMode] = useState<boolean>(Boolean(initialSelectedId && autoAnalyze));
  const [analysisReport, setAnalysisReport] = useState<MatchAnalysisReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisProgress, setAnalysisProgress] = useState<AnalysisProgress>({
    completed: 0,
    total: 1,
    percent: 0,
  });
  const workerReqIdRef = useRef<number>(1);
  const [coachCache, setCoachCache] = useState<Record<string, CoachFeedback>>({});
  const coachCacheRef = useRef<Record<string, CoachFeedback>>({});
  const coachAbortRef = useRef<AbortController | null>(null);
  const [coachLoadingKey, setCoachLoadingKey] = useState<string | null>(null);
  const [coachError, setCoachError] = useState<string>('');

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedId) ?? null,
    [records, selectedId]
  );
  const maxFrameIdx = selectedRecord ? Math.max(0, selectedRecord.frames.length - 1) : 0;

  useEffect(() => {
    if (!playing || !selectedRecord) return;
    if (frameIdx >= maxFrameIdx) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setFrameIdx((idx) => Math.min(maxFrameIdx, idx + 1));
    }, 760);
    return () => window.clearTimeout(timer);
  }, [frameIdx, maxFrameIdx, playing, selectedRecord]);

  useEffect(() => {
    if (!selectedRecord) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlaying(false);
        setFrameIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlaying(false);
        setFrameIdx((i) => Math.min(maxFrameIdx, i + 1));
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((prev) => {
          if (!prev && frameIdx >= maxFrameIdx) {
            setFrameIdx(0);
          }
          return !prev;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedRecord, maxFrameIdx, frameIdx]);

  // Run deep Stockfish-style Alpha-Beta analysis in a Web Worker with live progress
  useEffect(() => {
    if (!analyzeMode || !selectedRecord) {
      setAnalysisReport(null);
      setIsAnalyzing(false);
      setAnalysisProgress({ completed: 0, total: 1, percent: 0 });
      return;
    }

    let cancelled = false;
    const reqId = workerReqIdRef.current++;
    const total = Math.max(1, selectedRecord.frames.length);
    setIsAnalyzing(true);
    setAnalysisReport(null);
    setAnalysisProgress({ completed: 0, total, percent: 0 });

    if (typeof Worker !== 'undefined') {
      const worker = new Worker(new URL('../analysisWorker.ts', import.meta.url), {
        type: 'module',
      });

      worker.onmessage = (event: MessageEvent<AnalysisWorkerResponse>) => {
        if (cancelled) return;
        const msg = event.data;
        if (msg.id !== reqId) return;
        if (msg.type === 'progress') {
          setAnalysisProgress(msg.progress);
        } else if (msg.type === 'result') {
          setAnalysisReport(msg.report);
          setIsAnalyzing(false);
          onAnalysisCompleteRef.current?.(selectedRecord, msg.report);
          worker.terminate();
        } else if (msg.type === 'error') {
          const fallback = analyzeMatchFrames(selectedRecord.frames, { maxDepth: 3 });
          if (!cancelled) {
            setAnalysisReport(fallback);
            setIsAnalyzing(false);
            onAnalysisCompleteRef.current?.(selectedRecord, fallback);
          }
          worker.terminate();
        }
      };

      worker.onerror = () => {
        if (cancelled) return;
        const fallback = analyzeMatchFrames(selectedRecord.frames, { maxDepth: 3 });
        if (!cancelled) {
          setAnalysisReport(fallback);
          setIsAnalyzing(false);
          onAnalysisCompleteRef.current?.(selectedRecord, fallback);
        }
        worker.terminate();
      };

      const req: AnalysisWorkerRequest = {
        id: reqId,
        frames: selectedRecord.frames,
        threads: 8,
        hashMb: 4096,
        multiPv: 3,
        maxDepth: 30,
        moveBudgetMs: 220,
      };
      worker.postMessage(req);

      return () => {
        cancelled = true;
        worker.terminate();
      };
    }

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const report = analyzeMatchFrames(selectedRecord.frames, {
        threads: 8,
        hashMb: 4096,
        multiPv: 3,
        maxDepth: 30,
        moveBudgetMs: 220,
        onProgress: (p) => {
          if (!cancelled) setAnalysisProgress(p);
        },
      });
      if (!cancelled) {
        setAnalysisReport(report);
        setIsAnalyzing(false);
        onAnalysisCompleteRef.current?.(selectedRecord, report);
      }
    }, 20);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [analyzeMode, selectedRecord]);

  const handleOpenRecord = (record: MatchRecord, withAnalysis = false) => {
    setSelectedId(record.id);
    setFrameIdx(withAnalysis && record.frames.length > 1 ? 1 : 0);
    setPlaying(false);
    setAnalyzeMode(withAnalysis);
  };

  const handleBackToList = () => {
    setSelectedId(null);
    setPlaying(false);
    setAnalyzeMode(false);
    setAnalysisReport(null);
  };

  const currentFrame = selectedRecord?.frames[frameIdx];
  const prevFrame = frameIdx > 0 ? selectedRecord?.frames[frameIdx - 1] : undefined;
  const currentAnalysis = analyzeMode ? analysisReport?.frames[frameIdx] : undefined;
  const activeGradeMeta = currentAnalysis?.grade ? MOVE_GRADE_META[currentAnalysis.grade] : null;
  const hasEngineFrame = Boolean(analyzeMode && currentAnalysis);
  const coachKey = selectedRecord
    ? `${selectedRecord.id}:${frameIdx}:${hasEngineFrame ? 'analyzed' : 'raw'}`
    : '';
  const fallbackCoachKey = selectedRecord ? `${selectedRecord.id}:${frameIdx}:raw` : '';
  const activeCoachFeedback = coachKey
    ? coachCache[coachKey] ?? coachCache[fallbackCoachKey]
    : undefined;

  const runCoachAnalysis = async (forceRefresh = false) => {
    if (!selectedRecord || !currentFrame) return;
    const key = `${selectedRecord.id}:${frameIdx}:${analyzeMode && currentAnalysis ? 'analyzed' : 'raw'}`;
    if (!forceRefresh && coachCacheRef.current[key]) {
      setCoachError('');
      setCoachLoadingKey(null);
      return;
    }

    if (coachAbortRef.current) {
      coachAbortRef.current.abort();
    }
    const controller = new AbortController();
    coachAbortRef.current = controller;

    setCoachLoadingKey(key);
    setCoachError('');

    try {
      const prevAnalysis =
        analyzeMode && frameIdx > 0 ? analysisReport?.frames[frameIdx - 1] : undefined;
      const recentLabels = selectedRecord.frames
        .slice(Math.max(0, frameIdx - 5), frameIdx + 1)
        .map((f) => f.label);

      const feedback = await requestAiCoach(
        {
          mode: 'move',
          playerColor: 'Quân Trắng',
          actor: formatActorLabel(currentFrame.actor),
          moveLabel: currentFrame.label,
          gradeLabel: activeGradeMeta?.label,
          gradeSymbol: activeGradeMeta?.symbol,
          evalBefore: prevAnalysis ? formatEvalText(prevAnalysis.evalAfterWhite) : undefined,
          evalAfter: currentAnalysis ? formatEvalText(currentAnalysis.evalAfterWhite) : undefined,
          engineExplanation: currentAnalysis?.explanation,
          bestMoveLabel: currentAnalysis?.bestMove
            ? formatAnalysisMove(currentAnalysis.bestMove)
            : undefined,
          pvLine: currentAnalysis?.pvLine?.map((pm) => formatAnalysisMove(pm)),
          boardSummary: summarizeBoardForCoach(currentFrame.board),
          recentMoves: recentLabels,
        },
        controller.signal
      );

      if (controller.signal.aborted) return;
      coachCacheRef.current = { ...coachCacheRef.current, [key]: feedback };
      setCoachCache((prev) => ({ ...prev, [key]: feedback }));
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setCoachError(
        err instanceof Error ? err.message : 'Không thể lấy phân tích từ AI Huấn luyện viên.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setCoachLoadingKey((curr) => (curr === key ? null : curr));
      }
    }
  };

  useEffect(() => {
    setCoachError('');
    if (!selectedRecord || !currentFrame || isAnalyzing || playing) return;
    if (currentFrame.actor === 'system') return;
    if (coachCacheRef.current[coachKey]) {
      setCoachLoadingKey(null);
      return;
    }

    const timer = window.setTimeout(() => {
      void runCoachAnalysis(false);
    }, 180);

    return () => {
      window.clearTimeout(timer);
      if (coachAbortRef.current) {
        coachAbortRef.current.abort();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coachKey, selectedId, frameIdx, analyzeMode, isAnalyzing, playing]);

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 bg-black/74 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-modal-title"
        onClick={(e) => e.stopPropagation()}
        className={`animate-modal-panel w-full ${
          selectedRecord && analyzeMode ? 'max-w-[960px]' : 'max-w-[700px]'
        } max-h-[92vh] flex flex-col rounded-2xl bg-[#1f1b17] border border-white/[0.12] shadow-2xl overflow-hidden transition-[max-width] duration-200`}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedRecord ? (
              <button
                type="button"
                onClick={handleBackToList}
                className="inline-flex items-center gap-1 text-xs text-[#b7afa4] hover:text-[#f6f2eb] cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Danh sách</span>
              </button>
            ) : (
              <History className="w-5 h-5 text-[#d4a853] shrink-0" aria-hidden="true" />
            )}
            <h2
              id="history-modal-title"
              className="font-display text-lg font-semibold text-[#f6f2eb] truncate"
            >
              {selectedRecord
                ? analyzeMode
                  ? 'Phân tích ván đấu'
                  : 'Xem lại ván đấu'
                : 'Lịch sử ván đấu'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedRecord && onToggleMemorable && (() => {
              const isSaved = Boolean(memorableIds?.has(selectedRecord.id));
              return (
                <button
                  type="button"
                  onClick={() => onToggleMemorable(selectedRecord)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    isSaved
                      ? 'bg-[#d4a853]/20 border-[#d4a853]/50 text-[#f3d48b]'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.12] text-[#d5cdc2]'
                  }`}
                >
                  <Bookmark
                    className="w-3.5 h-3.5 shrink-0"
                    fill={isSaved ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">{isSaved ? 'Đã lưu' : 'Đáng nhớ'}</span>
                </button>
              );
            })()}
            {selectedRecord && (
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setAnalyzeMode((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  analyzeMode
                    ? 'bg-[#17a89c]/22 border-[#2ad4c0]/55 text-[#5ce8d7]'
                    : 'bg-[#d4a853]/16 border-[#d4a853]/45 text-[#e8c16d] hover:bg-[#d4a853]/25'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{analyzeMode ? 'Đang phân tích' : 'Phân tích ván đấu'}</span>
              </button>
            )}
            {!selectedRecord && records.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-white/[0.1] text-[#b7afa4] hover:text-[#f08b7d] hover:border-[#f08b7d]/40 transition-colors cursor-pointer whitespace-nowrap"
              >
                Xóa tất cả
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng lịch sử"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8e867c] hover:text-[#f3efe9] hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 board-scroll">
          {!selectedRecord ? (
            records.length === 0 ? (
              <div className="py-12 text-center">
                <History className="w-8 h-8 text-[#5d564e] mx-auto mb-3" aria-hidden="true" />
                <p className="text-sm text-[#b7afa4]">Chưa có ván đấu nào được lưu.</p>
                <p className="text-xs text-[#7e776e] mt-1">
                  Các ván đấu với Bot và ván tự chơi sẽ tự động lưu lại tại đây.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {records.map((rec) => {
                  const resMeta = formatMatchResult(rec.result);
                  const dateStr = new Date(rec.endedAt).toLocaleString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] transition-colors p-3.5 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenRecord(rec, false)}
                        className="flex-1 min-w-[200px] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          {rec.mode === 'bot' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f3efe9]">
                              <Bot className="w-3.5 h-3.5 text-[#f08b7d]" aria-hidden="true" />
                              Bot {rec.botElo ?? ''} Elo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f3efe9]">
                              <User className="w-3.5 h-3.5 text-[#d4a853]" aria-hidden="true" />
                              Tự chơi
                            </span>
                          )}
                          <span aria-hidden="true" className="text-[#5e5850]">
                            ·
                          </span>
                          <span className={`text-xs font-semibold ${resMeta.className}`}>
                            {resMeta.label}
                          </span>
                          <span aria-hidden="true" className="text-[#5e5850]">
                            ·
                          </span>
                          <span className="text-[11px] text-[#8e867c] tabular-nums">{dateStr}</span>
                        </div>
                        <div className="text-[11px] text-[#9c9489] mt-1.5 flex items-center gap-2 flex-wrap tabular-nums">
                          <span>{rec.moveCount} nước</span>
                          <span aria-hidden="true">·</span>
                          <span>{rec.totalSolved} câu đố</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Triệu hồi: {rec.whiteSummons}/{rec.blackSummons}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {formatDuration(rec.endedAt - rec.startedAt)}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenRecord(rec, true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#17a89c]/16 hover:bg-[#17a89c]/28 border border-[#2ad4c0]/40 text-[#5ce8d7] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Phân tích</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenRecord(rec, false)}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#d4a853]/16 hover:bg-[#d4a853]/26 border border-[#d4a853]/40 text-[#e8c16d] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Xem lại
                        </button>
                        {onToggleMemorable && (() => {
                          const isSaved = Boolean(memorableIds?.has(rec.id));
                          return (
                            <button
                              type="button"
                              onClick={() => onToggleMemorable(rec)}
                              aria-label={isSaved ? 'Bỏ lưu ván đáng nhớ' : 'Lưu ván đáng nhớ'}
                              title={isSaved ? 'Đã lưu trong ván đáng nhớ' : 'Lưu vào ván đáng nhớ'}
                              className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                                isSaved
                                  ? 'bg-[#d4a853]/20 border-[#d4a853]/50 text-[#f3d48b]'
                                  : 'border-transparent text-[#7e776e] hover:text-[#e8c16d] hover:bg-white/[0.06]'
                              }`}
                            >
                              <Bookmark
                                className="w-3.5 h-3.5"
                                fill={isSaved ? 'currentColor' : 'none'}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => onDelete(rec.id)}
                          aria-label="Xóa ván này"
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7e776e] hover:text-[#f08b7d] hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="flex flex-col md:flex-row gap-5 items-start">
              {/* Visual 8×20 replay board + Eval bar + Transport controls */}
              <div className="w-full md:w-[244px] flex flex-col items-center gap-2.5 shrink-0">
                {analyzeMode && analysisReport && currentAnalysis && (
                  <EvalBar evalWhite={currentAnalysis.evalAfterWhite} />
                )}

                <ReplayBoard
                  recordId={selectedRecord.id}
                  frameIdx={frameIdx}
                  board={currentFrame?.board ?? {}}
                  prevFrameBoard={prevFrame?.board}
                  themeId={themeId}
                  analysis={currentAnalysis}
                />

                {/* Replay transport controls */}
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    aria-label="Về đầu"
                    onClick={() => {
                      setPlaying(false);
                      setFrameIdx(0);
                    }}
                    disabled={frameIdx === 0}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.09] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronsLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Bước trước"
                    onClick={() => {
                      setPlaying(false);
                      setFrameIdx((i) => Math.max(0, i - 1));
                    }}
                    disabled={frameIdx === 0}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.09] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={playing ? 'Tạm dừng' : 'Phát lại'}
                    onClick={() => {
                      if (frameIdx >= maxFrameIdx) setFrameIdx(0);
                      setPlaying((p) => !p);
                    }}
                    className="w-9 h-8 rounded-lg flex items-center justify-center bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] cursor-pointer"
                  >
                    {playing ? (
                      <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Bước sau"
                    onClick={() => {
                      setPlaying(false);
                      setFrameIdx((i) => Math.min(maxFrameIdx, i + 1));
                    }}
                    disabled={frameIdx >= maxFrameIdx}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.09] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Tới cuối"
                    onClick={() => {
                      setPlaying(false);
                      setFrameIdx(maxFrameIdx);
                    }}
                    disabled={frameIdx >= maxFrameIdx}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.09] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronsRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="text-[11px] text-[#9c9489] tabular-nums">
                  Bước {frameIdx + 1} / {selectedRecord.frames.length}
                </div>

                {analyzeMode && currentAnalysis?.bestMove && (
                  <div className="w-full text-center text-[10px] text-[#6bd17b]">
                    Mũi tên xanh: nước tối ưu {currentAnalysis.bestMove.from} →{' '}
                    {currentAnalysis.bestMove.to}
                    {currentAnalysis.bestMove.promotion
                      ? `=${REPLAY_PROMO_SHORT[currentAnalysis.bestMove.promotion]}`
                      : ''}
                  </div>
                )}
              </div>

              {/* Right column: Summary, Analysis Accuracy + 10 Badges + Coaching + Move Log */}
              <div className="flex-1 min-w-0 w-full flex flex-col gap-3">
                {/* Match Header Summary */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#f6f2eb]">
                      {selectedRecord.mode === 'bot'
                        ? `Đấu Bot ${selectedRecord.botElo ?? ''} Elo`
                        : 'Ván tự chơi'}
                    </span>
                    <span
                      className={`font-semibold ${
                        formatMatchResult(selectedRecord.result).className
                      }`}
                    >
                      {formatMatchResult(selectedRecord.result).label}
                    </span>
                  </div>
                  <p className="text-xs text-[#a8a096] mt-1">{selectedRecord.endReason}</p>
                  <div className="text-[11px] text-[#8e867c] mt-2 flex items-center gap-2 flex-wrap tabular-nums">
                    <span>Đã giải: {selectedRecord.totalSolved} câu</span>
                    <span>·</span>
                    <span>
                      Triệu hồi: {selectedRecord.whiteSummons} Trắng / {selectedRecord.blackSummons}{' '}
                      Đen
                    </span>
                  </div>
                </div>

                {/* Loading deep analysis state */}
                {analyzeMode && isAnalyzing && (
                  <div className="rounded-xl bg-[#181512] border border-[#2ad4c0]/30 p-4 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5ce8d7] tabular-nums">
                      <span className="inline-flex items-center gap-2 font-medium">
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                        <span>Đang phân tích sâu nhiều nước...</span>
                      </span>
                      <span className="font-mono text-[11px]">
                        {analysisProgress.completed}/{analysisProgress.total} ({analysisProgress.percent}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full bg-[#2ad4c0] transition-all duration-150"
                        style={{ width: `${Math.max(4, analysisProgress.percent)}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Per-move coaching banner */}
                {analyzeMode && !isAnalyzing && currentAnalysis && (
                  <div
                    className={`rounded-xl border p-3 flex items-start gap-2.5 ${
                      activeGradeMeta
                        ? `${activeGradeMeta.bgClass} ${activeGradeMeta.borderClass}`
                        : 'bg-white/[0.03] border-white/[0.08]'
                    }`}
                  >
                    {currentAnalysis.grade && (
                      <div className="w-7 h-7 shrink-0 mt-0.5">
                        <MoveGradeBadge grade={currentAnalysis.grade} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span
                          className={`text-xs font-semibold ${
                            activeGradeMeta ? activeGradeMeta.colorClass : 'text-[#f3efe9]'
                          }`}
                        >
                          {activeGradeMeta
                            ? `${activeGradeMeta.label} (${activeGradeMeta.symbol})`
                            : currentFrame?.label ?? 'Bước ván đấu'}
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[10px] text-[#b7afa4] tabular-nums">
                          {currentAnalysis.searchDepth && (
                            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[#9c9489]">
                              Độ sâu {currentAnalysis.searchDepth}
                            </span>
                          )}
                          <span>Eval: {formatEvalText(currentAnalysis.evalAfterWhite)}</span>
                        </div>
                      </div>
                      <p className="text-xs text-[#e3dcd2] mt-1 leading-relaxed">
                        {currentAnalysis.explanation}
                      </p>
                      {currentAnalysis.multiPvLines && currentAnalysis.multiPvLines.length > 0 ? (
                        <div className="mt-1.5 space-y-1 text-[10px] font-mono">
                          <div className="text-[#6bd17b] font-sans font-medium">
                            Top {currentAnalysis.multiPvLines.length} nhánh (MultiPV):
                          </div>
                          {currentAnalysis.multiPvLines.map((line) => (
                            <div
                              key={line.rank}
                              className="flex items-start gap-1.5 text-[#d9d2c7]"
                            >
                              <span className="text-[#d8b4fe] font-semibold shrink-0">
                                #{line.rank}
                              </span>
                              <span className="text-[#7ae6db] shrink-0 tabular-nums">
                                {line.givesMate || Math.abs(line.score) >= 900
                                  ? `${line.score >= 0 ? '+M' : '-M'}${Math.max(1, Math.round(1000 - Math.abs(line.score)))}`
                                  : `${line.score >= 0 ? '+' : ''}${line.score.toFixed(2)}`}
                              </span>
                              <span className="text-[#c7bfb4] break-words">
                                {line.pvLine.map((pm) => formatAnalysisMove(pm)).join(' · ')}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : currentAnalysis.pvLine && currentAnalysis.pvLine.length > 0 ? (
                        <div className="mt-1.5 text-[10px] font-mono text-[#9c9489] flex items-center gap-1.5 flex-wrap">
                          <span className="text-[#6bd17b] font-sans font-medium">Nhánh tối ưu:</span>
                          {currentAnalysis.pvLine.map((pm, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1">
                              {idx > 0 && <span className="text-[#5d564e]">·</span>}
                              <span className="text-[#d9d2c7]">{formatAnalysisMove(pm)}</span>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                )}

                {/* AI Huấn Luyện Viên section — automatically analyzes the active move */}
                {currentFrame && !isAnalyzing && (
                  <div className="rounded-xl bg-[#181512] border border-[#2ad4c0]/30 p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-[#5ce8d7] shrink-0" aria-hidden="true" />
                        <span className="text-xs font-semibold text-[#f6f2eb]">
                          AI Huấn Luyện Viên
                        </span>
                        {activeCoachFeedback && coachLoadingKey !== coachKey && (
                          <span className="px-2 py-0.5 rounded bg-[#17a89c]/22 border border-[#2ad4c0]/40 text-[10px] font-semibold text-[#8bf5e8]">
                            {activeCoachFeedback.tacticalRating}
                          </span>
                        )}
                      </div>
                      {coachLoadingKey === coachKey ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5ce8d7]">
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                          <span>Đang tự động phân tích...</span>
                        </span>
                      ) : coachError ? (
                        <button
                          type="button"
                          onClick={() => void runCoachAnalysis(true)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#e06c5c]/18 hover:bg-[#e06c5c]/30 border border-[#e06c5c]/40 text-[#f3a69b] transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Thử lại</span>
                        </button>
                      ) : (
                        currentFrame.actor !== 'system' && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#7ecfc4]">
                            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Tự động</span>
                          </span>
                        )
                      )}
                    </div>

                    {coachError && (
                      <p className="text-[11px] text-[#f08b7d] bg-[#e06c5c]/10 border border-[#e06c5c]/30 rounded-lg p-2">
                        {coachError}
                      </p>
                    )}

                    {coachLoadingKey === coachKey && !activeCoachFeedback ? (
                      <p className="text-[11px] text-[#9c9489]">
                        AI Huấn luyện viên đang tự động đánh giá chiến thuật và giải thích nước đi này...
                      </p>
                    ) : activeCoachFeedback ? (
                      <div className="space-y-2 text-xs leading-relaxed">
                        <p className="text-[#e6dfd5]">{activeCoachFeedback.moveExplanation}</p>
                        {activeCoachFeedback.tacticalEvaluation && (
                          <div className="flex items-start gap-1.5 text-[11px] text-[#b7afa4] bg-white/[0.03] rounded-lg p-2">
                            <Target className="w-3.5 h-3.5 text-[#5ce8d7] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                              <strong className="text-[#d8d1c7]">Chiến thuật: </strong>
                              {activeCoachFeedback.tacticalEvaluation}
                            </span>
                          </div>
                        )}
                        {activeCoachFeedback.coachingTip && (
                          <div className="flex items-start gap-1.5 text-[11px] text-[#e8c16d] bg-[#d4a853]/10 border border-[#d4a853]/25 rounded-lg p-2">
                            <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                              <strong>Gợi ý: </strong>
                              {activeCoachFeedback.coachingTip}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      !coachError && (
                        <p className="text-[11px] text-[#9c9489]">
                          {currentFrame.actor === 'system'
                            ? 'Chọn một nước đi để AI Huấn luyện viên tự động phân tích.'
                            : playing
                              ? 'Tạm dừng phát lại để AI Huấn luyện viên phân tích nước cờ này.'
                              : 'AI Huấn luyện viên đang chờ phân tích nước đi này...'}
                        </p>
                      )
                    )}
                  </div>
                )}

                {/* Two separate analysis tables: Quân Trắng & Quân Đen */}
                {analyzeMode && !isAnalyzing && analysisReport && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Bảng Quân Trắng */}
                    <div className="rounded-xl bg-[#181512] border border-white/[0.12] p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="w-3 h-3 rounded-full bg-[#f0ebe2] border border-black/30 shrink-0"
                          />
                          <h3 className="text-xs font-semibold text-[#f6f2eb]">
                            Bảng Quân Trắng
                          </h3>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="text-[10px] text-[#9c9489] mr-1.5">Chính xác</span>
                          <span className="font-mono text-sm font-semibold text-[#f6f2eb]">
                            {analysisReport.whiteAccuracy.toFixed(1)}%
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col divide-y divide-white/[0.04]">
                        {MOVE_GRADE_ORDER.map((g) => {
                          const meta = MOVE_GRADE_META[g];
                          const wc = analysisReport.whiteCounts[g];
                          return (
                            <div
                              key={g}
                              title={meta.shortDesc}
                              className="flex items-center justify-between gap-2 py-1 px-1.5 rounded hover:bg-white/[0.04] text-[11px] tabular-nums"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-4 h-4 shrink-0 inline-block">
                                  <MoveGradeBadge grade={g} />
                                </span>
                                <span className={`truncate font-medium ${meta.colorClass}`}>
                                  {meta.label}
                                </span>
                              </div>
                              <span
                                className={`font-mono text-xs shrink-0 ${
                                  wc > 0 ? 'text-[#f6f2eb] font-semibold' : 'text-[#5b554e]'
                                }`}
                              >
                                {wc}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Bảng Quân Đen */}
                    <div className="rounded-xl bg-[#181512] border border-[#d4a853]/25 p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="w-3 h-3 rounded-full bg-[#2e2924] border border-[#d4a853]/70 shrink-0"
                          />
                          <h3 className="text-xs font-semibold text-[#e8c16d]">
                            Bảng Quân Đen
                          </h3>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="text-[10px] text-[#9c9489] mr-1.5">Chính xác</span>
                          <span className="font-mono text-sm font-semibold text-[#e8c16d]">
                            {analysisReport.blackAccuracy.toFixed(1)}%
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col divide-y divide-white/[0.04]">
                        {MOVE_GRADE_ORDER.map((g) => {
                          const meta = MOVE_GRADE_META[g];
                          const bc = analysisReport.blackCounts[g];
                          return (
                            <div
                              key={g}
                              title={meta.shortDesc}
                              className="flex items-center justify-between gap-2 py-1 px-1.5 rounded hover:bg-white/[0.04] text-[11px] tabular-nums"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-4 h-4 shrink-0 inline-block">
                                  <MoveGradeBadge grade={g} />
                                </span>
                                <span className={`truncate font-medium ${meta.colorClass}`}>
                                  {meta.label}
                                </span>
                              </div>
                              <span
                                className={`font-mono text-xs shrink-0 ${
                                  bc > 0 ? 'text-[#e8c16d] font-semibold' : 'text-[#5b554e]'
                                }`}
                              >
                                {bc}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Clickable move log */}
                <div className="rounded-xl bg-[#181512] border border-white/[0.07] max-h-[260px] overflow-y-auto board-scroll divide-y divide-white/[0.05]">
                  {selectedRecord.frames.map((frame, i) => {
                    const active = i === frameIdx;
                    const fa = analyzeMode ? analysisReport?.frames[i] : undefined;
                    const rowMeta = fa?.grade ? MOVE_GRADE_META[fa.grade] : null;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setFrameIdx(i);
                        }}
                        className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                          rowMeta
                            ? active
                              ? rowMeta.activeRowClass
                              : rowMeta.rowBgClass
                            : active
                              ? 'bg-[#d4a853]/18 text-[#f6f2eb]'
                              : 'hover:bg-white/[0.04] text-[#b7afa4]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0 truncate tabular-nums">
                          <span className="font-mono text-[#7e776e] shrink-0">
                            {String(i).padStart(2, '0')}
                          </span>
                          {fa?.grade && (
                            <span className="w-4 h-4 shrink-0 inline-block">
                              <MoveGradeBadge grade={fa.grade} />
                            </span>
                          )}
                          <span className="truncate">{frame.label}</span>
                        </span>
                        <span className="font-mono text-[10px] text-[#7e776e] shrink-0 tabular-nums">
                          {frame.elapsedSec}s
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
