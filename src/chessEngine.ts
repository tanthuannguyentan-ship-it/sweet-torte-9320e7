import type { BoardPiecesMap, ChessPieceData, PieceColor, PieceType } from './boardConfig';

export const PUZZLE_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const PUZZLE_RANKS = [8, 7, 6, 5, 4, 3, 2, 1] as const;

export type MateTier = 1 | 2 | 3 | 4;
export type PuzzlePhase = 'opening' | 'middlegame' | 'endgame';
export type PuzzleKind = 'mate' | 'defense' | 'opening';
export type PuzzleDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export const PHASE_LABELS: Record<PuzzlePhase, string> = {
  opening: 'Khai cuộc',
  middlegame: 'Trung cuộc',
  endgame: 'Tàn cuộc',
};

export const KIND_LABELS: Record<PuzzleKind, string> = {
  mate: 'Chiếu hết',
  defense: 'Phòng thủ',
  opening: 'Khai cuộc',
};

export const DIFFICULTY_LABELS: Record<PuzzleDifficulty, string> = {
  easy: 'Dễ',
  medium: 'Vừa',
  hard: 'Khó',
  expert: 'Rất khó',
};

export function getPuzzleRewardPoints(difficulty: PuzzleDifficulty): number {
  switch (difficulty) {
    case 'easy':
      return 1;
    case 'medium':
      return 2;
    case 'hard':
    case 'expert':
      return 3;
  }
}

export interface PuzzleMove {
  from: string;
  to: string;
}

export interface MatePuzzle {
  id: string;
  baseId: string;
  kind: PuzzleKind;
  fen: string;
  title: string;
  theme: string;
  phase: PuzzlePhase;
  difficulty: PuzzleDifficulty;
  mateIn: MateTier;
  sideToMove: PieceColor;
  /**
   * Verified forcing solution line (alternating player/opponent moves).
   * - For `mate`: Mate-in-1 accepts any legal checkmate; M2..M4 accepts line or forced alternate mate.
   * - For `defense`: Accepts solution move OR any legal move that leaves player safe & prevents mate-in-1.
   * - For `opening`: Strictly follows the given opening moves in order.
   */
  solution?: PuzzleMove[];
  /** Human-readable opening notation steps shown in the prompt (e.g. ['1. e4', 'e5', '2. Nf3', 'Nc6', '3. Bc4']) */
  openingMoves?: string[];
  /** Short objective cue for defense/opening puzzles */
  promptNote?: string;
}

const STANDARD_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';

const FEN_PIECE_MAP: Record<string, ChessPieceData> = {
  K: { type: 'king', color: 'white' },
  Q: { type: 'queen', color: 'white' },
  R: { type: 'rook', color: 'white' },
  B: { type: 'bishop', color: 'white' },
  N: { type: 'knight', color: 'white' },
  P: { type: 'pawn', color: 'white' },
  k: { type: 'king', color: 'black' },
  q: { type: 'queen', color: 'black' },
  r: { type: 'rook', color: 'black' },
  b: { type: 'bishop', color: 'black' },
  n: { type: 'knight', color: 'black' },
  p: { type: 'pawn', color: 'black' },
};

const PIECE_TO_FEN_CHAR: Record<PieceColor, Record<PieceType, string>> = {
  white: { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P', worker: 'P', sniper: 'P', hypnotist: 'P' },
  black: { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n', pawn: 'p', worker: 'p', sniper: 'p', hypnotist: 'p' },
};

export function parseFen8x8(fen: string): BoardPiecesMap {
  const board: BoardPiecesMap = {};
  const placement = fen.split(' ')[0] ?? '';
  const rows = placement.split('/');
  rows.forEach((rowStr, rIdx) => {
    const rank = 8 - rIdx;
    let fileIdx = 0;
    for (const ch of rowStr) {
      const digit = Number(ch);
      if (digit >= 1 && digit <= 8) {
        fileIdx += digit;
      } else {
        const piece = FEN_PIECE_MAP[ch];
        if (piece && fileIdx < 8) {
          board[`${PUZZLE_FILES[fileIdx]}${rank}`] = piece;
        }
        fileIdx += 1;
      }
    }
  });
  return board;
}

function serializeBoardToFen(board: BoardPiecesMap): string {
  const rows: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let empty = 0;
    let row = '';
    for (let f = 0; f < 8; f++) {
      const piece = board[`${PUZZLE_FILES[f]}${rank}`];
      if (!piece) {
        empty += 1;
      } else {
        if (empty > 0) {
          row += String(empty);
          empty = 0;
        }
        row += PIECE_TO_FEN_CHAR[piece.color][piece.type];
      }
    }
    if (empty > 0) row += String(empty);
    rows.push(row);
  }
  return rows.join('/');
}

function transformCoord(coord: string, mirrorFiles: boolean, flipRanks: boolean): string {
  const f = PUZZLE_FILES.indexOf(coord[0] as (typeof PUZZLE_FILES)[number]);
  const r = Number(coord[1]);
  const nf = mirrorFiles ? 7 - f : f;
  const nr = flipRanks ? 9 - r : r;
  return `${PUZZLE_FILES[nf]}${nr}`;
}

export function transformPuzzle(
  puzzle: MatePuzzle,
  mirrorFiles: boolean,
  flipColors: boolean
): MatePuzzle {
  // Never mirror or flip opening puzzles so the algebraic SAN prompt matches the board 1:1
  if (puzzle.kind === 'opening' || (!mirrorFiles && !flipColors)) return puzzle;
  const srcBoard = parseFen8x8(puzzle.fen);
  const dstBoard: BoardPiecesMap = {};
  for (const [coord, piece] of Object.entries(srcBoard)) {
    const nc = transformCoord(coord, mirrorFiles, flipColors);
    dstBoard[nc] = flipColors
      ? { type: piece.type, color: piece.color === 'white' ? 'black' : 'white' }
      : piece;
  }
  const nextSolution = puzzle.solution?.map((m) => ({
    from: transformCoord(m.from, mirrorFiles, flipColors),
    to: transformCoord(m.to, mirrorFiles, flipColors),
  }));
  const suffix = `${mirrorFiles ? '-m' : ''}${flipColors ? '-c' : ''}`;
  return {
    ...puzzle,
    id: `${puzzle.baseId}${suffix}`,
    fen: serializeBoardToFen(dstBoard),
    sideToMove: flipColors
      ? puzzle.sideToMove === 'white'
        ? 'black'
        : 'white'
      : puzzle.sideToMove,
    solution: nextSolution,
  };
}

function toCoord(fileIdx: number, rank: number): string | null {
  if (fileIdx < 0 || fileIdx > 7 || rank < 1 || rank > 8) return null;
  return `${PUZZLE_FILES[fileIdx]}${rank}`;
}

function parseCoord(coord: string): [number, number] | null {
  if (coord.length !== 2) return null;
  const f = PUZZLE_FILES.indexOf(coord[0] as (typeof PUZZLE_FILES)[number]);
  const r = Number(coord[1]);
  if (f < 0 || r < 1 || r > 8) return null;
  return [f, r];
}

function findKing(board: BoardPiecesMap, color: PieceColor): string | null {
  for (const [coord, piece] of Object.entries(board)) {
    if (piece.type === 'king' && piece.color === color) return coord;
  }
  return null;
}

function isSquareAttacked(board: BoardPiecesMap, target: string, byColor: PieceColor): boolean {
  const pos = parseCoord(target);
  if (!pos) return false;
  const [tf, tr] = pos;

  const pawnRank = byColor === 'white' ? tr - 1 : tr + 1;
  for (const df of [-1, 1]) {
    const pc = toCoord(tf + df, pawnRank);
    if (pc) {
      const p = board[pc];
      if (p && p.color === byColor && p.type === 'pawn') return true;
    }
  }

  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [df, dr] of knightDeltas) {
    const nc = toCoord(tf + df, tr + dr);
    if (nc) {
      const p = board[nc];
      if (p && p.color === byColor && p.type === 'knight') return true;
    }
  }

  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const kc = toCoord(tf + df, tr + dr);
      if (kc) {
        const p = board[kc];
        if (p && p.color === byColor && p.type === 'king') return true;
      }
    }
  }

  const orthoDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [df, dr] of orthoDirs) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 1 && r <= 8) {
      const c = `${PUZZLE_FILES[f]}${r}`;
      const p = board[c];
      if (p) {
        if (p.color === byColor && (p.type === 'rook' || p.type === 'queen')) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }

  const diagDirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [df, dr] of diagDirs) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 1 && r <= 8) {
      const c = `${PUZZLE_FILES[f]}${r}`;
      const p = board[c];
      if (p) {
        if (p.color === byColor && (p.type === 'bishop' || p.type === 'queen')) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }

  return false;
}

