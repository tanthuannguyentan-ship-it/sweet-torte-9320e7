import {
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BookOpen, Puzzle, Shield, SkipForward } from 'lucide-react';
import {
  BOARD_THEMES,
  FILES,
  PIECE_LABELS,
  PROMOTION_OPTIONS,
  getWorkerSolveDurationMs,
  isLightSquare,
  type BoardPiecesMap,
  type BoardThemeId,
  type ChessPieceData,
  type PromotionPieceType,
} from '../boardConfig';
import {
  DIFFICULTY_LABELS,
  KIND_LABELS,
  PUZZLE_BANK,
  PUZZLE_FILES,
  PUZZLE_RANKS,
  applyPuzzleMove,
  canForceMateIn,
  findBestDefenseMove,
  findKingSquare,
  getLegalMoves,
  getPuzzleRewardPoints,
  isBrilliantSacrifice,
  isCheckmate,
  isInCheck,
  parseFen8x8,
  pickRandomPuzzle,
  type MatePuzzle,
  type MoveAnnotationKind,
  type PuzzleKind,
} from '../chessEngine';
import { ChessPiece } from './ChessPiece';
import { BoardArrows, type BoardArrow } from './BoardArrows';
import { playWoodTap } from '../sound';

interface PuzzlePanelProps {
  themeId: BoardThemeId;
  soundEnabled: boolean;
  solvedCount: number;
  availablePoints: number;
  workerCount: number;
  isWorldMode?: boolean;
  mobileCompact?: boolean;
  onPuzzleSolved: (points: number, byWorker?: boolean) => void;
}

type PuzzleFeedback = 'idle' | 'replying' | 'wrong' | 'solved';

interface DragSession {
  from: string;
  piece: ChessPieceData;
  targets: string[];
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  cellSize: number;
  lifted: boolean;
  snappingBack: boolean;
}

interface DragVisualState {
  from: string;
  piece: ChessPieceData;
  size: number;
  initX: number;
  initY: number;
}

interface SlideAnimState {
  from: string;
  to: string;
  nonce: number;
}

const SEEN_STORAGE_KEY = 'chess-puzzle-seen-base-ids-v3';
const STREAK_STORAGE_KEY = 'chess-puzzle-streak';
const SOLVED_STORAGE_KEY = 'chess-puzzle-solved-count';

export function resetPuzzleProgress(): void {
  try {
    window.localStorage.removeItem(SEEN_STORAGE_KEY);
    window.localStorage.removeItem(STREAK_STORAGE_KEY);
    window.localStorage.removeItem(SOLVED_STORAGE_KEY);
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

function saveSeenIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Ignore storage errors
  }
}

function saveStreak(value: number): void {
  try {
    window.localStorage.setItem(STREAK_STORAGE_KEY, String(value));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Circular vector move annotation badges matching the user's attached references:
 *  - correct: olive-green circle with white checkmark
 *  - wrong: coral-red circle with white X
 *  - brilliant: vibrant teal circle with white double exclamation (!!)
 */
function MoveAnnotationBadge({ kind }: { kind: MoveAnnotationKind }) {
  if (kind === 'correct') {
    return (
      <svg
        viewBox="0 0 64 64"
        aria-hidden="true"
        className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.48)]"
      >
        {/* Subtle teal/dark-green lower rim depth matching reference */}
        <circle cx="33.5" cy="33" r="29" fill="#2e5f58" />
        <circle cx="31.5" cy="31.5" r="29" fill="#749158" />
        <path
          d="M17.5 33.5 L27 43 L46.5 22.5"
          fill="none"
          stroke="#465e32"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          transform="translate(0, 2)"
        />
        <path
          d="M17.5 33.5 L27 43 L46.5 22.5"
          fill="none"
          stroke="#ffffff"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === 'wrong') {
    return (
      <svg
        viewBox="0 0 64 64"
        aria-hidden="true"
        className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.48)]"
      >
        <circle cx="32" cy="33.5" r="29" fill="#b43426" />
        <circle cx="32" cy="31.5" r="29" fill="#f25f4c" />
        <path
          d="M21 20.5 L43 42.5 M43 20.5 L21 42.5"
          fill="none"
          stroke="#9e2418"
          strokeWidth="10"
          strokeLinecap="square"
          strokeLinejoin="round"
          transform="translate(0, 2)"
        />
        <path
          d="M21 20.5 L43 42.5 M43 20.5 L21 42.5"
          fill="none"
          stroke="#ffffff"
          strokeWidth="9.5"
          strokeLinecap="square"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // brilliant (!!)
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.48)]"
    >
      <circle cx="32" cy="33.5" r="29" fill="#108570" />
      <circle cx="32" cy="31.5" r="29" fill="#23c4a7" />
      {/* Subtle 3D shadow underneath the white exclamation marks */}
      <g fill="#0c6e5c" transform="translate(0, 2)">
        <polygon points="18.5,14 28.5,14 27,36 20,36" />
        <rect x="20" y="40.5" width="7" height="8" rx="1" />
        <polygon points="35.5,14 45.5,14 44,36 37,36" />
        <rect x="37" y="40.5" width="7" height="8" rx="1" />
      </g>
      <g fill="#ffffff">
        <polygon points="18.5,14 28.5,14 27,36 20,36" />
        <rect x="20" y="40.5" width="7" height="8" rx="1" />
        <polygon points="35.5,14 45.5,14 44,36 37,36" />
        <rect x="37" y="40.5" width="7" height="8" rx="1" />
      </g>
    </svg>
  );
}

interface RetrySnapshot {
  board: BoardPiecesMap;
  lastMove: { from: string; to: string } | null;
  stepIdx: number;
  movesLeft: number;
  inFreeDefense: boolean;
}

