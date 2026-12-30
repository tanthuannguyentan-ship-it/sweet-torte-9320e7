export type BoardThemeId =
  | 'walnut'
  | 'tournament'
  | 'marble'
  | 'monochrome'
  | 'genius'
  | 'genius_dark'
  | 'genius_master';

export type PieceSetId = 'classic' | 'chesscom' | 'tournament';

export interface PieceSetOption {
  id: PieceSetId;
  name: string;
  description: string;
}

export const PIECE_SET_LIST: PieceSetOption[] = [
  {
    id: 'classic',
    name: 'Cổ Điển',
    description: 'Bộ quân Staunton đường nét mực cổ điển quen thuộc.',
  },
  {
    id: 'chesscom',
    name: 'Hoạt Hình',
    description: 'Bộ quân hoạt hình bo tròn phẳng, đường nét rõ ràng.',
  },
  {
    id: 'tournament',
    name: 'Quân cờ giải đấu',
    description: 'Bộ quân giải đấu nguyên bản giống hệt ảnh mẫu, giữ nguyên dáng và nét viền gốc.',
  },
];

export type CoordinateMode = 'outer' | 'inner' | 'none';

export type Orientation = 'white' | 'black';

export type PieceColor = 'white' | 'black';

export type PieceType =
  | 'king'
  | 'queen'
  | 'rook'
  | 'bishop'
  | 'knight'
  | 'pawn'
  | 'worker'
  | 'sniper'
  | 'hypnotist';

export interface ChessPieceData {
  type: PieceType;
  color: PieceColor;
}

export type BoardPiecesMap = Record<string, ChessPieceData>;

export const INITIAL_PIECES: BoardPiecesMap = {
  e1: { type: 'king', color: 'white' },
  e20: { type: 'king', color: 'black' },
};

export const BOARD_FILES = 8;
export const BOARD_RANKS = 20;

export const WHITE_KING_MAX_RANK = 8;
export const BLACK_KING_MIN_RANK = 13;

export const WHITE_SUMMON_MIN_RANK = 1;
export const WHITE_SUMMON_MAX_RANK = 3;
export const BLACK_SUMMON_MIN_RANK = 18;
export const BLACK_SUMMON_MAX_RANK = 20;

export const QUEEN_MAX_RANGE = 4;
export const ROOK_MAX_RANGE = 4;

export const SNIPER_MAX_RANGE = 5;
export const SNIPER_SHOT_COOLDOWN_MS = 5000;

export const HYPNOTIST_MAX_RANGE = 6;
export const HYPNOTIST_COOLDOWN_MS = 10000;
export const HYPNOTIST_CONTROL_DURATION_MS = 30000;
export const HYPNOTIST_AUTO_MOVE_COOLDOWN_MS = 2000;

export const MOVE_COOLDOWN_MS = 2000;

export const MAX_WORKER_PAWNS = 3;

/**
 * Returns the Worker Pawn auto-solve duration in milliseconds.
 * - Normal mode: Easy 3s, Medium 6s, Hard 10s (-0.5s per extra worker, min 1s)
 * - World mode (buffed):
 *   1 worker: 2.5s Easy / 4.5s Medium / 9.5s Hard
 *   2 workers: 1.5s Easy / 3.5s Medium / 8.5s Hard
 *   3 workers: 1.0s Easy / 3.0s Medium / 8.0s Hard
 */
export function getWorkerSolveDurationMs(
  difficulty: 'easy' | 'medium' | 'hard' | 'expert',
  workerCount: number,
  isWorldMode: boolean
): number {
  const clampedCount = Math.max(1, Math.min(MAX_WORKER_PAWNS, Math.floor(workerCount)));
  const bucket: 'easy' | 'medium' | 'hard' =
    difficulty === 'easy' ? 'easy' : difficulty === 'medium' ? 'medium' : 'hard';

  if (isWorldMode) {
    const worldTable: Record<'easy' | 'medium' | 'hard', [number, number, number]> = {
      easy: [2500, 1500, 1000],
      medium: [4500, 3500, 3000],
      hard: [9500, 8500, 8000],
    };
    return worldTable[bucket][clampedCount - 1];
  }

  const baseSec = bucket === 'easy' ? 3 : bucket === 'medium' ? 6 : 10;
  return Math.max(1000, (baseSec - (clampedCount - 1) * 0.5) * 1000);
}

