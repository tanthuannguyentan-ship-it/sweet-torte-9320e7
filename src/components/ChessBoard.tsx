import { useRef, useEffect, useLayoutEffect, useState, useCallback, useMemo } from 'react';
import {
  BOARD_RANKS,
  BOARD_THEMES,
  CENTER_SQUARES,
  FILES,
  PIECE_LABELS,
  WHITE_SUMMON_MAX_RANK,
  WHITE_SUMMON_MIN_RANK,
  canSummonAt,
  findMainKingSquare,
  getDisplayFiles,
  getDisplayRanks,
  getHypnotistTargets,
  getMainBoardLegalMoves,
  getSniperShotTargets,
  isLightSquare,
  isMainKingInCheck,
  isOnLineWith,
  type BoardPiecesMap,
  type BoardThemeId,
  type ChessPieceData,
  type CoordinateMode,
  type Orientation,
  type PieceColor,
  type SummonablePieceType,
} from '../boardConfig';
import { ChessPiece } from './ChessPiece';
import { BoardArrows, type BoardArrow } from './BoardArrows';
import { playWoodTap } from '../sound';

export interface VisibleRankRange {
  low: number;
  high: number;
}

export interface ScrollTarget {
  zone: 'low' | 'mid' | 'high';
  /** Optional exact rank (1–20) to scroll toward smoothly like dragging the board by hand. */
  rank?: number;
  nonce: number;
}

interface ChessBoardProps {
  themeId: BoardThemeId;
  orientation: Orientation;
  coordinateMode: CoordinateMode;
  pieces: BoardPiecesMap;
  selectedSquare: string | null;
  markedSquares: Set<string>;
  arrows: BoardArrow[];
  showCenterGuide: boolean;
  showLineGuides: boolean;
  soundEnabled?: boolean;
  allowedMoveColors?: PieceColor[];
  playerColor?: PieceColor;
  lastMove?: { from: string; to: string } | null;
  cooldownRemainingSec?: number;
  sniperCooldowns?: Record<string, number>;
  sniperShotFx?: { from: string; to: string; color: PieceColor; nonce: number } | null;
  hypnotistCooldowns?: Record<string, number>;
  hypnotizedPieces?: Record<
    string,
    { originalColor: PieceColor; controllerColor: PieceColor; expiresAt: number; nextAutoMoveAt: number }
  >;
  hypnotistCastFx?: { from: string; to: string; color: PieceColor; nonce: number } | null;
  nowMs?: number;
  summonHighlight?: { type: SummonablePieceType; hoverCoord: string | null } | null;
  externalInvalidFlashSq?: string | null;
  gameOver?: boolean;
  mobileMode?: boolean;
  compactViewport?: boolean;
  scrollTarget?: ScrollTarget | null;
  onVisibleRangeChange?: (range: VisibleRankRange) => void;
  onSelectSquare: (coord: string) => void;
  onMovePiece?: (from: string, to: string) => void;
  onSniperShoot?: (from: string, target: string) => void;
  onHypnotize?: (from: string, target: string) => void;
  onSummonSquareClick?: (coord: string) => void;
  onRegisterCoordFinder?: (fn: (clientX: number, clientY: number) => string | null) => void;
  onClearAnnotations?: () => void;
  onToggleMarkSquare: (coord: string) => void;
  onToggleArrow: (from: string, to: string) => void;
  onHoverSquare: (coord: string | null) => void;
}

interface PieceDragSession {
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
  isKnight: boolean;
  nonce: number;
}

interface CaptureAnimState {
  sq: string;
  piece: ChessPieceData;
  nonce: number;
}

