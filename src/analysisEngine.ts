import {
  BOARD_FILES,
  BOARD_RANKS,
  BLACK_KING_MIN_RANK,
  FILES,
  PIECE_MATERIAL_VALUES,
  PROMOTION_OPTIONS,
  QUEEN_MAX_RANGE,
  ROOK_MAX_RANGE,
  WHITE_KING_MAX_RANK,
  applyMainBoardMove,
  findMainKingSquare,
  isMainCheckmate,
  isMainKingInCheck,
  isMainPawnPromotionMove,
  isMainSquareAttacked,
  parseSquare,
  type BoardPiecesMap,
  type MainBoardMove,
  type PieceColor,
  type PieceType,
  type PromotionPieceType,
} from './boardConfig';
import { boardSignature } from './botEngine';
import type { ReplayFrame } from './matchHistory';

export type MoveGrade =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export interface MoveGradeMeta {
  id: MoveGrade;
  symbol: string;
  label: string;
  shortDesc: string;
  colorClass: string;
  bgClass: string;
  borderClass: string;
  squareToClass: string;
  squareFromClass: string;
  rowBgClass: string;
  activeRowClass: string;
}

export const MOVE_GRADE_ORDER: MoveGrade[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

export const MOVE_GRADE_META: Record<MoveGrade, MoveGradeMeta> = {
  brilliant: {
    id: 'brilliant',
    symbol: '!!',
    label: 'Thiên tài',
    shortDesc: 'Nước thí quân chính xác mở ra đòn chiến thuật thắng lợi hoặc chiếu hết.',
    colorClass: 'text-[#2ad4c0]',
    bgClass: 'bg-[#1cb3a5]/20',
    borderClass: 'border-[#2ad4c0]/45',
    squareToClass: 'bg-[#1cb3a5]/58',
    squareFromClass: 'bg-[#1cb3a5]/28',
    rowBgClass: 'bg-[#1cb3a5]/10 hover:bg-[#1cb3a5]/18 text-[#d7f5f1]',
    activeRowClass: 'bg-[#1cb3a5]/28 border-l-2 border-l-[#2ad4c0] text-[#ffffff]',
  },
  great: {
    id: 'great',
    symbol: '!',
    label: 'Tuyệt vời',
    shortDesc: 'Nước đi sắc bén duy nhất hoặc vượt trội rõ rệt so với các lựa chọn khác.',
    colorClass: 'text-[#5b9dff]',
    bgClass: 'bg-[#3275e0]/20',
    borderClass: 'border-[#5b9dff]/45',
    squareToClass: 'bg-[#3275e0]/58',
    squareFromClass: 'bg-[#3275e0]/28',
    rowBgClass: 'bg-[#3275e0]/10 hover:bg-[#3275e0]/18 text-[#dce9ff]',
    activeRowClass: 'bg-[#3275e0]/28 border-l-2 border-l-[#5b9dff] text-[#ffffff]',
  },
  best: {
    id: 'best',
    symbol: '★',
    label: 'Tốt nhất',
    shortDesc: 'Lựa chọn tối ưu nhất theo tính toán sâu nhiều nước của Stockfish.',
    colorClass: 'text-[#6bd17b]',
    bgClass: 'bg-[#349e48]/22',
    borderClass: 'border-[#4ade80]/45',
    squareToClass: 'bg-[#349e48]/64',
    squareFromClass: 'bg-[#349e48]/30',
    rowBgClass: 'bg-[#349e48]/12 hover:bg-[#349e48]/20 text-[#daf5df]',
    activeRowClass: 'bg-[#349e48]/30 border-l-2 border-l-[#4ade80] text-[#ffffff]',
  },
  excellent: {
    id: 'excellent',
    symbol: '👍',
    label: 'Xuất sắc',
    shortDesc: 'Nước đi rất mạnh, giữ gần như trọn vẹn xác suất thắng và thế trận.',
    colorClass: 'text-[#9bd15a]',
    bgClass: 'bg-[#7ab338]/20',
    borderClass: 'border-[#9bd15a]/45',
    squareToClass: 'bg-[#7ab338]/62',
    squareFromClass: 'bg-[#7ab338]/28',
    rowBgClass: 'bg-[#7ab338]/12 hover:bg-[#7ab338]/20 text-[#e7f5d6]',
    activeRowClass: 'bg-[#7ab338]/28 border-l-2 border-l-[#9bd15a] text-[#ffffff]',
  },
  good: {
    id: 'good',
    symbol: '✓',
    label: 'Ổn',
    shortDesc: 'Nước đi hợp lý và chắc chắn, duy trì thế trận cân bằng.',
    colorClass: 'text-[#76b85c]',
    bgClass: 'bg-[#2a5c1d]/30',
    borderClass: 'border-[#3b6e28]/55',
    squareToClass: 'bg-[#2a5c1d]/72',
    squareFromClass: 'bg-[#2a5c1d]/36',
    rowBgClass: 'bg-[#2a5c1d]/18 hover:bg-[#2a5c1d]/28 text-[#d4ebc9]',
    activeRowClass: 'bg-[#2a5c1d]/38 border-l-2 border-l-[#4d8f3c] text-[#ffffff]',
  },
  book: {
    id: 'book',
    symbol: '📖',
    label: 'Nước đi sách giáo khoa',
    shortDesc: 'Nước đi chuẩn theo sách giáo khoa khai cuộc.',
    colorClass: 'text-[#d49a6a]',
    bgClass: 'bg-[#9c632c]/22',
    borderClass: 'border-[#d49a6a]/45',
    squareToClass: 'bg-[#9c632c]/58',
    squareFromClass: 'bg-[#9c632c]/28',
    rowBgClass: 'bg-[#9c632c]/12 hover:bg-[#9c632c]/20 text-[#f0dfd0]',
    activeRowClass: 'bg-[#9c632c]/30 border-l-2 border-l-[#d49a6a] text-[#ffffff]',
  },
  inaccuracy: {
    id: 'inaccuracy',
    symbol: '?!',
    label: 'Không chính xác',
    shortDesc: 'Làm giảm nhẹ xác suất thắng so với nước tối ưu nhưng vẫn có thể chống đỡ.',
    colorClass: 'text-[#f2c14e]',
    bgClass: 'bg-[#f0b429]/18',
    borderClass: 'border-[#f2c14e]/45',
    squareToClass: 'bg-[#f0b429]/55',
    squareFromClass: 'bg-[#f0b429]/26',
    rowBgClass: 'bg-[#f0b429]/10 hover:bg-[#f0b429]/18 text-[#fae9c0]',
    activeRowClass: 'bg-[#f0b429]/26 border-l-2 border-l-[#f2c14e] text-[#ffffff]',
  },
  mistake: {
    id: 'mistake',
    symbol: '?',
    label: 'Sai lầm',
    shortDesc: 'Làm suy giảm đáng kể ưu thế hoặc trao cơ hội phản công rõ rệt cho đối thủ.',
    colorClass: 'text-[#f59247]',
    bgClass: 'bg-[#f07c24]/20',
    borderClass: 'border-[#f59247]/45',
    squareToClass: 'bg-[#f07c24]/58',
    squareFromClass: 'bg-[#f07c24]/28',
    rowBgClass: 'bg-[#f07c24]/12 hover:bg-[#f07c24]/20 text-[#fce1cb]',
    activeRowClass: 'bg-[#f07c24]/28 border-l-2 border-l-[#f59247] text-[#ffffff]',
  },
  miss: {
    id: 'miss',
    symbol: '✗',
    label: 'Bỏ lỡ',
    shortDesc: 'Bỏ qua cơ hội ăn quân lời chất hoặc đòn chiếu hết bắt buộc.',
    colorClass: 'text-[#ff8580]',
    bgClass: 'bg-[#f0625d]/20',
    borderClass: 'border-[#f0625d]/45',
    squareToClass: 'bg-[#f0625d]/52',
    squareFromClass: 'bg-[#f0625d]/25',
    rowBgClass: 'bg-[#f0625d]/12 hover:bg-[#f0625d]/20 text-[#ffd9d7]',
    activeRowClass: 'bg-[#f0625d]/28 border-l-2 border-l-[#ff8580] text-[#ffffff]',
  },
  blunder: {
    id: 'blunder',
    symbol: '??',
    label: 'Sai lầm nghiêm trọng',
    shortDesc: 'Mất quân lớn không bù đắp hoặc đánh rơi phần lớn cơ hội thắng/hòa.',
    colorClass: 'text-[#f05656]',
    bgClass: 'bg-[#9c1616]/28',
    borderClass: 'border-[#c92a2a]/50',
    squareToClass: 'bg-[#9c1616]/70',
    squareFromClass: 'bg-[#9c1616]/34',
    rowBgClass: 'bg-[#9c1616]/16 hover:bg-[#9c1616]/26 text-[#f8d0d0]',
    activeRowClass: 'bg-[#9c1616]/36 border-l-2 border-l-[#e04848] text-[#ffffff]',
  },
};

export interface MultiPvLine {
  rank: number;
  move: MainBoardMove;
  score: number;
  pvLine: MainBoardMove[];
  givesMate: boolean;
  notation: string;
}

export interface AnalysisEngineConfig {
  threads: number;
  hashMb: number;
  multiPv: number;
  maxDepth: number;
  moveBudgetMs: number;
}

export interface ResolvedAnalysisConfig extends AnalysisEngineConfig {
  hardwareThreads: number;
  effectiveThreads: number;
  effectiveHashEntries: number;
  effectiveHashMbApprox: number;
  effectiveMultiPv: number;
  effectiveMaxDepth: number;
  cappedThreads: boolean;
  cappedHash: boolean;
}

export const DEFAULT_PRO_ANALYSIS_CONFIG: AnalysisEngineConfig = {
  threads: 8,
  hashMb: 4096,
  multiPv: 3,
  maxDepth: 30,
  moveBudgetMs: 240,
};

export const SAFE_MAX_TT_ENTRIES = 450_000;
export const DEFAULT_TT_ENTRIES = 120_000;

export function resolveSafeAnalysisConfig(
  requested: Partial<AnalysisEngineConfig> = {}
): ResolvedAnalysisConfig {
  const threads = Math.max(1, Math.min(64, Math.round(requested.threads ?? DEFAULT_PRO_ANALYSIS_CONFIG.threads)));
  const hashMb = Math.max(16, Math.min(32_768, Math.round(requested.hashMb ?? DEFAULT_PRO_ANALYSIS_CONFIG.hashMb)));
  const multiPv = Math.max(1, Math.min(5, Math.round(requested.multiPv ?? DEFAULT_PRO_ANALYSIS_CONFIG.multiPv)));
  const maxDepth = Math.max(1, Math.min(30, Math.round(requested.maxDepth ?? DEFAULT_PRO_ANALYSIS_CONFIG.maxDepth)));
  const moveBudgetMs = Math.max(15, Math.min(2000, Math.round(requested.moveBudgetMs ?? DEFAULT_PRO_ANALYSIS_CONFIG.moveBudgetMs)));

  const hardwareThreads =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency > 0
      ? navigator.hardwareConcurrency
      : 4;
  const effectiveThreads = Math.max(1, Math.min(threads, hardwareThreads, 8));
  // JS Map entries take ~128 bytes; cap at 450k entries (~55 MB) so browser tabs never OOM.
  const effectiveHashEntries = Math.max(
    40_000,
    Math.min(SAFE_MAX_TT_ENTRIES, Math.round((hashMb * 1024 * 1024) / 128))
  );
  const effectiveHashMbApprox = Math.max(
    1,
    Math.round((effectiveHashEntries * 128) / (1024 * 1024))
  );

  return {
    threads,
    hashMb,
    multiPv,
    maxDepth,
    moveBudgetMs,
    hardwareThreads,
    effectiveThreads,
    effectiveHashEntries,
    effectiveHashMbApprox,
    effectiveMultiPv: multiPv,
    effectiveMaxDepth: maxDepth,
    cappedThreads: threads > effectiveThreads,
    cappedHash: hashMb > effectiveHashMbApprox,
  };
}

export interface FrameAnalysis {
  frameIndex: number;
  kind: 'move' | 'summon' | 'system';
  actor: 'white' | 'black' | 'system';
  from?: string;
  to?: string;
  promotion?: PromotionPieceType;
  grade?: MoveGrade;
  bestMove?: MainBoardMove;
  pvLine?: MainBoardMove[];
  multiPvLines?: MultiPvLine[];
  searchDepth?: number;
  evalAfterWhite: number;
  evalLoss: number;
  explanation: string;
}

export interface MatchAnalysisReport {
  frames: FrameAnalysis[];
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteCounts: Record<MoveGrade, number>;
  blackCounts: Record<MoveGrade, number>;
  engineConfig?: ResolvedAnalysisConfig;
}

export interface AnalysisProgress {
  completed: number;
  total: number;
  percent: number;
}

export interface AnalyzeOptions {
  threads?: number;
  hashMb?: number;
  multiPv?: number;
  maxDepth?: number;
  moveBudgetMs?: number;
  onProgress?: (progress: AnalysisProgress) => void;
}

const PROMO_NAMES: Record<PromotionPieceType, string> = {
  queen: 'Hậu',
  rook: 'Xe',
  bishop: 'Tượng',
  knight: 'Mã',
};

const PROMO_SHORT: Record<PromotionPieceType, string> = {
  queen: 'H',
  rook: 'X',
  bishop: 'T',
  knight: 'M',
};

const PIECE_VI_NAMES: Record<PieceType, string> = {
  king: 'Vua',
  queen: 'Hậu',
  rook: 'Xe',
  bishop: 'Tượng',
  knight: 'Mã',
  pawn: 'Tốt',
  worker: 'Tốt Công Nhân',
  sniper: 'Bắn Tỉa',
  hypnotist: 'Thôi Miên',
};

export function formatAnalysisMove(move?: MainBoardMove): string {
  if (!move) return '';
  return move.promotion
    ? `${move.from} → ${move.to}=${PROMO_SHORT[move.promotion]}`
    : `${move.from} → ${move.to}`;
}

function sameMove(a?: MainBoardMove | null, b?: MainBoardMove | null): boolean {
  if (!a || !b) return false;
  return (
    a.from === b.from &&
    a.to === b.to &&
    (a.promotion ?? undefined) === (b.promotion ?? undefined)
  );
}

function emptyCounts(): Record<MoveGrade, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}

function detectMoveBetweenBoards(
  before: BoardPiecesMap,
  after: BoardPiecesMap,
  actor: PieceColor
): MainBoardMove | null {
  const vacated: string[] = [];
  const arrived: string[] = [];

  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const sq of keys) {
    const bp = before[sq];
    const ap = after[sq];
    if (bp && bp.color === actor && !ap) {
      vacated.push(sq);
    } else if (ap && ap.color === actor && (!bp || bp.color !== actor || bp.type !== ap.type)) {
      arrived.push(sq);
    }
  }

  if (vacated.length === 1 && arrived.length === 1) {
    const from = vacated[0];
    const to = arrived[0];
    const beforePiece = before[from];
    const afterPiece = after[to];
    const promotion =
      beforePiece?.type === 'pawn' &&
      afterPiece &&
      afterPiece.type !== 'pawn' &&
      (PROMOTION_OPTIONS as string[]).includes(afterPiece.type)
        ? (afterPiece.type as PromotionPieceType)
        : undefined;
    return promotion ? { from, to, promotion } : { from, to };
  }
  return null;
}