export type SummonablePieceType = Exclude<PieceType, 'king'>;
export type PromotionPieceType = 'queen' | 'rook' | 'bishop' | 'knight';

export const PROMOTION_OPTIONS: PromotionPieceType[] = ['queen', 'rook', 'bishop', 'knight'];

export interface SummonOption {
  type: SummonablePieceType;
  label: string;
  cost: number;
  hint?: string;
}

export interface SummonGroup {
  id: 'point1' | 'minor' | 'major' | 'worker' | 'special';
  title: string;
  subtitle: string;
  items: SummonOption[];
}

export const SUMMON_COSTS: Record<SummonablePieceType, number> = {
  pawn: 3,
  knight: 7,
  bishop: 7,
  rook: 10,
  queen: 20,
  worker: 8,
  sniper: 12,
  hypnotist: 15,
};

export const PIECE_MATERIAL_VALUES: Record<PieceType, number> = {
  pawn: 1,
  worker: 1.5,
  knight: 3,
  bishop: 3.2,
  sniper: 4.5,
  hypnotist: 5.5,
  rook: 5,
  queen: 9,
  king: 1000,
};

export const SUMMON_GROUPS: SummonGroup[] = [
  {
    id: 'point1',
    title: 'Quân 1 điểm',
    subtitle: 'Tuyến đầu cơ bản',
    items: [{ type: 'pawn', label: 'Tốt', cost: 3 }],
  },
  {
    id: 'minor',
    title: 'Quân nhẹ',
    subtitle: 'Cơ động & kiểm soát',
    items: [
      { type: 'knight', label: 'Mã', cost: 7 },
      { type: 'bishop', label: 'Tượng', cost: 7 },
    ],
  },
  {
    id: 'major',
    title: 'Quân nặng',
    subtitle: 'Tầm đi tối đa 4 ô',
    items: [
      { type: 'rook', label: 'Xe', cost: 10 },
      { type: 'queen', label: 'Hậu', cost: 20 },
    ],
  },
  {
    id: 'worker',
    title: 'Trợ giúp tự giải',
    subtitle: 'Chỉ người chơi · tối đa 3',
    items: [
      {
        type: 'worker',
        label: 'Tốt Công Nhân',
        cost: 8,
        hint: 'Thường: 3s/6s/10s (-0.5s/quân) · World nhanh hơn',
      },
    ],
  },
  {
    id: 'special',
    title: 'Quân đặc biệt (World)',
    subtitle: 'Thưởng chinh phục đảo',
    items: [
      {
        type: 'sniper',
        label: 'Bắn Tỉa',
        cost: 12,
        hint: 'Đi/lùi 1 ô · Bắn 8 hướng tầm 5 ô đứng yên (hồi 5s)',
      },
      {
        type: 'hypnotist',
        label: 'Thôi Miên',
        cost: 15,
        hint: 'Đi/lùi 1 ô · Thôi miên đối thủ 30s (tự đi mỗi 2s, không mất lượt)',
      },
    ],
  },
];

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  surfaceClass: string;
  frameClass: string;
}

export const BOARD_THEMES: Record<BoardThemeId, BoardTheme> = {
  walnut: {
    id: 'walnut',
    name: 'Gỗ Óc Chó',
    surfaceClass: 'square-grain-subtle',
    frameClass: 'board-wood-grain',
  },
  tournament: {
    id: 'tournament',
    name: 'Giải Đấu',
    surfaceClass: '',
    frameClass: '',
  },
  marble: {
    id: 'marble',
    name: 'Cẩm Thạch',
    surfaceClass: 'board-marble-vein',
    frameClass: 'board-marble-vein',
  },
  monochrome: {
    id: 'monochrome',
    name: 'Tối Giản',
    surfaceClass: '',
    frameClass: '',
  },
  genius: {
    id: 'genius',
    name: 'Bàn cờ thiên tài',
    surfaceClass: '',
    frameClass: '',
  },
  genius_dark: {
    id: 'genius_dark',
    name: 'Bàn cờ thiên tài (Khung đậm)',
    surfaceClass: '',
    frameClass: '',
  },
  genius_master: {
    id: 'genius_master',
    name: 'Bàn cờ thiên tài (Đặc biệt)',
    surfaceClass: 'board-genius-master-square',
    frameClass: 'board-genius-master-frame',
  },
};

