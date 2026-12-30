import {
  BLACK_KING_MIN_RANK,
  BOARD_FILES,
  BOARD_RANKS,
  FILES,
  WHITE_KING_MAX_RANK,
  findMainKingSquare,
  getMainBoardPseudoMoves,
  hasAnyMainLegalMove,
  isMainKingInCheck,
  parseSquare,
  type BoardPiecesMap,
  type PieceColor,
} from './boardConfig';

export type AchievementId =
  | 'checkmate_opponent'
  | 'play_three_pawn_defense'
  | 'first_win'
  | 'first_brilliant';

export const BRILLIANT_DARK_FRAME_THRESHOLD = 5;
export const BRILLIANT_MASTER_FRAME_THRESHOLD = 10;

export interface AchievementDefinition {
  id: AchievementId;
  order: number;
  title: string;
  description: string;
  requirement: string;
  reward?: string;
}

export interface AchievementUnlockRecord {
  unlockedAt: number;
}

export type AchievementProgressMap = Partial<
  Record<AchievementId, AchievementUnlockRecord>
>;

export type BrilliantMovesByMatch = Record<string, number>;

export const ACHIEVEMENTS_LIST: AchievementDefinition[] = [
  {
    id: 'checkmate_opponent',
    order: 1,
    title: 'Chiếu hết phong tỏa',
    description:
      'Dùng Mã chiếu hết Vua đối phương khi chính quân của đối phương chặn hết mọi đường đi cuối cùng của chính mình.',
    requirement: 'Chỉ tính khi đấu với người chơi (không tính đấu Bot).',
  },
  {
    id: 'play_three_pawn_defense',
    order: 2,
    title: 'Chơi khai cuộc "Phòng thủ 3 tốt"',
    description:
      'Đưa Vua về G1 (Trắng) hoặc G20 (Đen) và triệu hồi đủ 3 Tốt tại f2, g2, h2 (Trắng) hoặc f19, g19, h19 (Đen).',
    requirement: 'Chỉ tính khi đấu với người chơi (không tính đấu Bot).',
  },
  {
    id: 'first_win',
    order: 3,
    title: 'Chiến thắng đầu tiên',
    description: 'Giành chiến thắng đầu tiên trước một người chơi khác.',
    requirement: 'Chỉ tính khi đấu với người chơi (không tính đấu Bot).',
  },
  {
    id: 'first_brilliant',
    order: 4,
    title: 'Thiên tài đầu tiên',
    description:
      'Tung ra nước đi thiên tài (!!) và được máy phân tích công nhận là nước đi thiên tài.',
    requirement: 'Tính khi máy phân tích công nhận nước thiên tài trong ván đấu với Bot hoặc người chơi.',
    reward: 'Mở khóa Bàn cờ thiên tài (khung xanh nhạt). Đạt 5 nước !! mở bản khung xanh đậm; đạt 10 nước !! mở bản Đặc biệt (khung icon !! & nền xanh ngọc).',
  },
];

const VALID_IDS = new Set<string>(ACHIEVEMENTS_LIST.map((a) => a.id));

function storageKey(uid?: string | null): string {
  return `chess-legacy-achievements-${uid || 'guest'}`;
}

function brilliantStorageKey(uid?: string | null): string {
  return `chess-legacy-brilliant-moves-${uid || 'guest'}`;
}

function geniusDarkExpandedKey(uid?: string | null): string {
  return `chess-legacy-genius-dark-expanded-${uid || 'guest'}`;
}

export function sanitizeBrilliantMatchKey(matchId: string): string {
  return matchId.replace(/[.#$/\[\]]/g, '_');
}

export function parseBrilliantMovesMap(raw: unknown): BrilliantMovesByMatch {
  const result: BrilliantMovesByMatch = {};
  if (!raw || typeof raw !== 'object') return result;

  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      result[key] = Math.floor(val);
    }
  }
  return result;
}

export function mergeBrilliantMovesMaps(
  a: BrilliantMovesByMatch,
  b: BrilliantMovesByMatch
): BrilliantMovesByMatch {
  const merged: BrilliantMovesByMatch = { ...a };
  for (const [key, val] of Object.entries(b)) {
    if (!Number.isFinite(val) || val <= 0) continue;
    const prev = merged[key] ?? 0;
    if (val > prev) merged[key] = Math.floor(val);
  }
  return merged;
}

export function countTotalBrilliantMoves(map: BrilliantMovesByMatch): number {
  let total = 0;
  for (const val of Object.values(map)) {
    if (Number.isFinite(val) && val > 0) total += Math.floor(val);
  }
  return total;
}