// ============================================================================
// High-Speed Flat-Array (160 squares) Stockfish Engine for 8×20 Custom Rules
// ============================================================================
// Piece codes: positive = White, negative = Black, 0 = Empty
const EMPTY = 0;
const PT_PAWN = 1;
const PT_WORKER = 2;
const PT_KNIGHT = 3;
const PT_BISHOP = 4;
const PT_ROOK = 5;
const PT_QUEEN = 6;
const PT_KING = 7;
const PT_SNIPER = 8;
const PT_HYPNOTIST = 9;

const NUM_SQUARES = BOARD_FILES * BOARD_RANKS; // 160
const MAX_PLY = 40;
const MATE_CP = 100_000;
const INF_CP = 1_000_000;

// Centipawn piece values matching PIECE_MATERIAL_VALUES * 100
const PT_CP = [0, 100, 150, 300, 320, 500, 900, 100_000, 520, 620];
const PT_PHASE = [0, 0, 0, 1, 1, 2, 4, 0, 2, 2]; // Max typical non-king phase ~24+
const PT_TO_TYPE: PieceType[] = [
  'pawn',
  'pawn',
  'worker',
  'knight',
  'bishop',
  'rook',
  'queen',
  'king',
  'sniper',
  'hypnotist',
];

const TYPE_TO_PT: Record<PieceType, number> = {
  pawn: PT_PAWN,
  worker: PT_WORKER,
  sniper: PT_SNIPER,
  hypnotist: PT_HYPNOTIST,
  knight: PT_KNIGHT,
  bishop: PT_BISHOP,
  rook: PT_ROOK,
  queen: PT_QUEEN,
  king: PT_KING,
};

const PROMO_PT_LIST = [PT_QUEEN, PT_ROOK, PT_BISHOP, PT_KNIGHT] as const;
const PROMO_PT_TO_TYPE: Record<number, PromotionPieceType> = {
  [PT_QUEEN]: 'queen',
  [PT_ROOK]: 'rook',
  [PT_BISHOP]: 'bishop',
  [PT_KNIGHT]: 'knight',
};
const TYPE_TO_PROMO_PT: Record<PromotionPieceType, number> = {
  queen: PT_QUEEN,
  rook: PT_ROOK,
  bishop: PT_BISHOP,
  knight: PT_KNIGHT,
};

const FILE_CENTER_BONUS = [-6, 0, 8, 14, 14, 8, 0, -6];
const KNIGHT_DELTAS: ReadonlyArray<[number, number]> = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];
const KING_DELTAS: ReadonlyArray<[number, number]> = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];
const ORTHO_DIRS: ReadonlyArray<[number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];
const DIAG_DIRS: ReadonlyArray<[number, number]> = [
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];
const ALL_DIRS: ReadonlyArray<[number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

// Deterministic Zobrist tables (two 32-bit halves -> exact 52-bit integer Map keys)
const ZOBRIST_1 = new Uint32Array(24 * NUM_SQUARES);
const ZOBRIST_2 = new Uint32Array(24 * NUM_SQUARES);
let ZOBRIST_SIDE_1 = 0;
let ZOBRIST_SIDE_2 = 0;

(() => {
  let seed = 0x9e3779b9;
  const nextRand32 = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  };
  for (let i = 0; i < ZOBRIST_1.length; i++) {
    ZOBRIST_1[i] = nextRand32();
    ZOBRIST_2[i] = nextRand32();
  }
  ZOBRIST_SIDE_1 = nextRand32();
  ZOBRIST_SIDE_2 = nextRand32();
})();

function pieceZobristIndex(code: number): number {
  // code in [-9..-1, 1..9] -> slot [0..23]
  return code > 0 ? code : 12 - code;
}

function encodeMove(from: number, to: number, promoPt = 0): number {
  return (from & 0xff) | ((to & 0xff) << 8) | ((promoPt & 0xf) << 16);
}

function moveFrom(m: number): number {
  return m & 0xff;
}

function moveTo(m: number): number {
  return (m >>> 8) & 0xff;
}

function movePromo(m: number): number {
  return (m >>> 16) & 0xf;
}

function sqToCoord(sq: number): string {
  return `${FILES[sq & 7]}${(sq >> 3) + 1}`;
}

function coordToSq(coord: string): number {
  const p = parseSquare(coord);
  if (!p) return -1;
  return (p.rank - 1) * 8 + p.fileIndex;
}

function toMainBoardMove(m: number): MainBoardMove {
  const promo = movePromo(m);
  const from = sqToCoord(moveFrom(m));
  const to = sqToCoord(moveTo(m));
  return promo && PROMO_PT_TO_TYPE[promo]
    ? { from, to, promotion: PROMO_PT_TO_TYPE[promo] }
    : { from, to };
}

function fromMainBoardMove(m: MainBoardMove): number {
  const from = coordToSq(m.from);
  const to = coordToSq(m.to);
  const promo = m.promotion ? TYPE_TO_PROMO_PT[m.promotion] : 0;
  return encodeMove(from, to, promo);
}

interface FastPosition {
  cells: Int8Array;
  kingSq: [number, number]; // [0] = white, [1] = black
  side: 1 | -1; // 1 = white, -1 = black
  h1: number;
  h2: number;
}

function boardToFastPosition(board: BoardPiecesMap, turn: PieceColor): FastPosition {
  const cells = new Int8Array(NUM_SQUARES);
  const kingSq: [number, number] = [-1, -1];
  let h1 = 0;
  let h2 = 0;

  for (const [coord, piece] of Object.entries(board)) {
    const sq = coordToSq(coord);
    if (sq < 0) continue;
    const pt = TYPE_TO_PT[piece.type];
    const code = piece.color === 'white' ? pt : -pt;
    cells[sq] = code;
    if (pt === PT_KING) {
      kingSq[piece.color === 'white' ? 0 : 1] = sq;
    }
    const zIdx = pieceZobristIndex(code) * NUM_SQUARES + sq;
    h1 = (h1 ^ ZOBRIST_1[zIdx]) >>> 0;
    h2 = (h2 ^ ZOBRIST_2[zIdx]) >>> 0;
  }

  const side: 1 | -1 = turn === 'white' ? 1 : -1;
  if (side === -1) {
    h1 = (h1 ^ ZOBRIST_SIDE_1) >>> 0;
    h2 = (h2 ^ ZOBRIST_SIDE_2) >>> 0;
  }
  return { cells, kingSq, side, h1, h2 };
}

function positionKey(pos: FastPosition): number {
  return pos.h1 * 0x100000 + (pos.h2 & 0xfffff);
}

function makeMoveFast(pos: FastPosition, move: number): number {
  const from = moveFrom(move);
  const to = moveTo(move);
  const promo = movePromo(move);
  const cells = pos.cells;
  const moved = cells[from];
  const captured = cells[to];
  const placed = promo ? (moved > 0 ? promo : -promo) : moved;

  // XOR out old from
  const zFrom = pieceZobristIndex(moved) * NUM_SQUARES + from;
  pos.h1 = (pos.h1 ^ ZOBRIST_1[zFrom]) >>> 0;
  pos.h2 = (pos.h2 ^ ZOBRIST_2[zFrom]) >>> 0;

  // XOR out captured (if any)
  if (captured !== EMPTY) {
    const zCap = pieceZobristIndex(captured) * NUM_SQUARES + to;
    pos.h1 = (pos.h1 ^ ZOBRIST_1[zCap]) >>> 0;
    pos.h2 = (pos.h2 ^ ZOBRIST_2[zCap]) >>> 0;
  }

  // XOR in placed at to
  const zTo = pieceZobristIndex(placed) * NUM_SQUARES + to;
  pos.h1 = (pos.h1 ^ ZOBRIST_1[zTo]) >>> 0;
  pos.h2 = (pos.h2 ^ ZOBRIST_2[zTo]) >>> 0;

  // Flip side
  pos.h1 = (pos.h1 ^ ZOBRIST_SIDE_1) >>> 0;
  pos.h2 = (pos.h2 ^ ZOBRIST_SIDE_2) >>> 0;

  cells[from] = EMPTY;
  cells[to] = placed;
  if (moved === PT_KING) pos.kingSq[0] = to;
  else if (moved === -PT_KING) pos.kingSq[1] = to;

  pos.side = pos.side === 1 ? -1 : 1;
  return captured;
}

function unmakeMoveFast(pos: FastPosition, move: number, captured: number): void {
  const from = moveFrom(move);
  const to = moveTo(move);
  const promo = movePromo(move);
  const cells = pos.cells;
  const placed = cells[to];
  const orig = promo ? (placed > 0 ? PT_PAWN : -PT_PAWN) : placed;

  // Flip side back
  pos.side = pos.side === 1 ? -1 : 1;
  pos.h1 = (pos.h1 ^ ZOBRIST_SIDE_1) >>> 0;
  pos.h2 = (pos.h2 ^ ZOBRIST_SIDE_2) >>> 0;

  // XOR out placed at to
  const zTo = pieceZobristIndex(placed) * NUM_SQUARES + to;
  pos.h1 = (pos.h1 ^ ZOBRIST_1[zTo]) >>> 0;
  pos.h2 = (pos.h2 ^ ZOBRIST_2[zTo]) >>> 0;

  // XOR in captured if any
  if (captured !== EMPTY) {
    const zCap = pieceZobristIndex(captured) * NUM_SQUARES + to;
    pos.h1 = (pos.h1 ^ ZOBRIST_1[zCap]) >>> 0;
    pos.h2 = (pos.h2 ^ ZOBRIST_2[zCap]) >>> 0;
  }

  // XOR in orig at from
  const zFrom = pieceZobristIndex(orig) * NUM_SQUARES + from;
  pos.h1 = (pos.h1 ^ ZOBRIST_1[zFrom]) >>> 0;
  pos.h2 = (pos.h2 ^ ZOBRIST_2[zFrom]) >>> 0;

  cells[from] = orig;
  cells[to] = captured;
  if (orig === PT_KING) pos.kingSq[0] = from;
  else if (orig === -PT_KING) pos.kingSq[1] = from;
}

function makeNullMoveFast(pos: FastPosition): void {
  pos.side = pos.side === 1 ? -1 : 1;
  pos.h1 = (pos.h1 ^ ZOBRIST_SIDE_1) >>> 0;
  pos.h2 = (pos.h2 ^ ZOBRIST_SIDE_2) >>> 0;
}

function isSqAttackedFast(cells: Int8Array, sq: number, bySign: 1 | -1): boolean {
  const f = sq & 7;
  const r = sq >> 3;

  // Pawn / Worker attacks
  const pr = bySign === 1 ? r - 1 : r + 1;
  if (pr >= 0 && pr < BOARD_RANKS) {
    const rowBase = pr << 3;
    const p1 = bySign * PT_PAWN;
    const p2 = bySign * PT_WORKER;
    if (f > 0) {
      const occ = cells[rowBase + f - 1];
      if (occ === p1 || occ === p2) return true;
    }
    if (f < 7) {
      const occ = cells[rowBase + f + 1];
      if (occ === p1 || occ === p2) return true;
    }
  }

  // Knight attacks
  const kn = bySign * PT_KNIGHT;
  for (let i = 0; i < 8; i++) {
    const nf = f + KNIGHT_DELTAS[i][0];
    const nr = r + KNIGHT_DELTAS[i][1];
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < BOARD_RANKS) {
      if (cells[(nr << 3) + nf] === kn) return true;
    }
  }

  // King attacks
  const kg = bySign * PT_KING;
  for (let i = 0; i < 8; i++) {
    const nf = f + KING_DELTAS[i][0];
    const nr = r + KING_DELTAS[i][1];
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < BOARD_RANKS) {
      if (cells[(nr << 3) + nf] === kg) return true;
    }
  }

  // Orthogonal sliders (Rook & Queen max range 4)
  const rk = bySign * PT_ROOK;
  const qn = bySign * PT_QUEEN;
  const maxOrtho = Math.max(ROOK_MAX_RANGE, QUEEN_MAX_RANGE);
  for (let d = 0; d < 4; d++) {
    const df = ORTHO_DIRS[d][0];
    const dr = ORTHO_DIRS[d][1];
    for (let step = 1; step <= maxOrtho; step++) {
      const nf = f + df * step;
      const nr = r + dr * step;
      if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) break;
      const occ = cells[(nr << 3) + nf];
      if (occ !== EMPTY) {
        if ((occ === rk && step <= ROOK_MAX_RANGE) || (occ === qn && step <= QUEEN_MAX_RANGE)) {
          return true;
        }
        break;
      }
    }
  }

  // Diagonal sliders (Bishop unlimited, Queen max range 4)
  const bp = bySign * PT_BISHOP;
  for (let d = 0; d < 4; d++) {
    const df = DIAG_DIRS[d][0];
    const dr = DIAG_DIRS[d][1];
    let nf = f + df;
    let nr = r + dr;
    let step = 1;
    while (nf >= 0 && nf < 8 && nr >= 0 && nr < BOARD_RANKS) {
      const occ = cells[(nr << 3) + nf];
      if (occ !== EMPTY) {
        if (occ === bp || (occ === qn && step <= QUEEN_MAX_RANGE)) {
          return true;
        }
        break;
      }
      nf += df;
      nr += dr;
      step += 1;
    }
  }

  return false;
}

/**
 * Finds the least-valuable attacker of `sq` by `bySign` that is NOT in `removed` set,
 * respecting ROOK_MAX_RANGE=4, QUEEN_MAX_RANGE=4, and King territory limits.
 */
function findLeastValuableAttacker(
  cells: Int8Array,
  sq: number,
  bySign: 1 | -1,
  removedMask: Uint8Array
): { fromSq: number; pt: number } | null {
  const f = sq & 7;
  const r = sq >> 3;

  // 1. Pawns / Workers
  const pr = bySign === 1 ? r - 1 : r + 1;
  if (pr >= 0 && pr < BOARD_RANKS) {
    const p1 = bySign * PT_PAWN;
    const p2 = bySign * PT_WORKER;
    let bestWorker = -1;
    for (const df of [-1, 1]) {
      const pf = f + df;
      if (pf < 0 || pf >= 8) continue;
      const cand = (pr << 3) + pf;
      if (removedMask[cand]) continue;
      const occ = cells[cand];
      if (occ === p1) return { fromSq: cand, pt: PT_PAWN };
      if (occ === p2) bestWorker = cand;
    }
    if (bestWorker >= 0) return { fromSq: bestWorker, pt: PT_WORKER };
  }

  // 2. Knights
  const kn = bySign * PT_KNIGHT;
  for (let i = 0; i < 8; i++) {
    const nf = f + KNIGHT_DELTAS[i][0];
    const nr = r + KNIGHT_DELTAS[i][1];
    if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) continue;
    const cand = (nr << 3) + nf;
    if (!removedMask[cand] && cells[cand] === kn) {
      return { fromSq: cand, pt: PT_KNIGHT };
    }
  }

  // 3. Bishops (ray diagonal, looking through removed squares)
  const bp = bySign * PT_BISHOP;
  for (let d = 0; d < 4; d++) {
    const df = DIAG_DIRS[d][0];
    const dr = DIAG_DIRS[d][1];
    let nf = f + df;
    let nr = r + dr;
    while (nf >= 0 && nf < 8 && nr >= 0 && nr < BOARD_RANKS) {
      const cand = (nr << 3) + nf;
      if (!removedMask[cand]) {
        const occ = cells[cand];
        if (occ !== EMPTY) {
          if (occ === bp) return { fromSq: cand, pt: PT_BISHOP };
          break;
        }
      }
      nf += df;
      nr += dr;
    }
  }

  // 4. Rooks (orthogonal up to ROOK_MAX_RANGE = 4 non-removed or distance 4)
  const rk = bySign * PT_ROOK;
  for (let d = 0; d < 4; d++) {
    const df = ORTHO_DIRS[d][0];
    const dr = ORTHO_DIRS[d][1];
    for (let step = 1; step <= ROOK_MAX_RANGE; step++) {
      const nf = f + df * step;
      const nr = r + dr * step;
      if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) break;
      const cand = (nr << 3) + nf;
      if (!removedMask[cand]) {
        const occ = cells[cand];
        if (occ !== EMPTY) {
          if (occ === rk) return { fromSq: cand, pt: PT_ROOK };
          break;
        }
      }
    }
  }

  // 5. Queens (8 dirs up to QUEEN_MAX_RANGE = 4)
  const qn = bySign * PT_QUEEN;
  for (let d = 0; d < 8; d++) {
    const df = ALL_DIRS[d][0];
    const dr = ALL_DIRS[d][1];
    for (let step = 1; step <= QUEEN_MAX_RANGE; step++) {
      const nf = f + df * step;
      const nr = r + dr * step;
      if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) break;
      const cand = (nr << 3) + nf;
      if (!removedMask[cand]) {
        const occ = cells[cand];
        if (occ !== EMPTY) {
          if (occ === qn) return { fromSq: cand, pt: PT_QUEEN };
          break;
        }
      }
    }
  }

  // 6. King (adjacent 1 square, respecting territory boundaries)
  const canKingEnter =
    bySign === 1 ? r < WHITE_KING_MAX_RANK : r >= BLACK_KING_MIN_RANK - 1;
  if (canKingEnter) {
    const kg = bySign * PT_KING;
    for (let i = 0; i < 8; i++) {
      const nf = f + KING_DELTAS[i][0];
      const nr = r + KING_DELTAS[i][1];
      if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) continue;
      const cand = (nr << 3) + nf;
      if (!removedMask[cand] && cells[cand] === kg) {
        return { fromSq: cand, pt: PT_KING };
      }
    }
  }

  return null;
}