export const THEME_LIST: BoardTheme[] = [
  BOARD_THEMES.walnut,
  BOARD_THEMES.tournament,
  BOARD_THEMES.marble,
  BOARD_THEMES.monochrome,
  BOARD_THEMES.genius,
  BOARD_THEMES.genius_dark,
  BOARD_THEMES.genius_master,
];

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = Array.from({ length: BOARD_RANKS }, (_, i) => BOARD_RANKS - i); // [20, 19, ..., 1]

export const CENTER_SQUARES = new Set(['d4', 'e4', 'd5', 'e5']);

export const PIECE_LABELS: Record<PieceType, string> = {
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

export function getDisplayFiles(orientation: Orientation): string[] {
  return orientation === 'white' ? [...FILES] : [...FILES].reverse();
}

export function getDisplayRanks(orientation: Orientation): number[] {
  return orientation === 'white' ? [...RANKS] : [...RANKS].reverse();
}

export function isLightSquare(fileIndex: number, rank: number): boolean {
  // a1 (fileIndex 0, rank 1) is a dark square; sum even => light, odd => dark
  return (fileIndex + rank) % 2 === 0;
}

const PARSED_SQUARE_CACHE: Record<string, { fileIndex: number; rank: number; file: string }> = {};
for (let fi = 0; fi < BOARD_FILES; fi++) {
  const f = FILES[fi];
  for (let r = 1; r <= BOARD_RANKS; r++) {
    PARSED_SQUARE_CACHE[`${f}${r}`] = { fileIndex: fi, rank: r, file: f };
  }
}

export function parseSquare(coord: string): { fileIndex: number; rank: number; file: string } | null {
  return PARSED_SQUARE_CACHE[coord] ?? null;
}

export function isOnLineWith(target: string, selected: string | null): boolean {
  if (!selected || target === selected) return false;
  const a = parseSquare(target);
  const b = parseSquare(selected);
  if (!a || !b) return false;
  const sameFile = a.fileIndex === b.fileIndex;
  const sameRank = a.rank === b.rank;
  const sameDiag = Math.abs(a.fileIndex - b.fileIndex) === Math.abs(a.rank - b.rank);
  return sameFile || sameRank || sameDiag;
}

export function countWorkerPawns(board: BoardPiecesMap, color: PieceColor = 'white'): number {
  let count = 0;
  for (const piece of Object.values(board)) {
    if (piece.color === color && piece.type === 'worker') count += 1;
  }
  return count;
}

export function countSniperPieces(board: BoardPiecesMap, color: PieceColor): number {
  let count = 0;
  for (const piece of Object.values(board)) {
    if (piece.color === color && piece.type === 'sniper') count += 1;
  }
  return count;
}

export function countHypnotistPieces(board: BoardPiecesMap, color: PieceColor): number {
  let count = 0;
  for (const piece of Object.values(board)) {
    if (piece.color === color && piece.type === 'hypnotist') count += 1;
  }
  return count;
}

export function canSummonAt(
  board: BoardPiecesMap,
  coord: string,
  color: PieceColor,
  pieceType?: SummonablePieceType
): boolean {
  const parsed = parseSquare(coord);
  if (!parsed) return false;
  if (board[coord]) return false;
  if (isMainKingInCheck(board, color)) return false;
  if (pieceType === 'worker') {
    if (countWorkerPawns(board, color) >= MAX_WORKER_PAWNS) return false;
  }
  if (color === 'white') {
    return parsed.rank >= WHITE_SUMMON_MIN_RANK && parsed.rank <= WHITE_SUMMON_MAX_RANK;
  }
  return parsed.rank >= BLACK_SUMMON_MIN_RANK && parsed.rank <= BLACK_SUMMON_MAX_RANK;
}

export function getSummonSquares(board: BoardPiecesMap, color: PieceColor): string[] {
  const minR = color === 'white' ? WHITE_SUMMON_MIN_RANK : BLACK_SUMMON_MIN_RANK;
  const maxR = color === 'white' ? WHITE_SUMMON_MAX_RANK : BLACK_SUMMON_MAX_RANK;
  const result: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (const f of FILES) {
      const sq = `${f}${r}`;
      if (!board[sq]) result.push(sq);
    }
  }
  return result;
}

export function findMainKingSquare(board: BoardPiecesMap, color: PieceColor): string | null {
  for (const [coord, piece] of Object.entries(board)) {
    if (piece.type === 'king' && piece.color === color) return coord;
  }
  return null;
}