export function ChessBoard({
  themeId,
  orientation,
  coordinateMode,
  pieces,
  selectedSquare,
  markedSquares,
  arrows,
  showCenterGuide,
  showLineGuides,
  soundEnabled = true,
  allowedMoveColors = ['white', 'black'],
  playerColor = 'white',
  lastMove = null,
  cooldownRemainingSec = 0,
  sniperCooldowns = {},
  sniperShotFx = null,
  hypnotistCooldowns = {},
  hypnotizedPieces = {},
  hypnotistCastFx = null,
  nowMs = 0,
  summonHighlight = null,
  externalInvalidFlashSq = null,
  gameOver = false,
  mobileMode = false,
  compactViewport = false,
  scrollTarget,
  onVisibleRangeChange,
  onSelectSquare,
  onMovePiece,
  onSniperShoot,
  onHypnotize,
  onSummonSquareClick,
  onRegisterCoordFinder,
  onClearAnnotations,
  onToggleMarkSquare,
  onToggleArrow,
  onHoverSquare,
}: ChessBoardProps) {
  const theme = BOARD_THEMES[themeId] ?? BOARD_THEMES.walnut;
  const displayFiles = useMemo(() => getDisplayFiles(orientation), [orientation]);
  const displayRanks = useMemo(() => getDisplayRanks(orientation), [orientation]);
  const showOuter = coordinateMode === 'outer';
  const showInner = coordinateMode === 'inner';

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);
  const pieceElRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragStateRef = useRef<{ active: boolean; startY: number; startScrollTop: number }>({
    active: false,
    startY: 0,
    startScrollTop: 0,
  });
  const pieceDragRef = useRef<PieceDragSession | null>(null);
  const arrowDragRef = useRef<{
    from: string;
    to: string;
    lastX: number;
    lastY: number;
  } | null>(null);
  const autoScrollRafRef = useRef<number | null>(null);
  const invalidFlashTimerRef = useRef<number | null>(null);
  const snapAnimRef = useRef<Animation | null>(null);
  const slideWaapiRef = useRef<Animation | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const justSelectedOnDownRef = useRef<string | null>(null);
  const justDraggedMoveRef = useRef<{ from: string; to: string } | null>(null);
  const prevBoardSnapRef = useRef<{
    pieces: BoardPiecesMap;
    lastMove: { from: string; to: string } | null;
  }>({ pieces, lastMove });
  const animNonceRef = useRef<number>(1);
  const [isDragging, setIsDragging] = useState(false);
  const [previewArrow, setPreviewArrow] = useState<BoardArrow | null>(null);
  const [dragVisual, setDragVisual] = useState<DragVisualState | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [invalidFlashSq, setInvalidFlashSq] = useState<string | null>(null);
  const [settleAnim, setSettleAnim] = useState<{ sq: string; nonce: number } | null>(null);
  const [slideAnim, setSlideAnim] = useState<SlideAnimState | null>(null);
  const [summonAnim, setSummonAnim] = useState<{ sq: string; nonce: number } | null>(null);
  const [captureAnim, setCaptureAnim] = useState<CaptureAnimState | null>(null);
  const [originFadeAnim, setOriginFadeAnim] = useState<{ sq: string; nonce: number } | null>(null);
  const lastRangeRef = useRef<VisibleRankRange | null>(null);

  const onVisibleRangeChangeRef = useRef(onVisibleRangeChange);
  const displayFilesRef = useRef(displayFiles);
  const displayRanksRef = useRef(displayRanks);
  const onToggleMarkSquareRef = useRef(onToggleMarkSquare);
  const onToggleArrowRef = useRef(onToggleArrow);
  const onMovePieceRef = useRef(onMovePiece);
  const soundEnabledRef = useRef(soundEnabled);

  const whiteInCheck = useMemo(() => isMainKingInCheck(pieces, 'white'), [pieces]);
  const blackInCheck = useMemo(() => isMainKingInCheck(pieces, 'black'), [pieces]);
  const whiteKingSq = useMemo(() => findMainKingSquare(pieces, 'white'), [pieces]);
  const blackKingSq = useMemo(() => findMainKingSquare(pieces, 'black'), [pieces]);

  const isColorInCheck = useCallback(
    (color: PieceColor) => (color === 'white' ? whiteInCheck : blackInCheck),
    [whiteInCheck, blackInCheck]
  );

  const canBypassCooldown = useCallback(
    (piece: ChessPieceData) => piece.type === 'king' && isColorInCheck(piece.color),
    [isColorInCheck]
  );

  const legalTargets = useMemo(() => {
    if (gameOver) return [];
    if (!selectedSquare) return [];
    const piece = pieces[selectedSquare];
    if (!piece || !allowedMoveColors.includes(piece.color)) return [];
    if (cooldownRemainingSec > 0 && !canBypassCooldown(piece)) return [];
    return getMainBoardLegalMoves(pieces, selectedSquare);
  }, [pieces, selectedSquare, gameOver, cooldownRemainingSec, allowedMoveColors, canBypassCooldown]);

  const sniperShotTargets = useMemo(() => {
    if (gameOver || !selectedSquare || !onSniperShoot) return [];
    const piece = pieces[selectedSquare];
    if (!piece || piece.type !== 'sniper' || !allowedMoveColors.includes(piece.color)) return [];
    const readyAt = sniperCooldowns[selectedSquare] ?? 0;
    const effectiveNow = nowMs > 0 ? nowMs : Date.now();
    if (effectiveNow < readyAt) return [];
    return getSniperShotTargets(pieces, selectedSquare);
  }, [pieces, selectedSquare, gameOver, allowedMoveColors, sniperCooldowns, nowMs, onSniperShoot]);

  const hypnotistTargets = useMemo(() => {
    if (gameOver || !selectedSquare || !onHypnotize) return [];
    const piece = pieces[selectedSquare];
    if (!piece || piece.type !== 'hypnotist' || !allowedMoveColors.includes(piece.color)) return [];
    const readyAt = hypnotistCooldowns[selectedSquare] ?? 0;
    const effectiveNow = nowMs > 0 ? nowMs : Date.now();
    if (effectiveNow < readyAt) return [];
    return getHypnotistTargets(pieces, selectedSquare, hypnotizedPieces);
  }, [
    pieces,
    selectedSquare,
    gameOver,
    allowedMoveColors,
    hypnotistCooldowns,
    hypnotizedPieces,
    nowMs,
    onHypnotize,
  ]);

  useEffect(() => {
    onVisibleRangeChangeRef.current = onVisibleRangeChange;
  }, [onVisibleRangeChange]);

  useEffect(() => {
    displayFilesRef.current = displayFiles;
    displayRanksRef.current = displayRanks;
  }, [displayFiles, displayRanks]);

  useEffect(() => {
    onToggleMarkSquareRef.current = onToggleMarkSquare;
    onToggleArrowRef.current = onToggleArrow;
    onMovePieceRef.current = onMovePiece;
    soundEnabledRef.current = soundEnabled;
  }, [onToggleMarkSquare, onToggleArrow, onMovePiece, soundEnabled]);

  const computeAndEmitVisibleRange = useCallback(() => {
    const el = scrollRef.current;
    const cb = onVisibleRangeChangeRef.current;
    if (!el || !cb) return;
    const totalScrollableHeight = el.scrollHeight;
    const viewportHeight = el.clientHeight;
    if (totalScrollableHeight <= 0 || viewportHeight <= 0) return;

    const ranks = displayRanksRef.current;
    const rowHeight = totalScrollableHeight / BOARD_RANKS;
    const topIdx = Math.max(0, Math.min(BOARD_RANKS - 1, Math.round(el.scrollTop / rowHeight)));
    const visibleCount = Math.max(1, Math.round(viewportHeight / rowHeight));
    const bottomIdx = Math.min(BOARD_RANKS - 1, topIdx + visibleCount - 1);

    const firstRank = ranks[topIdx] ?? 1;
    const lastRank = ranks[bottomIdx] ?? BOARD_RANKS;
    const nextLow = Math.min(firstRank, lastRank);
    const nextHigh = Math.max(firstRank, lastRank);

    const prev = lastRangeRef.current;
    if (prev && prev.low === nextLow && prev.high === nextHigh) return;
    lastRangeRef.current = { low: nextLow, high: nextHigh };
    cb({ low: nextLow, high: nextHigh });
  }, []);

  const scrollTargetRef = useRef<ScrollTarget | null | undefined>(scrollTarget);
  const prevOrientationRef = useRef<Orientation>(orientation);
  useEffect(() => {
    scrollTargetRef.current = scrollTarget;
  }, [scrollTarget]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (scrollTargetRef.current) {
      lastRangeRef.current = null;
      return;
    }
    lastRangeRef.current = null;
    const raf = requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight - el.clientHeight;
      computeAndEmitVisibleRange();
    });
    return () => cancelAnimationFrame(raf);
  }, [orientation, coordinateMode, mobileMode, compactViewport, computeAndEmitVisibleRange]);

  const scrollAnimRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollAnimRafRef.current !== null) {
        cancelAnimationFrame(scrollAnimRafRef.current);
        scrollAnimRafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!scrollTarget) return;
    const el = scrollRef.current;
    if (!el) return;
    if (scrollAnimRafRef.current !== null) {
      cancelAnimationFrame(scrollAnimRafRef.current);
      scrollAnimRafRef.current = null;
    }

    const flipped = prevOrientationRef.current !== orientation;
    prevOrientationRef.current = orientation;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    let desiredTop = maxScroll;

    if (typeof scrollTarget.rank === 'number' && el.scrollHeight > 0) {
      const clampedRank = Math.max(1, Math.min(BOARD_RANKS, scrollTarget.rank));
      const rowIdx = orientation === 'white' ? BOARD_RANKS - clampedRank : clampedRank - 1;
      const rowHeight = el.scrollHeight / BOARD_RANKS;
      desiredTop = Math.max(
        0,
        Math.min(maxScroll, (rowIdx + 0.5) * rowHeight - el.clientHeight / 2)
      );
    } else if (scrollTarget.zone === 'low') {
      desiredTop = orientation === 'white' ? maxScroll : 0;
    } else if (scrollTarget.zone === 'mid') {
      desiredTop = maxScroll * 0.5;
    } else if (scrollTarget.zone === 'high') {
      desiredTop = orientation === 'white' ? 0 : maxScroll;
    }

    if (flipped) {
      const raf = requestAnimationFrame(() => {
        el.scrollTop = desiredTop;
        computeAndEmitVisibleRange();
      });
      return () => cancelAnimationFrame(raf);
    }

    // Smooth human-like drag/scroll animation for exact rank targets (used by the lobby simulation)
    if (typeof scrollTarget.rank === 'number') {
      const startTop = el.scrollTop;
      const delta = desiredTop - startTop;
      if (Math.abs(delta) < 1) return;
      const duration = Math.min(920, Math.max(360, Math.abs(delta) * 1.15));
      const startTime = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        // Ease-in-out cubic for natural hand drag acceleration and deceleration
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        el.scrollTop = startTop + delta * eased;
        computeAndEmitVisibleRange();
        if (t < 1) {
          scrollAnimRafRef.current = requestAnimationFrame(step);
        } else {
          scrollAnimRafRef.current = null;
        }
      };

      scrollAnimRafRef.current = requestAnimationFrame(step);
      return () => {
        if (scrollAnimRafRef.current !== null) {
          cancelAnimationFrame(scrollAnimRafRef.current);
          scrollAnimRafRef.current = null;
        }
      };
    }

    el.scrollTo({ top: desiredTop, behavior: 'smooth' });
  }, [scrollTarget, orientation, computeAndEmitVisibleRange]);

  const getCoordAtClientPoint = useCallback((clientX: number, clientY: number): string | null => {
    const grid = gridRef.current;
    if (!grid) return null;
    const rect = grid.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const col = Math.max(0, Math.min(7, Math.floor(((clientX - rect.left) / rect.width) * 8)));
    const row = Math.max(
      0,
      Math.min(BOARD_RANKS - 1, Math.floor(((clientY - rect.top) / rect.height) * BOARD_RANKS))
    );
    const file = displayFilesRef.current[col];
    const rank = displayRanksRef.current[row];
    return file && rank ? `${file}${rank}` : null;
  }, []);

  const getStrictCoordAtPoint = useCallback((clientX: number, clientY: number): string | null => {
    const grid = gridRef.current;
    const scroller = scrollRef.current;
    if (!grid) return null;
    // Also reject points outside the visible scroll viewport
    if (scroller) {
      const sr = scroller.getBoundingClientRect();
      if (clientX < sr.left || clientX > sr.right || clientY < sr.top || clientY > sr.bottom) {
        return null;
      }
    }
    const rect = grid.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom ||
      rect.width <= 0 ||
      rect.height <= 0
    ) {
      return null;
    }
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * BOARD_RANKS);
    if (col < 0 || col > 7 || row < 0 || row >= BOARD_RANKS) return null;
    const file = displayFilesRef.current[col];
    const rank = displayRanksRef.current[row];
    return file && rank ? `${file}${rank}` : null;
  }, []);

  useEffect(() => {
    onRegisterCoordFinder?.(getStrictCoordAtPoint);
  }, [getStrictCoordAtPoint, onRegisterCoordFinder]);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  }, []);

  const startAutoScrollLoop = useCallback(() => {
    if (autoScrollRafRef.current !== null) return;
    const step = () => {
      const drag = arrowDragRef.current;
      const scroller = scrollRef.current;
      if (!drag || !scroller) {
        autoScrollRafRef.current = null;
        return;
      }
      const rect = scroller.getBoundingClientRect();
      const edge = 48;
      let delta = 0;
      if (drag.lastY < rect.top + edge) {
        delta = -Math.min(14, Math.max(3, (rect.top + edge - drag.lastY) * 0.24));
      } else if (drag.lastY > rect.bottom - edge) {
        delta = Math.min(14, Math.max(3, (drag.lastY - (rect.bottom - edge)) * 0.24));
      }
      if (delta !== 0) {
        scroller.scrollTop += delta;
        const coord = getCoordAtClientPoint(drag.lastX, drag.lastY);
        if (coord && coord !== drag.to) {
          drag.to = coord;
          setPreviewArrow(drag.from !== coord ? { from: drag.from, to: coord } : null);
        }
      }
      autoScrollRafRef.current = requestAnimationFrame(step);
    };
    autoScrollRafRef.current = requestAnimationFrame(step);
  }, [getCoordAtClientPoint]);

  const getSquareCenter = useCallback((coord: string): { x: number; y: number; cellSize: number } | null => {
    const grid = gridRef.current;
    if (!grid) return null;
    const rect = grid.getBoundingClientRect();
    const col = displayFilesRef.current.indexOf(coord[0]);
    const row = displayRanksRef.current.indexOf(Number(coord.slice(1)));
    if (col < 0 || row < 0) return null;
    const cellSize = rect.width / 8;
    return {
      x: rect.left + (col + 0.5) * cellSize,
      y: rect.top + (row + 0.5) * cellSize,
      cellSize,
    };
  }, []);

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

  useLayoutEffect(() => {
    const el = floatingRef.current;
    if (!el || !dragVisual) return;
    el.style.width = `${dragVisual.size}px`;
    el.style.height = `${dragVisual.size}px`;
    el.style.transform = `translate3d(${dragVisual.initX - dragVisual.size / 2}px, ${
      dragVisual.initY - dragVisual.size / 2
    }px, 0) scale(1.12)`;
  }, [dragVisual]);

  // Automatically animate all main-board moves (player click, Bot moves, online moves, captures & summons)
  useLayoutEffect(() => {
    const prev = prevBoardSnapRef.current;
    prevBoardSnapRef.current = { pieces, lastMove };

    if (pieces === prev.pieces && lastMove === prev.lastMove) return;

    // Diff board directly so batched Bot summon+move or updates without lastMove still animate cleanly!
    const vacated: string[] = [];
    const arrived: string[] = [];
    const allKeys = new Set([...Object.keys(prev.pieces), ...Object.keys(pieces)]);
    for (const sq of allKeys) {
      const bp = prev.pieces[sq];
      const ap = pieces[sq];
      if (bp && !ap) {
        vacated.push(sq);
      } else if (ap && (!bp || bp.color !== ap.color || bp.type !== ap.type)) {
        arrived.push(sq);
      }
    }

    if (vacated.length === 0 && arrived.length === 0) {
      if (!lastMove) {
        setSlideAnim(null);
        setSummonAnim(null);
        setCaptureAnim(null);
        setOriginFadeAnim(null);
      }
      return;
    }

    let moveFrom: string | null = null;
    let moveTo: string | null = null;
    let summonSq: string | null = null;

    if (
      lastMove &&
      lastMove.from !== lastMove.to &&
      prev.pieces[lastMove.from] &&
      pieces[lastMove.to] &&
      !pieces[lastMove.from]
    ) {
      moveFrom = lastMove.from;
      moveTo = lastMove.to;
    } else if (lastMove && lastMove.from === lastMove.to && !prev.pieces[lastMove.to] && pieces[lastMove.to]) {
      summonSq = lastMove.to;
    } else if (
      vacated.length === 1 &&
      arrived.length === 1 &&
      prev.pieces[vacated[0]]?.color === pieces[arrived[0]]?.color
    ) {
      moveFrom = vacated[0];
      moveTo = arrived[0];
    } else if (vacated.length === 0 && arrived.length >= 1) {
      const added = arrived.find((sq) => !prev.pieces[sq] && pieces[sq]);
      if (added) summonSq = added;
    }

    const nonce = animNonceRef.current++;

    if (summonSq && !moveFrom) {
      setSlideAnim(null);
      setSettleAnim(null);
      setCaptureAnim(null);
      setOriginFadeAnim(null);
      setSummonAnim({ sq: summonSq, nonce });
      return;
    }

    if (!moveFrom || !moveTo) {
      // Board reset or multi-piece jump
      if (Object.keys(pieces).length <= 2) {
        setSlideAnim(null);
        setSummonAnim(null);
        setCaptureAnim(null);
        setOriginFadeAnim(null);
      }
      return;
    }

    const movedPiece = pieces[moveTo];
    const origPiece = prev.pieces[moveFrom];
    if (!movedPiece || !origPiece) return;

    const capturedPiece = prev.pieces[moveTo];
    setOriginFadeAnim({ sq: moveFrom, nonce });
    if (capturedPiece && capturedPiece.color !== movedPiece.color) {
      setCaptureAnim({ sq: moveTo, piece: capturedPiece, nonce });
    } else {
      setCaptureAnim(null);
    }

    // If Bot also summoned a piece in the exact same tick, trigger summon ring/pop too
    const extraSummon = arrived.find((sq) => sq !== moveTo && !prev.pieces[sq] && pieces[sq]);
    setSummonAnim(extraSummon ? { sq: extraSummon, nonce } : null);

    const dragged = justDraggedMoveRef.current;
    if (dragged && dragged.from === moveFrom && dragged.to === moveTo) {
      justDraggedMoveRef.current = null;
      return;
    }
    justDraggedMoveRef.current = null;

    setSettleAnim(null);
    setSlideAnim({
      from: moveFrom,
      to: moveTo,
      isKnight: movedPiece.type === 'knight' || origPiece.type === 'knight',
      nonce,
    });
  }, [pieces, lastMove]);

  useEffect(() => {
    if (!captureAnim) return;
    const timer = window.setTimeout(() => setCaptureAnim(null), 320);
    return () => window.clearTimeout(timer);
  }, [captureAnim]);

  useEffect(() => {
    if (!summonAnim) return;
    const timer = window.setTimeout(() => setSummonAnim(null), 400);
    return () => window.clearTimeout(timer);
  }, [summonAnim]);

  useEffect(() => {
    if (!originFadeAnim) return;
    const timer = window.setTimeout(() => setOriginFadeAnim(null), 360);
    return () => window.clearTimeout(timer);
  }, [originFadeAnim]);

  useLayoutEffect(() => {
    if (!slideAnim) return;
    const el = pieceElRefs.current[slideAnim.to];
    const grid = gridRef.current;
    if (!el || !grid) return;

    const fromCol = displayFiles.indexOf(slideAnim.from[0]);
    const fromRow = displayRanks.indexOf(Number(slideAnim.from.slice(1)));
    const toCol = displayFiles.indexOf(slideAnim.to[0]);
    const toRow = displayRanks.indexOf(Number(slideAnim.to.slice(1)));
    if (fromCol < 0 || fromRow < 0 || toCol < 0 || toRow < 0) return;

    const cellSize = grid.getBoundingClientRect().width / 8;
    const dx = (fromCol - toCol) * cellSize;
    const dy = (fromRow - toRow) * cellSize;
    const sqDist = Math.hypot(fromCol - toCol, fromRow - toRow);
    const duration = slideAnim.isKnight
      ? 265
      : Math.round(Math.min(285, Math.max(175, 150 + sqDist * 20)));

    slideWaapiRef.current?.cancel();
    const keyframes = slideAnim.isKnight
      ? [
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.06)` },
          {
            transform: `translate3d(${dx * 0.45}px, ${dy * 0.45 - cellSize * 0.34}px, 0) scale(1.22)`,
            offset: 0.46,
          },
          { transform: 'translate3d(0, 0, 0) scale(1)' },
        ]
      : [
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.08)` },
          {
            transform: `translate3d(${dx * 0.42}px, ${dy * 0.42 - cellSize * 0.08}px, 0) scale(1.12)`,
            offset: 0.42,
          },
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
  }, [slideAnim, displayFiles, displayRanks]);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (dragStateRef.current.active) {
        const el = scrollRef.current;
        if (el) {
          e.preventDefault();
          const deltaY = e.clientY - dragStateRef.current.startY;
          el.scrollTop = dragStateRef.current.startScrollTop - deltaY;
        }
      }
      if (arrowDragRef.current) {
        arrowDragRef.current.lastX = e.clientX;
        arrowDragRef.current.lastY = e.clientY;
        const coord = getCoordAtClientPoint(e.clientX, e.clientY);
        if (coord && coord !== arrowDragRef.current.to) {
          arrowDragRef.current.to = coord;
          setPreviewArrow(
            arrowDragRef.current.from !== coord
              ? { from: arrowDragRef.current.from, to: coord }
              : null
          );
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = pieceDragRef.current;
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

      const hovered = getStrictCoordAtPoint(e.clientX, e.clientY);
      setDropTarget((prev) => (prev === hovered ? prev : hovered));
    };

    const onPointerEnd = (e: PointerEvent) => {
      const drag = pieceDragRef.current;
      if (!drag || drag.snappingBack) return;

      document.body.classList.remove('puzzle-dragging-cursor');

      if (!drag.lifted) {
        pieceDragRef.current = null;
        return;
      }

      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      const releaseX = e.type === 'pointercancel' ? drag.lastX : e.clientX;
      const releaseY = e.type === 'pointercancel' ? drag.lastY : e.clientY;
      const targetSq = e.type === 'pointercancel' ? null : getStrictCoordAtPoint(releaseX, releaseY);

      if (targetSq && drag.targets.includes(targetSq)) {
        pieceDragRef.current = null;
        setDragVisual(null);
        setDropTarget(null);
        const nonce = animNonceRef.current++;
        justDraggedMoveRef.current = { from: drag.from, to: targetSq };
        window.setTimeout(() => {
          const cur = justDraggedMoveRef.current;
          if (cur && cur.from === drag.from && cur.to === targetSq) {
            justDraggedMoveRef.current = null;
          }
        }, 80);
        setSlideAnim(null);
        setSettleAnim({ sq: targetSq, nonce });
        onMovePieceRef.current?.(drag.from, targetSq);
        return;
      }

      if (targetSq && targetSq !== drag.from) {
        triggerInvalidDropFlash(targetSq);
        if (soundEnabledRef.current) playWoodTap('error');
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
          pieceDragRef.current = null;
          setDragVisual(null);
        };
        anim.onfinish = finish;
        anim.oncancel = finish;
      } else {
        pieceDragRef.current = null;
        setDragVisual(null);
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (dragStateRef.current.active && e.button === 1) {
        dragStateRef.current.active = false;
        setIsDragging(false);
      }
      if (arrowDragRef.current && e.button === 2) {
        const drag = arrowDragRef.current;
        arrowDragRef.current = null;
        stopAutoScroll();
        setPreviewArrow(null);
        const endCoord = getCoordAtClientPoint(e.clientX, e.clientY) ?? drag.to;
        if (endCoord === drag.from) {
          onToggleMarkSquareRef.current(drag.from);
        } else {
          onToggleArrowRef.current(drag.from, endCoord);
        }
      }
    };

    const onBlur = () => {
      if (dragStateRef.current.active) {
        dragStateRef.current.active = false;
        setIsDragging(false);
      }
      if (arrowDragRef.current) {
        arrowDragRef.current = null;
        stopAutoScroll();
        setPreviewArrow(null);
      }
      if (pieceDragRef.current) {
        snapAnimRef.current?.cancel();
        snapAnimRef.current = null;
        pieceDragRef.current = null;
        setDragVisual(null);
        setDropTarget(null);
        document.body.classList.remove('puzzle-dragging-cursor');
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
    window.addEventListener('blur', onBlur);
    return () => {
      stopAutoScroll();
      if (invalidFlashTimerRef.current !== null) {
        window.clearTimeout(invalidFlashTimerRef.current);
      }
      snapAnimRef.current?.cancel();
      document.body.classList.remove('puzzle-dragging-cursor');
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      window.removeEventListener('blur', onBlur);
    };
  }, [getCoordAtClientPoint, getSquareCenter, getStrictCoordAtPoint, stopAutoScroll, triggerInvalidDropFlash]);

  const handlePiecePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, coord: string) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.shiftKey) return;
      if (summonHighlight) return;

      const piece = pieces[coord];
      if (!piece) return;

      onClearAnnotations?.();

      if (gameOver || !allowedMoveColors.includes(piece.color)) return;
      if (isColorInCheck(piece.color) && piece.type !== 'king') {
        triggerInvalidDropFlash(coord);
        if (soundEnabled) playWoodTap('error');
        const kingSq = piece.color === 'white' ? whiteKingSq : blackKingSq;
        if (kingSq) onSelectSquare(kingSq);
        return;
      }
      if (cooldownRemainingSec > 0 && !canBypassCooldown(piece)) {
        if (soundEnabled) playWoodTap('error');
        return;
      }

      if (pieceDragRef.current?.snappingBack) {
        snapAnimRef.current?.cancel();
        snapAnimRef.current = null;
        pieceDragRef.current = null;
        setDragVisual(null);
        setDropTarget(null);
      }

      const grid = gridRef.current;
      const cellSize = grid ? grid.getBoundingClientRect().width / 8 : 56;
      const targets = getMainBoardLegalMoves(pieces, coord);

      pieceDragRef.current = {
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
        onSelectSquare(coord);
      } else {
        justSelectedOnDownRef.current = null;
      }
    },
    [
      allowedMoveColors,
      blackKingSq,
      canBypassCooldown,
      cooldownRemainingSec,
      gameOver,
      isColorInCheck,
      onClearAnnotations,
      onSelectSquare,
      pieces,
      selectedSquare,
      soundEnabled,
      summonHighlight,
      triggerInvalidDropFlash,
      whiteKingSq,
    ]
  );

  const handleSquareClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, coord: string) => {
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

      if (e.shiftKey) {
        onToggleMarkSquare(coord);
        return;
      }

      // Click-to-summon fallback
      if (summonHighlight && onSummonSquareClick) {
        if (canSummonAt(pieces, coord, playerColor, summonHighlight.type)) {
          onSummonSquareClick(coord);
        } else {
          triggerInvalidDropFlash(coord);
          if (soundEnabled) playWoodTap('error');
        }
        return;
      }

      // Click-to-shoot for selected Sniper (stationary ranged attack!)
      const selPiece = selectedSquare ? pieces[selectedSquare] : null;
      if (
        !gameOver &&
        selectedSquare &&
        selPiece &&
        selPiece.type === 'sniper' &&
        allowedMoveColors.includes(selPiece.color) &&
        onSniperShoot &&
        sniperShotTargets.includes(coord)
      ) {
        onSniperShoot(selectedSquare, coord);
        return;
      }

      // Click-to-hypnotize for selected Hypnotist
      if (
        !gameOver &&
        selectedSquare &&
        selPiece &&
        selPiece.type === 'hypnotist' &&
        allowedMoveColors.includes(selPiece.color) &&
        onHypnotize &&
        hypnotistTargets.includes(coord)
      ) {
        onHypnotize(selectedSquare, coord);
        return;
      }

      // Click-to-move when an allowed piece is selected and destination is legal
      if (
        !gameOver &&
        selectedSquare &&
        selPiece &&
        allowedMoveColors.includes(selPiece.color) &&
        (cooldownRemainingSec <= 0 || canBypassCooldown(selPiece)) &&
        legalTargets.includes(coord)
      ) {
        onMovePiece?.(selectedSquare, coord);
        return;
      }

      onSelectSquare(coord);
    },
    [
      allowedMoveColors,
      canBypassCooldown,
      cooldownRemainingSec,
      gameOver,
      hypnotistTargets,
      legalTargets,
      onHypnotize,
      onMovePiece,
      onSelectSquare,
      onSniperShoot,
      onSummonSquareClick,
      onToggleMarkSquare,
      pieces,
      playerColor,
      selectedSquare,
      sniperShotTargets,
      soundEnabled,
      summonHighlight,
      triggerInvalidDropFlash,
    ]
  );

  const handleStartRightDrag = useCallback(
    (coord: string, clientX: number, clientY: number) => {
      arrowDragRef.current = { from: coord, to: coord, lastX: clientX, lastY: clientY };
      setPreviewArrow(null);
      startAutoScrollLoop();
    },
    [startAutoScrollLoop]
  );

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 1) {
      e.preventDefault();
      const el = scrollRef.current;
      if (!el) return;
      dragStateRef.current = {
        active: true,
        startY: e.clientY,
        startScrollTop: el.scrollTop,
      };
      setIsDragging(true);
    }
  };

  const handleAuxClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 1) {
      e.preventDefault();
    }
  };

  const effectiveInvalidFlash = externalInvalidFlashSq ?? invalidFlashSq;
  const checkedKingSq = whiteInCheck ? whiteKingSq : blackInCheck ? blackKingSq : null;
  const isMateFrame = gameOver && (whiteInCheck || blackInCheck);

  const mobileViewportClass =
    mobileMode && compactViewport ? 'h-[35dvh] min-h-[210px] max-h-[300px]' : null;

  return (
    <div
      data-board-theme={themeId}
      className={`board-frame w-full rounded-lg border transition-colors duration-200 select-none ${theme.frameClass} ${
        themeId === 'genius_master'
          ? 'p-1'
          : mobileMode
            ? 'p-[2px]'
            : showOuter
              ? 'p-[2px] sm:p-[3px]'
              : 'p-[3px] sm:p-1'
      } ${isMateFrame ? 'animate-mate-glow' : ''}`}
      onMouseLeave={() => onHoverSquare(null)}
    >
      {showOuter ? (
        <div className="w-full [container-type:inline-size]">
          <div
            className="grid grid-cols-8 pl-[14px] sm:pl-[16px] pr-[4px] pb-[2px] text-center font-mono text-[9px] sm:text-[10px] font-medium board-coord-outer"
            aria-hidden="true"
          >
            {displayFiles.map((file) => (
              <span key={`top-${file}`} className="leading-none">
                {file}
              </span>
            ))}
          </div>

          <div
            ref={scrollRef}
            onScroll={computeAndEmitVisibleRange}
            onMouseDown={handleMouseDown}
            onAuxClick={handleAuxClick}
            className={`w-full overflow-y-auto overflow-x-hidden board-scroll ${
              mobileViewportClass ?? 'h-[calc(100cqw-18px)] sm:h-[calc(100cqw-20px)]'
            } ${
              isDragging ? 'board-scroll-dragging' : ''
            }`}
          >
            <div className="grid grid-cols-[14px_minmax(0,1fr)] sm:grid-cols-[16px_minmax(0,1fr)] items-stretch w-full">
              <div
                className="grid grid-rows-[repeat(20,minmax(0,1fr))] h-full items-center text-center font-mono text-[9px] sm:text-[10px] font-medium tabular-nums board-coord-outer"
                aria-hidden="true"
              >
                {displayRanks.map((rank) => (
                  <span key={`left-${rank}`} className="leading-none">
                    {rank}
                  </span>
                ))}
              </div>

              <BoardGrid
                gridRef={gridRef}
                pieceElRefs={pieceElRefs}
                displayFiles={displayFiles}
                displayRanks={displayRanks}
                orientation={orientation}
                surfaceClass={theme.surfaceClass}
                showInnerCoords={false}
                pieces={pieces}
                selectedSquare={selectedSquare}
                legalTargets={legalTargets}
                sniperShotTargets={sniperShotTargets}
                sniperCooldowns={sniperCooldowns}
                sniperShotFx={sniperShotFx}
                hypnotistTargets={hypnotistTargets}
                hypnotistCooldowns={hypnotistCooldowns}
                hypnotizedPieces={hypnotizedPieces}
                hypnotistCastFx={hypnotistCastFx}
                nowMs={nowMs}
                allowedMoveColors={allowedMoveColors}
                playerColor={playerColor}
                lastMove={lastMove}
                checkedKingSq={checkedKingSq}
                markedSquares={markedSquares}
                arrows={arrows}
                previewArrow={previewArrow}
                dragFrom={dragVisual?.from ?? null}
                dropTarget={dropTarget}
                summonHighlight={summonHighlight}
                invalidFlashSq={effectiveInvalidFlash}
                settleAnim={settleAnim}
                slideAnimSq={slideAnim?.to ?? null}
                summonAnim={summonAnim}
                captureAnim={captureAnim}
                originFadeAnim={originFadeAnim}
                showCenterGuide={showCenterGuide}
                showLineGuides={showLineGuides}
                cooldownActive={cooldownRemainingSec > 0}
                mobileMode={mobileMode}
                onSquareClick={handleSquareClick}
                onPiecePointerDown={handlePiecePointerDown}
                onStartRightDrag={handleStartRightDrag}
                onHoverSquare={onHoverSquare}
              />
            </div>
          </div>

          <div
            className="grid grid-cols-8 pl-[14px] sm:pl-[16px] pr-[4px] pt-[2px] text-center font-mono text-[9px] sm:text-[10px] font-medium board-coord-outer"
            aria-hidden="true"
          >
            {displayFiles.map((file) => (
              <span key={`bottom-${file}`} className="leading-none">
                {file}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div
          ref={scrollRef}
          onScroll={computeAndEmitVisibleRange}
          onMouseDown={handleMouseDown}
          onAuxClick={handleAuxClick}
          className={`w-full overflow-y-auto overflow-x-hidden board-scroll rounded-[3px] ${
            mobileViewportClass ?? 'aspect-square'
          } ${
            isDragging ? 'board-scroll-dragging' : ''
          }`}
        >
          <BoardGrid
            gridRef={gridRef}
            pieceElRefs={pieceElRefs}
            displayFiles={displayFiles}
            displayRanks={displayRanks}
            orientation={orientation}
            surfaceClass={theme.surfaceClass}
            showInnerCoords={showInner}
            pieces={pieces}
            selectedSquare={selectedSquare}
            legalTargets={legalTargets}
            sniperShotTargets={sniperShotTargets}
            sniperCooldowns={sniperCooldowns}
            sniperShotFx={sniperShotFx}
            hypnotistTargets={hypnotistTargets}
            hypnotistCooldowns={hypnotistCooldowns}
            hypnotizedPieces={hypnotizedPieces}
            hypnotistCastFx={hypnotistCastFx}
            nowMs={nowMs}
            allowedMoveColors={allowedMoveColors}
            playerColor={playerColor}
            lastMove={lastMove}
            checkedKingSq={checkedKingSq}
            markedSquares={markedSquares}
            arrows={arrows}
            previewArrow={previewArrow}
            dragFrom={dragVisual?.from ?? null}
            dropTarget={dropTarget}
            summonHighlight={summonHighlight}
            invalidFlashSq={effectiveInvalidFlash}
            settleAnim={settleAnim}
            slideAnimSq={slideAnim?.to ?? null}
            summonAnim={summonAnim}
            captureAnim={captureAnim}
            originFadeAnim={originFadeAnim}
            showCenterGuide={showCenterGuide}
            showLineGuides={showLineGuides}
            cooldownActive={cooldownRemainingSec > 0}
            mobileMode={mobileMode}
            onSquareClick={handleSquareClick}
            onPiecePointerDown={handlePiecePointerDown}
            onStartRightDrag={handleStartRightDrag}
            onHoverSquare={onHoverSquare}
          />
        </div>
      )}

      {dragVisual && (
        <div
          ref={floatingRef}
          aria-hidden="true"
          className="puzzle-drag-floating"
        >
          <ChessPiece type={dragVisual.piece.type} color={dragVisual.piece.color} />
        </div>
      )}
    </div>
  );
}

interface BoardGridProps {
  gridRef: React.RefObject<HTMLDivElement | null>;
  pieceElRefs: React.RefObject<Record<string, HTMLDivElement | null>>;
  displayFiles: string[];
  displayRanks: number[];
  orientation: Orientation;
  surfaceClass: string;
  showInnerCoords: boolean;
  pieces: BoardPiecesMap;
  selectedSquare: string | null;
  legalTargets: string[];
  sniperShotTargets: string[];
  sniperCooldowns: Record<string, number>;
  sniperShotFx: { from: string; to: string; color: PieceColor; nonce: number } | null;
  hypnotistTargets: string[];
  hypnotistCooldowns: Record<string, number>;
  hypnotizedPieces: Record<
    string,
    { originalColor: PieceColor; controllerColor: PieceColor; expiresAt: number; nextAutoMoveAt: number }
  >;
  hypnotistCastFx: { from: string; to: string; color: PieceColor; nonce: number } | null;
  nowMs: number;
  allowedMoveColors: PieceColor[];
  playerColor: PieceColor;
  lastMove: { from: string; to: string } | null;
  checkedKingSq: string | null;
  markedSquares: Set<string>;
  arrows: BoardArrow[];
  previewArrow: BoardArrow | null;
  dragFrom: string | null;
  dropTarget: string | null;
  summonHighlight: { type: SummonablePieceType; hoverCoord: string | null } | null;
  invalidFlashSq: string | null;
  settleAnim: { sq: string; nonce: number } | null;
  slideAnimSq: string | null;
  summonAnim: { sq: string; nonce: number } | null;
  captureAnim: CaptureAnimState | null;
  originFadeAnim: { sq: string; nonce: number } | null;
  showCenterGuide: boolean;
  showLineGuides: boolean;
  cooldownActive: boolean;
  mobileMode?: boolean;
  onSquareClick: (e: React.MouseEvent<HTMLButtonElement>, coord: string) => void;
  onPiecePointerDown: (e: React.PointerEvent<HTMLButtonElement>, coord: string) => void;
  onStartRightDrag: (coord: string, clientX: number, clientY: number) => void;
  onHoverSquare: (coord: string | null) => void;
}

function BoardGrid({
  gridRef,
  pieceElRefs,
  displayFiles,
  displayRanks,
  orientation,
  surfaceClass,
  showInnerCoords,
  pieces,
  selectedSquare,
  legalTargets,
  sniperShotTargets,
  sniperCooldowns,
  sniperShotFx,
  hypnotistTargets,
  hypnotistCooldowns,
  hypnotizedPieces,
  hypnotistCastFx,
  nowMs,
  allowedMoveColors,
  playerColor,
  lastMove,
  checkedKingSq,
  markedSquares,
  arrows,
  previewArrow,
  dragFrom,
  dropTarget,
  summonHighlight,
  invalidFlashSq,
  settleAnim,
  slideAnimSq,
  summonAnim,
  captureAnim,
  originFadeAnim,
  showCenterGuide,
  showLineGuides,
  cooldownActive,
  mobileMode = false,
  onSquareClick,
  onPiecePointerDown,
  onStartRightDrag,
  onHoverSquare,
}: BoardGridProps) {
  const checkedColor = checkedKingSq ? pieces[checkedKingSq]?.color ?? null : null;

  return (
    <div
      ref={gridRef}
      role="grid"
      aria-label="Bàn cờ vua 8×20"
      onContextMenu={(e) => e.preventDefault()}
      className={`board-inlay relative grid grid-cols-8 grid-rows-[repeat(20,minmax(0,1fr))] aspect-[8/20] w-full overflow-hidden rounded-[3px] border ${
        mobileMode ? 'touch-pan-y' : 'touch-none'
      }`}
    >
      {displayRanks.map((rank) =>
        displayFiles.map((file, colIdx) => {
          const coord = `${file}${rank}`;
          const fileIndex = FILES.indexOf(file as (typeof FILES)[number]);
          const light = isLightSquare(fileIndex, rank);
          const isSelected = selectedSquare === coord;
          const isTarget = legalTargets.includes(coord);
          const isSniperShotTarget = sniperShotTargets.includes(coord);
          const isHypnotistTarget = hypnotistTargets.includes(coord);
          const hypInfo = hypnotizedPieces[coord];
          const isLast = lastMove !== null && (lastMove.from === coord || lastMove.to === coord);
          const isMarked = markedSquares.has(coord);
          const isCenter = CENTER_SQUARES.has(coord);
          const onRay = showLineGuides && isOnLineWith(coord, selectedSquare);
          const piece = pieces[coord];
          const isChecked = checkedKingSq === coord;
          const sideInCheck = piece ? checkedColor === piece.color : false;
          const canMovePiece = Boolean(
            piece &&
              allowedMoveColors.includes(piece.color) &&
              (!sideInCheck || piece.type === 'king') &&
              (!cooldownActive || (piece.type === 'king' && isChecked))
          );
          const isDragOrigin = dragFrom === coord;
          const isDropHover = dragFrom !== null && dropTarget === coord && coord !== dragFrom;
          const isDropValid = isDropHover && isTarget;
          const isDropInvalid = isDropHover && !isTarget;
          const isInvalidFlash = invalidFlashSq === coord;
          const isSettling = settleAnim !== null && settleAnim.sq === coord;
          const isSlidingHere = slideAnimSq === coord;
          const isSummoningHere = summonAnim !== null && summonAnim.sq === coord;
          const isCapturingHere = captureAnim !== null && captureAnim.sq === coord;
          const isOriginFading = originFadeAnim !== null && originFadeAnim.sq === coord;

          // Summon drop zone visual cues (ranks 1-3 for White, 18-20 for Black)
          const isSummonValidSq = Boolean(
            summonHighlight && canSummonAt(pieces, coord, playerColor, summonHighlight.type)
          );
          const isSummonHover = Boolean(summonHighlight && summonHighlight.hoverCoord === coord);
          const isSummonHoverValid = isSummonHover && isSummonValidSq;
          const isSummonHoverInvalid = isSummonHover && !isSummonValidSq;

          const isFirstCol = colIdx === 0;
          const isBottomBaseRank =
            (orientation === 'white' && rank === 1) ||
            (orientation === 'black' && rank === BOARD_RANKS);

          // Boundary lines for summon zones (3|4, 17|18) and king limits (8|9, 12|13)
          const isWhiteLimitLine =
            (orientation === 'white' && rank === 8) ||
            (orientation === 'black' && rank === 9);
          const isBlackLimitLine =
            (orientation === 'white' && rank === 12) ||
            (orientation === 'black' && rank === 13);
          const isWhiteSummonLine =
            (orientation === 'white' && rank === 3) ||
            (orientation === 'black' && rank === 4);
          const isBlackSummonLine =
            (orientation === 'white' && rank === 17) ||
            (orientation === 'black' && rank === 18);

          const pieceLabel = piece
            ? `, ${PIECE_LABELS[piece.type]} ${piece.color === 'white' ? 'trắng' : 'đen'}`
            : '';

          return (
            <button
              key={coord}
              type="button"
              role="gridcell"
              aria-label={`Ô ${coord}, ${light ? 'ô sáng' : 'ô tối'}${pieceLabel}${
                isSelected ? ', đang chọn' : ''
              }${isMarked ? ', đã đánh dấu' : ''}`}
              aria-pressed={isSelected}
              onPointerDown={(e) => onPiecePointerDown(e, coord)}
              onClick={(e) => onSquareClick(e, coord)}
              onMouseDown={(e) => {
                if (e.button === 2) {
                  e.preventDefault();
                  onStartRightDrag(coord, e.clientX, e.clientY);
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
              onMouseEnter={() => onHoverSquare(coord)}
              onFocus={() => onHoverSquare(coord)}
              className={`board-square relative flex items-center justify-center transition-colors duration-150 focus-visible:z-10 ${
                mobileMode ? (canMovePiece ? 'touch-none' : 'touch-pan-y') : ''
              } ${
                isSlidingHere ? 'z-40' : ''
              } ${
                light ? 'board-sq-light' : 'board-sq-dark'
              } ${surfaceClass} ${
                dragFrom || summonHighlight ? 'puzzle-square-hover-off' : ''
              } ${
                canMovePiece
                  ? 'cursor-grab active:cursor-grabbing puzzle-piece-draggable'
                  : isSummonValidSq
                    ? 'cursor-copy'
                    : 'cursor-pointer'
              } ${
                isWhiteLimitLine || isBlackLimitLine
                  ? 'border-t-2 border-[#d4a853]/55'
                  : isWhiteSummonLine || isBlackSummonLine
                    ? 'border-t border-dashed border-[#e8c16d]/40'
                    : ''
              }`}
            >
              {onRay && !summonHighlight && (
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 pointer-events-none ${
                    light ? 'board-ray-light' : 'board-ray-dark'
                  }`}
                />
              )}

              {isLast && (
                <span
                  aria-hidden="true"
                  className="puzzle-last-move absolute inset-0 pointer-events-none"
                />
              )}

              {isSelected && (
                <span
                  aria-hidden="true"
                  className="board-selected-overlay absolute inset-0 pointer-events-none"
                />
              )}

              {isSummonValidSq && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none bg-[#d4a853]/22 border border-[#f2c15a]/45"
                />
              )}

              {(isDropValid || isSummonHoverValid) && (
                <span
                  aria-hidden="true"
                  className="puzzle-drop-valid absolute inset-0 pointer-events-none z-10"
                />
              )}

              {(isDropInvalid || isSummonHoverInvalid || isInvalidFlash) && (
                <span
                  aria-hidden="true"
                  className="puzzle-drop-invalid absolute inset-0 pointer-events-none z-10"
                />
              )}

              {isChecked && (
                <span
                  aria-hidden="true"
                  className="puzzle-check-halo animate-check-pulse absolute inset-0 pointer-events-none"
                />
              )}

              {isOriginFading && (
                <span
                  key={`origin-${originFadeAnim.nonce}`}
                  aria-hidden="true"
                  className="animate-origin-fade absolute inset-[12%] rounded-md pointer-events-none z-10"
                />
              )}

              {isCapturingHere && (
                <>
                  <span
                    key={`cap-ghost-${captureAnim.nonce}`}
                    aria-hidden="true"
                    className="animate-captured-ghost absolute inset-0 flex items-center justify-center pointer-events-none z-[15]"
                  >
                    <ChessPiece type={captureAnim.piece.type} color={captureAnim.piece.color} />
                  </span>
                  <span
                    key={`cap-burst-${captureAnim.nonce}`}
                    aria-hidden="true"
                    className="animate-capture-burst absolute inset-[6%] rounded-full border-[3px] pointer-events-none z-20"
                  />
                </>
              )}

              {isSummoningHere && (
                <span
                  key={`sum-ring-${summonAnim.nonce}`}
                  aria-hidden="true"
                  className="animate-summon-ring absolute inset-[8%] rounded-full border-[3px] pointer-events-none z-20"
                />
              )}

              {piece && (
                <div
                  ref={(node) => {
                    if (pieceElRefs.current) pieceElRefs.current[coord] = node;
                  }}
                  className={`puzzle-piece-layer relative w-full h-full flex items-center justify-center pointer-events-none ${
                    isSlidingHere ? 'z-40 puzzle-piece-sliding' : 'z-10'
                  } ${isDragOrigin ? 'puzzle-piece-ghost' : ''}`}
                >
                  <div
                    key={
                      isSummoningHere
                        ? `summon-${summonAnim.nonce}`
                        : isSettling
                          ? `settle-${settleAnim.nonce}`
                          : 'rest'
                    }
                    className={`w-full h-full flex items-center justify-center ${
                      isSummoningHere
                        ? 'animate-summon-pop'
                        : isSettling
                          ? 'animate-piece-settle'
                          : ''
                    }`}
                  >
                    <ChessPiece
                      type={piece.type}
                      color={piece.color}
                      isAiming={Boolean(sniperShotFx && sniperShotFx.from === coord)}
                    />
                  </div>
                  {piece.type === 'sniper' &&
                    nowMs > 0 &&
                    (sniperCooldowns[coord] ?? 0) > nowMs && (
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-0.5 right-0 px-1 py-0 rounded bg-black/80 text-[8px] sm:text-[9px] font-mono font-bold text-[#fca5a5] leading-tight tabular-nums z-30"
                      >
                        {((sniperCooldowns[coord] - nowMs) / 1000).toFixed(1)}s
                      </span>
                    )}
                  {piece.type === 'hypnotist' &&
                    nowMs > 0 &&
                    (hypnotistCooldowns[coord] ?? 0) > nowMs && (
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-0.5 right-0 px-1 py-0 rounded bg-[#2e1065]/90 text-[8px] sm:text-[9px] font-mono font-bold text-[#e9d5ff] leading-tight tabular-nums z-30"
                      >
                        {((hypnotistCooldowns[coord] - nowMs) / 1000).toFixed(1)}s
                      </span>
                    )}
                  {hypInfo && nowMs > 0 && hypInfo.expiresAt > nowMs && (
                    <>
                      <span
                        aria-hidden="true"
                        className="hypnotized-aura absolute inset-0 rounded-[2px] pointer-events-none z-10"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 left-0 px-1 py-0 rounded bg-[#581c87]/92 text-[8px] sm:text-[9px] font-mono font-bold text-[#f3e8ff] leading-tight tabular-nums z-30"
                      >
                        {Math.ceil((hypInfo.expiresAt - nowMs) / 1000)}s
                      </span>
                    </>
                  )}
                </div>
              )}

              {isSniperShotTarget && piece && (
                <span
                  aria-hidden="true"
                  className="sniper-target-overlay absolute inset-0 pointer-events-none z-20 flex items-center justify-center"
                >
                  <span className="w-[62%] h-[62%] rounded-full border-2 border-[#f87171] border-dashed opacity-95" />
                </span>
              )}

              {isHypnotistTarget && piece && (
                <span
                  aria-hidden="true"
                  className="hypnotist-target-overlay absolute inset-0 pointer-events-none z-20 flex items-center justify-center"
                >
                  <span className="w-[62%] h-[62%] rounded-full border-2 border-[#c084fc] border-dashed opacity-95" />
                </span>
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

              {isMarked && (
                <span
                  aria-hidden="true"
                  className="board-mark-ring absolute w-[82%] h-[82%] rounded-full border-[3px] sm:border-[3.5px] pointer-events-none transition-transform duration-150 z-10"
                />
              )}

              {showCenterGuide && isCenter && !isMarked && !piece && !isTarget && (
                <span
                  aria-hidden="true"
                  className="board-center-dot w-[18%] h-[18%] rounded-full pointer-events-none"
                />
              )}

              {showInnerCoords && isFirstCol && (
                <span
                  aria-hidden="true"
                  className={`absolute top-0.5 left-1 font-mono text-[9px] sm:text-[10px] font-semibold leading-none tabular-nums pointer-events-none ${
                    light ? 'board-coord-on-light' : 'board-coord-on-dark'
                  }`}
                >
                  {rank}
                </span>
              )}

              {showInnerCoords && isBottomBaseRank && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0.5 right-1 font-mono text-[9px] sm:text-[10px] font-semibold leading-none pointer-events-none ${
                    light ? 'board-coord-on-light' : 'board-coord-on-dark'
                  }`}
                >
                  {file}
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
        pieces={pieces}
      />
      {sniperShotFx && (() => {
        const fc = displayFiles.indexOf(sniperShotFx.from[0]);
        const fr = displayRanks.indexOf(Number(sniperShotFx.from.slice(1)));
        const tc = displayFiles.indexOf(sniperShotFx.to[0]);
        const tr = displayRanks.indexOf(Number(sniperShotFx.to.slice(1)));
        if (fc < 0 || fr < 0 || tc < 0 || tr < 0) return null;
        const x1 = ((fc + 0.5) / 8) * 100;
        const y1 = ((fr + 0.5) / BOARD_RANKS) * 100;
        const x2 = ((tc + 0.5) / 8) * 100;
        const y2 = ((tr + 0.5) / BOARD_RANKS) * 100;
        return (
          <svg
            key={`shot-${sniperShotFx.nonce}`}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none z-40"
          >
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#fef08a"
              strokeWidth="1.2"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="animate-sniper-beam"
            />
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#ef4444"
              strokeWidth="0.6"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="animate-sniper-beam"
            />
          </svg>
        );
      })()}
      {hypnotistCastFx && (() => {
        const fc = displayFiles.indexOf(hypnotistCastFx.from[0]);
        const fr = displayRanks.indexOf(Number(hypnotistCastFx.from.slice(1)));
        const tc = displayFiles.indexOf(hypnotistCastFx.to[0]);
        const tr = displayRanks.indexOf(Number(hypnotistCastFx.to.slice(1)));
        if (fc < 0 || fr < 0 || tc < 0 || tr < 0) return null;
        const x1 = ((fc + 0.5) / 8) * 100;
        const y1 = ((fr + 0.5) / BOARD_RANKS) * 100;
        const x2 = ((tc + 0.5) / 8) * 100;
        const y2 = ((tr + 0.5) / BOARD_RANKS) * 100;
        return (
          <svg
            key={`hyp-${hypnotistCastFx.nonce}`}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none z-40"
          >
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#e9d5ff"
              strokeWidth="1.4"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="animate-hypnotist-beam"
            />
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#9333ea"
              strokeWidth="0.7"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="animate-hypnotist-beam"
            />
          </svg>
        );
      })()}
    </div>
  );
}