export function loadLocalBrilliantMoves(
  uid?: string | null
): BrilliantMovesByMatch {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(brilliantStorageKey(uid));
    if (!raw) return {};
    return parseBrilliantMovesMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveLocalBrilliantMoves(
  map: BrilliantMovesByMatch,
  uid?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(brilliantStorageKey(uid), JSON.stringify(map));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function recordMatchBrilliantMoves(
  current: BrilliantMovesByMatch,
  matchId: string,
  count: number,
  uid?: string | null
): { map: BrilliantMovesByMatch; total: number; changed: boolean } {
  const safeCount = Math.max(0, Math.floor(count));
  const safeKey = sanitizeBrilliantMatchKey(matchId);
  const prev = current[safeKey] ?? 0;
  if (safeCount <= prev) {
    return {
      map: current,
      total: countTotalBrilliantMoves(current),
      changed: false,
    };
  }
  const next: BrilliantMovesByMatch = { ...current, [safeKey]: safeCount };
  saveLocalBrilliantMoves(next, uid);
  return {
    map: next,
    total: countTotalBrilliantMoves(next),
    changed: true,
  };
}

export function loadLocalGeniusDarkExpanded(uid?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(geniusDarkExpandedKey(uid)) === '1';
  } catch {
    return false;
  }
}

export function saveLocalGeniusDarkExpanded(
  expanded: boolean,
  uid?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(geniusDarkExpandedKey(uid), expanded ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function parseAchievementsMap(raw: unknown): AchievementProgressMap {
  const result: AchievementProgressMap = {};
  if (!raw || typeof raw !== 'object') return result;

  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_IDS.has(key)) continue;
    if (val && typeof val === 'object') {
      const unlockedAt = (val as { unlockedAt?: unknown }).unlockedAt;
      if (typeof unlockedAt === 'number' && Number.isFinite(unlockedAt)) {
        result[key as AchievementId] = { unlockedAt };
      }
    }
  }
  return result;
}

export function mergeAchievementsMaps(
  a: AchievementProgressMap,
  b: AchievementProgressMap
): AchievementProgressMap {
  const merged: AchievementProgressMap = { ...a };
  for (const def of ACHIEVEMENTS_LIST) {
    const id = def.id;
    const itemA = a[id];
    const itemB = b[id];
    if (itemB && (!itemA || itemB.unlockedAt < itemA.unlockedAt)) {
      merged[id] = itemB;
    }
  }
  return merged;
}

export function loadLocalAchievements(
  uid?: string | null
): AchievementProgressMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) return {};
    return parseAchievementsMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveLocalAchievements(
  map: AchievementProgressMap,
  uid?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(map));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function countUnlockedAchievements(
  map: AchievementProgressMap
): number {
  let count = 0;
  for (const def of ACHIEVEMENTS_LIST) {
    if (map[def.id]) count += 1;
  }
  return count;
}

export function getAchievementDefinition(
  id: AchievementId
): AchievementDefinition {
  return (
    ACHIEVEMENTS_LIST.find((item) => item.id === id) || ACHIEVEMENTS_LIST[0]
  );
}

/**
 * Checks whether `color` has established the textbook "Phòng thủ 3 tốt" setup:
 * - White: King at g1, white pawns at f2, g2, h2.
 * - Black: King at g20, black pawns at f19, g19, h19.
 */
export function hasPlayedThreePawnDefense(
  board: BoardPiecesMap,
  color: PieceColor
): boolean {
  if (color === 'white') {
    const king = board['g1'];
    if (!king || king.type !== 'king' || king.color !== 'white') return false;
    const f = board['f2'];
    const g = board['g2'];
    const h = board['h2'];
    return Boolean(
      f?.type === 'pawn' &&
        f.color === 'white' &&
        g?.type === 'pawn' &&
        g.color === 'white' &&
        h?.type === 'pawn' &&
        h.color === 'white'
    );
  }

  const king = board['g20'];
  if (!king || king.type !== 'king' || king.color !== 'black') return false;
  const f = board['f19'];
  const g = board['g19'];
  const h = board['h19'];
  return Boolean(
    f?.type === 'pawn' &&
      f.color === 'black' &&
      g?.type === 'pawn' &&
      g.color === 'black' &&
      h?.type === 'pawn' &&
      h.color === 'black'
  );
}

/**
 * Checks whether `winner` delivered a pure smothered checkmate ("Chiếu hết phong tỏa"):
 * - The losing King is in checkmate (in check with zero legal moves).
 * - The check is delivered strictly by the winner's Knight(s) (no sliding/pawn checkers).
 * - Every adjacent square inside the board and the losing King's legal zone is occupied by the loser's own pieces.
 */
export function isSmotheredCheckmate(
  board: BoardPiecesMap,
  winner: PieceColor
): boolean {
  const loser: PieceColor = winner === 'white' ? 'black' : 'white';
  const kingSq = findMainKingSquare(board, loser);
  if (!kingSq) return false;
  const kingPos = parseSquare(kingSq);
  if (!kingPos) return false;

  if (!isMainKingInCheck(board, loser) || hasAnyMainLegalMove(board, loser)) {
    return false;
  }

  // getMainBoardPseudoMoves excludes capturing Kings, so place a dummy enemy pawn on kingSq
  // to reuse exact game movement rules (including Rook/Queen max range 4 and pawn diagonals).
  const attackTestBoard: BoardPiecesMap = {
    ...board,
    [kingSq]: { type: 'pawn', color: loser },
  };

  let knightCheckers = 0;
  for (const [sq, piece] of Object.entries(board)) {
    if (piece.color !== winner || sq === kingSq) continue;
    if (getMainBoardPseudoMoves(attackTestBoard, sq).includes(kingSq)) {
      if (piece.type !== 'knight') {
        return false;
      }
      knightCheckers += 1;
    }
  }
  if (knightCheckers < 1) return false;

  const minRank = loser === 'white' ? 1 : BLACK_KING_MIN_RANK;
  const maxRank = loser === 'white' ? WHITE_KING_MAX_RANK : BOARD_RANKS;

  let checkedNeighbors = 0;
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const nf = kingPos.fileIndex + df;
      const nr = kingPos.rank + dr;
      if (nf < 0 || nf >= BOARD_FILES || nr < minRank || nr > maxRank) continue;
      checkedNeighbors += 1;
      const adjSq = `${FILES[nf]}${nr}`;
      const occupant = board[adjSq];
      if (!occupant || occupant.color !== loser) {
        return false;
      }
    }
  }

  return checkedNeighbors > 0;
}