export function isMainSquareAttacked(
  board: BoardPiecesMap,
  target: string,
  byColor: PieceColor
): boolean {
  const dest = parseSquare(target);
  if (!dest) return false;
  const tf = dest.fileIndex;
  const tr = dest.rank;

  // Pawn attacks (White attacks upward +1, Black attacks downward -1)
  const pawnRank = byColor === 'white' ? tr - 1 : tr + 1;
  if (pawnRank >= 1 && pawnRank <= BOARD_RANKS) {
    for (const df of [-1, 1]) {
      const pf = tf + df;
      if (pf < 0 || pf >= BOARD_FILES) continue;
      const p = board[`${FILES[pf]}${pawnRank}`];
      if (p && p.color === byColor && (p.type === 'pawn' || p.type === 'worker')) return true;
    }
  }

  // Knight attacks
  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [df, dr] of knightDeltas) {
    const nf = tf + df;
    const nr = tr + dr;
    if (nf < 0 || nf >= BOARD_FILES || nr < 1 || nr > BOARD_RANKS) continue;
    const p = board[`${FILES[nf]}${nr}`];
    if (p && p.color === byColor && p.type === 'knight') return true;
  }

  // King attacks (adjacent 1 square)
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const nf = tf + df;
      const nr = tr + dr;
      if (nf < 0 || nf >= BOARD_FILES || nr < 1 || nr > BOARD_RANKS) continue;
      const p = board[`${FILES[nf]}${nr}`];
      if (p && p.color === byColor && p.type === 'king') return true;
    }
  }

  // Orthogonal attacks (Rook & Queen capped at 4 squares, Sniper capped at 7 squares!)
  const orthoDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [df, dr] of orthoDirs) {
    for (let step = 1; step <= Math.max(ROOK_MAX_RANGE, QUEEN_MAX_RANGE, SNIPER_MAX_RANGE); step++) {
      const nf = tf + df * step;
      const nr = tr + dr * step;
      if (nf < 0 || nf >= BOARD_FILES || nr < 1 || nr > BOARD_RANKS) break;
      const p = board[`${FILES[nf]}${nr}`];
      if (p) {
        if (
          p.color === byColor &&
          ((p.type === 'rook' && step <= ROOK_MAX_RANGE) ||
            (p.type === 'queen' && step <= QUEEN_MAX_RANGE) ||
            (p.type === 'sniper' && step <= SNIPER_MAX_RANGE))
        ) {
          return true;
        }
        break;
      }
    }
  }

  // Diagonal attacks (Bishop unlimited, Queen capped at 4 squares, Sniper capped at 7 squares!)
  const diagDirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [df, dr] of diagDirs) {
    let nf = tf + df;
    let nr = tr + dr;
    let step = 1;
    while (nf >= 0 && nf < BOARD_FILES && nr >= 1 && nr <= BOARD_RANKS) {
      const p = board[`${FILES[nf]}${nr}`];
      if (p) {
        if (
          p.color === byColor &&
          (p.type === 'bishop' ||
            (p.type === 'queen' && step <= QUEEN_MAX_RANGE) ||
            (p.type === 'sniper' && step <= SNIPER_MAX_RANGE))
        ) {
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

export function isMainKingInCheck(board: BoardPiecesMap, color: PieceColor): boolean {
  const kingSq = findMainKingSquare(board, color);
  if (!kingSq) return false;
  const opp: PieceColor = color === 'white' ? 'black' : 'white';
  return isMainSquareAttacked(board, kingSq, opp);
}

export function getMainBoardPseudoMoves(board: BoardPiecesMap, from: string): string[] {
  const piece = board[from];
  const origin = parseSquare(from);
  if (!piece || !origin) return [];

  const { fileIndex: f, rank: r } = origin;
  const targets: string[] = [];

  const pushSlide = (dirs: number[][], maxSteps: number) => {
    for (const [df, dr] of dirs) {
      for (let step = 1; step <= maxSteps; step++) {
        const nf = f + df * step;
        const nr = r + dr * step;
        if (nf < 0 || nf >= BOARD_FILES || nr < 1 || nr > BOARD_RANKS) break;
        const dest = `${FILES[nf]}${nr}`;
        const occ = board[dest];
        if (!occ) {
          targets.push(dest);
        } else {
          if (occ.color !== piece.color && occ.type !== 'king') targets.push(dest);
          break;
        }
      }
    }
  };

  switch (piece.type) {
    case 'king': {
      for (let df = -1; df <= 1; df++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (df === 0 && dr === 0) continue;
          const nf = f + df;
          const nr = r + dr;
          if (nf < 0 || nf >= BOARD_FILES || nr < 1 || nr > BOARD_RANKS) continue;
          // Special territory rules:
          // White King can only move up to rank 8 (cannot enter ranks 9-20)
          if (piece.color === 'white' && nr > WHITE_KING_MAX_RANK) continue;
          // Black King can only move down to rank 13 (cannot enter ranks 1-12)
          if (piece.color === 'black' && nr < BLACK_KING_MIN_RANK) continue;
          const dest = `${FILES[nf]}${nr}`;
          const occ = board[dest];
          if (occ && (occ.color === piece.color || occ.type === 'king')) continue;
          targets.push(dest);
        }
      }
      break;
    }
    case 'queen': {
      // Queen moves max 4 squares in all 8 directions (up, down, left, right, diagonal)
      pushSlide(
        [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]],
        QUEEN_MAX_RANGE
      );
      break;
    }
    case 'rook': {
      // Rook moves max 4 squares orthogonally only (no diagonal)
      pushSlide([[1, 0], [-1, 0], [0, 1], [0, -1]], ROOK_MAX_RANGE);
      break;
    }
    case 'bishop': {
      pushSlide([[1, 1], [1, -1], [-1, 1], [-1, -1]], BOARD_RANKS);
      break;
    }
    case 'knight': {
      const deltas = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
      ];
      for (const [df, dr] of deltas) {
        const nf = f + df;
        const nr = r + dr;
        if (nf < 0 || nf >= BOARD_FILES || nr < 1 || nr > BOARD_RANKS) continue;
        const dest = `${FILES[nf]}${nr}`;
        const occ = board[dest];
        if (!occ || (occ.color !== piece.color && occ.type !== 'king')) targets.push(dest);
      }
      break;
    }
    case 'worker':
    case 'pawn': {
      const dir = piece.color === 'white' ? 1 : -1;
      const startRank = piece.color === 'white' ? 2 : 19;
      const nr1 = r + dir;
      if (nr1 >= 1 && nr1 <= BOARD_RANKS) {
        const one = `${FILES[f]}${nr1}`;
        if (!board[one]) {
          targets.push(one);
          const nr2 = r + dir * 2;
          if (r === startRank && nr2 >= 1 && nr2 <= BOARD_RANKS) {
            const two = `${FILES[f]}${nr2}`;
            if (!board[two]) targets.push(two);
          }
        }
        for (const df of [-1, 1]) {
          const nf = f + df;
          if (nf < 0 || nf >= BOARD_FILES) continue;
          const cap = `${FILES[nf]}${nr1}`;
          const occ = board[cap];
          if (occ && occ.color !== piece.color && occ.type !== 'king') {
            targets.push(cap);
          }
        }
      }
      break;
    }
    case 'sniper':
    case 'hypnotist': {
      // Sniper & Hypnotist move strictly 1 square forward or 1 square backward ONLY (no 2-square step, no melee capture)
      const fwd = r + (piece.color === 'white' ? 1 : -1);
      if (fwd >= 1 && fwd <= BOARD_RANKS) {
        const sqFwd = `${FILES[f]}${fwd}`;
        if (!board[sqFwd]) targets.push(sqFwd);
      }
      const bwd = r + (piece.color === 'white' ? -1 : 1);
      if (bwd >= 1 && bwd <= BOARD_RANKS) {
        const sqBwd = `${FILES[f]}${bwd}`;
        if (!board[sqBwd]) targets.push(sqBwd);
      }
      break;
    }
  }

  return targets;
}

/**
 * Returns enemy non-king squares shootable by a Sniper at `from`:
 * Queen pattern (8 directions), max 7 squares, blocked by intervening pieces.
 * Shooting keeps the sniper stationary and removes the target in place.
 */
export function getSniperShotTargets(board: BoardPiecesMap, from: string): string[] {
  const piece = board[from];
  const origin = parseSquare(from);
  if (!piece || piece.type !== 'sniper' || !origin) return [];
  // Cannot fire while own king is in check (must move king first)
  if (isMainKingInCheck(board, piece.color)) return [];

  const { fileIndex: f, rank: r } = origin;
  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];
  const targets: string[] = [];
  for (const [df, dr] of dirs) {
    for (let step = 1; step <= SNIPER_MAX_RANGE; step++) {
      const nf = f + df * step;
      const nr = r + dr * step;
      if (nf < 0 || nf >= BOARD_FILES || nr < 1 || nr > BOARD_RANKS) break;
      const dest = `${FILES[nf]}${nr}`;
      const occ = board[dest];
      if (!occ) continue;
      if (occ.color !== piece.color && occ.type !== 'king') {
        const simulated = applySniperShot(board, from, dest);
        if (!isMainKingInCheck(simulated, piece.color)) {
          targets.push(dest);
        }
      }
      break;
    }
  }
  return targets;
}