const SEE_REMOVED = new Uint8Array(NUM_SQUARES);
const SEE_GAIN = new Int32Array(24);

/**
 * Static Exchange Evaluation (SEE) in centipawns for a move `from -> to`.
 * Accurately simulates full capture/recapture chains respecting 8×20 rules.
 */
function seeMoveFast(pos: FastPosition, move: number): number {
  const from = moveFrom(move);
  const to = moveTo(move);
  const promo = movePromo(move);
  const cells = pos.cells;
  const attackerCode = cells[from];
  const victimCode = cells[to];
  if (attackerCode === EMPTY) return 0;

  const attackerPt = attackerCode > 0 ? attackerCode : -attackerCode;
  const victimPt = victimCode > 0 ? victimCode : -victimCode;
  const attackerSign: 1 | -1 = attackerCode > 0 ? 1 : -1;

  // Initial gain
  let gain0 = victimPt ? PT_CP[victimPt] : 0;
  let placedPt = attackerPt;
  if (promo) {
    gain0 += PT_CP[promo] - PT_CP[PT_PAWN];
    placedPt = promo;
  }

  if (victimPt === 0 && !promo) {
    // Non-capture quiet move: check if opponent can profitably capture the moved piece on `to`!
    SEE_REMOVED.fill(0);
    SEE_REMOVED[from] = 1;
    let d = 0;
    SEE_GAIN[0] = 0;
    let curVal = PT_CP[placedPt];
    let turn: 1 | -1 = attackerSign === 1 ? -1 : 1;

    while (d < 20) {
      const nextAtk = findLeastValuableAttacker(cells, to, turn, SEE_REMOVED);
      if (!nextAtk) break;
      d += 1;
      SEE_GAIN[d] = curVal - SEE_GAIN[d - 1];
      SEE_REMOVED[nextAtk.fromSq] = 1;
      curVal = PT_CP[nextAtk.pt];
      if (nextAtk.pt === PT_KING) {
        const oppFollow = findLeastValuableAttacker(
          cells,
          to,
          turn === 1 ? -1 : 1,
          SEE_REMOVED
        );
        if (oppFollow) {
          d -= 1;
        }
        break;
      }
      turn = turn === 1 ? -1 : 1;
    }
    if (d === 0) return 0;
    while (d > 1) {
      SEE_GAIN[d - 1] = -Math.max(-SEE_GAIN[d - 1], SEE_GAIN[d]);
      d -= 1;
    }
    return -Math.max(0, SEE_GAIN[1]);
  }

  SEE_REMOVED.fill(0);
  SEE_REMOVED[from] = 1;
  SEE_GAIN[0] = gain0;
  let d = 0;
  let curVal = PT_CP[placedPt];
  let turn: 1 | -1 = attackerSign === 1 ? -1 : 1;

  while (d < 20) {
    const nextAtk = findLeastValuableAttacker(cells, to, turn, SEE_REMOVED);
    if (!nextAtk) break;
    d += 1;
    SEE_GAIN[d] = curVal - SEE_GAIN[d - 1];
    SEE_REMOVED[nextAtk.fromSq] = 1;
    curVal = PT_CP[nextAtk.pt];
    if (nextAtk.pt === PT_KING) {
      const oppFollow = findLeastValuableAttacker(
        cells,
        to,
        turn === 1 ? -1 : 1,
        SEE_REMOVED
      );
      if (oppFollow) {
        d -= 1;
      }
      break;
    }
    turn = turn === 1 ? -1 : 1;
  }

  while (d > 0) {
    SEE_GAIN[d - 1] = -Math.max(-SEE_GAIN[d - 1], SEE_GAIN[d]);
    d -= 1;
  }
  return SEE_GAIN[0];
}

/**
 * Computes SEE for `attackerSign` capturing the piece currently standing on `targetSq`.
 * Returns positive centipawns if `attackerSign` wins material by attacking `targetSq`.
 */
function seeCaptureTargetFast(pos: FastPosition, targetSq: number, attackerSign: 1 | -1): number {
  const victimCode = pos.cells[targetSq];
  if (victimCode === EMPTY || victimCode * attackerSign > 0) return 0;
  SEE_REMOVED.fill(0);
  const first = findLeastValuableAttacker(pos.cells, targetSq, attackerSign, SEE_REMOVED);
  if (!first) return 0;
  if (first.pt === PT_KING) {
    const oppDef = findLeastValuableAttacker(
      pos.cells,
      targetSq,
      attackerSign === 1 ? -1 : 1,
      SEE_REMOVED
    );
    if (oppDef) return 0;
  }
  return seeMoveFast(pos, encodeMove(first.fromSq, targetSq, 0));
}

/**
 * Generates all legal moves into `outMoves` starting at `offset` and returns new end offset.
 * Strictly follows 8×20 custom rules (including forced King move when in check).
 */
function generateLegalMovesFast(
  pos: FastPosition,
  outMoves: Int32Array,
  offset: number,
  capturesAndPromosOnly = false
): number {
  const cells = pos.cells;
  const side = pos.side;
  const sideIdx = side === 1 ? 0 : 1;
  const ownKingSq = pos.kingSq[sideIdx];
  if (ownKingSq < 0) return offset;

  const oppSign: 1 | -1 = side === 1 ? -1 : 1;
  const inCheck = isSqAttackedFast(cells, ownKingSq, oppSign);
  let count = offset;

  const pushIfLegal = (from: number, to: number, promo = 0) => {
    const m = encodeMove(from, to, promo);
    const cap = makeMoveFast(pos, m);
    const legal = !isSqAttackedFast(cells, pos.kingSq[sideIdx], oppSign);
    unmakeMoveFast(pos, m, cap);
    if (legal) {
      outMoves[count++] = m;
    }
  };

  // If in check, ONLY the King is allowed to move per game rules!
  if (inCheck) {
    const kf = ownKingSq & 7;
    const kr = ownKingSq >> 3;
    for (let i = 0; i < 8; i++) {
      const nf = kf + KING_DELTAS[i][0];
      const nr = kr + KING_DELTAS[i][1];
      if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) continue;
      if (side === 1 && nr >= WHITE_KING_MAX_RANK) continue;
      if (side === -1 && nr < BLACK_KING_MIN_RANK - 1) continue;
      const to = (nr << 3) + nf;
      const occ = cells[to];
      if (occ !== EMPTY && (occ * side > 0 || occ === -side * PT_KING)) continue;
      pushIfLegal(ownKingSq, to, 0);
    }
    return count;
  }

  for (let sq = 0; sq < NUM_SQUARES; sq++) {
    const code = cells[sq];
    if (code === EMPTY || code * side <= 0) continue;
    const pt = code > 0 ? code : -code;
    const f = sq & 7;
    const r = sq >> 3;

    switch (pt) {
      case PT_KING: {
        for (let i = 0; i < 8; i++) {
          const nf = f + KING_DELTAS[i][0];
          const nr = r + KING_DELTAS[i][1];
          if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) continue;
          if (side === 1 && nr >= WHITE_KING_MAX_RANK) continue;
          if (side === -1 && nr < BLACK_KING_MIN_RANK - 1) continue;
          const to = (nr << 3) + nf;
          const occ = cells[to];
          if (occ !== EMPTY && (occ * side > 0 || occ === -side * PT_KING)) continue;
          if (capturesAndPromosOnly && occ === EMPTY) continue;
          pushIfLegal(sq, to, 0);
        }
        break;
      }
      case PT_QUEEN: {
        for (let d = 0; d < 8; d++) {
          const df = ALL_DIRS[d][0];
          const dr = ALL_DIRS[d][1];
          for (let step = 1; step <= QUEEN_MAX_RANGE; step++) {
            const nf = f + df * step;
            const nr = r + dr * step;
            if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) break;
            const to = (nr << 3) + nf;
            const occ = cells[to];
            if (occ === EMPTY) {
              if (!capturesAndPromosOnly) pushIfLegal(sq, to, 0);
            } else {
              if (occ * side < 0 && occ !== -side * PT_KING) pushIfLegal(sq, to, 0);
              break;
            }
          }
        }
        break;
      }
      case PT_ROOK: {
        for (let d = 0; d < 4; d++) {
          const df = ORTHO_DIRS[d][0];
          const dr = ORTHO_DIRS[d][1];
          for (let step = 1; step <= ROOK_MAX_RANGE; step++) {
            const nf = f + df * step;
            const nr = r + dr * step;
            if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) break;
            const to = (nr << 3) + nf;
            const occ = cells[to];
            if (occ === EMPTY) {
              if (!capturesAndPromosOnly) pushIfLegal(sq, to, 0);
            } else {
              if (occ * side < 0 && occ !== -side * PT_KING) pushIfLegal(sq, to, 0);
              break;
            }
          }
        }
        break;
      }
      case PT_BISHOP: {
        for (let d = 0; d < 4; d++) {
          const df = DIAG_DIRS[d][0];
          const dr = DIAG_DIRS[d][1];
          let nf = f + df;
          let nr = r + dr;
          while (nf >= 0 && nf < 8 && nr >= 0 && nr < BOARD_RANKS) {
            const to = (nr << 3) + nf;
            const occ = cells[to];
            if (occ === EMPTY) {
              if (!capturesAndPromosOnly) pushIfLegal(sq, to, 0);
            } else {
              if (occ * side < 0 && occ !== -side * PT_KING) pushIfLegal(sq, to, 0);
              break;
            }
            nf += df;
            nr += dr;
          }
        }
        break;
      }
      case PT_KNIGHT: {
        for (let i = 0; i < 8; i++) {
          const nf = f + KNIGHT_DELTAS[i][0];
          const nr = r + KNIGHT_DELTAS[i][1];
          if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) continue;
          const to = (nr << 3) + nf;
          const occ = cells[to];
          if (occ === EMPTY) {
            if (!capturesAndPromosOnly) pushIfLegal(sq, to, 0);
          } else if (occ * side < 0 && occ !== -side * PT_KING) {
            pushIfLegal(sq, to, 0);
          }
        }
        break;
      }
      case PT_WORKER:
      case PT_PAWN: {
        const dir = side === 1 ? 1 : -1;
        const startR = side === 1 ? 1 : 18;
        const promoR = side === 1 ? 19 : 0;
        const nr1 = r + dir;
        if (nr1 >= 0 && nr1 < BOARD_RANKS) {
          const one = (nr1 << 3) + f;
          const isPromo = pt === PT_PAWN && nr1 === promoR;
          if (cells[one] === EMPTY) {
            if (isPromo) {
              if (capturesAndPromosOnly) {
                pushIfLegal(sq, one, PT_QUEEN);
                pushIfLegal(sq, one, PT_KNIGHT);
              } else {
                for (const p of PROMO_PT_LIST) pushIfLegal(sq, one, p);
              }
            } else if (!capturesAndPromosOnly) {
              pushIfLegal(sq, one, 0);
              const nr2 = r + dir * 2;
              if (r === startR && nr2 >= 0 && nr2 < BOARD_RANKS) {
                const two = (nr2 << 3) + f;
                if (cells[two] === EMPTY) pushIfLegal(sq, two, 0);
              }
            }
          }
          for (const df of [-1, 1]) {
            const nf = f + df;
            if (nf < 0 || nf >= 8) continue;
            const cap = (nr1 << 3) + nf;
            const occ = cells[cap];
            if (occ !== EMPTY && occ * side < 0 && occ !== -side * PT_KING) {
              if (isPromo) {
                if (capturesAndPromosOnly) {
                  pushIfLegal(sq, cap, PT_QUEEN);
                  pushIfLegal(sq, cap, PT_KNIGHT);
                } else {
                  for (const p of PROMO_PT_LIST) pushIfLegal(sq, cap, p);
                }
              } else {
                pushIfLegal(sq, cap, 0);
              }
            }
          }
        }
        break;
      }
      case PT_SNIPER:
      case PT_HYPNOTIST: {
        // Real game rule: Sniper & Hypnotist step strictly 1 square forward or backward onto empty squares only.
        if (!capturesAndPromosOnly) {
          const dir = side === 1 ? 1 : -1;
          const rFwd = r + dir;
          if (rFwd >= 0 && rFwd < BOARD_RANKS) {
            const sqFwd = (rFwd << 3) + f;
            if (cells[sqFwd] === EMPTY) pushIfLegal(sq, sqFwd, 0);
          }
          const rBack = r - dir;
          if (rBack >= 0 && rBack < BOARD_RANKS) {
            const sqBack = (rBack << 3) + f;
            if (cells[sqBack] === EMPTY) pushIfLegal(sq, sqBack, 0);
          }
        }
        break;
      }
    }
  }

  return count;
}

// ============================================================================
// Stockfish-Style Tapered Centipawn Static Evaluation (Smooth & Realistic)
// ============================================================================

const EVAL_W_PAWN_FILE = new Int8Array(8);
const EVAL_B_PAWN_FILE = new Int8Array(8);
const EVAL_W_HEAVY_FILE = new Int8Array(8);
const EVAL_B_HEAVY_FILE = new Int8Array(8);