export function isInCheck(board: BoardPiecesMap, color: PieceColor): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  const opp: PieceColor = color === 'white' ? 'black' : 'white';
  return isSquareAttacked(board, king, opp);
}

function getPseudoLegalTargets(board: BoardPiecesMap, from: string): string[] {
  const piece = board[from];
  const pos = parseCoord(from);
  if (!piece || !pos) return [];
  const [f, r] = pos;
  const targets: string[] = [];

  const pushSlide = (dirs: number[][]) => {
    for (const [df, dr] of dirs) {
      let nf = f + df;
      let nr = r + dr;
      while (nf >= 0 && nf <= 7 && nr >= 1 && nr <= 8) {
        const c = `${PUZZLE_FILES[nf]}${nr}`;
        const occ = board[c];
        if (!occ) {
          targets.push(c);
        } else {
          if (occ.color !== piece.color) targets.push(c);
          break;
        }
        nf += df;
        nr += dr;
      }
    }
  };

  const addIfOpen = (nf: number, nr: number) => {
    const c = toCoord(nf, nr);
    if (!c) return;
    const occ = board[c];
    if (!occ || occ.color !== piece.color) targets.push(c);
  };

  switch (piece.type) {
    case 'pawn': {
      const dir = piece.color === 'white' ? 1 : -1;
      const startRank = piece.color === 'white' ? 2 : 7;
      const one = toCoord(f, r + dir);
      if (one && !board[one]) {
        targets.push(one);
        const two = toCoord(f, r + dir * 2);
        if (r === startRank && two && !board[two]) {
          targets.push(two);
        }
      }
      for (const df of [-1, 1]) {
        const cap = toCoord(f + df, r + dir);
        if (cap && board[cap] && board[cap].color !== piece.color) {
          targets.push(cap);
        }
      }
      break;
    }
    case 'knight': {
      const deltas = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
      ];
      for (const [df, dr] of deltas) addIfOpen(f + df, r + dr);
      break;
    }
    case 'bishop':
      pushSlide([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
      break;
    case 'rook':
      pushSlide([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      break;
    case 'queen':
      pushSlide([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
      break;
    case 'king':
      for (let df = -1; df <= 1; df++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (df !== 0 || dr !== 0) addIfOpen(f + df, r + dr);
        }
      }
      break;
  }

  return targets;
}

export function applyPuzzleMove(
  board: BoardPiecesMap,
  from: string,
  to: string,
  promoteTo: PieceType = 'queen'
): BoardPiecesMap {
  const next: BoardPiecesMap = { ...board };
  const piece = next[from];
  if (!piece) return next;
  delete next[from];
  const rank = Number(to[1]);
  if (piece.type === 'pawn' && (rank === 8 || rank === 1)) {
    next[to] = { type: promoteTo, color: piece.color };
  } else {
    next[to] = piece;
  }
  return next;
}

export function getLegalMoves(board: BoardPiecesMap, from: string): string[] {
  const piece = board[from];
  if (!piece) return [];
  const pseudo = getPseudoLegalTargets(board, from);
  return pseudo.filter((to) => {
    const next = applyPuzzleMove(board, from, to);
    return !isInCheck(next, piece.color);
  });
}

export function getAllLegalMoves(board: BoardPiecesMap, color: PieceColor): PuzzleMove[] {
  const result: PuzzleMove[] = [];
  for (const [from, piece] of Object.entries(board)) {
    if (piece.color !== color) continue;
    const targets = getLegalMoves(board, from);
    for (const to of targets) {
      result.push({ from, to });
    }
  }
  return result;
}

export function hasAnyLegalMove(board: BoardPiecesMap, color: PieceColor): boolean {
  for (const [coord, piece] of Object.entries(board)) {
    if (piece.color !== color) continue;
    if (getLegalMoves(board, coord).length > 0) return true;
  }
  return false;
}

export function isCheckmate(board: BoardPiecesMap, color: PieceColor): boolean {
  if (!findKing(board, color)) return true;
  return isInCheck(board, color) && !hasAnyLegalMove(board, color);
}

export function findKingSquare(board: BoardPiecesMap, color: PieceColor): string | null {
  return findKing(board, color);
}

export type MoveAnnotationKind = 'correct' | 'wrong' | 'brilliant';

const PUZZLE_MATERIAL_VAL: Record<PieceType, number> = {
  pawn: 1,
  worker: 1,
  sniper: 4.5,
  hypnotist: 5.5,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  king: 1000,
};

/**
 * Checks whether a winning puzzle move is genuinely a brilliant sacrifice (`!!`):
 *  - Moves a Knight, Bishop, Rook, or Queen (not King/Pawn)
 *  - Does NOT end immediately in checkmate (opponent gets a chance to capture)
 *  - Either leaves the moved piece legally capturable for a material gain (e.g., Qb8+ Nxb8,
 *    Qxc6+ bxc6, Qxh7+ Kxh7, Qg8+ Rxg8, Rh8+ Kxh8, Bxf7+ Kxf7, Qd8+ Kxd8, Qe8+ Rxe8),
 *    OR leaves another minor/major piece newly hanging while still forcing mate.
 */
export function isBrilliantSacrifice(
  boardBefore: BoardPiecesMap,
  from: string,
  to: string,
  nextBoard: BoardPiecesMap,
  sideToMove: PieceColor
): boolean {
  const movedPiece = boardBefore[from];
  if (!movedPiece || movedPiece.type === 'king' || movedPiece.type === 'pawn') return false;
  const opp: PieceColor = sideToMove === 'white' ? 'black' : 'white';

  // Must not already be checkmate on the spot — a true sacrifice invites capture
  if (isCheckmate(nextBoard, opp)) return false;

  const movedVal = PUZZLE_MATERIAL_VAL[movedPiece.type];
  const capturedVal = boardBefore[to] ? PUZZLE_MATERIAL_VAL[boardBefore[to].type] : 0;

  const oppLegalMoves = getAllLegalMoves(nextBoard, opp);
  const canOppCaptureMoved = oppLegalMoves.some((m) => m.to === to);

  // Classic direct sacrifice (moved piece is worth strictly more than what it took)
  if (canOppCaptureMoved && movedVal > capturedVal) {
    return true;
  }

  // Also accept rook-takes-rook / queen-takes-queen style forcing deflection ONLY when
  // the moved piece is strictly undefended? No — true equal recapture with mate behind it:
  // check if moved piece is defended by us; if NOT defended and gives up a full Rook/Queen
  // or if another major/minor piece was newly offered en prise:
  const oppBeforeMoves = getAllLegalMoves(boardBefore, opp);
  for (const [sq, p] of Object.entries(nextBoard)) {
    if (p.color !== sideToMove || sq === to || p.type === 'king' || p.type === 'pawn') continue;
    const val = PUZZLE_MATERIAL_VAL[p.type];
    const wasCapturableBefore = oppBeforeMoves.some((m) => m.to === sq);
    const isCapturableNow = oppLegalMoves.some((m) => m.to === sq);
    if (!wasCapturableBefore && isCapturableNow && val > capturedVal) {
      return true;
    }
  }

  return false;
}

/**
 * Exact forced-mate solver:
 * Returns true iff `attacker` can force checkmate against `defender`
 * within `movesLeft` attacker moves starting from `turn`.
 */
export function canForceMateIn(
  board: BoardPiecesMap,
  attacker: PieceColor,
  turn: PieceColor,
  movesLeft: number
): boolean {
  const defender: PieceColor = attacker === 'white' ? 'black' : 'white';

  if (turn === attacker) {
    if (movesLeft <= 0) return false;
    const moves = getAllLegalMoves(board, attacker);
    const scored = moves.map((m) => {
      const next = applyPuzzleMove(board, m.from, m.to);
      const givesCheck = isInCheck(next, defender);
      const isCapture = Boolean(board[m.to]);
      return { m, next, givesCheck, score: (givesCheck ? 2 : 0) + (isCapture ? 1 : 0) };
    });
    scored.sort((a, b) => b.score - a.score);

    for (const item of scored) {
      if (item.givesCheck && !hasAnyLegalMove(item.next, defender)) {
        return true;
      }
      if (movesLeft > 1) {
        if (canForceMateIn(item.next, attacker, defender, movesLeft - 1)) {
          return true;
        }
      }
    }
    return false;
  } else {
    const defMoves = getAllLegalMoves(board, defender);
    if (defMoves.length === 0) {
      return isInCheck(board, defender);
    }
    if (movesLeft <= 0) return false;
    for (const dm of defMoves) {
      const next = applyPuzzleMove(board, dm.from, dm.to);
      if (!canForceMateIn(next, attacker, attacker, movesLeft)) {
        return false;
      }
    }
    return true;
  }
}

export function findBestDefenseMove(
  board: BoardPiecesMap,
  attacker: PieceColor,
  maxAttackerMoves: number
): PuzzleMove | null {
  const defender: PieceColor = attacker === 'white' ? 'black' : 'white';
  const defMoves = getAllLegalMoves(board, defender);
  if (defMoves.length === 0) return null;

  let best: { move: PuzzleMove; survive: number; cap: number } | null = null;
  for (const move of defMoves) {
    const next = applyPuzzleMove(board, move.from, move.to);
    let survive = 0;
    for (let k = 1; k <= maxAttackerMoves; k++) {
      if (!canForceMateIn(next, attacker, attacker, k)) {
        survive = k;
      } else {
        break;
      }
    }
    const cap = board[move.to] ? 1 : 0;
    if (!best || survive > best.survive || (survive === best.survive && cap > best.cap)) {
      best = { move, survive, cap };
    }
  }
  return best?.move ?? defMoves[0];
}

/**
 * Full mixed puzzle bank containing:
 *  - 31 Checkmate puzzles (Opening / Middlegame / Endgame, M1–M4)
 *  - 7 Defense-against-Checkmate puzzles (stop Scholar's Mate, back-rank mate, battery threats, escape checks)
 *  - 10 Chess Opening sequence puzzles (look at the prompt & play the exact opening moves!)
 */
const RAW_BANK: Array<Omit<MatePuzzle, 'baseId'>> = [
  // ==================== KHAI CUỘC / OPENING CHECKMATES (11) ====================
  {
    id: 'op-fools-m1',
    kind: 'mate',
    fen: 'rnbqkbnr/ppppp2p/8/5pp1/4P3/8/PPPP1PPP/RNBQKBNR',
    title: 'Chiếu hết kẻ ngốc',
    theme: "Fool's Mate",
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'op-froms-m1',
    kind: 'mate',
    fen: 'rnbqk1nr/ppp2p1p/3b4/6p1/8/5N1P/PPPPP1P1/RNBQKB1R',
    title: 'Bẫy Gambit From',
    theme: "From's Gambit",
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'black',
  },
  {
    id: 'op-caro-smother-m1',
    kind: 'mate',
    fen: 'r1bqkb1r/pp1npppp/2p5/8/3PN3/8/PPP1QPPP/R1B1KB1R',
    title: 'Bẫy nghẹt Caro-Kann',
    theme: 'Caro-Kann Trap',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'op-blackburne-m1',
    kind: 'mate',
    fen: 'r1b1kb1r/pppp1Npp/8/8/3nq3/8/PPPPBP1P/RNBQKR2',
    title: 'Bẫy Blackburne-Shilling',
    theme: 'Blackburne Trap',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'black',
  },
  {
    id: 'op-englund-m1',
    kind: 'mate',
    fen: 'r1b1kbnr/pppp1ppp/2n5/8/3P4/2Q5/PqP1PPPP/RN2KBNR',
    title: 'Bẫy Gambit Englund',
    theme: 'Englund Trap',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'black',
  },
  {
    id: 'op-kieninger-m1',
    kind: 'mate',
    fen: 'r1b1kb1r/ppppqppp/2n5/8/1P2P3/3n1N2/3N1PPP/R1BQKB1R',
    title: 'Bẫy Gambit Budapest',
    theme: 'Budapest Trap',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'black',
  },
  {
    id: 'op-legal-m2',
    kind: 'mate',
    fen: 'r2qkb1r/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R',
    title: 'Chiếu hết Légal',
    theme: "Légal's Mate",
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'c4', to: 'f7' },
      { from: 'e8', to: 'e7' },
      { from: 'c3', to: 'd5' },
    ],
  },
  {
    id: 'op-opera-m2',
    kind: 'mate',
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4',
    title: 'Ván Nhà Hát Opera',
    theme: 'Opera Game',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'b3', to: 'b8' },
      { from: 'd7', to: 'b8' },
      { from: 'd1', to: 'd8' },
    ],
  },
  {
    id: 'op-stafford-m2',
    kind: 'mate',
    fen: 'r1bBk2r/ppp2ppp/2p5/2b5/4n3/3P4/PPP2PPP/RN1QKB1R',
    title: 'Bẫy Gambit Stafford',
    theme: 'Stafford Gambit',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'black',
    solution: [
      { from: 'c5', to: 'f2' },
      { from: 'e1', to: 'e2' },
      { from: 'c8', to: 'g4' },
    ],
  },
  {
    id: 'op-dutch-bg6-m2',
    kind: 'mate',
    fen: 'rnbqkb2/ppppp3/7r/6pp/3P1p2/3BP1B1/PPP2PPP/RN1QK2R',
    title: 'Thí Hậu Phòng thủ Hà Lan',
    theme: 'Dutch Defense Trap',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'd1', to: 'h5' },
      { from: 'h6', to: 'h5' },
      { from: 'd3', to: 'g6' },
    ],
  },
  {
    id: 'op-reti-1910-m3',
    kind: 'mate',
    fen: 'rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR',
    title: 'Ván Reti – Tartakower 1910',
    theme: 'Double Check Trap',
    phase: 'opening',
    difficulty: 'hard',
    mateIn: 3,
    sideToMove: 'white',
    solution: [
      { from: 'd3', to: 'd8' },
      { from: 'e8', to: 'd8' },
      { from: 'd2', to: 'g5' },
      { from: 'd8', to: 'e8' },
      { from: 'd1', to: 'd8' },
    ],
  },

  // ==================== TRUNG CUỘC / MIDDLEGAME CHECKMATES (10) ====================
  {
    id: 'mid-epaulette-m1',
    kind: 'mate',
    fen: '3rkr2/pp4pp/8/8/6Q1/8/PPP2PPP/6K1',
    title: 'Thế cầu vai',
    theme: 'Epaulette Mate',
    phase: 'middlegame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'mid-pin-m1',
    kind: 'mate',
    fen: 'r1bq1rk1/ppp2ppp/2n1p2B/3p4/3P2Q1/2P5/PP3PPP/R4RK1',
    title: 'Ghim tốt chiếu góc',
    theme: 'Pin Mate',
    phase: 'middlegame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'mid-hook-m1',
    kind: 'mate',
    fen: '6rk/5pRp/5N2/8/8/8/5PPP/6K1',
    title: 'Chiếu hết móc câu',
    theme: 'Hook Mate',
    phase: 'middlegame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'mid-lolli-m1',
    kind: 'mate',
    fen: '5rk1/5p1p/5PpQ/8/8/8/5PPP/6K1',
    title: 'Chiếu hết Lolli',
    theme: 'Lolli Mate',
    phase: 'middlegame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'mid-swallow-m1',
    kind: 'mate',
    fen: '3rkr2/8/8/4Q3/8/8/5PPP/6K1',
    title: 'Chiếu hết đuôi én',
    theme: "Swallow's Tail Mate",
    phase: 'middlegame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'mid-boden-m2',
    kind: 'mate',
    fen: '2kr3r/pp1n1ppp/2p5/8/Q1B2B2/8/PPP2PPP/2K4R',
    title: 'Thí Hậu kiểu Boden',
    theme: 'Boden Sacrifice',
    phase: 'middlegame',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'a4', to: 'c6' },
      { from: 'b7', to: 'c6' },
      { from: 'c4', to: 'a6' },
    ],
  },
  {
    id: 'mid-anastasia-m2',
    kind: 'mate',
    fen: '5r1k/pp2Nppp/8/3p3Q/8/5R2/PPP2PPP/6K1',
    title: 'Chiếu hết Anastasia',
    theme: 'Anastasia Mate',
    phase: 'middlegame',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'h5', to: 'h7' },
      { from: 'h8', to: 'h7' },
      { from: 'f3', to: 'h3' },
    ],
  },
  {
    id: 'mid-philidor-m3',
    kind: 'mate',
    fen: '5rk1/pp3Npp/8/2p5/8/1Q6/PP3PPP/R5K1',
    title: 'Di sản Philidor',
    theme: 'Smothered Sacrifice',
    phase: 'middlegame',
    difficulty: 'hard',
    mateIn: 3,
    sideToMove: 'white',
    solution: [
      { from: 'f7', to: 'h6' },
      { from: 'g8', to: 'h8' },
      { from: 'b3', to: 'g8' },
      { from: 'f8', to: 'g8' },
      { from: 'h6', to: 'f7' },
    ],
  },
  {
    id: 'mid-damiano-m4',
    kind: 'mate',
    fen: '6k1/pp2pp2/5pP1/8/8/8/PP3PP1/3Q2KR',
    title: 'Đột phá Damiano',
    theme: 'Damiano 4-Move',
    phase: 'middlegame',
    difficulty: 'expert',
    mateIn: 4,
    sideToMove: 'white',
    solution: [
      { from: 'h1', to: 'h8' },
      { from: 'g8', to: 'h8' },
      { from: 'd1', to: 'h5' },
      { from: 'h8', to: 'g8' },
      { from: 'h5', to: 'h7' },
      { from: 'g8', to: 'f8' },
      { from: 'h7', to: 'h8' },
    ],
  },
  {
    id: 'mid-promo-m4',
    kind: 'mate',
    fen: 'r1r3k1/pp1P1ppp/1n3n2/8/3P4/2P1Q3/PP2RPPP/4R1K1',
    title: 'Phong cấp chiếu hết',
    theme: 'Promotion Finale',
    phase: 'middlegame',
    difficulty: 'expert',
    mateIn: 4,
    sideToMove: 'white',
    solution: [
      { from: 'e3', to: 'e8' },
      { from: 'c8', to: 'e8' },
      { from: 'e2', to: 'e8' },
      { from: 'a8', to: 'e8' },
      { from: 'e1', to: 'e8' },
      { from: 'f6', to: 'e8' },
      { from: 'd7', to: 'e8' },
    ],
  },

  // ==================== TÀN CUỘC / ENDGAME CHECKMATES (10) ====================
  {
    id: 'end-kq-m1',
    kind: 'mate',
    fen: '7k/5K2/8/8/8/8/6Q1/8',
    title: 'Vua và Hậu cơ bản',
    theme: 'K+Q Endgame',
    phase: 'endgame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'end-kr-m1',
    kind: 'mate',
    fen: '4k3/8/4K3/8/8/8/8/R7',
    title: 'Vua và Xe cơ bản',
    theme: 'K+R Endgame',
    phase: 'endgame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'end-arabian-m1',
    kind: 'mate',
    fen: '6rk/pp3p1p/5N2/3p4/3P4/2P5/PP3PP1/6KR',
    title: 'Xe và Mã góc bàn',
    theme: 'Arabian Mate',
    phase: 'endgame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'end-promo-m1',
    kind: 'mate',
    fen: '6k1/P4ppp/4p3/1n1p4/3P4/2P5/PP3PPP/R5K1',
    title: 'Phong Hậu kết thúc',
    theme: 'Promotion Mate',
    phase: 'endgame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'end-bishop-mate-m1',
    kind: 'mate',
    fen: '7k/6p1/6K1/8/8/3B4/8/4R3',
    title: 'Xe và Tượng phối hợp',
    theme: 'R+B Endgame',
    phase: 'endgame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
  },
  {
    id: 'end-kr-m2',
    kind: 'mate',
    fen: '7k/8/5K2/8/8/8/8/4R3',
    title: 'Đối vua khóa Xe',
    theme: 'Zugzwang K+R',
    phase: 'endgame',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'f6', to: 'f7' },
      { from: 'h8', to: 'h7' },
      { from: 'e1', to: 'h1' },
    ],
  },
  {
    id: 'end-krp-m2',
    kind: 'mate',
    fen: '6k1/6P1/5K2/8/8/8/8/R7',
    title: 'Xe và Tốt tiến góc',
    theme: 'K+R+P Mate',
    phase: 'endgame',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'a1', to: 'a8' },
      { from: 'g8', to: 'h7' },
      { from: 'a8', to: 'h8' },
    ],
  },
  {
    id: 'end-corner-m2',
    kind: 'mate',
    fen: '5k2/pp2pppp/2n5/8/3P4/2P4Q/PP3PPP/6K1',
    title: 'Khóa góc đường chéo',
    theme: 'Diagonal Lock',
    phase: 'endgame',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'h3', to: 'c8' },
      { from: 'c6', to: 'd8' },
      { from: 'c8', to: 'd8' },
    ],
  },
  {
    id: 'end-deflect-m2',
    kind: 'mate',
    fen: '3r2k1/pp3ppp/1n1p4/8/3P4/2P5/PP2QPPP/4R1K1',
    title: 'Đánh lạc hướng hàng cuối',
    theme: 'Back-Rank Deflection',
    phase: 'endgame',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'e2', to: 'e8' },
      { from: 'd8', to: 'e8' },
      { from: 'e1', to: 'e8' },
    ],
  },
  {
    id: 'end-two-rooks-m3',
    kind: 'mate',
    fen: '1r1r2k1/5ppp/8/8/8/8/4RPPP/3RR1K1',
    title: 'Bộ ba Xe hàng cuối',
    theme: 'Rook Battery',
    phase: 'endgame',
    difficulty: 'hard',
    mateIn: 3,
    sideToMove: 'white',
    solution: [
      { from: 'd1', to: 'd8' },
      { from: 'b8', to: 'd8' },
      { from: 'e2', to: 'e8' },
      { from: 'd8', to: 'e8' },
      { from: 'e1', to: 'e8' },
    ],
  },

  // ==================== PHÒNG THỦ CHIẾU HẾT / DEFENSE (7) ====================
  {
    id: 'def-scholars-mate',
    kind: 'defense',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR',
    title: 'Chặn chiếu hết Học giả',
    theme: 'Chống Qxf7#',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'black',
    solution: [{ from: 'g7', to: 'g6' }],
    promptNote: 'Trắng dọa Qxf7#. Tìm nước chặn chiếu hết!',
  },
  {
    id: 'def-back-rank-luft',
    kind: 'defense',
    fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1',
    title: 'Mở cửa thoát hàng cuối',
    theme: 'Chống Rd1#',
    phase: 'endgame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
    solution: [{ from: 'g2', to: 'g3' }],
    promptNote: 'Đen dọa Rd1#. Hãy mở ô thoát cho Vua!',
  },
  {
    id: 'def-qh7-block',
    kind: 'defense',
    fen: '5rk1/pp3ppp/8/8/8/3B3Q/PP3PPP/6K1',
    title: 'Phòng thủ đòn Qxh7#',
    theme: 'Chống Qxh7#',
    phase: 'middlegame',
    difficulty: 'medium',
    mateIn: 1,
    sideToMove: 'black',
    solution: [{ from: 'g7', to: 'g6' }],
    promptNote: 'Trắng dọa Qxh7#. Chặn ngay đường chéo!',
  },
  {
    id: 'def-qg7-pin',
    kind: 'defense',
    fen: 'r4rk1/ppp2ppp/4p2B/8/6Q1/8/PPP2PPP/6K1',
    title: 'Chống ghim tốt chiếu góc',
    theme: 'Chống Qxg7#',
    phase: 'middlegame',
    difficulty: 'medium',
    mateIn: 1,
    sideToMove: 'black',
    solution: [{ from: 'g7', to: 'g6' }],
    promptNote: 'Trắng dọa Qxg7#. Đẩy tốt hoặc phòng thủ ngay!',
  },
  {
    id: 'def-qh2-battery',
    kind: 'defense',
    fen: 'r3k2r/pp3ppp/3b4/8/7q/8/PPP2PPP/R1B2RK1',
    title: 'Phòng thủ đòn Qxh2#',
    theme: 'Chống Qxh2#',
    phase: 'middlegame',
    difficulty: 'medium',
    mateIn: 1,
    sideToMove: 'white',
    solution: [{ from: 'g2', to: 'g3' }],
    promptNote: 'Đen dọa Qxh2#. Chặn ngay đường tấn công vào góc Vua!',
  },
  {
    id: 'def-escape-check-rook',
    kind: 'defense',
    fen: '6k1/5ppp/8/8/8/8/4P1PP/3r2K1',
    title: 'Đỡ nước chiếu hàng cuối',
    theme: 'Bị chiếu Xe',
    phase: 'endgame',
    difficulty: 'easy',
    mateIn: 1,
    sideToMove: 'white',
    solution: [{ from: 'g1', to: 'f2' }],
    promptNote: 'Vua đang bị chiếu! Tìm ô thoát duy nhất an toàn!',
  },
  {
    id: 'def-block-queen-f7',
    kind: 'defense',
    fen: 'r1bqkbnr/pppp1ppp/8/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR',
    title: 'Cứu f7 trước Hậu & Tượng',
    theme: 'Phòng thủ f7',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 1,
    sideToMove: 'black',
    solution: [{ from: 'd8', to: 'e7' }],
    promptNote: 'Trắng vừa dọa Qxf7# lẫn Qxe5+. Chọn nước phòng thủ tốt nhất!',
  },

  // ==================== LUYỆN KHAI CUỘC / OPENINGS (10) ====================
  {
    id: 'open-italian',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Khai cuộc Ý (Italian Game)',
    theme: '1. e4 e5 · 2. Nf3 Nc6 · 3. Bc4',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. e4', 'e5', '2. Nf3', 'Nc6', '3. Bc4'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'e2', to: 'e4' },
      { from: 'e7', to: 'e5' },
      { from: 'g1', to: 'f3' },
      { from: 'b8', to: 'c6' },
      { from: 'f1', to: 'c4' },
    ],
  },
  {
    id: 'open-ruy-lopez',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Tây Ban Nha (Ruy Lopez)',
    theme: '1. e4 e5 · 2. Nf3 Nc6 · 3. Bb5',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. e4', 'e5', '2. Nf3', 'Nc6', '3. Bb5'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'e2', to: 'e4' },
      { from: 'e7', to: 'e5' },
      { from: 'g1', to: 'f3' },
      { from: 'b8', to: 'c6' },
      { from: 'f1', to: 'b5' },
    ],
  },
  {
    id: 'open-sicilian',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Phòng thủ Sicilia',
    theme: '1. e4 c5 · 2. Nf3 d6 · 3. d4',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. e4', 'c5', '2. Nf3', 'd6', '3. d4'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'e2', to: 'e4' },
      { from: 'c7', to: 'c5' },
      { from: 'g1', to: 'f3' },
      { from: 'd7', to: 'd6' },
      { from: 'd2', to: 'd4' },
    ],
  },
  {
    id: 'open-queens-gambit',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Gambit Hậu (Queen’s Gambit)',
    theme: '1. d4 d5 · 2. c4 e6 · 3. Nc3',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. d4', 'd5', '2. c4', 'e6', '3. Nc3'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'd2', to: 'd4' },
      { from: 'd7', to: 'd5' },
      { from: 'c2', to: 'c4' },
      { from: 'e7', to: 'e6' },
      { from: 'b1', to: 'c3' },
    ],
  },
  {
    id: 'open-french',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Phòng thủ Pháp (French)',
    theme: '1. e4 e6 · 2. d4 d5 · 3. Nc3',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. e4', 'e6', '2. d4', 'd5', '3. Nc3'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'e2', to: 'e4' },
      { from: 'e7', to: 'e6' },
      { from: 'd2', to: 'd4' },
      { from: 'd7', to: 'd5' },
      { from: 'b1', to: 'c3' },
    ],
  },
  {
    id: 'open-caro-kann',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Phòng thủ Caro-Kann',
    theme: '1. e4 c6 · 2. d4 d5 · 3. Nc3',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. e4', 'c6', '2. d4', 'd5', '3. Nc3'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'e2', to: 'e4' },
      { from: 'c7', to: 'c6' },
      { from: 'd2', to: 'd4' },
      { from: 'd7', to: 'd5' },
      { from: 'b1', to: 'c3' },
    ],
  },
  {
    id: 'open-london',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Hệ thống London',
    theme: '1. d4 d5 · 2. Bf4 Nf6 · 3. e3',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. d4', 'd5', '2. Bf4', 'Nf6', '3. e3'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'd2', to: 'd4' },
      { from: 'd7', to: 'd5' },
      { from: 'c1', to: 'f4' },
      { from: 'g8', to: 'f6' },
      { from: 'e2', to: 'e3' },
    ],
  },
  {
    id: 'open-scotch',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Khai cuộc Scotland',
    theme: '1. e4 e5 · 2. Nf3 Nc6 · 3. d4',
    phase: 'opening',
    difficulty: 'easy',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. e4', 'e5', '2. Nf3', 'Nc6', '3. d4'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'e2', to: 'e4' },
      { from: 'e7', to: 'e5' },
      { from: 'g1', to: 'f3' },
      { from: 'b8', to: 'c6' },
      { from: 'd2', to: 'd4' },
    ],
  },
  {
    id: 'open-scandinavian',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Phòng thủ Scandinavia',
    theme: '1. e4 d5 · 2. exd5 Qxd5 · 3. Nc3',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. e4', 'd5', '2. exd5', 'Qxd5', '3. Nc3'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'e2', to: 'e4' },
      { from: 'd7', to: 'd5' },
      { from: 'e4', to: 'd5' },
      { from: 'd8', to: 'd5' },
      { from: 'b1', to: 'c3' },
    ],
  },
  {
    id: 'open-kings-gambit',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Gambit Vua (King’s Gambit)',
    theme: '1. e4 e5 · 2. f4 exf4 · 3. Nf3',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. e4', 'e5', '2. f4', 'exf4', '3. Nf3'],
    promptNote: 'Đi đúng các nước của Trắng theo đề bài.',
    solution: [
      { from: 'e2', to: 'e4' },
      { from: 'e7', to: 'e5' },
      { from: 'f2', to: 'f4' },
      { from: 'e5', to: 'f4' },
      { from: 'g1', to: 'f3' },
    ],
  },
  {
    id: 'open-jobava-london',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Tấn công Jobava London',
    theme: '1. d4 d5 · 2. Nc3 Nf6 · 3. Bf4',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. d4', 'd5', '2. Nc3', 'Nf6', '3. Bf4'],
    promptNote: 'Triển khai biến Jobava London cho Trắng.',
    solution: [
      { from: 'd2', to: 'd4' },
      { from: 'd7', to: 'd5' },
      { from: 'b1', to: 'c3' },
      { from: 'g8', to: 'f6' },
      { from: 'c1', to: 'f4' },
    ],
  },
  {
    id: 'open-evans-gambit',
    kind: 'opening',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R',
    title: 'Evans Gambit (Biến Italia)',
    theme: '4. b4 Bxb4 · 5. c3',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    openingMoves: ['4. b4', 'Bxb4', '5. c3'],
    promptNote: 'Thí tốt b4 mở đường tấn công trung tâm Italia!',
    solution: [
      { from: 'b2', to: 'b4' },
      { from: 'c5', to: 'b4' },
      { from: 'c2', to: 'c3' },
    ],
  },
  {
    id: 'open-fried-liver-setup',
    kind: 'opening',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R',
    title: 'Italia — Đòn Gan Chiên (Fried Liver)',
    theme: '4. Ng5 d5 · 5. exd5',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    openingMoves: ['4. Ng5', 'd5', '5. exd5'],
    promptNote: 'Nhắm thẳng điểm yếu f7 trong khai cuộc Italia!',
    solution: [
      { from: 'f3', to: 'g5' },
      { from: 'd7', to: 'd5' },
      { from: 'e4', to: 'd5' },
    ],
  },
  {
    id: 'open-englund-gambit',
    kind: 'opening',
    fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR',
    title: 'Englund Gambit',
    theme: '1... e5 · 2. dxe5 Nc6 · 3. Nf3 Qe7',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 3,
    sideToMove: 'black',
    openingMoves: ['1... e5', '2. dxe5', 'Nc6', '3. Nf3', 'Qe7'],
    promptNote: 'Cầm Đen thí tốt e5 tạo bẫy Englund Gambit!',
    solution: [
      { from: 'e7', to: 'e5' },
      { from: 'd4', to: 'e5' },
      { from: 'b8', to: 'c6' },
      { from: 'g1', to: 'f3' },
      { from: 'd8', to: 'e7' },
    ],
  },
  {
    id: 'open-blackmar-diemer',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Blackmar-Diemer Gambit',
    theme: '1. d4 d5 · 2. e4 dxe4 · 3. Nc3 Nf6 · 4. f3',
    phase: 'opening',
    difficulty: 'hard',
    mateIn: 4,
    sideToMove: 'white',
    openingMoves: ['1. d4', 'd5', '2. e4', 'dxe4', '3. Nc3', 'Nf6', '4. f3'],
    promptNote: 'Đi đúng chuỗi Blackmar-Diemer Gambit đầy bùng nổ!',
    solution: [
      { from: 'd2', to: 'd4' },
      { from: 'd7', to: 'd5' },
      { from: 'e2', to: 'e4' },
      { from: 'd5', to: 'e4' },
      { from: 'b1', to: 'c3' },
      { from: 'g8', to: 'f6' },
      { from: 'f2', to: 'f3' },
    ],
  },
  {
    id: 'open-albin-countergambit',
    kind: 'opening',
    fen: 'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR',
    title: 'Albin Countergambit',
    theme: '2... e5 · 3. dxe5 d4',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'black',
    openingMoves: ['2... e5', '3. dxe5', 'd4'],
    promptNote: 'Phản công Albin Countergambit bằng tốt e5 và đẩy d4!',
    solution: [
      { from: 'e7', to: 'e5' },
      { from: 'd4', to: 'e5' },
      { from: 'd5', to: 'd4' },
    ],
  },
  {
    id: 'open-benko-gambit',
    kind: 'opening',
    fen: 'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR',
    title: 'Benko Gambit',
    theme: '2... c5 · 3. d5 b5',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'black',
    openingMoves: ['2... c5', '3. d5', 'b5'],
    promptNote: 'Thí tốt cánh Hậu mở cột a-b theo Benko Gambit!',
    solution: [
      { from: 'c7', to: 'c5' },
      { from: 'd4', to: 'd5' },
      { from: 'b7', to: 'b5' },
    ],
  },
  {
    id: 'open-rousseau-gambit',
    kind: 'opening',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R',
    title: 'Rousseau Gambit',
    theme: '3... f5',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 1,
    sideToMove: 'black',
    openingMoves: ['3... f5'],
    promptNote: 'Cầm Đen phản công bất ngờ vào trung tâm với Rousseau Gambit!',
    solution: [{ from: 'f7', to: 'f5' }],
  },
  {
    id: 'open-stafford-gambit',
    kind: 'opening',
    fen: 'rnbqkb1r/pppp1ppp/5n2/4N3/4P3/8/PPPP1PPP/RNBQKB1R',
    title: 'Stafford Gambit',
    theme: '3... Nc6 · 4. Nxc6 dxc6',
    phase: 'opening',
    difficulty: 'hard',
    mateIn: 2,
    sideToMove: 'black',
    openingMoves: ['3... Nc6', '4. Nxc6', 'dxc6'],
    promptNote: 'Thí quân sắc bén Stafford Gambit mở đường Tượng & Hậu!',
    solution: [
      { from: 'b8', to: 'c6' },
      { from: 'e5', to: 'c6' },
      { from: 'd7', to: 'c6' },
    ],
  },
  {
    id: 'open-vienna-gambit',
    kind: 'opening',
    fen: 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR',
    title: 'Vienna Gambit',
    theme: '3. f4 d5 · 4. fxe5',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'white',
    openingMoves: ['3. f4', 'd5', '4. fxe5'],
    promptNote: 'Tấn công cột f bằng Vienna Gambit!',
    solution: [
      { from: 'f2', to: 'f4' },
      { from: 'd7', to: 'd5' },
      { from: 'f4', to: 'e5' },
    ],
  },
  {
    id: 'open-budapest-gambit',
    kind: 'opening',
    fen: 'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR',
    title: 'Budapest Gambit',
    theme: '2... e5 · 3. dxe5 Ng4',
    phase: 'opening',
    difficulty: 'medium',
    mateIn: 2,
    sideToMove: 'black',
    openingMoves: ['2... e5', '3. dxe5', 'Ng4'],
    promptNote: 'Phản kích chớp nhoáng với Budapest Gambit!',
    solution: [
      { from: 'e7', to: 'e5' },
      { from: 'd4', to: 'e5' },
      { from: 'f6', to: 'g4' },
    ],
  },
  {
    id: 'open-danish-gambit',
    kind: 'opening',
    fen: STANDARD_START_FEN,
    title: 'Gambit Đan Mạch (Danish Gambit)',
    theme: '1. e4 e5 · 2. d4 exd4 · 3. c3',
    phase: 'opening',
    difficulty: 'hard',
    mateIn: 3,
    sideToMove: 'white',
    openingMoves: ['1. e4', 'e5', '2. d4', 'exd4', '3. c3'],
    promptNote: 'Liên tiếp thí tốt mở hai đường chéo cho đôi Tượng!',
    solution: [
      { from: 'e2', to: 'e4' },
      { from: 'e7', to: 'e5' },
      { from: 'd2', to: 'd4' },
      { from: 'e5', to: 'd4' },
      { from: 'c2', to: 'c3' },
    ],
  },

  // ==================== THẾ CỜ LẠ & KHÓ / STRANGE HARD TACTICS (6) ====================
  {
    id: 'weird-greco-deflect-m3',
    kind: 'mate',
    fen: '5rk1/p4ppp/8/8/8/1B6/P4QPP/4R1K1',
    title: 'Đánh lạc hướng Greco f7',
    theme: 'Lạ & Khó · Thí Tượng M3',
    phase: 'middlegame',
    difficulty: 'hard',
    mateIn: 3,
    sideToMove: 'white',
    solution: [
      { from: 'b3', to: 'f7' },
      { from: 'f8', to: 'f7' },
      { from: 'e1', to: 'e8' },
      { from: 'f7', to: 'f8' },
      { from: 'f2', to: 'f8' },
    ],
  },
  {
    id: 'weird-quiet-zugzwang-m2',
    kind: 'mate',
    fen: '7k/8/5K2/8/8/8/5Q2/8',
    title: 'Nước êm khóa góc lạ (Expert)',
    theme: 'Lạ & Khó · Zugzwang M2',
    phase: 'endgame',
    difficulty: 'expert',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'f2', to: 'g2' },
      { from: 'h8', to: 'h7' },
      { from: 'g2', to: 'g7' },
    ],
  },
  {
    id: 'weird-smother-net-m2',
    kind: 'mate',
    fen: '5r1k/6pp/4Q2N/8/2B5/8/5PPP/6K1',
    title: 'Đòn nghẹt Hậu + Mã kỳ dị',
    theme: 'Lạ & Khó · Smothered M2',
    phase: 'middlegame',
    difficulty: 'hard',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'e6', to: 'g8' },
      { from: 'f8', to: 'g8' },
      { from: 'h6', to: 'f7' },
    ],
  },
  {
    id: 'weird-qc5-clamp-m3',
    kind: 'mate',
    fen: '4rk2/5p1p/5P2/8/8/2B5/5QPP/6K1',
    title: 'Khóa Vua góc h8 bằng Tượng + Hậu',
    theme: 'Lạ & Khó · M3',
    phase: 'endgame',
    difficulty: 'hard',
    mateIn: 3,
    sideToMove: 'white',
    solution: [
      { from: 'f2', to: 'c5' },
      { from: 'f8', to: 'g8' },
      { from: 'c5', to: 'g5' },
      { from: 'g8', to: 'h8' },
      { from: 'g5', to: 'g7' },
    ],
  },
  {
    id: 'weird-backrank-sac-m3',
    kind: 'mate',
    fen: '3r2k1/5ppp/8/8/1Q6/8/4RPPP/4R1K1',
    title: 'Thí Hậu liên hoàn hàng 8',
    theme: 'Lạ & Khó · M3',
    phase: 'middlegame',
    difficulty: 'hard',
    mateIn: 3,
    sideToMove: 'white',
    solution: [
      { from: 'b4', to: 'f8' },
      { from: 'd8', to: 'f8' },
      { from: 'e2', to: 'e8' },
      { from: 'f8', to: 'e8' },
      { from: 'e1', to: 'e8' },
    ],
  },
  {
    id: 'weird-bishop-sac-m3',
    kind: 'mate',
    fen: 'r4rk1/pb3p1p/1p3BpQ/8/8/8/PPP2PPP/4R1K1',
    title: 'Thế khóa g7 không lối thoát',
    theme: 'Lạ & Khó · Khóa góc',
    phase: 'middlegame',
    difficulty: 'hard',
    mateIn: 2,
    sideToMove: 'white',
    solution: [
      { from: 'e1', to: 'e8' },
      { from: 'f8', to: 'e8' },
      { from: 'h6', to: 'g7' },
    ],
  },
];