export function applySniperShot(
  board: BoardPiecesMap,
  from: string,
  target: string
): BoardPiecesMap {
  const shooter = board[from];
  const victim = board[target];
  if (!shooter || shooter.type !== 'sniper' || !victim) return board;
  if (victim.color === shooter.color || victim.type === 'king') return board;
  const next: BoardPiecesMap = { ...board };
  delete next[target];
  return next;
}

/**
 * Returns enemy non-king squares targetable by a Hypnotist at `from`:
 * Queen pattern (8 directions), max HYPNOTIST_MAX_RANGE squares, blocked by intervening pieces.
 * Excludes squares currently under hypnosis if `excludeSquares` is provided.
 */
export function getHypnotistTargets(
  board: BoardPiecesMap,
  from: string,
  excludeSquares?: Record<string, unknown>
): string[] {
  const piece = board[from];
  const origin = parseSquare(from);
  if (!piece || piece.type !== 'hypnotist' || !origin) return [];
  if (isMainKingInCheck(board, piece.color)) return [];

  const { fileIndex: f, rank: r } = origin;
  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];
  const targets: string[] = [];
  for (const [df, dr] of dirs) {
    for (let step = 1; step <= HYPNOTIST_MAX_RANGE; step++) {
      const nf = f + df * step;
      const nr = r + dr * step;
      if (nf < 0 || nf >= BOARD_FILES || nr < 1 || nr > BOARD_RANKS) break;
      const dest = `${FILES[nf]}${nr}`;
      const occ = board[dest];
      if (!occ) continue;
      if (
        occ.color !== piece.color &&
        occ.type !== 'king' &&
        !(excludeSquares && dest in excludeSquares)
      ) {
        const simulated = applyHypnotize(board, from, dest);
        if (!isMainKingInCheck(simulated, piece.color)) {
          targets.push(dest);
        }
      }
      break;
    }
  }
  return targets;
}