export function PuzzlePanel({
  themeId,
  soundEnabled,
  solvedCount,
  availablePoints,
  workerCount,
  isWorldMode = false,
  mobileCompact = false,
  onPuzzleSolved,
}: PuzzlePanelProps) {
  const theme = BOARD_THEMES[themeId] ?? BOARD_THEMES.walnut;
  const seenRef = useRef<Set<string>>(new Set());

  const [puzzle, setPuzzle] = useState<MatePuzzle>(() => pickRandomPuzzle(seenRef.current));
  const [board, setBoard] = useState<BoardPiecesMap>(() => parseFen8x8(puzzle.fen));
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalTargets, setLegalTargets] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [movesLeft, setMovesLeft] = useState<number>(puzzle.mateIn);
  const [inFreeDefense, setInFreeDefense] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<PuzzleFeedback>('idle');
  const [solvedByWorker, setSolvedByWorker] = useState<boolean>(false);
  const [workerProgress, setWorkerProgress] = useState<number>(0);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    viaDrag: boolean;
  } | null>(null);
  const [workerRemainingSec, setWorkerRemainingSec] = useState<number>(0);
  const [wrongMessage, setWrongMessage] = useState<string>('Sai nước đi (mất chuỗi) · Thử lại nhé');
  const [streak, setStreak] = useState<number>(0);
  const [bumpKey, setBumpKey] = useState<number>(0);
  const [boardEnterKey, setBoardEnterKey] = useState<number>(0);
  const [shakeKey, setShakeKey] = useState<number>(0);
  const [, setDeckVersion] = useState<number>(0);

  const [dragVisual, setDragVisual] = useState<DragVisualState | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [invalidFlashSq, setInvalidFlashSq] = useState<string | null>(null);
  const [settleAnim, setSettleAnim] = useState<{ sq: string; nonce: number } | null>(null);
  const [captureBurst, setCaptureBurst] = useState<{ sq: string; nonce: number } | null>(null);
  const [slideAnim, setSlideAnim] = useState<SlideAnimState | null>(null);
  const [moveBadge, setMoveBadge] = useState<{
    sq: string;
    kind: MoveAnnotationKind;
    nonce: number;
  } | null>(null);
  const [brilliantSq, setBrilliantSq] = useState<string | null>(null);
  const [lastMoveBrilliant, setLastMoveBrilliant] = useState<boolean>(false);
  const [arrows, setArrows] = useState<BoardArrow[]>([]);
  const [previewArrow, setPreviewArrow] = useState<BoardArrow | null>(null);
  const [marks, setMarks] = useState<Set<string>>(() => new Set());

  const retrySnapshotRef = useRef<RetrySnapshot | null>(null);
  const timerRef = useRef<number | null>(null);
  const invalidFlashTimerRef = useRef<number | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);
  const pieceElRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragRef = useRef<DragSession | null>(null);
  const arrowDragRef = useRef<{ from: string; to: string } | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const justSelectedOnDownRef = useRef<string | null>(null);
  const animNonceRef = useRef<number>(1);
  const snapAnimRef = useRef<Animation | null>(null);

  // Orient puzzle board so the side to move is at the bottom
  const displayFiles = useMemo(
    () => (puzzle.sideToMove === 'white' ? [...PUZZLE_FILES] : [...PUZZLE_FILES].reverse()),
    [puzzle.sideToMove]
  );
  const displayRanks = useMemo(
    () => (puzzle.sideToMove === 'white' ? [...PUZZLE_RANKS] : [...PUZZLE_RANKS].reverse()),
    [puzzle.sideToMove]
  );

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearInvalidFlash = useCallback(() => {
    if (invalidFlashTimerRef.current !== null) {
      window.clearTimeout(invalidFlashTimerRef.current);
      invalidFlashTimerRef.current = null;
    }
    setInvalidFlashSq(null);
  }, []);

  const cancelActiveDrag = useCallback(() => {
    snapAnimRef.current?.cancel();
    snapAnimRef.current = null;
    dragRef.current = null;
    setDragVisual(null);
    setDropTarget(null);
    document.body.classList.remove('puzzle-dragging-cursor');
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimer();
      clearInvalidFlash();
      snapAnimRef.current?.cancel();
      document.body.classList.remove('puzzle-dragging-cursor');
    };
  }, [clearInvalidFlash, clearPendingTimer]);

  const updateStreak = useCallback((next: number) => {
    setStreak(next);
    saveStreak(next);
  }, []);

  const markBaseIdSeen = useCallback((baseId: string) => {
    const next = new Set(seenRef.current);
    next.add(baseId);
    if (PUZZLE_BANK.every((p) => next.has(p.baseId))) {
      next.clear();
    }
    seenRef.current = next;
    saveSeenIds(next);
    setDeckVersion((v) => v + 1);
  }, []);

  const loadPuzzle = useCallback(
    (excludeBaseId?: string, excludeKind?: PuzzleKind) => {
      clearPendingTimer();
      clearInvalidFlash();
      cancelActiveDrag();
      let nextPuzzle = pickRandomPuzzle(seenRef.current, excludeBaseId, excludeKind);
      let nextBoard = parseFen8x8(nextPuzzle.fen);

      // Guard against any pre-existing checkmate position
      let tries = 0;
      while (
        tries < 5 &&
        (isCheckmate(nextBoard, 'white') || isCheckmate(nextBoard, 'black'))
      ) {
        nextPuzzle = pickRandomPuzzle(seenRef.current, nextPuzzle.baseId, excludeKind);
        nextBoard = parseFen8x8(nextPuzzle.fen);
        tries += 1;
      }

      setPuzzle(nextPuzzle);
      setBoard(nextBoard);
      setPendingPromotion(null);
      setSelectedSquare(null);
      setLegalTargets([]);
      setLastMove(null);
      setStepIdx(0);
      setMovesLeft(nextPuzzle.mateIn);
      setInFreeDefense(false);
      setSlideAnim(null);
      setSettleAnim(null);
      setCaptureBurst(null);
      setMoveBadge(null);
      setBrilliantSq(null);
      setLastMoveBrilliant(false);
      retrySnapshotRef.current = null;
      setArrows([]);
      setPreviewArrow(null);
      setMarks(new Set());
      arrowDragRef.current = null;
      setFeedback('idle');
      setSolvedByWorker(false);
      setWorkerProgress(0);
      setWorkerRemainingSec(0);
      setWrongMessage('Sai nước đi (mất chuỗi) · Thử lại nước này');
      setBoardEnterKey((k) => k + 1);
    },
    [cancelActiveDrag, clearInvalidFlash, clearPendingTimer]
  );

  const restoreRetrySnapshot = useCallback(() => {
    clearInvalidFlash();
    cancelActiveDrag();
    const snap = retrySnapshotRef.current;
    if (snap) {
      setBoard(snap.board);
      setLastMove(snap.lastMove);
      setStepIdx(snap.stepIdx);
      setMovesLeft(snap.movesLeft);
      setInFreeDefense(snap.inFreeDefense);
    } else {
      setBoard(parseFen8x8(puzzle.fen));
      setLastMove(null);
      setStepIdx(0);
      setMovesLeft(puzzle.mateIn);
      setInFreeDefense(false);
    }
    setPendingPromotion(null);
    setSelectedSquare(null);
    setLegalTargets([]);
    setSlideAnim(null);
    setSettleAnim(null);
    setCaptureBurst(null);
    setMoveBadge(null);
    setBrilliantSq(null);
    setLastMoveBrilliant(false);
    setArrows([]);
    setPreviewArrow(null);
    setMarks(new Set());
    arrowDragRef.current = null;
    setFeedback('idle');
    setWrongMessage('Sai nước đi (mất chuỗi) · Thử lại nước này');
  }, [cancelActiveDrag, clearInvalidFlash, puzzle]);

  const triggerSolved = useCallback(
    (byWorker = false) => {
      const rewardPts = getPuzzleRewardPoints(puzzle.difficulty);
      setSolvedByWorker(byWorker);
      setFeedback('solved');
      setBumpKey((k) => k + 1);
      markBaseIdSeen(puzzle.baseId);
      updateStreak(streak + 1);
      onPuzzleSolved(rewardPts, byWorker);
      if (soundEnabled) playWoodTap('win');

      timerRef.current = window.setTimeout(() => {
        loadPuzzle(puzzle.baseId, puzzle.kind);
      }, 950);
    },
    [
      loadPuzzle,
      markBaseIdSeen,
      onPuzzleSolved,
      puzzle.baseId,
      puzzle.difficulty,
      puzzle.kind,
      soundEnabled,
      streak,
      updateStreak,
    ]
  );

  // Worker Pawn auto-solve loop:
  // Easy = 3s, Medium = 6s, Hard/Expert = 10s; each additional Worker Pawn reduces time by 0.5s!
  const workerProgressRef = useRef<number>(0);
  useEffect(() => {
    workerProgressRef.current = 0;
    setWorkerProgress(0);
  }, [puzzle.id]);

  useEffect(() => {
    if (workerCount <= 0 || feedback !== 'idle') {
      return;
    }
    const totalMs = getWorkerSolveDurationMs(puzzle.difficulty, workerCount, isWorldMode);
    const tickMs = 100;

    setWorkerRemainingSec(Math.max(0, ((1 - workerProgressRef.current) * totalMs) / 1000));

    const timer = window.setInterval(() => {
      const nextProg = Math.min(1, workerProgressRef.current + tickMs / totalMs);
      workerProgressRef.current = nextProg;
      setWorkerProgress(nextProg);
      setWorkerRemainingSec(Math.max(0, ((1 - nextProg) * totalMs) / 1000));

      if (nextProg >= 1) {
        window.clearInterval(timer);
        triggerSolved(true);
      }
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [feedback, isWorldMode, puzzle.difficulty, puzzle.id, triggerSolved, workerCount]);

  const triggerWrong = useCallback(
    (wrongSq: string, msg?: string) => {
      const nonce = animNonceRef.current++;
      setMoveBadge({ sq: wrongSq, kind: 'wrong', nonce });
      setLastMoveBrilliant(false);
      setWrongMessage(msg ?? 'Sai nước đi (mất chuỗi) · Đi lại nước này');
      setFeedback('wrong');
      setShakeKey((k) => k + 1);
      updateStreak(0);
      if (soundEnabled) playWoodTap('error');

      timerRef.current = window.setTimeout(() => {
        restoreRetrySnapshot();
      }, 880);
    },
    [restoreRetrySnapshot, soundEnabled, updateStreak]
  );

  const handleSkipPuzzle = useCallback(() => {
    updateStreak(0);
    loadPuzzle(puzzle.baseId, puzzle.kind);
  }, [loadPuzzle, puzzle.baseId, puzzle.kind, updateStreak]);

  const getCoordAtPoint = useCallback(
    (clientX: number, clientY: number): string | null => {
      const grid = gridRef.current;
      if (!grid) return null;
      const rect = grid.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
      const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
      if (col < 0 || col > 7 || row < 0 || row > 7) return null;
      const file = displayFiles[col];
      const rank = displayRanks[row];
      return file && rank ? `${file}${rank}` : null;
    },
    [displayFiles, displayRanks]
  );

  const getSquareCenter = useCallback(
    (coord: string): { x: number; y: number; cellSize: number } | null => {
      const grid = gridRef.current;
      if (!grid) return null;
      const rect = grid.getBoundingClientRect();
      const col = displayFiles.indexOf(coord[0] as (typeof PUZZLE_FILES)[number]);
      const row = displayRanks.indexOf(Number(coord[1]) as (typeof PUZZLE_RANKS)[number]);
      if (col < 0 || row < 0) return null;
      const cellSize = rect.width / 8;
      return {
        x: rect.left + (col + 0.5) * cellSize,
        y: rect.top + (row + 0.5) * cellSize,
        cellSize,
      };
    },
    [displayFiles, displayRanks]
  );

  const triggerInvalidDropFlash = useCallback((coord: string) => {
    if (invalidFlashTimerRef.current !== null) {
      window.clearTimeout(invalidFlashTimerRef.current);
    }
    setInvalidFlashSq(coord);
    invalidFlashTimerRef.current = window.setTimeout(() => {
      setInvalidFlashSq(null);
      invalidFlashTimerRef.current = null;
    }, 320);
  }, []);

  const isPuzzlePromotion = useCallback(
    (from: string, to: string): boolean => {
      const p = board[from];
      if (!p || p.type !== 'pawn') return false;
      const destRank = Number(to[1]);
      return (p.color === 'white' && destRank === 8) || (p.color === 'black' && destRank === 1);
    },
    [board]
  );

  const executeMove = useCallback(
    (
      playedFrom: string,
      playedTo: string,
      viaDrag: boolean,
      promoteTo: PromotionPieceType = 'queen'
    ) => {
      // Save exact current step so a wrong move ONLY retries this move, not the whole puzzle!
      retrySnapshotRef.current = {
        board,
        lastMove,
        stepIdx,
        movesLeft,
        inFreeDefense,
      };

      const oppColor = puzzle.sideToMove === 'white' ? 'black' : 'white';
      const isCapture = Boolean(board[playedTo]);
      const nextBoard = applyPuzzleMove(board, playedFrom, playedTo, promoteTo);
      const nonce = animNonceRef.current++;

      setPendingPromotion(null);
      setBoard(nextBoard);
      setLastMove({ from: playedFrom, to: playedTo });
      setSelectedSquare(null);
      setLegalTargets([]);
      setArrows([]);
      setPreviewArrow(null);
      setMarks(new Set());

      if (viaDrag) {
        setSlideAnim(null);
        setSettleAnim({ sq: playedTo, nonce });
      } else {
        setSettleAnim(null);
        setSlideAnim({ from: playedFrom, to: playedTo, nonce });
      }
      if (isCapture) {
        setCaptureBurst({ sq: playedTo, nonce });
      }

      // Helper to mark correct vs brilliant sacrifice badge on destination square
      const showPositiveBadge = (allowBrilliant: boolean) => {
        const brilliant =
          allowBrilliant &&
          isBrilliantSacrifice(board, playedFrom, playedTo, nextBoard, puzzle.sideToMove);
        setLastMoveBrilliant(brilliant);
        if (brilliant) {
          setBrilliantSq(playedTo);
        }
        setMoveBadge({
          sq: playedTo,
          kind: brilliant ? 'brilliant' : 'correct',
          nonce,
        });
      };

      // === MODE 1: CHESS OPENING PUZZLE ===
      if (puzzle.kind === 'opening') {
        const line = puzzle.solution ?? [];
        const expected = line[stepIdx];
        if (!expected || playedFrom !== expected.from || playedTo !== expected.to) {
          triggerWrong(playedTo, 'Chưa đúng nước khai cuộc! Đi lại nước này');
          return;
        }

        showPositiveBadge(false);

        if (stepIdx >= line.length - 1) {
          triggerSolved();
          return;
        }

        const oppReply = line[stepIdx + 1];
        if (oppReply && getLegalMoves(nextBoard, oppReply.from).includes(oppReply.to)) {
          setFeedback('replying');
          if (soundEnabled) playWoodTap('select');

          timerRef.current = window.setTimeout(() => {
            const replyCap = Boolean(nextBoard[oppReply.to]);
            const afterReply = applyPuzzleMove(nextBoard, oppReply.from, oppReply.to);
            const rNonce = animNonceRef.current++;
            setBoard(afterReply);
            setLastMove({ from: oppReply.from, to: oppReply.to });
            setMoveBadge(null);
            setLastMoveBrilliant(false);
            setSettleAnim(null);
            setSlideAnim({ from: oppReply.from, to: oppReply.to, nonce: rNonce });
            if (replyCap) setCaptureBurst({ sq: oppReply.to, nonce: rNonce });
            setStepIdx((prev) => prev + 2);
            setFeedback('idle');
            if (soundEnabled) playWoodTap('select');
          }, 480);
          return;
        }
        triggerSolved();
        return;
      }

      // === MODE 2: DEFENSE-AGAINST-CHECKMATE PUZZLE ===
      if (puzzle.kind === 'defense') {
        const expected = puzzle.solution?.[0];
        const exactMatch =
          expected && playedFrom === expected.from && playedTo === expected.to;
        const stillInCheck = isInCheck(nextBoard, puzzle.sideToMove);
        const allowsMateIn1 = canForceMateIn(nextBoard, oppColor, oppColor, 1);

        if (exactMatch || (!stillInCheck && !allowsMateIn1)) {
          showPositiveBadge(false);
          triggerSolved();
          return;
        }
        triggerWrong(playedTo, 'Nước này vẫn để chiếu hết! Đi lại nước này');
        return;
      }

      // === MODE 3: CHECKMATE PUZZLE ===
      if (isCheckmate(nextBoard, oppColor)) {
        showPositiveBadge(false);
        triggerSolved();
        return;
      }

      if (movesLeft > 1) {
        const expectedAttacker = !inFreeDefense ? puzzle.solution?.[stepIdx] : undefined;
        const expectedDefender = !inFreeDefense ? puzzle.solution?.[stepIdx + 1] : undefined;

        if (
          expectedAttacker &&
          expectedDefender &&
          playedFrom === expectedAttacker.from &&
          playedTo === expectedAttacker.to &&
          getLegalMoves(nextBoard, expectedDefender.from).includes(expectedDefender.to)
        ) {
          showPositiveBadge(true);
          setFeedback('replying');
          if (soundEnabled) playWoodTap('select');

          timerRef.current = window.setTimeout(() => {
            const replyCapture = Boolean(nextBoard[expectedDefender.to]);
            const afterReply = applyPuzzleMove(
              nextBoard,
              expectedDefender.from,
              expectedDefender.to
            );
            const rNonce = animNonceRef.current++;
            setBoard(afterReply);
            setLastMove({ from: expectedDefender.from, to: expectedDefender.to });
            setMoveBadge(null);
            setLastMoveBrilliant(false);
            // Clear the teal brilliant square right when the sacrificed piece is captured
            setBrilliantSq(null);
            setSettleAnim(null);
            setSlideAnim({ from: expectedDefender.from, to: expectedDefender.to, nonce: rNonce });
            if (replyCapture) {
              setCaptureBurst({ sq: expectedDefender.to, nonce: rNonce });
            }
            if (isCheckmate(afterReply, puzzle.sideToMove)) {
              triggerWrong(playedTo, 'Vua của bạn đã bị chiếu hết! Đi lại nước này');
              return;
            }
            setStepIdx((prev) => prev + 2);
            setMovesLeft((prev) => Math.max(1, prev - 1));
            setFeedback('idle');
            if (soundEnabled) playWoodTap('select');
          }, 560);
          return;
        }

        const remainingAfter = movesLeft - 1;
        if (
          remainingAfter <= 2 &&
          canForceMateIn(nextBoard, puzzle.sideToMove, oppColor, remainingAfter)
        ) {
          const reply = findBestDefenseMove(nextBoard, puzzle.sideToMove, remainingAfter);
          if (reply) {
            showPositiveBadge(true);
            setFeedback('replying');
            setInFreeDefense(true);
            if (soundEnabled) playWoodTap('select');

            timerRef.current = window.setTimeout(() => {
              const replyCapture = Boolean(nextBoard[reply.to]);
              const afterReply = applyPuzzleMove(nextBoard, reply.from, reply.to);
              const rNonce = animNonceRef.current++;
              setBoard(afterReply);
              setLastMove({ from: reply.from, to: reply.to });
              setMoveBadge(null);
              setLastMoveBrilliant(false);
              setBrilliantSq(null);
              setSettleAnim(null);
              setSlideAnim({ from: reply.from, to: reply.to, nonce: rNonce });
              if (replyCapture) {
                setCaptureBurst({ sq: reply.to, nonce: rNonce });
              }
              if (isCheckmate(afterReply, puzzle.sideToMove)) {
                triggerWrong(playedTo, 'Vua của bạn đã bị chiếu hết! Đi lại nước này');
                return;
              }
              setMovesLeft(remainingAfter);
              setFeedback('idle');
              if (soundEnabled) playWoodTap('select');
            }, 560);
            return;
          }
        }
      }

      triggerWrong(playedTo);
    },
    [
      board,
      inFreeDefense,
      lastMove,
      movesLeft,
      puzzle,
      soundEnabled,
      stepIdx,
      triggerSolved,
      triggerWrong,
    ]
  );

  // Wrong-move shake animation
  useEffect(() => {
    if (shakeKey === 0) return;
    const frame = frameRef.current;
    if (!frame) return;
    const anim = frame.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(6px)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 320, easing: 'cubic-bezier(0.36, 0.07, 0.19, 0.97)' }
    );
    return () => anim.cancel();
  }, [shakeKey]);

  useLayoutEffect(() => {
    const el = floatingRef.current;
    if (!el || !dragVisual) return;
    el.style.width = `${dragVisual.size}px`;
    el.style.height = `${dragVisual.size}px`;
    el.style.transform = `translate3d(${dragVisual.initX - dragVisual.size / 2}px, ${
      dragVisual.initY - dragVisual.size / 2
    }px, 0) scale(1.12)`;
  }, [dragVisual]);

  useLayoutEffect(() => {
    if (!slideAnim) return;
    const el = pieceElRefs.current[slideAnim.to];
    const grid = gridRef.current;
    if (!el || !grid) return;

    const fromCol = displayFiles.indexOf(slideAnim.from[0] as (typeof PUZZLE_FILES)[number]);
    const fromRow = displayRanks.indexOf(Number(slideAnim.from[1]) as (typeof PUZZLE_RANKS)[number]);
    const toCol = displayFiles.indexOf(slideAnim.to[0] as (typeof PUZZLE_FILES)[number]);
    const toRow = displayRanks.indexOf(Number(slideAnim.to[1]) as (typeof PUZZLE_RANKS)[number]);
    if (fromCol < 0 || fromRow < 0 || toCol < 0 || toRow < 0) return;

    const cellSize = grid.getBoundingClientRect().width / 8;
    const dx = (fromCol - toCol) * cellSize;
    const dy = (fromRow - toRow) * cellSize;
    const movedPiece = board[slideAnim.to];
    const isKnight = movedPiece?.type === 'knight';

    const keyframes = isKnight
      ? [
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.06)` },
          {
            transform: `translate3d(${dx * 0.45}px, ${dy * 0.45 - cellSize * 0.3}px, 0) scale(1.2)`,
            offset: 0.46,
          },
          { transform: 'translate3d(0, 0, 0) scale(1)' },
        ]
      : [
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.09)` },
          { transform: 'translate3d(0, 0, 0) scale(1)' },
        ];

    const anim = el.animate(keyframes, {
      duration: isKnight ? 250 : 210,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
    return () => anim.cancel();
  }, [slideAnim, displayFiles, displayRanks]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (arrowDragRef.current) {
        const hovered = getCoordAtPoint(e.clientX, e.clientY);
        if (hovered && hovered !== arrowDragRef.current.to) {
          arrowDragRef.current.to = hovered;
          setPreviewArrow(
            arrowDragRef.current.from !== hovered
              ? { from: arrowDragRef.current.from, to: hovered }
              : null
          );
        }
        return;
      }

      const drag = dragRef.current;
      if (!drag || drag.snappingBack) return;

      drag.lastX = e.clientX;
      drag.lastY = e.clientY;

      if (!drag.lifted) {
        const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
        if (dist < 5) return;
        drag.lifted = true;
        document.body.classList.add('puzzle-dragging-cursor');
        setDragVisual({
          from: drag.from,
          piece: drag.piece,
          size: drag.cellSize,
          initX: e.clientX,
          initY: e.clientY,
        });
      }

      const fl = floatingRef.current;
      if (fl) {
        fl.style.transform = `translate3d(${e.clientX - drag.cellSize / 2}px, ${
          e.clientY - drag.cellSize / 2
        }px, 0) scale(1.12)`;
      }

      const hovered = getCoordAtPoint(e.clientX, e.clientY);
      setDropTarget((prev) => (prev === hovered ? prev : hovered));
    };

    const onPointerEnd = (e: PointerEvent) => {
      if (arrowDragRef.current && (e.button === 2 || e.type === 'pointercancel')) {
        const ad = arrowDragRef.current;
        arrowDragRef.current = null;
        setPreviewArrow(null);
        if (e.type !== 'pointercancel') {
          const endSq = getCoordAtPoint(e.clientX, e.clientY) ?? ad.to;
          if (endSq === ad.from) {
            setMarks((prev) => {
              const next = new Set(prev);
              if (next.has(ad.from)) next.delete(ad.from);
              else next.add(ad.from);
              return next;
            });
            if (soundEnabled) playWoodTap('mark');
          } else {
            setArrows((prev) => {
              const exists = prev.some((a) => a.from === ad.from && a.to === endSq);
              return exists
                ? prev.filter((a) => !(a.from === ad.from && a.to === endSq))
                : [...prev, { from: ad.from, to: endSq }];
            });
            if (soundEnabled) playWoodTap('mark');
          }
        }
        return;
      }

      const drag = dragRef.current;
      if (!drag || drag.snappingBack) return;

      document.body.classList.remove('puzzle-dragging-cursor');

      if (!drag.lifted) {
        dragRef.current = null;
        return;
      }

      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      const releaseX = e.type === 'pointercancel' ? drag.lastX : e.clientX;
      const releaseY = e.type === 'pointercancel' ? drag.lastY : e.clientY;
      const targetSq = e.type === 'pointercancel' ? null : getCoordAtPoint(releaseX, releaseY);

      if (targetSq && drag.targets.includes(targetSq)) {
        dragRef.current = null;
        setDragVisual(null);
        setDropTarget(null);
        if (isPuzzlePromotion(drag.from, targetSq)) {
          setPendingPromotion({ from: drag.from, to: targetSq, viaDrag: true });
        } else {
          executeMove(drag.from, targetSq, true);
        }
        return;
      }

      if (targetSq && targetSq !== drag.from) {
        triggerInvalidDropFlash(targetSq);
        if (soundEnabled) playWoodTap('error');
      }

      setDropTarget(null);
      const origin = getSquareCenter(drag.from);
      const fl = floatingRef.current;

      if (fl && origin) {
        drag.snappingBack = true;
        const fromTransform = `translate3d(${releaseX - drag.cellSize / 2}px, ${
          releaseY - drag.cellSize / 2
        }px, 0) scale(1.08)`;
        const toTransform = `translate3d(${origin.x - drag.cellSize / 2}px, ${
          origin.y - drag.cellSize / 2
        }px, 0) scale(1)`;

        const anim = fl.animate(
          [{ transform: fromTransform }, { transform: toTransform }],
          {
            duration: 210,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards',
          }
        );
        snapAnimRef.current = anim;
        const finish = () => {
          if (snapAnimRef.current === anim) snapAnimRef.current = null;
          dragRef.current = null;
          setDragVisual(null);
        };
        anim.onfinish = finish;
        anim.oncancel = finish;
      } else {
        dragRef.current = null;
        setDragVisual(null);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
    };
  }, [
    executeMove,
    getCoordAtPoint,
    getSquareCenter,
    isPuzzlePromotion,
    soundEnabled,
    triggerInvalidDropFlash,
  ]);

  const handleSquarePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>, coord: string) => {
      if (e.pointerType === 'mouse' && e.button === 2) {
        e.preventDefault();
        arrowDragRef.current = { from: coord, to: coord };
        setPreviewArrow(null);
        return;
      }

      if (e.pointerType === 'mouse' && e.button !== 0) return;

      if (arrows.length > 0 || marks.size > 0) {
        setArrows([]);
        setMarks(new Set());
      }

      if (feedback !== 'idle') return;

      if (dragRef.current?.snappingBack) {
        cancelActiveDrag();
      }

      const piece = board[coord];
      if (!piece || piece.color !== puzzle.sideToMove) return;

      const grid = gridRef.current;
      const cellSize = grid ? grid.getBoundingClientRect().width / 8 : 48;
      const targets = getLegalMoves(board, coord);

      dragRef.current = {
        from: coord,
        piece,
        targets,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        cellSize,
        lifted: false,
        snappingBack: false,
      };

      if (selectedSquare !== coord) {
        justSelectedOnDownRef.current = coord;
        setSelectedSquare(coord);
        setLegalTargets(targets);
        if (soundEnabled) playWoodTap('select');
      } else {
        justSelectedOnDownRef.current = null;
      }
    },
    [arrows.length, board, cancelActiveDrag, feedback, marks.size, puzzle.sideToMove, selectedSquare, soundEnabled]
  );

  const handleSquareClick = useCallback(
    (coord: string) => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        justSelectedOnDownRef.current = null;
        return;
      }
      if (justSelectedOnDownRef.current === coord) {
        justSelectedOnDownRef.current = null;
        return;
      }
      justSelectedOnDownRef.current = null;
      if (feedback !== 'idle') return;

      const clickedPiece = board[coord];

      if (selectedSquare && legalTargets.includes(coord)) {
        if (isPuzzlePromotion(selectedSquare, coord)) {
          setPendingPromotion({ from: selectedSquare, to: coord, viaDrag: false });
        } else {
          executeMove(selectedSquare, coord, false);
        }
        return;
      }

      if (clickedPiece && clickedPiece.color === puzzle.sideToMove) {
        if (selectedSquare === coord) {
          setSelectedSquare(null);
          setLegalTargets([]);
        } else {
          setSelectedSquare(coord);
          setLegalTargets(getLegalMoves(board, coord));
          if (soundEnabled) playWoodTap('select');
        }
      } else {
        setSelectedSquare(null);
        setLegalTargets([]);
      }
    },
    [
      board,
      executeMove,
      feedback,
      isPuzzlePromotion,
      legalTargets,
      puzzle.sideToMove,
      selectedSquare,
      soundEnabled,
    ]
  );

  const oppColor = puzzle.sideToMove === 'white' ? 'black' : 'white';
  const enemyKingSq = findKingSquare(board, oppColor);
  const myKingSq = findKingSquare(board, puzzle.sideToMove);
  const enemyInCheck = isInCheck(board, oppColor);
  const myInCheck = isInCheck(board, puzzle.sideToMove);

  const turnLabel = puzzle.sideToMove === 'white' ? 'Trắng đi' : 'Đen đi';
  const kindLabel = KIND_LABELS[puzzle.kind];
  const difficultyLabel = DIFFICULTY_LABELS[puzzle.difficulty];
  const difficultyTextClass =
    puzzle.difficulty === 'easy'
      ? 'text-[#9ec49f]'
      : puzzle.difficulty === 'medium'
        ? 'text-[#d4a853]'
        : puzzle.difficulty === 'hard'
          ? 'text-[#e59b6d]'
          : 'text-[#e67f73]';

  const rewardPoints = getPuzzleRewardPoints(puzzle.difficulty);
  const poolTotal = PUZZLE_BANK.length;
  const poolRemaining = PUZZLE_BANK.filter((p) => !seenRef.current.has(p.baseId)).length;

  const KindIcon =
    puzzle.kind === 'defense' ? Shield : puzzle.kind === 'opening' ? BookOpen : Puzzle;

  return (
    <section
      aria-label="Câu đố cờ vua"
      className={
        mobileCompact
          ? 'w-full flex flex-col gap-2 shrink-0'
          : 'w-full max-w-[360px] lg:w-[320px] xl:w-[355px] flex flex-col gap-3 shrink-0'
      }
    >
      {/* Dedicated puzzle counter section */}
      <div
        className={`flex items-center justify-between gap-2.5 border-b border-white/[0.08] ${
          mobileCompact ? 'pb-1.5' : 'pb-2.5'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`${
              mobileCompact ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl'
            } bg-[#d4a853]/12 border border-[#d4a853]/35 flex items-center justify-center shrink-0`}
          >
            <KindIcon className="w-4 h-4 text-[#d4a853]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-[#a8a096] tabular-nums whitespace-nowrap">
              <span className="text-[#d4a853] font-medium">{kindLabel}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${difficultyTextClass}`}>{difficultyLabel}</span>
              <span className="text-[#9ec49f] font-mono font-semibold">+{rewardPoints}đ</span>
              {puzzle.kind === 'mate' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>M{puzzle.mateIn}</span>
                </>
              )}
            </div>
            <p className={`${mobileCompact ? 'text-xs' : 'text-sm'} font-medium text-[#f3efe9] truncate mt-0.5`}>
              {puzzle.title}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div
            key={bumpKey}
            className={`font-mono ${
              mobileCompact ? 'text-xl' : 'text-2xl'
            } font-semibold text-[#d4a853] leading-none tabular-nums ${
              bumpKey > 0 ? 'animate-puzzle-bump' : ''
            }`}
          >
            {solvedCount}
          </div>
          <div className="text-[10px] text-[#8e867c] mt-0.5 whitespace-nowrap tabular-nums">
            dư {availablePoints} · chuỗi {streak}
          </div>
        </div>
      </div>

      {/* Worker Pawn auto-solve strip */}
      {workerCount > 0 && (
        <div className="rounded-lg bg-[#e8c16d]/10 border border-[#e8c16d]/30 px-3 py-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
            <span className="font-medium text-[#f2ce7c]">
              Tốt Công Nhân ({workerCount}/3) đang tự giải
            </span>
            <span className="font-mono font-semibold text-[#f6f2eb]">
              {feedback === 'solved' ? 'Xong!' : `${workerRemainingSec.toFixed(1)}s`}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-black/30 overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-[#e8c16d] transition-all duration-100"
              style={{ width: `${Math.round(workerProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Opening sequence prompt card (only shown for opening puzzles) */}
      {puzzle.kind === 'opening' && puzzle.openingMoves && (
        <div className="rounded-lg bg-[#d4a853]/10 border border-[#d4a853]/30 px-3 py-2">
          <div className="text-[10px] font-medium text-[#d4a853] mb-1">
            Đề khai cuộc — đi đúng các nước:
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs tabular-nums">
            {puzzle.openingMoves.map((label, idx) => {
              const isDone = idx < stepIdx;
              const isCurrent = idx === stepIdx;
              return (
                <span
                  key={idx}
                  className={`px-1.5 py-0.5 rounded transition-colors ${
                    isCurrent
                      ? 'bg-[#d4a853] text-[#161412] font-semibold'
                      : isDone
                        ? 'text-[#8fd19e] line-through opacity-75'
                        : 'text-[#d8d1c7]'
                  }`}
                >
                  {label}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Defense objective prompt */}
      {puzzle.kind === 'defense' && puzzle.promptNote && (
        <div className="rounded-lg bg-[#e06c5c]/12 border border-[#e06c5c]/32 px-3 py-2 text-xs text-[#f5b7ae] leading-snug">
          {puzzle.promptNote}
        </div>
      )}

      {/* Mini playable 8×8 puzzle board */}
      <div
        ref={frameRef}
        data-board-theme={themeId}
        className={`board-frame rounded-lg border select-none ${
          mobileCompact
            ? themeId === 'genius_master'
              ? 'w-full max-w-[270px] mx-auto p-1'
              : 'w-full max-w-[270px] mx-auto p-[2px]'
            : themeId === 'genius_master'
              ? 'w-full p-1'
              : 'w-full p-[3px]'
        } ${
          theme.frameClass
        } ${feedback === 'solved' ? 'animate-mate-glow' : ''}`}
      >
        <div
          key={`enter-${boardEnterKey}`}
          ref={gridRef}
          role="grid"
          aria-label={`Bàn cờ câu đố ${puzzle.title}`}
          onContextMenu={(e) => e.preventDefault()}
          className="board-inlay relative animate-board-enter grid grid-cols-8 grid-rows-8 aspect-square w-full overflow-hidden rounded-[3px] border touch-none"
        >
          {displayRanks.map((rank, rowIdx) =>
            displayFiles.map((file, colIdx) => {
              const coord = `${file}${rank}`;
              const fileIndex = FILES.indexOf(file as (typeof FILES)[number]);
              const light = isLightSquare(fileIndex, rank);
              const piece = board[coord];
              const isFriendly = Boolean(piece && piece.color === puzzle.sideToMove);
              const isSelected = selectedSquare === coord;
              const isTarget = legalTargets.includes(coord);
              const isLast = lastMove !== null && (lastMove.from === coord || lastMove.to === coord);
              const isCheckedKing =
                (enemyInCheck && enemyKingSq === coord) ||
                (myInCheck && myKingSq === coord);
              const isDragOrigin = dragVisual !== null && dragVisual.from === coord;
              const isDropHover = dragVisual !== null && dropTarget === coord && coord !== dragVisual.from;
              const isDropValid = isDropHover && isTarget;
              const isDropInvalid = isDropHover && !isTarget;
              const isInvalidFlash = invalidFlashSq === coord;
              const isSettling = settleAnim !== null && settleAnim.sq === coord;
              const isCaptureBursting = captureBurst !== null && captureBurst.sq === coord;
              const isSlidingHere = slideAnim !== null && slideAnim.to === coord;
              const isFirstCol = colIdx === 0;
              const isLastRow = rowIdx === 7;

              const pieceDesc = piece
                ? `, ${PIECE_LABELS[piece.type]} ${piece.color === 'white' ? 'trắng' : 'đen'}`
                : '';

              return (
                <button
                  key={coord}
                  type="button"
                  role="gridcell"
                  aria-label={`Ô ${coord}${pieceDesc}${isSelected ? ', đang chọn' : ''}`}
                  aria-pressed={isSelected}
                  onPointerDown={(e) => handleSquarePointerDown(e, coord)}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => handleSquareClick(coord)}
                  className={`board-square relative flex items-center justify-center transition-colors duration-100 focus-visible:z-20 ${
                    isSlidingHere ? 'z-40' : ''
                  } ${
                    light ? 'board-sq-light' : 'board-sq-dark'
                  } ${theme.surfaceClass} ${
                    dragVisual ? 'puzzle-square-hover-off' : ''
                  } ${
                    isFriendly && feedback === 'idle'
                      ? 'cursor-grab active:cursor-grabbing puzzle-piece-draggable'
                      : isTarget && feedback === 'idle'
                        ? 'cursor-pointer'
                        : 'cursor-default'
                  }`}
                >
                  {marks.has(coord) && (
                    <span
                      aria-hidden="true"
                      className="board-mark-ring absolute w-[82%] h-[82%] rounded-full border-[3px] pointer-events-none z-10"
                    />
                  )}
                  {isLast && brilliantSq !== coord && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-0 pointer-events-none transition-colors duration-150 ${
                        feedback === 'wrong' ? 'puzzle-wrong-flash' : 'puzzle-last-move'
                      }`}
                    />
                  )}

                  {brilliantSq === coord && (
                    <span
                      aria-hidden="true"
                      className="puzzle-brilliant-square absolute inset-0 pointer-events-none transition-opacity duration-200"
                    />
                  )}

                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="board-selected-overlay absolute inset-0 pointer-events-none"
                    />
                  )}

                  {isDropValid && (
                    <span
                      aria-hidden="true"
                      className="puzzle-drop-valid absolute inset-0 pointer-events-none z-10"
                    />
                  )}

                  {(isDropInvalid || isInvalidFlash) && (
                    <span
                      aria-hidden="true"
                      className="puzzle-drop-invalid absolute inset-0 pointer-events-none z-10"
                    />
                  )}

                  {isCheckedKing && (
                    <span
                      aria-hidden="true"
                      className="puzzle-check-halo animate-check-pulse absolute inset-0 pointer-events-none"
                    />
                  )}

                  {isCaptureBursting && (
                    <span
                      key={`burst-${captureBurst.nonce}`}
                      aria-hidden="true"
                      className="animate-capture-burst absolute w-[84%] h-[84%] rounded-full border-[3px] pointer-events-none z-20"
                    />
                  )}

                  {piece && (
                    <div
                      ref={(node) => {
                        pieceElRefs.current[coord] = node;
                      }}
                      className={`puzzle-piece-layer relative w-full h-full flex items-center justify-center pointer-events-none ${
                        isSlidingHere ? 'z-40 puzzle-piece-sliding' : 'z-10'
                      } ${isDragOrigin ? 'puzzle-piece-ghost' : ''}`}
                    >
                      <div
                        key={isSettling ? `settle-${settleAnim.nonce}` : 'rest'}
                        className={`w-full h-full flex items-center justify-center ${
                          isSettling ? 'animate-piece-settle' : ''
                        }`}
                      >
                        <ChessPiece type={piece.type} color={piece.color} />
                      </div>
                    </div>
                  )}

                  {isTarget && !piece && (
                    <span
                      aria-hidden="true"
                      className={`puzzle-move-dot rounded-full pointer-events-none absolute z-10 transition-transform duration-100 ${
                        isDropValid ? 'w-[34%] h-[34%] scale-110' : 'w-[28%] h-[28%]'
                      }`}
                    />
                  )}
                  {isTarget && piece && (
                    <span
                      aria-hidden="true"
                      className="puzzle-capture-ring absolute w-[88%] h-[88%] rounded-full border-[3.5px] pointer-events-none z-10"
                    />
                  )}

                  {isFirstCol && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-0.5 left-1 font-mono text-[9px] font-semibold leading-none tabular-nums pointer-events-none z-10 ${
                        light ? 'board-coord-on-light' : 'board-coord-on-dark'
                      }`}
                    >
                      {rank}
                    </span>
                  )}
                  {isLastRow && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0.5 right-1 font-mono text-[9px] font-semibold leading-none pointer-events-none z-10 ${
                        light ? 'board-coord-on-light' : 'board-coord-on-dark'
                      }`}
                    >
                      {file}
                    </span>
                  )}

                  {moveBadge && moveBadge.sq === coord && (
                    <span
                      key={`badge-${moveBadge.nonce}`}
                      aria-hidden="true"
                      className={`animate-badge-pop absolute w-[46%] h-[46%] min-w-[18px] min-h-[18px] pointer-events-none z-30 ${
                        rowIdx === 0 ? 'top-[3%]' : '-top-[14%]'
                      } ${colIdx === 7 ? 'right-[3%]' : '-right-[14%]'}`}
                    >
                      <MoveAnnotationBadge kind={moveBadge.kind} />
                    </span>
                  )}
                </button>
              );
            })
          )}
          <BoardArrows
            arrows={arrows}
            previewArrow={previewArrow}
            displayFiles={displayFiles}
            displayRanks={displayRanks}
            pieces={board}
          />

          {pendingPromotion && (
            <div
              className="absolute inset-0 z-40 bg-black/62 backdrop-blur-[1.5px] flex items-center justify-center p-2"
              onClick={() => setPendingPromotion(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Chọn quân phong cấp câu đố"
                onClick={(e) => e.stopPropagation()}
                className="animate-modal-panel rounded-xl bg-[#1f1b17] border border-[#d4a853]/50 p-2.5 shadow-2xl w-full max-w-[236px]"
              >
                <div className="text-[11px] font-semibold text-[#f6f2eb] text-center">
                  Phong cấp ({pendingPromotion.to})
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {PROMOTION_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        executeMove(
                          pendingPromotion.from,
                          pendingPromotion.to,
                          pendingPromotion.viaDrag,
                          opt
                        )
                      }
                      className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg bg-white/[0.06] hover:bg-[#d4a853]/25 border border-white/[0.12] hover:border-[#d4a853]/65 cursor-pointer"
                    >
                      <div className="w-7 h-7 flex items-center justify-center">
                        <ChessPiece type={opt} color={puzzle.sideToMove} />
                      </div>
                      <span className="text-[9px] text-[#f3efe9] font-medium">
                        {PIECE_LABELS[opt]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {dragVisual && (
        <div
          ref={floatingRef}
          aria-hidden="true"
          className="puzzle-drag-floating"
        >
          <ChessPiece type={dragVisual.piece.type} color={dragVisual.piece.color} />
        </div>
      )}

      {/* Live status text & next-puzzle button */}
      <div className="flex flex-col gap-2">
        <div
          aria-live="polite"
          className={`flex items-center gap-2 text-xs min-h-[18px] tabular-nums ${
            feedback === 'solved'
              ? 'text-[#e8c16d] font-medium'
              : feedback === 'wrong'
                ? 'text-[#f08b7d]'
                : 'text-[#b7afa4]'
          }`}
        >
          {feedback === 'idle' && (
            <span
              aria-hidden="true"
              className={`w-2.5 h-2.5 rounded-sm border shrink-0 ${
                puzzle.sideToMove === 'white'
                  ? 'bg-[#f5f2eb] border-black/40'
                  : 'bg-[#1f1d1b] border-white/40'
              }`}
            />
          )}
          <span>
            {feedback === 'solved'
              ? solvedByWorker
                ? `Tốt Công Nhân giải xong! +${rewardPoints} điểm đố · Đang tải câu mới...`
                : `Chính xác! +${rewardPoints} điểm đố · Đang tải câu mới...`
              : feedback === 'wrong'
                ? wrongMessage
                : feedback === 'replying'
                  ? lastMoveBrilliant
                    ? 'Nước thí thiên tài!! Đối thủ đang đỡ...'
                    : 'Nước đi chính xác! Đối thủ đang đi...'
                  : puzzle.kind === 'opening'
                    ? `${turnLabel} · Thực hiện khai cuộc theo đề`
                    : puzzle.kind === 'defense'
                      ? `${turnLabel} · Chặn chiếu hết`
                      : `${turnLabel} · Kéo hoặc bấm · Mate in ${movesLeft}`}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-[#8e867c] tabular-nums">
          <span>
            Còn {poolRemaining}/{poolTotal} câu
          </span>
          <span className="truncate max-w-[175px]">{puzzle.theme}</span>
        </div>

        <button
          type="button"
          onClick={handleSkipPuzzle}
          className={`w-full inline-flex items-center justify-center gap-2 px-4 ${
            mobileCompact ? 'py-1.5' : 'py-2'
          } text-xs font-medium rounded-lg border bg-white/[0.04] border-white/[0.1] text-[#e6dfd5] hover:bg-white/[0.09] transition-colors duration-150 whitespace-nowrap cursor-pointer`}
        >
          <SkipForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Câu mới (đặt lại chuỗi)</span>
        </button>
      </div>
    </section>
  );
}