export const PUZZLE_BANK: MatePuzzle[] = RAW_BANK.map((p) => ({
  ...p,
  baseId: p.id,
}));

/**
 * Picks a truly random puzzle from the ENTIRE bank (Mate, Defense, Opening across all levels)
 * that hasn't been seen yet in the current shuffled deck.
 */
export function pickRandomPuzzle(
  seenBaseIds: Set<string>,
  lastBaseId?: string,
  lastKind?: PuzzleKind
): MatePuzzle {
  let unseen = PUZZLE_BANK.filter((p) => !seenBaseIds.has(p.baseId) && p.baseId !== lastBaseId);
  if (unseen.length === 0) {
    unseen = PUZZLE_BANK.filter((p) => p.baseId !== lastBaseId);
  }

  // Lightly mix puzzle kinds so users regularly see mate, defense, and opening puzzles
  let candidates = unseen;
  if (lastKind) {
    const otherKind = unseen.filter((p) => p.kind !== lastKind);
    if (otherKind.length > 0 && Math.random() < 0.65) {
      candidates = otherKind;
    }
  }

  const base =
    candidates[Math.floor(Math.random() * candidates.length)] ?? PUZZLE_BANK[0];

  if (base.kind === 'opening') {
    return base;
  }

  const mirrorFiles = Math.random() < 0.5;
  const flipColors = Math.random() < 0.45;
  return transformPuzzle(base, mirrorFiles, flipColors);
}