export function applyHypnotize(
  board: BoardPiecesMap,
  from: string,
  target: string
): BoardPiecesMap {
  const caster = board[from];
  const victim = board[target];
  if (!caster || caster.type !== 'hypnotist' || !victim) return board;
  if (victim.color === caster.color || victim.type === 'king') return board;
  return {
    ...board,
    [target]: { ...victim, color: caster.color },
  };
}

export function isMainPawnPromotionMove(
  board: BoardPiecesMap,
  from: string,
  to: string
): boolean {
  const piece = board[from];
  if (!piece || piece.type !== 'pawn') return false;
  const dest = parseSquare(to);
  if (!dest) return false;
  return (
    (piece.color === 'white' && dest.rank === BOARD_RANKS) ||
    (piece.color === 'black' && dest.rank === 1)
  );
}

export function applyMainBoardMove(
  board: BoardPiecesMap,
  from: string,
  to: string,
  promoteTo: PromotionPieceType = 'queen'
): BoardPiecesMap {
  const piece = board[from];
  if (!piece) return board;
  const next: BoardPiecesMap = { ...board };
  delete next[from];
  if (isMainPawnPromotionMove(board, from, to)) {
    next[to] = { type: promoteTo, color: piece.color };
  } else {
    next[to] = piece;
  }
  return next;
}

export function getMainBoardLegalMoves(board: BoardPiecesMap, from: string): string[] {
  const piece = board[from];
  if (!piece) return [];
  // When a side's King is in check, only the King is permitted to move to escape check.
  if (piece.type !== 'king' && isMainKingInCheck(board, piece.color)) {
    return [];
  }
  const pseudo = getMainBoardPseudoMoves(board, from);
  return pseudo.filter((to) => {
    const next = applyMainBoardMove(board, from, to);
    return !isMainKingInCheck(next, piece.color);
  });
}