function evaluatePositionCentipawns(pos: FastPosition): number {
  const cells = pos.cells;
  const wKingSq = pos.kingSq[0];
  const bKingSq = pos.kingSq[1];
  if (wKingSq < 0) return pos.side === 1 ? -MATE_CP : MATE_CP;
  if (bKingSq < 0) return pos.side === -1 ? -MATE_CP : MATE_CP;

  const wkf = wKingSq & 7;
  const wkr = wKingSq >> 3;
  const bkf = bKingSq & 7;
  const bkr = bKingSq >> 3;

  let mgScore = 0; // White minus Black (middlegame)
  let egScore = 0; // White minus Black (endgame)
  let gamePhase = 0;

  let wBishops = 0;
  let bBishops = 0;
  EVAL_W_PAWN_FILE.fill(0);
  EVAL_B_PAWN_FILE.fill(0);
  EVAL_W_HEAVY_FILE.fill(0);
  EVAL_B_HEAVY_FILE.fill(0);
  const wPawnCountOnFile = EVAL_W_PAWN_FILE;
  const bPawnCountOnFile = EVAL_B_PAWN_FILE;
  const wHeavyOnFile = EVAL_W_HEAVY_FILE;
  const bHeavyOnFile = EVAL_B_HEAVY_FILE;

  // First pass: file pawn counts & heavy piece alignment & game phase
  for (let sq = 0; sq < NUM_SQUARES; sq++) {
    const code = cells[sq];
    if (code === EMPTY) continue;
    const pt = code > 0 ? code : -code;
    const f = sq & 7;
    gamePhase += PT_PHASE[pt];
    if (code > 0) {
      if (pt === PT_BISHOP) wBishops++;
      else if (pt === PT_PAWN) wPawnCountOnFile[f]++;
      else if (pt === PT_ROOK || pt === PT_QUEEN) wHeavyOnFile[f]++;
    } else {
      if (pt === PT_BISHOP) bBishops++;
      else if (pt === PT_PAWN) bPawnCountOnFile[f]++;
      else if (pt === PT_ROOK || pt === PT_QUEEN) bHeavyOnFile[f]++;
    }
  }

  // Bishop pair bonus
  if (wBishops >= 2) {
    mgScore += 28;
    egScore += 36;
  }
  if (bBishops >= 2) {
    mgScore -= 28;
    egScore -= 36;
  }

  // Doubled pawn penalty (gentle, realistic)
  for (let f = 0; f < 8; f++) {
    if (wPawnCountOnFile[f] > 1) {
      mgScore -= 10 * (wPawnCountOnFile[f] - 1);
      egScore -= 14 * (wPawnCountOnFile[f] - 1);
    }
    if (bPawnCountOnFile[f] > 1) {
      mgScore += 10 * (bPawnCountOnFile[f] - 1);
      egScore += 14 * (bPawnCountOnFile[f] - 1);
    }
  }

  let wAttackKingZoneUnits = 0;
  let bAttackKingZoneUnits = 0;

  // Second pass: Material, PST, Mobility, Pawn Structure, King Zone Pressure
  for (let sq = 0; sq < NUM_SQUARES; sq++) {
    const code = cells[sq];
    if (code === EMPTY) continue;
    const sign: 1 | -1 = code > 0 ? 1 : -1;
    const pt = code > 0 ? code : -code;
    const f = sq & 7;
    const r = sq >> 3; // 0..19

    if (pt === PT_KING) {
      // King safety in MG (home rank + pawn shield), King activity in EG (central files)
      const backDist = sign === 1 ? r : 19 - r;
      const mgKingPos = FILE_CENTER_BONUS[f] * -0.5 - Math.max(0, backDist - 2) * 8;
      const egKingPos = FILE_CENTER_BONUS[f] + Math.min(4, backDist) * 4;
      mgScore += sign * mgKingPos;
      egScore += sign * egKingPos;

      // Pawn/Worker shield in front of King (lighter weight so e2-e4 / d2-d4 are rewarded naturally)
      const shieldDir = sign === 1 ? 1 : -1;
      for (const df of [-1, 0, 1]) {
        const sf = f + df;
        if (sf < 0 || sf >= 8) continue;
        const r1 = r + shieldDir;
        if (r1 >= 0 && r1 < BOARD_RANKS) {
          const p1 = cells[(r1 << 3) + sf];
          if (p1 === sign * PT_PAWN || p1 === sign * PT_WORKER) {
            mgScore += sign * (df === 0 ? 10 : 9);
          }
        }
        const r2 = r + shieldDir * 2;
        if (r2 >= 0 && r2 < BOARD_RANKS) {
          const p2 = cells[(r2 << 3) + sf];
          if (p2 === sign * PT_PAWN || p2 === sign * PT_WORKER) {
            mgScore += sign * 5;
          }
        }
      }
      // Semi-open / open file right next to King
      const ownPawnsOnFile = sign === 1 ? wPawnCountOnFile[f] : bPawnCountOnFile[f];
      if (ownPawnsOnFile === 0) {
        mgScore -= sign * 16;
      }
      continue;
    }

    // Base material
    const mat = PT_CP[pt];
    mgScore += sign * mat;
    egScore += sign * mat;

    const prog = sign === 1 ? r : 19 - r; // 0 (back) .. 19 (promo rank)
    const enemyKingF = sign === 1 ? bkf : wkf;
    const enemyKingR = sign === 1 ? bkr : wkr;

    if (pt === PT_PAWN || pt === PT_WORKER) {
      // Smooth pawn positional score (reward central d/e pawn advances)
      const isCentralPawn = f >= 2 && f <= 5;
      const advBonus =
        (prog <= 4 ? prog * 3.5 : 14 + (prog - 4) * 2.5) +
        (isCentralPawn && prog >= 3 && prog <= 12 ? 8 : 0);
      mgScore += sign * (FILE_CENTER_BONUS[f] * 0.65 + advBonus);
      egScore += sign * (FILE_CENTER_BONUS[f] * 0.3 + prog * 3.5);

      // Connected pawn chain
      const backR = r - (sign === 1 ? 1 : -1);
      const sameR = r;
      let hasSupport = false;
      for (const df of [-1, 1]) {
        const pf = f + df;
        if (pf < 0 || pf >= 8) continue;
        if (
          (backR >= 0 && backR < BOARD_RANKS && Math.abs(cells[(backR << 3) + pf]) <= PT_WORKER && cells[(backR << 3) + pf] * sign > 0) ||
          (Math.abs(cells[(sameR << 3) + pf]) <= PT_WORKER && cells[(sameR << 3) + pf] * sign > 0)
        ) {
          hasSupport = true;
          break;
        }
      }
      if (hasSupport) {
        mgScore += sign * 10;
        egScore += sign * 12;
      }

      // Isolated check (for true pawns)
      if (pt === PT_PAWN) {
        const ownPawns = sign === 1 ? wPawnCountOnFile : bPawnCountOnFile;
        const leftHas = f > 0 && ownPawns[f - 1] > 0;
        const rightHas = f < 7 && ownPawns[f + 1] > 0;
        if (!leftHas && !rightHas) {
          mgScore -= sign * 9;
          egScore -= sign * 11;
        }

        // Passed pawn check
        let isPassed = true;
        const oppPawn = -sign * PT_PAWN;
        const oppWorker = -sign * PT_WORKER;
        const startCheckR = sign === 1 ? r + 1 : 0;
        const endCheckR = sign === 1 ? BOARD_RANKS - 1 : r - 1;
        for (let cr = startCheckR; cr <= endCheckR && isPassed; cr++) {
          for (const df of [-1, 0, 1]) {
            const cf = f + df;
            if (cf < 0 || cf >= 8) continue;
            const occ = cells[(cr << 3) + cf];
            if (occ === oppPawn || occ === oppWorker) {
              isPassed = false;
              break;
            }
          }
        }
        if (isPassed) {
          const passedScale = Math.max(0, prog - 4);
          const mgPass = 18 + passedScale * 4;
          const egPass = 28 + passedScale * 7.5;
          mgScore += sign * mgPass;
          egScore += sign * egPass;
        }
      }
      continue;
    }

    // Combat pieces: Knight, Bishop, Rook, Queen
    // 1. Center & smooth territory gradient (bounded & natural)
    mgScore += sign * FILE_CENTER_BONUS[f];
    egScore += sign * (FILE_CENTER_BONUS[f] * 0.7);

    // Reward leaving home rank 1-2 smoothly
    if (prog >= 2 && prog <= 15) {
      mgScore += sign * Math.min(18, (prog - 1) * 2.2);
    }

    // Open / semi-open file + battery for Rooks & Queens
    if (pt === PT_ROOK || pt === PT_QUEEN) {
      const ownPawns = sign === 1 ? wPawnCountOnFile[f] : bPawnCountOnFile[f];
      const oppPawns = sign === 1 ? bPawnCountOnFile[f] : wPawnCountOnFile[f];
      if (ownPawns === 0) {
        mgScore += sign * (oppPawns === 0 ? 15 : 8);
        egScore += sign * (oppPawns === 0 ? 16 : 9);
      }
      const heavyCnt = sign === 1 ? wHeavyOnFile[f] : bHeavyOnFile[f];
      if (heavyCnt >= 2) {
        mgScore += sign * 12;
        egScore += sign * 10;
      }
    }

    // 2. Pseudo-safe mobility + enemy King zone pressure
    let mob = 0;
    let hitsKingZone = false;

    if (pt === PT_KNIGHT) {
      for (let i = 0; i < 8; i++) {
        const nf = f + KNIGHT_DELTAS[i][0];
        const nr = r + KNIGHT_DELTAS[i][1];
        if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) continue;
        const occ = cells[(nr << 3) + nf];
        if (occ * sign <= 0) {
          mob++;
          if (Math.abs(nf - enemyKingF) <= 1 && Math.abs(nr - enemyKingR) <= 1) {
            hitsKingZone = true;
          }
        }
      }
      const mobBonus = (mob - 4) * 4;
      mgScore += sign * mobBonus;
      egScore += sign * mobBonus;
      if (hitsKingZone) {
        if (sign === 1) wAttackKingZoneUnits += 2;
        else bAttackKingZoneUnits += 2;
      }
    } else if (pt === PT_BISHOP) {
      for (let d = 0; d < 4; d++) {
        const df = DIAG_DIRS[d][0];
        const dr = DIAG_DIRS[d][1];
        let nf = f + df;
        let nr = r + dr;
        while (nf >= 0 && nf < 8 && nr >= 0 && nr < BOARD_RANKS) {
          const occ = cells[(nr << 3) + nf];
          if (occ * sign > 0) break;
          mob++;
          if (Math.abs(nf - enemyKingF) <= 1 && Math.abs(nr - enemyKingR) <= 1) {
            hitsKingZone = true;
          }
          if (occ !== EMPTY) break;
          nf += df;
          nr += dr;
        }
      }
      const mobBonus = (mob - 5) * 3;
      mgScore += sign * mobBonus;
      egScore += sign * mobBonus * 1.1;
      if (hitsKingZone) {
        if (sign === 1) wAttackKingZoneUnits += 2;
        else bAttackKingZoneUnits += 2;
      }
    } else if (pt === PT_ROOK) {
      for (let d = 0; d < 4; d++) {
        const df = ORTHO_DIRS[d][0];
        const dr = ORTHO_DIRS[d][1];
        for (let step = 1; step <= ROOK_MAX_RANGE; step++) {
          const nf = f + df * step;
          const nr = r + dr * step;
          if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) break;
          const occ = cells[(nr << 3) + nf];
          if (occ * sign > 0) break;
          mob++;
          if (Math.abs(nf - enemyKingF) <= 1 && Math.abs(nr - enemyKingR) <= 1) {
            hitsKingZone = true;
          }
          if (occ !== EMPTY) break;
        }
      }
      const mobBonus = (mob - 4) * 3.5;
      mgScore += sign * mobBonus;
      egScore += sign * mobBonus * 1.2;
      if (hitsKingZone) {
        if (sign === 1) wAttackKingZoneUnits += 3;
        else bAttackKingZoneUnits += 3;
      }
    } else if (pt === PT_QUEEN) {
      for (let d = 0; d < 8; d++) {
        const df = ALL_DIRS[d][0];
        const dr = ALL_DIRS[d][1];
        for (let step = 1; step <= QUEEN_MAX_RANGE; step++) {
          const nf = f + df * step;
          const nr = r + dr * step;
          if (nf < 0 || nf >= 8 || nr < 0 || nr >= BOARD_RANKS) break;
          const occ = cells[(nr << 3) + nf];
          if (occ * sign > 0) break;
          mob++;
          if (Math.abs(nf - enemyKingF) <= 1 && Math.abs(nr - enemyKingR) <= 1) {
            hitsKingZone = true;
          }
          if (occ !== EMPTY) break;
        }
      }
      const mobBonus = (mob - 8) * 2;
      mgScore += sign * mobBonus;
      egScore += sign * mobBonus * 1.1;
      if (hitsKingZone) {
        if (sign === 1) wAttackKingZoneUnits += 4;
        else bAttackKingZoneUnits += 4;
      }
    }
  }

  // Quadratic King Zone Danger (Stockfish-style scaling)
  const wDanger = Math.min(130, wAttackKingZoneUnits * wAttackKingZoneUnits * 4);
  const bDanger = Math.min(130, bAttackKingZoneUnits * bAttackKingZoneUnits * 4);
  mgScore += wDanger - bDanger;

  // Mild check tempo bonus
  if (isSqAttackedFast(cells, bKingSq, 1)) {
    mgScore += 22;
    egScore += 18;
  }
  if (isSqAttackedFast(cells, wKingSq, -1)) {
    mgScore -= 22;
    egScore -= 18;
  }

  // Taper between MG and EG
  const clampedPhase = Math.min(24, gamePhase);
  const mgWeight = clampedPhase;
  const egWeight = 24 - clampedPhase;
  const whiteCp = Math.round((mgScore * mgWeight + egScore * egWeight) / 24);

  return pos.side === 1 ? whiteCp : -whiteCp;
}

/**
 * Unified Stockfish evaluation in pawn units from `perspective` side.
 */
export function evaluateBoardStockfish(board: BoardPiecesMap, perspective: PieceColor): number {
  const pos = boardToFastPosition(board, perspective);
  return Math.round(evaluatePositionCentipawns(pos)) / 100;
}

// ============================================================================
// Transposition Table, Move Ordering, Quiescence + SEE, PVS Search
// ============================================================================

type TTFlag = 0 | 1 | 2; // 0 = EXACT, 1 = LOWER, 2 = UPPER

interface TTEntry {
  depth: number;
  flag: TTFlag;
  score: number; // centipawns, mate normalized to root
  bestMove: number;
}

interface SearchContext {
  tt: Map<number, TTEntry>;
  killers: Int32Array; // 2 * MAX_PLY
  history: Int32Array; // 160 * 160
  moveBuf: Int32Array; // MAX_PLY * 256
  maxTtSize: number;
  nodes: number;
  deadlineMs: number;
  aborted: boolean;
}

const MOVE_STRIDE = 256;

function createSearchContext(
  tt: Map<number, TTEntry>,
  deadlineMs: number,
  maxTtSize = DEFAULT_TT_ENTRIES
): SearchContext {
  return {
    tt,
    killers: new Int32Array(MAX_PLY * 2),
    history: new Int32Array(NUM_SQUARES * NUM_SQUARES),
    moveBuf: new Int32Array(MAX_PLY * MOVE_STRIDE),
    maxTtSize,
    nodes: 0,
    deadlineMs,
    aborted: false,
  };
}

function storeTT(
  tt: Map<number, TTEntry>,
  key: number,
  depth: number,
  flag: TTFlag,
  score: number,
  bestMove: number,
  ply: number,
  maxTtSize = DEFAULT_TT_ENTRIES
): void {
  if (tt.size >= maxTtSize) {
    // Evict oldest ~20% entries gently to avoid full cache wipe
    const evictCount = Math.max(20_000, Math.floor(maxTtSize * 0.2));
    let removed = 0;
    for (const k of tt.keys()) {
      tt.delete(k);
      if (++removed >= evictCount) break;
    }
  }
  // Normalize mate score to root-relative before storing
  let storedScore = score;
  if (storedScore >= MATE_CP - 200) storedScore += ply;
  else if (storedScore <= -(MATE_CP - 200)) storedScore -= ply;

  const existing = tt.get(key);
  if (existing && existing.depth > depth && flag !== 0) return;

  tt.set(key, {
    depth,
    flag,
    score: storedScore,
    bestMove: bestMove || existing?.bestMove || 0,
  });
}

function scoreMovesForOrdering(
  pos: FastPosition,
  moves: Int32Array,
  start: number,
  end: number,
  ttMove: number,
  ply: number,
  ctx: SearchContext,
  scoresOut: Int32Array
): void {
  const cells = pos.cells;
  const k1 = ctx.killers[ply * 2];
  const k2 = ctx.killers[ply * 2 + 1];

  for (let i = start; i < end; i++) {
    const m = moves[i];
    if (m === ttMove && ttMove !== 0) {
      scoresOut[i] = 10_000_000;
      continue;
    }
    const from = moveFrom(m);
    const to = moveTo(m);
    const promo = movePromo(m);
    const victim = cells[to];
    const attacker = cells[from];

    if (victim !== EMPTY || promo !== 0) {
      const victimPt = victim < 0 ? -victim : victim;
      const attackerPt = attacker < 0 ? -attacker : attacker;
      const see = seeMoveFast(pos, m);
      if (see >= -15) {
        scoresOut[i] = 2_000_000 + see * 10 + PT_CP[victimPt] - attackerPt + (promo === PT_QUEEN ? 900 : promo * 100);
      } else {
        // Losing captures go AFTER quiet moves
        scoresOut[i] = -500_000 + see * 10;
      }
      continue;
    }

    if (m === k1) {
      scoresOut[i] = 900_000;
    } else if (m === k2) {
      scoresOut[i] = 800_000;
    } else {
      scoresOut[i] = ctx.history[from * NUM_SQUARES + to];
    }
  }
}

function pickBestMoveIndex(
  moves: Int32Array,
  scores: Int32Array,
  idx: number,
  end: number
): number {
  let bestI = idx;
  let bestS = scores[idx];
  for (let j = idx + 1; j < end; j++) {
    if (scores[j] > bestS) {
      bestS = scores[j];
      bestI = j;
    }
  }
  if (bestI !== idx) {
    const tm = moves[idx];
    moves[idx] = moves[bestI];
    moves[bestI] = tm;
    const ts = scores[idx];
    scores[idx] = scores[bestI];
    scores[bestI] = ts;
  }
  return moves[idx];
}

const Q_SCORE_BUF = new Int32Array(MAX_PLY * MOVE_STRIDE);
const MAIN_SCORE_BUF = new Int32Array(MAX_PLY * MOVE_STRIDE);