export interface MainBoardMove {
  from: string;
  to: string;
  promotion?: PromotionPieceType;
}

export function getAllMainBoardLegalMoves(
  board: BoardPiecesMap,
  color: PieceColor
): MainBoardMove[] {
  const opp: PieceColor = color === 'white' ? 'black' : 'white';
  const kingSq = findMainKingSquare(board, color);
  const inCheck = kingSq ? isMainSquareAttacked(board, kingSq, opp) : false;

  if (inCheck && kingSq) {
    const kingPseudo = getMainBoardPseudoMoves(board, kingSq);
    const result: MainBoardMove[] = [];
    for (const to of kingPseudo) {
      const next = applyMainBoardMove(board, kingSq, to);
      if (!isMainSquareAttacked(next, to, opp)) {
        result.push({ from: kingSq, to });
      }
    }
    return result;
  }

  const result: MainBoardMove[] = [];
  for (const [from, piece] of Object.entries(board)) {
    if (piece.color !== color) continue;
    const pseudo = getMainBoardPseudoMoves(board, from);
    for (const to of pseudo) {
      const next = applyMainBoardMove(board, from, to);
      const nextKingSq = piece.type === 'king' ? to : kingSq;
      if (!nextKingSq || !isMainSquareAttacked(next, nextKingSq, opp)) {
        result.push({ from, to });
      }
    }
  }
  return result;
}

export function hasAnyMainLegalMove(board: BoardPiecesMap, color: PieceColor): boolean {
  const opp: PieceColor = color === 'white' ? 'black' : 'white';
  const kingSq = findMainKingSquare(board, color);
  const inCheck = kingSq ? isMainSquareAttacked(board, kingSq, opp) : false;

  if (inCheck && kingSq) {
    const kingPseudo = getMainBoardPseudoMoves(board, kingSq);
    for (const to of kingPseudo) {
      const next = applyMainBoardMove(board, kingSq, to);
      if (!isMainSquareAttacked(next, to, opp)) return true;
    }
    return false;
  }

  for (const [coord, piece] of Object.entries(board)) {
    if (piece.color !== color) continue;
    const pseudo = getMainBoardPseudoMoves(board, coord);
    for (const to of pseudo) {
      const next = applyMainBoardMove(board, coord, to);
      const nextKingSq = piece.type === 'king' ? to : kingSq;
      if (!nextKingSq || !isMainSquareAttacked(next, nextKingSq, opp)) return true;
    }
  }
  return false;
}

export function isMainCheckmate(
  board: BoardPiecesMap,
  color: PieceColor
): boolean {
  // Captured king edge-case safety
  if (!findMainKingSquare(board, color)) return true;
  return isMainKingInCheck(board, color) && !hasAnyMainLegalMove(board, color);
}

export function countPiecesByColor(board: BoardPiecesMap, color: PieceColor): number {
  let count = 0;
  for (const piece of Object.values(board)) {
    if (piece.color === color) count += 1;
  }
  return count;
}

export function canSummonToEscapeCheck(
  board: BoardPiecesMap,
  color: PieceColor,
  points: number
): boolean {
  if (!isMainKingInCheck(board, color)) return true;
  const minCost = SUMMON_COSTS.pawn;
  if (points < minCost) return false;
  const squares = getSummonSquares(board, color);
  for (const sq of squares) {
    const next: BoardPiecesMap = { ...board, [sq]: { type: 'pawn', color } };
    if (!isMainKingInCheck(next, color)) return true;
  }
  return false;
}

export function getMainBoardEndState(
  board: BoardPiecesMap,
  _whitePoints = 0,
  _blackPoints = 0
): { winner: PieceColor; reason: string } | null {
  if (!findMainKingSquare(board, 'black')) {
    return { winner: 'white', reason: 'Chiếu hết Vua đen!' };
  }
  if (!findMainKingSquare(board, 'white')) {
    return { winner: 'black', reason: 'Chiếu hết Vua trắng!' };
  }
  if (isMainKingInCheck(board, 'black') && !hasAnyMainLegalMove(board, 'black')) {
    return { winner: 'white', reason: 'Chiếu hết Vua đen!' };
  }
  if (isMainKingInCheck(board, 'white') && !hasAnyMainLegalMove(board, 'white')) {
    return { winner: 'black', reason: 'Chiếu hết Vua trắng!' };
  }
  return null;
}