function quiescenceFast(
  pos: FastPosition,
  alpha: number,
  beta: number,
  ply: number,
  qDepth: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && Date.now() >= ctx.deadlineMs) {
    ctx.aborted = true;
    return alpha;
  }

  const ownKingSq = pos.kingSq[pos.side === 1 ? 0 : 1];
  const oppKingSq = pos.kingSq[pos.side === 1 ? 1 : 0];
  if (ownKingSq < 0) return -MATE_CP + ply;
  if (oppKingSq < 0) return MATE_CP - ply;

  const oppSign: 1 | -1 = pos.side === 1 ? -1 : 1;
  const inCheck = isSqAttackedFast(pos.cells, ownKingSq, oppSign);

  if (ply >= MAX_PLY - 1) {
    return evaluatePositionCentipawns(pos);
  }

  const bufOffset = ply * MOVE_STRIDE;

  if (inCheck) {
    const end = generateLegalMovesFast(pos, ctx.moveBuf, bufOffset, false);
    if (end === bufOffset) return -MATE_CP + ply;
    if (qDepth <= -2) return evaluatePositionCentipawns(pos);

    scoreMovesForOrdering(pos, ctx.moveBuf, bufOffset, end, 0, ply, ctx, Q_SCORE_BUF);
    for (let i = bufOffset; i < end; i++) {
      const m = pickBestMoveIndex(ctx.moveBuf, Q_SCORE_BUF, i, end);
      const cap = makeMoveFast(pos, m);
      const score = -quiescenceFast(pos, -beta, -alpha, ply + 1, qDepth - 1, ctx);
      unmakeMoveFast(pos, m, cap);
      if (ctx.aborted) return alpha;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  const standPat = evaluatePositionCentipawns(pos);
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;
  if (qDepth <= 0) return alpha;

  // Delta pruning: if even capturing a Queen + margin can't raise alpha, prune
  if (standPat + 1050 < alpha) return alpha;

  const end = generateLegalMovesFast(pos, ctx.moveBuf, bufOffset, true);
  if (end === bufOffset) return alpha;

  scoreMovesForOrdering(pos, ctx.moveBuf, bufOffset, end, 0, ply, ctx, Q_SCORE_BUF);

  for (let i = bufOffset; i < end; i++) {
    const m = pickBestMoveIndex(ctx.moveBuf, Q_SCORE_BUF, i, end);
    const victim = pos.cells[moveTo(m)];
    const promo = movePromo(m);
    const victimPt = victim < 0 ? -victim : victim;
    const gainBound = PT_CP[victimPt] + (promo ? PT_CP[promo] - 100 : 0) + 180;
    if (standPat + gainBound < alpha) continue;

    // SEE pruning in quiescence: skip clearly losing captures!
    if (seeMoveFast(pos, m) < -20) continue;

    const cap = makeMoveFast(pos, m);
    const score = -quiescenceFast(pos, -beta, -alpha, ply + 1, qDepth - 1, ctx);
    unmakeMoveFast(pos, m, cap);

    if (ctx.aborted) return alpha;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamaxFast(
  pos: FastPosition,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  allowNull: boolean,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && Date.now() >= ctx.deadlineMs) {
    ctx.aborted = true;
    return alpha;
  }

  const ownKingSq = pos.kingSq[pos.side === 1 ? 0 : 1];
  const oppKingSq = pos.kingSq[pos.side === 1 ? 1 : 0];
  if (ownKingSq < 0) return -MATE_CP + ply;
  if (oppKingSq < 0) return MATE_CP - ply;

  const oppSign: 1 | -1 = pos.side === 1 ? -1 : 1;
  const inCheck = isSqAttackedFast(pos.cells, ownKingSq, oppSign);

  // Check extension (up to MAX_PLY safety)
  let effectiveDepth = depth;
  if (inCheck && ply < MAX_PLY - 4) {
    effectiveDepth = Math.max(1, effectiveDepth + (effectiveDepth <= 2 ? 1 : 0));
  }

  if (effectiveDepth <= 0 || ply >= MAX_PLY - 2) {
    return quiescenceFast(pos, alpha, beta, ply, 4, ctx);
  }

  // Mate distance pruning
  const mateAlpha = Math.max(alpha, -MATE_CP + ply);
  const mateBeta = Math.min(beta, MATE_CP - ply - 1);
  if (mateAlpha >= mateBeta) return mateAlpha;

  const key = positionKey(pos);
  const ttHit = ctx.tt.get(key);
  let ttMove = 0;
  if (ttHit) {
    ttMove = ttHit.bestMove;
    let ttScore = ttHit.score;
    if (ttScore >= MATE_CP - 200) ttScore -= ply;
    else if (ttScore <= -(MATE_CP - 200)) ttScore += ply;

    if (ttHit.depth >= effectiveDepth) {
      if (ttHit.flag === 0) return ttScore;
      if (ttHit.flag === 1 && ttScore > alpha) alpha = ttScore;
      else if (ttHit.flag === 2 && ttScore < beta) beta = ttScore;
      if (alpha >= beta) return ttScore;
    }
  }

  // Null-Move Pruning (skip when in check or very low non-king material)
  if (allowNull && !inCheck && effectiveDepth >= 3 && Math.abs(beta) < MATE_CP - 500) {
    let nonPawnMat = 0;
    for (let s = 0; s < NUM_SQUARES; s++) {
      const c = pos.cells[s];
      if (c * pos.side > 0) {
        const pt = c > 0 ? c : -c;
        if (pt >= PT_KNIGHT && pt <= PT_QUEEN) nonPawnMat += PT_CP[pt];
      }
    }
    if (nonPawnMat >= 500) {
      const R = effectiveDepth >= 6 ? 3 : 2;
      makeNullMoveFast(pos);
      const nullScore = -negamaxFast(
        pos,
        effectiveDepth - 1 - R,
        -beta,
        -beta + 1,
        ply + 1,
        false,
        ctx
      );
      makeNullMoveFast(pos);
      if (ctx.aborted) return alpha;
      if (nullScore >= beta) return beta;
    }
  }

  const bufOffset = ply * MOVE_STRIDE;
  const end = generateLegalMovesFast(pos, ctx.moveBuf, bufOffset, false);
  const numMoves = end - bufOffset;
  if (numMoves === 0) {
    return inCheck ? -MATE_CP + ply : 0;
  }

  scoreMovesForOrdering(pos, ctx.moveBuf, bufOffset, end, ttMove, ply, ctx, MAIN_SCORE_BUF);

  const origAlpha = alpha;
  let bestScore = -INF_CP;
  let bestMove = 0;
  let movesSearched = 0;

  for (let i = bufOffset; i < end; i++) {
    const m = pickBestMoveIndex(ctx.moveBuf, MAIN_SCORE_BUF, i, end);
    const isCapture = pos.cells[moveTo(m)] !== EMPTY;
    const isPromo = movePromo(m) !== 0;

    const cap = makeMoveFast(pos, m);
    const givesCheck = isSqAttackedFast(pos.cells, pos.kingSq[pos.side === 1 ? 0 : 1], -pos.side as 1 | -1);
    const isTactical = isCapture || isPromo || givesCheck;

    let score: number;
    if (movesSearched === 0) {
      score = -negamaxFast(pos, effectiveDepth - 1, -beta, -alpha, ply + 1, true, ctx);
    } else {
      // Late Move Reductions (LMR) on quiet non-check late moves
      let reduction = 0;
      if (effectiveDepth >= 3 && movesSearched >= 4 && !isTactical && !inCheck) {
        reduction = movesSearched >= 12 ? 2 : 1;
      }
      const nextDepth = Math.max(0, effectiveDepth - 1 - reduction);

      // PVS null-window scout search
      score = -negamaxFast(pos, nextDepth, -alpha - 1, -alpha, ply + 1, true, ctx);
      if (!ctx.aborted && score > alpha && (reduction > 0 || score < beta)) {
        score = -negamaxFast(pos, effectiveDepth - 1, -beta, -alpha, ply + 1, true, ctx);
      }
    }

    unmakeMoveFast(pos, m, cap);
    if (ctx.aborted) {
      return bestScore > -INF_CP ? bestScore : origAlpha;
    }

    movesSearched++;
    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
    if (score > alpha) {
      alpha = score;
    }
    if (alpha >= beta) {
      if (!isCapture && !isPromo && ply < MAX_PLY) {
        const kIdx = ply * 2;
        if (ctx.killers[kIdx] !== m) {
          ctx.killers[kIdx + 1] = ctx.killers[kIdx];
          ctx.killers[kIdx] = m;
        }
        const hIdx = moveFrom(m) * NUM_SQUARES + moveTo(m);
        ctx.history[hIdx] = Math.min(500_000, ctx.history[hIdx] + effectiveDepth * effectiveDepth);
      }
      break;
    }
  }

  const flag: TTFlag = bestScore <= origAlpha ? 2 : bestScore >= beta ? 1 : 0;
  storeTT(ctx.tt, key, effectiveDepth, flag, bestScore, bestMove, ply, ctx.maxTtSize);
  return bestScore;
}

function extractPvLineFast(
  board: BoardPiecesMap,
  color: PieceColor,
  tt: Map<number, TTEntry>,
  maxLen = 5
): MainBoardMove[] {
  const pos = boardToFastPosition(board, color);
  const line: MainBoardMove[] = [];
  const visited = new Set<number>();
  const tmpBuf = new Int32Array(256);

  for (let i = 0; i < maxLen; i++) {
    const k = positionKey(pos);
    if (visited.has(k)) break;
    visited.add(k);
    const entry = tt.get(k);
    if (!entry?.bestMove) break;

    const end = generateLegalMovesFast(pos, tmpBuf, 0, false);
    let found = false;
    for (let j = 0; j < end; j++) {
      if (tmpBuf[j] === entry.bestMove) {
        found = true;
        break;
      }
    }
    if (!found) break;
    line.push(toMainBoardMove(entry.bestMove));
    makeMoveFast(pos, entry.bestMove);
  }
  return line;
}

interface RootEvalEntry {
  move: MainBoardMove;
  moveCode: number;
  boardAfter: BoardPiecesMap;
  score: number; // pawn units (e.g. +1.45, MATE = ±1000)
  givesMate: boolean;
  givesCheck: boolean;
  capturedVal: number;
  seeCp: number;
}

interface DeepPositionResult {
  candidates: RootEvalEntry[];
  completedDepth: number;
  pvLine: MainBoardMove[];
  multiPvLines: MultiPvLine[];
}

function cpToPawnEval(cp: number): number {
  if (cp >= MATE_CP - 200) {
    const dist = Math.max(1, MATE_CP - cp);
    return 1000 - dist;
  }
  if (cp <= -(MATE_CP - 200)) {
    const dist = Math.max(1, MATE_CP + cp);
    return -(1000 - dist);
  }
  return Math.round(cp) / 100;
}

function analyzePositionDeep(
  board: BoardPiecesMap,
  actor: PieceColor,
  playedMove: MainBoardMove,
  tt: Map<number, TTEntry>,
  maxDepth: number,
  budgetMs: number,
  multiPv = 1,
  maxTtSize = DEFAULT_TT_ENTRIES
): DeepPositionResult {
  const pos = boardToFastPosition(board, actor);
  const opp: PieceColor = actor === 'white' ? 'black' : 'white';
  const pieceCount = Object.keys(board).length;
  const clampedMaxDepth = Math.max(1, Math.min(MAX_PLY - 6, maxDepth));
  const targetDepth = pieceCount <= 8 ? Math.min(MAX_PLY - 6, clampedMaxDepth + 1) : clampedMaxDepth;
  const effectiveMultiPv = Math.max(1, Math.min(5, multiPv));

  const rootBuf = new Int32Array(256);
  const rootEnd = generateLegalMovesFast(pos, rootBuf, 0, false);
  if (rootEnd === 0) {
    return { candidates: [], completedDepth: 0, pvLine: [], multiPvLines: [] };
  }

  const playedCode = fromMainBoardMove(playedMove);
  const rootKey = positionKey(pos);
  const ttBestMove = tt.get(rootKey)?.bestMove ?? 0;

  const rootEntries: Array<{
    moveCode: number;
    move: MainBoardMove;
    scoreCp: number;
    givesMate: boolean;
    givesCheck: boolean;
    capturedVal: number;
    seeCp: number;
    orderHint: number;
  }> = [];

  for (let i = 0; i < rootEnd; i++) {
    const mCode = rootBuf[i];
    const move = toMainBoardMove(mCode);
    const seeCp = seeMoveFast(pos, mCode);

    const cap = makeMoveFast(pos, mCode);
    const oppKingSq = pos.kingSq[pos.side === 1 ? 0 : 1];
    const oppInCheck = oppKingSq >= 0 && isSqAttackedFast(pos.cells, oppKingSq, -pos.side as 1 | -1);
    const checkBuf = new Int32Array(32);
    const givesMate = oppInCheck && generateLegalMovesFast(pos, checkBuf, 0, false) === 0;
    const quickCp = givesMate ? MATE_CP - 1 : -evaluatePositionCentipawns(pos);
    unmakeMoveFast(pos, mCode, cap);

    let orderHint = quickCp;
    if (mCode === ttBestMove) orderHint += 50_000;
    if (givesMate) orderHint += 200_000;
    if (board[move.to]) orderHint += 1_500 + seeCp;
    if (oppInCheck) orderHint += 600;

    rootEntries.push({
      moveCode: mCode,
      move,
      scoreCp: quickCp,
      givesMate,
      givesCheck: !givesMate && oppInCheck,
      capturedVal: board[move.to] ? PIECE_MATERIAL_VALUES[board[move.to].type] : 0,
      seeCp,
      orderHint,
    });
  }

  rootEntries.sort((a, b) => b.orderHint - a.orderHint);

  const deadlineMs = Date.now() + budgetMs;
  const ctx = createSearchContext(tt, deadlineMs, maxTtSize);

  let completedDepth = 0;

  // Depth 1: Run exact Quiescence (with SEE) on ALL legal root moves so every single move has a sound tactical baseline
  {
    const d1Scores = new Map<number, number>();
    let bestD1 = -INF_CP;
    let bestD1Move = 0;
    for (let i = 0; i < rootEntries.length; i++) {
      const e = rootEntries[i];
      let sc: number;
      if (e.givesMate) {
        sc = MATE_CP - 1;
      } else {
        const cap = makeMoveFast(pos, e.moveCode);
        sc = -quiescenceFast(pos, -INF_CP, INF_CP, 1, 4, ctx);
        unmakeMoveFast(pos, e.moveCode, cap);
      }
      if (ctx.aborted && i > 0 && d1Scores.has(playedCode)) break;
      d1Scores.set(e.moveCode, sc);
      if (sc > bestD1) {
        bestD1 = sc;
        bestD1Move = e.moveCode;
      }
    }
    for (const e of rootEntries) {
      const s = d1Scores.get(e.moveCode);
      if (s !== undefined) e.scoreCp = s;
    }
    rootEntries.sort((a, b) => b.scoreCp - a.scoreCp);
    completedDepth = 1;
    if (bestD1Move) {
      storeTT(tt, rootKey, 1, 0, rootEntries[0].scoreCp, bestD1Move, 0, maxTtSize);
    }
  }

  // Iterative Deepening Depth 2..targetDepth with PVS + Aspiration + Fair Parity Guarantee
  for (let depth = 2; depth <= targetDepth; depth++) {
    if (Date.now() >= deadlineMs - 10) break;
    if (rootEntries[0].scoreCp >= MATE_CP - 20) break;

    ctx.aborted = false;
    const prevBestCp = rootEntries[0].scoreCp;
    const nextScores = new Map<number, number>();
    let bestSoFar = -INF_CP;
    let bestMoveAtDepth = 0;
    let playedSearched = false;

    const quietLimit = depth === 2 ? 32 : depth === 3 ? 22 : 16;
    let quietCount = 0;

    for (let i = 0; i < rootEntries.length; i++) {
      const e = rootEntries[i];
      const isPlayed = e.moveCode === playedCode || sameMove(e.move, playedMove);
      const isTactical = e.givesMate || e.givesCheck || e.capturedVal > 0 || Boolean(e.move.promotion);

      if (!isTactical) quietCount++;
      const mustSearch =
        i < Math.max(12, effectiveMultiPv * 3) ||
        isPlayed ||
        isTactical ||
        quietCount <= quietLimit;
      if (!mustSearch) continue;

      let sc: number;
      if (e.givesMate) {
        sc = MATE_CP - 1;
      } else {
        const cap = makeMoveFast(pos, e.moveCode);

        if (i === 0) {
          // Aspiration window around previous depth score for PV move
          let aspAlpha = depth >= 3 && Math.abs(prevBestCp) < MATE_CP - 500 ? prevBestCp - 45 : -INF_CP;
          let aspBeta = depth >= 3 && Math.abs(prevBestCp) < MATE_CP - 500 ? prevBestCp + 45 : INF_CP;
          sc = -negamaxFast(pos, depth - 1, -aspBeta, -aspAlpha, 1, true, ctx);
          if (!ctx.aborted && (sc <= aspAlpha || sc >= aspBeta)) {
            sc = -negamaxFast(pos, depth - 1, -INF_CP, INF_CP, 1, true, ctx);
          }
        } else if (i < Math.max(5, effectiveMultiPv) || isPlayed) {
          // Exact window for top MultiPV candidates and playedMove (prevents fail-low bound distortion)
          sc = -negamaxFast(pos, depth - 1, -INF_CP, INF_CP, 1, true, ctx);
        } else {
          // PVS scout around current best - margin
          const floor = bestSoFar - 60;
          sc = -negamaxFast(pos, depth - 1, -floor, -floor + 1, 1, true, ctx);
          if (!ctx.aborted && sc >= floor) {
            sc = -negamaxFast(pos, depth - 1, -INF_CP, INF_CP, 1, true, ctx);
          }
        }

        unmakeMoveFast(pos, e.moveCode, cap);
      }

      if (ctx.aborted) break;

      nextScores.set(e.moveCode, sc);
      if (isPlayed) playedSearched = true;
      if (sc > bestSoFar) {
        bestSoFar = sc;
        bestMoveAtDepth = e.moveCode;
      }
    }

    // CRITICAL FAIRNESS: Only commit this depth if it completed cleanly AND playedMove was evaluated at this exact depth!
    if (ctx.aborted || (!playedSearched && rootEntries.some((r) => sameMove(r.move, playedMove)))) {
      break;
    }

    completedDepth = depth;
    for (const e of rootEntries) {
      const updated = nextScores.get(e.moveCode);
      if (updated !== undefined) e.scoreCp = updated;
    }
    rootEntries.sort((a, b) => b.scoreCp - a.scoreCp);

    if (bestMoveAtDepth) {
      storeTT(tt, rootKey, depth, 0, rootEntries[0].scoreCp, bestMoveAtDepth, 0, maxTtSize);
    }

    if (rootEntries[0].scoreCp >= MATE_CP - 10) break;
  }

  const pvLine = extractPvLineFast(board, actor, tt, 5);
  const candidates: RootEvalEntry[] = rootEntries.map((e, idx) => ({
    move: e.move,
    moveCode: e.moveCode,
    boardAfter:
      idx < Math.max(4, effectiveMultiPv) || e.moveCode === playedCode
        ? applyMainBoardMove(board, e.move.from, e.move.to, e.move.promotion ?? 'queen')
        : board,
    score: cpToPawnEval(e.scoreCp),
    givesMate: e.givesMate,
    givesCheck: e.givesCheck,
    capturedVal: e.capturedVal,
    seeCp: e.seeCp,
  }));

  const multiPvLines: MultiPvLine[] = [];
  const seenRoots = new Set<string>();
  for (const cand of candidates) {
    if (multiPvLines.length >= effectiveMultiPv) break;
    const key = `${cand.move.from}-${cand.move.to}-${cand.move.promotion ?? ''}`;
    if (seenRoots.has(key)) continue;
    seenRoots.add(key);
    const continuation =
      multiPvLines.length === 0 && pvLine.length > 0 && sameMove(pvLine[0], cand.move)
        ? pvLine.slice(0, 5)
        : [cand.move, ...extractPvLineFast(cand.boardAfter, opp, tt, 4)];
    multiPvLines.push({
      rank: multiPvLines.length + 1,
      move: cand.move,
      score: Math.round(cand.score * 100) / 100,
      pvLine: continuation,
      givesMate: cand.givesMate,
      notation: formatAnalysisMove(cand.move),
    });
  }

  return {
    candidates,
    completedDepth,
    pvLine,
    multiPvLines,
  };
}

// ============================================================================
// Stockfish / Lichess Win-Probability & Calibrated Move Classification
// ============================================================================

/**
 * Converts centipawn / pawn evaluation (from actor's perspective) into
 * expected Win% in [0, 100] using the Lichess / Stockfish sigmoid model.
 */
function evalToWinPercent(evalPawns: number): number {
  if (evalPawns >= 900) return 100;
  if (evalPawns <= -900) return 0;
  const clamped = Math.max(-25, Math.min(25, evalPawns));
  return 50 + 50 * (2 / (1 + Math.exp(-0.368 * clamped)) - 1);
}

/**
 * Standard Lichess accuracy curve driven by Win% loss [0..100].
 */
function moveAccuracyFromWinLoss(winLoss: number): number {
  if (winLoss <= 0.5) return 100;
  const acc = 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

function hasOpponentMateIn1(board: BoardPiecesMap, opp: PieceColor): boolean {
  const pos = boardToFastPosition(board, opp);
  const buf = new Int32Array(256);
  const end = generateLegalMovesFast(pos, buf, 0, false);
  const checkBuf = new Int32Array(32);
  for (let i = 0; i < end; i++) {
    const cap = makeMoveFast(pos, buf[i]);
    const actorKingSq = pos.kingSq[pos.side === 1 ? 0 : 1];
    const inCheck = actorKingSq >= 0 && isSqAttackedFast(pos.cells, actorKingSq, -pos.side as 1 | -1);
    const isMate = inCheck && generateLegalMovesFast(pos, checkBuf, 0, false) === 0;
    unmakeMoveFast(pos, buf[i], cap);
    if (isMate) return true;
  }
  return false;
}

function isForcedSacrificeForWin(
  before: BoardPiecesMap,
  move: MainBoardMove,
  after: BoardPiecesMap,
  actor: PieceColor,
  playedDeepScore: number,
  tt: Map<number, TTEntry>,
  givesCheckOrFork: boolean
): boolean {
  const movedPiece = before[move.from];
  if (!movedPiece || movedPiece.type === 'king' || movedPiece.type === 'worker') {
    return false;
  }

  const prevPos = boardToFastPosition(before, actor);
  const prevEvalPawns = cpToPawnEval(evaluatePositionCentipawns(prevPos));
  const movedVal = PIECE_MATERIAL_VALUES[move.promotion ?? movedPiece.type];
  const capturedVal = before[move.to] ? PIECE_MATERIAL_VALUES[before[move.to].type] : 0;

  const opp: PieceColor = actor === 'white' ? 'black' : 'white';
  const afterPos = boardToFastPosition(after, opp);
  const oppMoves = new Int32Array(256);
  const oppEnd = generateLegalMovesFast(afterPos, oppMoves, 0, true);
  const toSq = coordToSq(move.to);
  const givesCheck = isMainKingInCheck(after, opp);
  const ctx = createSearchContext(tt, Date.now() + 35);

  // 1. Direct Sacrifice: moved non-pawn (or promoting pawn) piece onto a square where opponent wins material statically
  if ((movedPiece.type !== 'pawn' || Boolean(move.promotion)) && movedVal > capturedVal + 0.5) {
    const captureIndices: number[] = [];
    for (let i = 0; i < oppEnd; i++) {
      if (moveTo(oppMoves[i]) === toSq) captureIndices.push(oppMoves[i]);
    }
    const seeCp = seeMoveFast(prevPos, fromMainBoardMove(move));
    if (captureIndices.length > 0 && seeCp <= -50) {
      let worstFollowCp = INF_CP;
      let createsMateChance = false;

      for (const cm of captureIndices.slice(0, 4)) {
        const cap = makeMoveFast(afterPos, cm);
        const followCp = negamaxFast(afterPos, 3, -INF_CP, INF_CP, 1, true, ctx);
        if (followCp >= MATE_CP - 20) createsMateChance = true;
        unmakeMoveFast(afterPos, cm, cap);
        if (followCp < worstFollowCp) worstFollowCp = followCp;
      }

      const worstFollowPawns = cpToPawnEval(worstFollowCp);
      const notTrivialDump = prevEvalPawns < 12.0 || createsMateChance || worstFollowPawns >= 900;
      if (
        notTrivialDump &&
        (createsMateChance ||
          (playedDeepScore >= 0.8 && worstFollowPawns >= (givesCheck ? 0.6 : 0.8)) ||
          (prevEvalPawns <= -1.0 && playedDeepScore >= -0.35 && worstFollowPawns >= -0.45))
      ) {
        return true;
      }
    }
  }

  // 2. Counter-sacrifice / Deflection: leave another valuable piece (>= 3.0) hanging while striking with check or fork
  if (givesCheckOrFork && prevEvalPawns < 10.0 && movedPiece.type !== 'pawn') {
    const oppSign: 1 | -1 = opp === 'white' ? 1 : -1;
    const exposedCaptures: Array<{ code: number; see: number }> = [];
    for (let i = 0; i < oppEnd; i++) {
      const cm = oppMoves[i];
      const capSq = moveTo(cm);
      if (capSq === toSq) continue;
      const cell = afterPos.cells[capSq];
      if (cell === EMPTY) continue;
      const pt = cell > 0 ? cell : -cell;
      if (pt < PT_KNIGHT || pt === PT_KING) continue;
      const capSee = seeCaptureTargetFast(afterPos, capSq, oppSign);
      if (capSee >= 180) {
        exposedCaptures.push({ code: cm, see: capSee });
      }
    }
    if (exposedCaptures.length > 0) {
      exposedCaptures.sort((a, b) => b.see - a.see);
      let worstOtherCp = INF_CP;
      let createsMateChance = false;
      for (const ec of exposedCaptures.slice(0, 2)) {
        const cap = makeMoveFast(afterPos, ec.code);
        const followCp = negamaxFast(afterPos, 3, -INF_CP, INF_CP, 1, true, ctx);
        if (followCp >= MATE_CP - 20) createsMateChance = true;
        unmakeMoveFast(afterPos, ec.code, cap);
        if (followCp < worstOtherCp) worstOtherCp = followCp;
      }
      const worstOtherPawns = cpToPawnEval(worstOtherCp);
      if (
        createsMateChance ||
        (playedDeepScore >= 1.2 && worstOtherPawns >= 1.1)
      ) {
        return true;
      }
    }
  }

  return false;
}

interface MoveFeatures {
  isCapture: boolean;
  isPromotion: boolean;
  givesCheck: boolean;
  givesMate: boolean;
  escapedThreat: boolean;
  rescuedAlly: boolean;
  createsFork: boolean;
  createsThreat: boolean;
  developsMinorOrCenter: boolean;
  improvesKingSafety: boolean;
  hungSquareName: string | null;
  hungPieceName: string | null;
  hungLossPawns: number;
}

function inspectMoveFeatures(
  prevBoard: BoardPiecesMap,
  nextBoard: BoardPiecesMap,
  move: MainBoardMove,
  actor: PieceColor,
  wasInCheck: boolean
): MoveFeatures {
  const opp: PieceColor = actor === 'white' ? 'black' : 'white';
  const piece = prevBoard[move.from];
  const afterPiece = nextBoard[move.to];
  const isCapture = Boolean(prevBoard[move.to]);
  const isPromotion = Boolean(
    move.promotion ||
      (piece?.type === 'pawn' && isMainPawnPromotionMove(prevBoard, move.from, move.to))
  );
  const givesCheck = isMainKingInCheck(nextBoard, opp);
  const givesMate = isMainCheckmate(nextBoard, opp);

  const prevPos = boardToFastPosition(prevBoard, actor);
  const nextPos = boardToFastPosition(nextBoard, opp);
  const fromSq = coordToSq(move.from);
  const toSq = coordToSq(move.to);

  const wasAttacked = Boolean(
    piece &&
      piece.type !== 'king' &&
      fromSq >= 0 &&
      seeCaptureTargetFast(prevPos, fromSq, opp === 'white' ? 1 : -1) > 20
  );
  const oppSeeOnMoved =
    afterPiece && afterPiece.type !== 'king' && toSq >= 0
      ? seeCaptureTargetFast(nextPos, toSq, opp === 'white' ? 1 : -1)
      : 0;
  const escapedThreat = wasAttacked && oppSeeOnMoved <= 0;

  let rescuedAlly = wasInCheck;
  if (!rescuedAlly) {
    for (const [sq, p] of Object.entries(prevBoard)) {
      if (p.color !== actor || p.type === 'king' || sq === move.from) continue;
      const cSq = coordToSq(sq);
      if (cSq < 0) continue;
      const prevLose = seeCaptureTargetFast(prevPos, cSq, opp === 'white' ? 1 : -1);
      if (prevLose >= 90) {
        const nextLose = seeCaptureTargetFast(nextPos, cSq, opp === 'white' ? 1 : -1);
        if (nextLose < prevLose - 50) {
          rescuedAlly = true;
          break;
        }
      }
    }
  }

  // Detect forks / threats created by moved piece
  let attackedTargets = 0;
  let highThreat = false;
  const effType = afterPiece?.type ?? piece?.type;
  if (effType && effType !== 'king') {
    const tmpPos = boardToFastPosition(nextBoard, actor);
    const tmpBuf = new Int32Array(256);
    const end = generateLegalMovesFast(tmpPos, tmpBuf, 0, true);
    for (let i = 0; i < end; i++) {
      if (moveFrom(tmpBuf[i]) !== toSq) continue;
      const targetSq = moveTo(tmpBuf[i]);
      const targetCode = tmpPos.cells[targetSq];
      if (targetCode !== EMPTY) {
        attackedTargets++;
        if (seeMoveFast(tmpPos, tmpBuf[i]) >= 80) highThreat = true;
      }
    }
  }
  const createsFork = attackedTargets >= 2 || (givesCheck && attackedTargets >= 1);
  const createsThreat = createsFork || highThreat;

  // Check if ANY friendly piece on nextBoard is left clearly hanging for >= 1.5 pawns
  let hungSquareName: string | null = null;
  let hungPieceName: string | null = null;
  let hungLossCp = 0;
  const oppSign: 1 | -1 = opp === 'white' ? 1 : -1;
  for (const [sq, p] of Object.entries(nextBoard)) {
    if (p.color !== actor || p.type === 'king') continue;
    const cSq = coordToSq(sq);
    if (cSq < 0) continue;
    const seeLoss = seeCaptureTargetFast(nextPos, cSq, oppSign);
    if (seeLoss > hungLossCp && seeLoss >= 150) {
      hungLossCp = seeLoss;
      hungSquareName = sq;
      hungPieceName = PIECE_VI_NAMES[p.type];
    }
  }

  const fromPos = parseSquare(move.from);
  const toPos = parseSquare(move.to);
  const developsMinorOrCenter = Boolean(
    piece &&
      piece.type !== 'king' &&
      fromPos &&
      toPos &&
      ((piece.type === 'knight' || piece.type === 'bishop') ||
        (piece.type === 'pawn' && toPos.fileIndex >= 2 && toPos.fileIndex <= 5) ||
        (toPos.fileIndex >= 2 && toPos.fileIndex <= 5 && toPos.rank >= 4 && toPos.rank <= 17))
  );

  const improvesKingSafety = Boolean(
    (piece?.type === 'king' && !wasInCheck && !isMainSquareAttacked(nextBoard, move.to, opp)) ||
      defendsOwnKingZone(nextBoard, move.to, actor)
  );

  return {
    isCapture,
    isPromotion,
    givesCheck,
    givesMate,
    escapedThreat,
    rescuedAlly,
    createsFork,
    createsThreat,
    developsMinorOrCenter,
    improvesKingSafety,
    hungSquareName,
    hungPieceName,
    hungLossPawns: Math.round(hungLossCp) / 100,
  };
}

function defendsOwnKingZone(board: BoardPiecesMap, coord: string, actor: PieceColor): boolean {
  const pos = parseSquare(coord);
  if (!pos) return false;
  const kingRankRange = actor === 'white' ? pos.rank <= 5 : pos.rank >= 16;
  return kingRankRange && !isMainSquareAttacked(board, coord, actor === 'white' ? 'black' : 'white');
}

function buildPositiveExplanation(
  grade: MoveGrade,
  move: MainBoardMove,
  features: MoveFeatures,
  prevBoard: BoardPiecesMap
): string {
  const movedPiece = prevBoard[move.from];
  const pieceLabel = movedPiece ? PIECE_VI_NAMES[movedPiece.type] : 'Quân';
  const capturedPiece = prevBoard[move.to];
  const capLabel = capturedPiece ? PIECE_VI_NAMES[capturedPiece.type] : '';

  if (features.givesMate) {
    return move.promotion
      ? `Phong ${PROMO_NAMES[move.promotion]} chiếu hết, khép lại ván đấu!`
      : `${pieceLabel} ${move.to} chiếu hết, kết thúc ván đấu!`;
  }

  if (grade === 'brilliant') {
    return `Nước thí ${pieceLabel} tại ${move.to} đầy tính toán! Nếu đối thủ ăn quân sẽ rơi vào đòn phản công hoặc lưới chiếu hết.`;
  }

  if (grade === 'book') {
    if (movedPiece?.type === 'king' && (move.to === 'g1' || move.to === 'g20')) {
      return `Nước đi sách giáo khoa: Vua nhập góc ${move.to.toUpperCase()} chuẩn xác, thiết lập trận địa phòng thủ 3 tốt vững như bàn thạch.`;
    }
    if (movedPiece?.type === 'king') {
      return `Nước đi sách giáo khoa: Vua di chuyển tới ${move.to.toUpperCase()} an toàn, tránh xa các đường tấn công trung tâm.`;
    }
    return `Nước đi sách giáo khoa: Phát triển ${pieceLabel} tới ${move.to}, củng cố thế trận theo bài bản khai cuộc.`;
  }

  if (features.isPromotion && move.promotion) {
    return `Phong ${PROMO_NAMES[move.promotion]} tại ${move.to}, gia tăng áp lực tấn công vượt trội.`;
  }

  if (features.createsFork) {
    return `${pieceLabel} tiến tới ${move.to} tạo đòn tấn công đôi, gây sức ép đồng thời lên nhiều mục tiêu.`;
  }

  if (features.escapedThreat && features.isCapture) {
    return `Vừa rút ${pieceLabel} khỏi nguy hiểm vừa ăn ${capLabel} tại ${move.to}, chuyển hóa thế trận hiệu quả.`;
  }

  if (features.escapedThreat) {
    return `Rút ${pieceLabel} về ${move.to} an toàn, hóa giải đe dọa mất quân của đối thủ.`;
  }

  if (features.rescuedAlly) {
    return `Nước phòng ngự chuẩn xác — che chắn kịp thời cho quân bị uy hiếp và giữ vững cấu trúc.`;
  }

  if (features.isCapture && capLabel) {
    return `Ăn ${capLabel} tại ${move.to} có lợi về thế trận và duy trì nhịp kiểm soát.`;
  }

  if (features.givesCheck) {
    return `Chiếu Vua đối thủ tại ${move.to}, giành thế chủ động và ép đối phương phòng thủ.`;
  }

  if (features.createsThreat) {
    return `Đưa ${pieceLabel} tới ${move.to} tạo mối đe dọa trực tiếp và cải thiện phối hợp quân.`;
  }

  if (grade === 'great') {
    return `Nước đi duy nhất và sắc bén (${pieceLabel} ${move.to}), tạo khác biệt rõ rệt cho thế cờ.`;
  }

  if (grade === 'best') {
    return `${pieceLabel} đi ${move.to} là lựa chọn tối ưu nhất, cân bằng tốt giữa phát triển, tấn công và an toàn Vua.`;
  }

  if (grade === 'excellent') {
    return `${pieceLabel} đi ${move.to} rất chắc chắn, giữ nguyên cấu trúc vững vàng và gần như tối ưu.`;
  }

  return features.improvesKingSafety
    ? `Nước ${pieceLabel} → ${move.to} giữ an toàn cho Vua và duy trì thế cờ ổn định.`
    : `Nước ${pieceLabel} → ${move.to} hợp lý, giữ thế trận cân bằng không để lộ sơ hở.`;
}

function buildNegativeExplanation(
  grade: 'inaccuracy' | 'mistake' | 'miss' | 'blunder',
  move: MainBoardMove,
  bestMove: MainBoardMove | undefined,
  features: MoveFeatures,
  prevBoard: BoardPiecesMap,
  winLoss: number,
  allowsOppMateIn1: boolean,
  allowsForcedMate: boolean,
  missedMate: boolean,
  missedFreeCapture: boolean,
  isExactRepeat: boolean
): string {
  const bestHint = bestMove ? formatAnalysisMove(bestMove) : '';
  const bestSuffix = bestHint ? ` Lựa chọn tốt hơn là ${bestHint}.` : '';
  const movedPiece = prevBoard[move.from];
  const movedName = movedPiece ? PIECE_VI_NAMES[movedPiece.type] : 'quân';

  if (allowsOppMateIn1) {
    return `Để lộ đòn chiếu hết ngay nước sau! Cần ưu tiên phòng thủ bằng ${bestHint || 'nước che chắn'}.`;
  }
  if (allowsForcedMate) {
    return `Mở đường cho đối thủ ép chiếu hết bắt buộc.${bestSuffix}`;
  }
  if (missedMate) {
    return `Bỏ lỡ đòn chiếu hết bắt buộc! Đáng lẽ nên đi ${bestHint}.`;
  }
  if (missedFreeCapture && bestMove) {
    const missedCap = prevBoard[bestMove.to];
    const capName = missedCap ? PIECE_VI_NAMES[missedCap.type] : 'quân';
    return `Bỏ lỡ cơ hội ăn ${capName} tại ${bestMove.to} (${bestHint}) để giành lợi thế rõ rệt.`;
  }

  if (features.hungSquareName && features.hungPieceName && features.hungLossPawns >= 1.5) {
    const prefix = grade === 'blunder' ? 'Sai lầm nghiêm trọng — ' : grade === 'mistake' ? 'Sai lầm — ' : '';
    return `${prefix}để mất ${features.hungPieceName} tại ${features.hungSquareName} (lỗ ~${features.hungLossPawns.toFixed(1)} điểm) do thiếu quân bảo vệ.${bestSuffix}`;
  }

  if (isExactRepeat) {
    return `Lặp lại thế cờ trước đó làm chậm nhịp triển khai.${bestSuffix}`;
  }

  const lossPct = Math.round(winLoss);
  if (grade === 'blunder') {
    return `Nước ${movedName} → ${move.to} khiến cục diện đảo chiều mạnh (giảm ~${lossPct}% cơ hội thắng).${bestSuffix}`;
  }
  if (grade === 'mistake') {
    return `Nước ${movedName} → ${move.to} làm suy giảm đáng kể thế trận (giảm ~${lossPct}% cơ hội thắng).${bestSuffix}`;
  }
  return `Nước ${movedName} → ${move.to} hơi chậm nhịp hơn phương án tối ưu (giảm ~${lossPct}% cơ hội).${bestSuffix}`;
}

/**
 * Full Stockfish-architecture post-game analysis engine for the 8×20 tactical chess board:
 * Iterative Deepening + PVS + Aspiration Windows + Null-Move + LMR + Check Extensions +
 * Transposition Table + Static Exchange Evaluation (SEE) + Win-Probability Grading.
 */
export function analyzeMatchFrames(
  frames: ReplayFrame[],
  options: AnalyzeOptions = {}
): MatchAnalysisReport {
  const resolvedConfig = resolveSafeAnalysisConfig({
    threads: options.threads ?? 1,
    hashMb: options.hashMb ?? 1024,
    multiPv: options.multiPv ?? 1,
    maxDepth: options.maxDepth ?? 5,
    moveBudgetMs: options.moveBudgetMs ?? 150,
  });
  const maxDepth = resolvedConfig.effectiveMaxDepth;
  const moveBudgetMs = resolvedConfig.moveBudgetMs;
  const multiPv = resolvedConfig.effectiveMultiPv;
  const maxTtSize = resolvedConfig.effectiveHashEntries;
  const onProgress = options.onProgress;

  const whiteCounts = emptyCounts();
  const blackCounts = emptyCounts();
  const whiteAccSamples: number[] = [];
  const blackAccSamples: number[] = [];
  const results: FrameAnalysis[] = [];

  const sharedTT = new Map<number, TTEntry>();

  let moveCounter = 0;
  const boardRepeatCounts: Record<PieceColor, Map<string, number>> = {
    white: new Map<string, number>(),
    black: new Map<string, number>(),
  };

  if (frames[0]) {
    const initSig = boardSignature(frames[0].board);
    boardRepeatCounts.white.set(initSig, 1);
    boardRepeatCounts.black.set(initSig, 1);
  }

  const totalFrames = Math.max(1, frames.length);

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    if (i === 0 || frame.actor === 'system') {
      const evalW = evaluateBoardStockfish(frame.board, 'white');
      results.push({
        frameIndex: i,
        kind: 'system',
        actor: frame.actor,
        evalAfterWhite: evalW,
        evalLoss: 0,
        explanation: frame.label,
      });
      onProgress?.({
        completed: i + 1,
        total: totalFrames,
        percent: Math.round(((i + 1) / totalFrames) * 100),
      });
      continue;
    }

    const prevBoard = frames[i - 1].board;
    const actor = frame.actor;
    const opp: PieceColor = actor === 'white' ? 'black' : 'white';
    const detected = detectMoveBetweenBoards(prevBoard, frame.board, actor);

    if (!detected) {
      // Summon frame: Analyze summon action with full tactical Stockfish & opening evaluation
      const addedSq = Object.keys(frame.board).find((sq) => !prevBoard[sq]);
      const summonedPiece = addedSq ? frame.board[addedSq] : undefined;
      const evalW = evaluateBoardStockfish(frame.board, 'white');
      const sig = boardSignature(frame.board);
      boardRepeatCounts[actor].set(sig, 1);

      let grade: MoveGrade;
      let summonExplanation: string;

      const isOpeningPhase = moveCounter <= 12 || i <= 14;
      const isDefensivePawnSummon = Boolean(
        summonedPiece?.type === 'pawn' &&
          addedSq !== undefined &&
          (addedSq.startsWith('f') || addedSq.startsWith('g') || addedSq.startsWith('h'))
      );
      const isHomeSummon = Boolean(
        addedSq !== undefined &&
          ((actor === 'white' && (parseSquare(addedSq)?.rank ?? 99) <= 3) ||
            (actor === 'black' && (parseSquare(addedSq)?.rank ?? 0) >= 18))
      );
      const isAttackedWithoutDefense = Boolean(
        addedSq !== undefined &&
          isMainSquareAttacked(frame.board, addedSq, opp) &&
          !isMainSquareAttacked(frame.board, addedSq, actor)
      );
      const givesCheck = isMainKingInCheck(frame.board, opp);

      if (isOpeningPhase && isDefensivePawnSummon) {
        grade = 'book';
        summonExplanation = `Nước đi sách giáo khoa: Triệu hồi Tốt tại ${addedSq}, thiết lập phòng tuyến 3 tốt che chắn toàn diện cho Vua ${actor === 'white' ? 'G1' : 'G20'}.`;
      } else if (
        isOpeningPhase &&
        isHomeSummon &&
        (summonedPiece?.type === 'pawn' ||
          summonedPiece?.type === 'knight' ||
          summonedPiece?.type === 'bishop')
      ) {
        grade = 'book';
        summonExplanation = `Nước đi sách giáo khoa: Triệu hồi ${PIECE_VI_NAMES[summonedPiece?.type ?? 'pawn']} tại ${addedSq}, triển khai lực lượng theo bài bản khai cuộc.`;
      } else if (
        isAttackedWithoutDefense &&
        (summonedPiece?.type === 'queen' || summonedPiece?.type === 'rook')
      ) {
        grade = 'blunder';
        summonExplanation = `Sai lầm: Triệu hồi ${PIECE_VI_NAMES[summonedPiece?.type ?? 'pawn']} tại ${addedSq} rơi thẳng vào tầm tấn công của đối thủ mà không có quân bảo vệ.`;
      } else if (isAttackedWithoutDefense) {
        grade = 'inaccuracy';
        summonExplanation = `Thiếu chính xác: Triệu hồi ${PIECE_VI_NAMES[summonedPiece?.type ?? 'pawn']} tại ${addedSq} khi vị trí này đang bị đối thủ kiểm soát.`;
      } else if (givesCheck) {
        grade = 'great';
        summonExplanation = `Tuyệt vời: Triệu hồi ${PIECE_VI_NAMES[summonedPiece?.type ?? 'pawn']} tại ${addedSq} chiếu Vua đối phương, lập tức tạo thế công dồn dập!`;
      } else {
        const pos = addedSq ? parseSquare(addedSq) : null;
        if (pos && pos.rank >= 6 && pos.rank <= 15) {
          grade = 'best';
          summonExplanation = `Tốt nhất: Triệu hồi ${PIECE_VI_NAMES[summonedPiece?.type ?? 'pawn']} tại ${addedSq} chiếm lĩnh vị trí chiến lược, gia tăng hỏa lực kiểm soát trung tâm.`;
        } else {
          grade = 'excellent';
          summonExplanation = `Xuất sắc: Triệu hồi ${PIECE_VI_NAMES[summonedPiece?.type ?? 'pawn']} tại ${addedSq} bổ sung quân lực hiệu quả vào trận địa.`;
        }
      }

      const effectiveWinLoss = grade === 'blunder' ? 25 : grade === 'inaccuracy' ? 6 : 0;
      const acc = moveAccuracyFromWinLoss(effectiveWinLoss);
      if (actor === 'white') {
        whiteCounts[grade] += 1;
        whiteAccSamples.push(acc);
      } else {
        blackCounts[grade] += 1;
        blackAccSamples.push(acc);
      }

      results.push({
        frameIndex: i,
        kind: 'summon',
        actor,
        to: addedSq,
        grade,
        evalAfterWhite: evalW,
        evalLoss: grade === 'blunder' ? 2.5 : 0,
        explanation: summonExplanation,
      });
      onProgress?.({
        completed: i + 1,
        total: totalFrames,
        percent: Math.round(((i + 1) / totalFrames) * 100),
      });
      continue;
    }

    moveCounter += 1;
    const wasInCheck = isMainKingInCheck(prevBoard, actor);
    const playedSig = boardSignature(frame.board);
    const seenBeforeCount = boardRepeatCounts[actor].get(playedSig) ?? 0;
    const isExactBoardRepeat = seenBeforeCount >= 1;

    // Deep Iterative-Deepening Stockfish search on prevBoard
    const deep = analyzePositionDeep(
      prevBoard,
      actor,
      detected,
      sharedTT,
      maxDepth,
      moveBudgetMs,
      multiPv,
      maxTtSize
    );

    const bestEntry = deep.candidates[0];
    const secondEntry = deep.candidates[1];
    const bestNonRepeatEntry =
      deep.candidates.find((c) => (boardRepeatCounts[actor].get(boardSignature(c.boardAfter)) ?? 0) === 0) ??
      bestEntry;

    const playedEntry = deep.candidates.find((c) => sameMove(c.move, detected));

    let playedScore = playedEntry?.score;
    if (playedScore === undefined) {
      // Fallback exact evaluation at completedDepth - 1 if move wasn't in legal list
      const afterPos = boardToFastPosition(frame.board, opp);
      const fbCtx = createSearchContext(sharedTT, Date.now() + 50);
      const fbCp = -negamaxFast(
        afterPos,
        Math.max(1, deep.completedDepth - 1),
        -INF_CP,
        INF_CP,
        1,
        true,
        fbCtx
      );
      playedScore = cpToPawnEval(fbCp);
    }

    const bestScore = bestEntry ? bestEntry.score : playedScore;
    const rawEvalLoss = Math.max(0, bestScore - playedScore);

    // Win-probability loss (Stockfish / Lichess gold standard)
    const winBest = evalToWinPercent(bestScore);
    const winPlayed = evalToWinPercent(playedScore);
    const winLoss = Math.max(0, winBest - winPlayed);
    const winSecond = secondEntry ? evalToWinPercent(secondEntry.score) : winBest;
    const winGapToSecond = Math.max(0, winBest - winSecond);

    const evalAfterWhite = actor === 'white' ? playedScore : -playedScore;
    const givesMate = isMainCheckmate(frame.board, opp);

    const features = inspectMoveFeatures(prevBoard, frame.board, detected, actor, wasInCheck);

    const isBestMove = Boolean(
      bestEntry && (sameMove(bestEntry.move, detected) || (winLoss <= 0.7 && rawEvalLoss <= 0.12))
    );

    const allowsOppMateIn1 = !givesMate && hasOpponentMateIn1(frame.board, opp);
    const allowsForcedMate =
      !givesMate && playedScore <= -900 && bestScore > -900;
    const bestPreventsMate = bestEntry
      ? !hasOpponentMateIn1(bestEntry.boardAfter, opp) && bestEntry.score > -900
      : true;
    const missedMate = Boolean(
      !givesMate &&
        bestEntry &&
        (bestEntry.givesMate || bestScore >= 900) &&
        playedScore < 900
    );
    const missedFreeCapture = Boolean(
      !isBestMove &&
        bestEntry &&
        bestEntry.capturedVal >= 3 &&
        bestEntry.seeCp >= 260 &&
        (!playedEntry || playedEntry.capturedVal < bestEntry.capturedVal) &&
        winLoss >= 11 &&
        rawEvalLoss >= 2.0
    );

    // Only flag repetition when exact board repeats AND there is a genuinely stronger move
    const penalizeRepeat = Boolean(
      !givesMate &&
        !wasInCheck &&
        !features.isCapture &&
        !features.isPromotion &&
        isExactBoardRepeat &&
        winLoss >= 3.0 &&
        rawEvalLoss >= 0.35
    );

    const bestMove = penalizeRepeat ? bestNonRepeatEntry?.move : bestEntry?.move;

    const isKingOpeningMove = Boolean(
      detected &&
        prevBoard[detected.from]?.type === 'king' &&
        !wasInCheck &&
        !isMainSquareAttacked(frame.board, detected.to, opp) &&
        (detected.to === 'g1' ||
          detected.to === 'g20' ||
          detected.to === 'f1' ||
          detected.to === 'f20' ||
          detected.to === 'c1' ||
          detected.to === 'c20' ||
          detected.to === 'b1' ||
          detected.to === 'b20')
    );

    const isBookOpening =
      moveCounter <= 12 &&
      !givesMate &&
      !features.givesCheck &&
      !penalizeRepeat &&
      winLoss <= 4.0 &&
      rawEvalLoss <= 0.65 &&
      features.hungLossPawns < 1.0 &&
      (features.developsMinorOrCenter || isKingOpeningMove || features.improvesKingSafety);

    const isBrilliant =
      !penalizeRepeat &&
      !allowsOppMateIn1 &&
      !allowsForcedMate &&
      winLoss <= 2.5 &&
      rawEvalLoss <= 0.35 &&
      isForcedSacrificeForWin(
        prevBoard,
        detected,
        frame.board,
        actor,
        playedScore,
        sharedTT,
        features.givesCheck || features.createsFork
      );

    let grade: MoveGrade;
    let explanation: string;

    if (isBrilliant) {
      grade = 'brilliant';
      explanation = buildPositiveExplanation(grade, detected, features, prevBoard);
    } else if (givesMate) {
      grade = 'best';
      explanation = buildPositiveExplanation(grade, detected, features, prevBoard);
    } else if ((allowsOppMateIn1 || allowsForcedMate) && bestPreventsMate) {
      grade = 'blunder';
      explanation = buildNegativeExplanation(
        grade,
        detected,
        bestMove,
        features,
        prevBoard,
        winLoss,
        allowsOppMateIn1,
        allowsForcedMate,
        false,
        false,
        false
      );
    } else if (missedMate) {
      grade = 'miss';
      explanation = buildNegativeExplanation(
        grade,
        detected,
        bestEntry?.move,
        features,
        prevBoard,
        winLoss,
        false,
        false,
        true,
        false,
        false
      );
    } else if (
      winLoss >= 20 ||
      (features.hungLossPawns >= 4.5 && rawEvalLoss >= 3.5 && winLoss >= 14)
    ) {
      grade = 'blunder';
      explanation = buildNegativeExplanation(
        grade,
        detected,
        bestMove,
        features,
        prevBoard,
        winLoss,
        false,
        false,
        false,
        false,
        false
      );
    } else if (missedFreeCapture) {
      grade = 'miss';
      explanation = buildNegativeExplanation(
        grade,
        detected,
        bestEntry?.move,
        features,
        prevBoard,
        winLoss,
        false,
        false,
        false,
        true,
        false
      );
    } else if (winLoss >= 10.0 && rawEvalLoss >= 1.15) {
      grade = 'mistake';
      explanation = buildNegativeExplanation(
        grade,
        detected,
        bestMove,
        features,
        prevBoard,
        winLoss,
        false,
        false,
        false,
        false,
        false
      );
    } else if ((winLoss >= 5.0 && rawEvalLoss >= 0.65) || penalizeRepeat) {
      grade = 'inaccuracy';
      explanation = buildNegativeExplanation(
        grade,
        detected,
        bestMove,
        features,
        prevBoard,
        winLoss,
        false,
        false,
        false,
        false,
        penalizeRepeat
      );
    } else if (isBookOpening) {
      grade = 'book';
      explanation = buildPositiveExplanation(grade, detected, features, prevBoard);
    } else if (
      isBestMove &&
      (winGapToSecond >= 7.5 ||
        ((features.givesCheck || features.createsFork || features.isPromotion || features.escapedThreat) &&
          winGapToSecond >= 3.5))
    ) {
      grade = 'great';
      explanation = buildPositiveExplanation(grade, detected, features, prevBoard);
    } else if (isBestMove) {
      grade = 'best';
      explanation = buildPositiveExplanation(grade, detected, features, prevBoard);
    } else if (winLoss <= 2.4 || rawEvalLoss <= 0.32) {
      grade = 'excellent';
      explanation = buildPositiveExplanation(grade, detected, features, prevBoard);
    } else {
      grade = 'good';
      explanation = buildPositiveExplanation(grade, detected, features, prevBoard);
    }

    boardRepeatCounts[actor].set(playedSig, seenBeforeCount + 1);

    const effectiveWinLoss =
      allowsOppMateIn1 || allowsForcedMate ? Math.max(winLoss, 45) : winLoss;
    const acc = moveAccuracyFromWinLoss(effectiveWinLoss);
    if (actor === 'white') {
      whiteCounts[grade] += 1;
      whiteAccSamples.push(acc);
    } else {
      blackCounts[grade] += 1;
      blackAccSamples.push(acc);
    }

    const bestPv =
      bestMove && !sameMove(bestMove, detected)
        ? deep.pvLine.length > 0 && sameMove(deep.pvLine[0], bestMove)
          ? deep.pvLine
          : [bestMove]
        : deep.pvLine;

    results.push({
      frameIndex: i,
      kind: 'move',
      actor,
      from: detected.from,
      to: detected.to,
      promotion: detected.promotion,
      grade,
      bestMove:
        (grade === 'inaccuracy' ||
          grade === 'mistake' ||
          grade === 'miss' ||
          grade === 'blunder') &&
        bestMove &&
        !sameMove(bestMove, detected)
          ? bestMove
          : undefined,
      pvLine: bestPv.slice(0, 4),
      multiPvLines: deep.multiPvLines,
      searchDepth: deep.completedDepth,
      evalAfterWhite,
      evalLoss: Math.round(rawEvalLoss * 100) / 100,
      explanation,
    });

    onProgress?.({
      completed: i + 1,
      total: totalFrames,
      percent: Math.round(((i + 1) / totalFrames) * 100),
    });
  }

  const avg = (arr: number[]) =>
    arr.length === 0 ? 0 : Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10;

  return {
    frames: results,
    whiteAccuracy: avg(whiteAccSamples),
    blackAccuracy: avg(blackAccSamples),
    whiteCounts,
    blackCounts,
    engineConfig: resolvedConfig,
  };
}

export interface MultiPvPositionReport {
  evalWhite: number;
  evalActor: number;
  completedDepth: number;
  multiPvLines: MultiPvLine[];
  config: ResolvedAnalysisConfig;
}

export function analyzeSinglePositionMultiPv(
  board: BoardPiecesMap,
  actor: PieceColor,
  options: Partial<AnalysisEngineConfig> = {},
  sharedTT?: Map<number, TTEntry>
): MultiPvPositionReport {
  const config = resolveSafeAnalysisConfig({
    ...DEFAULT_PRO_ANALYSIS_CONFIG,
    ...options,
  });
  const tt = sharedTT ?? new Map<number, TTEntry>();
  const kingSq = findMainKingSquare(board, actor) ?? (actor === 'white' ? 'e1' : 'e20');
  const dummyMove: MainBoardMove = { from: kingSq, to: kingSq };
  const deep = analyzePositionDeep(
    board,
    actor,
    dummyMove,
    tt,
    config.effectiveMaxDepth,
    config.moveBudgetMs,
    config.effectiveMultiPv,
    config.effectiveHashEntries
  );
  const top = deep.candidates[0];
  const evalActor = top ? top.score : evaluateBoardStockfish(board, actor);
  const evalWhite = actor === 'white' ? evalActor : -evalActor;

  return {
    evalWhite: Math.round(evalWhite * 100) / 100,
    evalActor: Math.round(evalActor * 100) / 100,
    completedDepth: deep.completedDepth,
    multiPvLines: deep.multiPvLines,
    config,
  };
}

export interface LiveCoachPositionSummary {
  evalWhite: number;
  evalActor: number;
  bestMoveLabel: string | null;
  pvLabels: string[];
  topCandidates: Array<{ move: string; evalActor: number }>;
  searchDepth: number;
}

export function analyzePositionForCoach(
  board: BoardPiecesMap,
  actor: PieceColor,
  maxDepth = 4,
  budgetMs = 170
): LiveCoachPositionSummary {
  const tt = new Map<number, TTEntry>();
  const kingSq = findMainKingSquare(board, actor) ?? (actor === 'white' ? 'e1' : 'e20');
  const dummyMove: MainBoardMove = { from: kingSq, to: kingSq };
  const deep = analyzePositionDeep(board, actor, dummyMove, tt, maxDepth, budgetMs, 3, DEFAULT_TT_ENTRIES);
  const top = deep.candidates[0];
  const evalActor = top ? top.score : evaluateBoardStockfish(board, actor);
  const evalWhite = actor === 'white' ? evalActor : -evalActor;

  return {
    evalWhite,
    evalActor,
    bestMoveLabel: top ? formatAnalysisMove(top.move) : null,
    pvLabels: deep.pvLine.slice(0, 4).map((m) => formatAnalysisMove(m)),
    topCandidates: deep.candidates.slice(0, 3).map((c) => ({
      move: formatAnalysisMove(c.move),
      evalActor: Math.round(c.score * 10) / 10,
    })),
    searchDepth: deep.completedDepth,
  };
}
