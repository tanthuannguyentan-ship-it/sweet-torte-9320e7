import {
  BOARD_FILES,
  BOARD_RANKS,
  BLACK_SUMMON_MAX_RANK,
  BLACK_SUMMON_MIN_RANK,
  FILES,
  PIECE_MATERIAL_VALUES,
  PROMOTION_OPTIONS,
  SUMMON_COSTS,
  applyMainBoardMove,
  countHypnotistPieces,
  countPiecesByColor,
  countSniperPieces,
  findMainKingSquare,
  getAllMainBoardLegalMoves,
  getHypnotistTargets,
  getMainBoardLegalMoves,
  getSniperShotTargets,
  getSummonSquares,
  isMainCheckmate,
  isMainKingInCheck,
  isMainPawnPromotionMove,
  isMainSquareAttacked,
  parseSquare,
  type BoardPiecesMap,
  type MainBoardMove,
  type PieceColor,
  type PromotionPieceType,
  type SummonablePieceType,
} from './boardConfig';
import { getPuzzleRewardPoints, type PuzzleDifficulty } from './chessEngine';
import { getActiveLearnedModel, makeLearnedMoveKey } from './botLearnedModel';
import type { WorldStageConfig } from './worldMode';

export type BotDifficultyId = 'easy' | 'medium' | 'hard' | 'nightmare';

export interface BotDifficultyConfig {
  id: BotDifficultyId;
  elo: number;
  label: string;
  subtitle: string;
  description: string;
  /** Min/max simulated time (ms) for an Easy (+1pt) puzzle */
  solveMinMs: number;
  solveMaxMs: number;
  /** Probability of making a suboptimal/erratic move */
  blunderRate: number;
}

export const BOT_DIFFICULTIES: BotDifficultyConfig[] = [
  {
    id: 'easy',
    elo: 100,
    label: '100 Elo (Easy)',
    subtitle: 'Dễ',
    description:
      'Phản ứng nhanh hơn, đưa Tốt/Mã/Tượng lên chiếm và tập trung ở trung tâm nhưng vẫn hay đi lỗi.',
    solveMinMs: 7500,
    solveMaxMs: 10500,
    blunderRate: 0.48,
  },
  {
    id: 'medium',
    elo: 500,
    label: '500 Elo (Medium)',
    subtitle: 'Trung bình',
    description:
      'Biết ngẫu hứng dùng khai cuộc Phòng thủ 3 tốt và đưa quân lên chiếm trung tâm; đủ lực lượng mới dâng quân tấn công.',
    solveMinMs: 5000,
    solveMaxMs: 7200,
    blunderRate: 0.14,
  },
  {
    id: 'hard',
    elo: 1000,
    label: '1000 Elo (Hard)',
    subtitle: 'Khó',
    description:
      'Biết Phòng thủ 3 tốt (kèm biến thể chống chiếu hết) và chiến thuật Công phá thành vua từ trung tâm.',
    solveMinMs: 3600,
    solveMaxMs: 5200,
    blunderRate: 0.055,
  },
  {
    id: 'nightmare',
    elo: 1500,
    label: '1500 Elo (Nightmare)',
    subtitle: 'Ác mộng',
    description:
      'Phối hợp linh hoạt Phòng thủ 3 tốt, chống chiếu hết hàng đáy và đòn Công phá thành vua sắc bén.',
    solveMinMs: 2600,
    solveMaxMs: 4000,
    blunderRate: 0,
  },
];

export interface BotPuzzleTask {
  puzzleDifficulty: PuzzleDifficulty;
  rewardPoints: number;
  solveDurationMs: number;
}

const BOT_SOLVE_RANGES: Record<
  BotDifficultyId,
  Record<'easy' | 'medium' | 'hard', [number, number]>
> = {
  easy: {
    easy: [7500, 10500],
    medium: [12000, 16000],
    hard: [18000, 23000],
  },
  medium: {
    easy: [5000, 7200],
    medium: [8500, 11500],
    hard: [13000, 17000],
  },
  hard: {
    easy: [3600, 5200],
    medium: [6200, 8500],
    hard: [9500, 12800],
  },
  nightmare: {
    easy: [2600, 4000],
    medium: [4600, 6500],
    hard: [7200, 9800],
  },
};

export function getBotConfig(id: BotDifficultyId): BotDifficultyConfig {
  return BOT_DIFFICULTIES.find((d) => d.id === id) ?? BOT_DIFFICULTIES[0];
}

export function pickBotPuzzleTask(
  id: BotDifficultyId,
  worldStage?: WorldStageConfig | null
): BotPuzzleTask {
  const r = Math.random();
  let puzzleDifficulty: 'easy' | 'medium' | 'hard';
  if (worldStage && worldStage.stageNumber === 5) {
    puzzleDifficulty = r < 0.2 ? 'easy' : r < 0.56 ? 'medium' : 'hard';
  } else if (id === 'easy') {
    puzzleDifficulty = r < 0.72 ? 'easy' : r < 0.94 ? 'medium' : 'hard';
  } else if (id === 'medium') {
    puzzleDifficulty = r < 0.45 ? 'easy' : r < 0.82 ? 'medium' : 'hard';
  } else if (id === 'hard') {
    puzzleDifficulty = r < 0.3 ? 'easy' : r < 0.7 ? 'medium' : 'hard';
  } else {
    puzzleDifficulty = r < 0.24 ? 'easy' : r < 0.66 ? 'medium' : 'hard';
  }

  const [minMs, maxMs] = BOT_SOLVE_RANGES[id][puzzleDifficulty];
  const mult = worldStage ? Math.max(0.35, worldStage.solveSpeedMultiplier) : 1;
  const solveDurationMs = Math.max(1100, Math.round((minMs + Math.random() * (maxMs - minMs)) * mult));
  return {
    puzzleDifficulty,
    rewardPoints: getPuzzleRewardPoints(puzzleDifficulty),
    solveDurationMs,
  };
}

export function getNextBotSolveDelay(id: BotDifficultyId): number {
  return pickBotPuzzleTask(id).solveDurationMs;
}

export interface BotSummonDecision {
  type: Exclude<SummonablePieceType, 'worker'>;
  square: string;
}

export type BotGamePhase = 'opening' | 'middlegame' | 'endgame';

export type BotCenterState = 'owned' | 'lost' | 'contested' | 'empty';

export type BotStrategyMode =
  | 'opening'
  | 'middlegame_push'
  | 'middlegame_reclaim'
  | 'endgame_advantage'
  | 'endgame_disadvantage_empty'
  | 'endgame_disadvantage_lost';

export interface BotLessonPlan {
  /** Randomly open with 3-Pawn Defense (e20→f20→g20 + f19/g19/h19) — 500/1000/1500 Elo */
  useThreePawnDefense: boolean;
  /** Push one shield pawn (luft) when back-rank threats appear after completing 3-Pawn Defense */
  useAntiMateVariant: boolean;
  /** Use Castle Breach Attack middlegame plan (pawn-chain sacrifice + deep back-rank invasion) — 1000/1500 Elo */
  useCastleBreachAttack: boolean;
}

/**
 * Randomly rolls which academy lessons the bot will improvise into a match.
 * - 100 Elo (easy): never uses academy playbooks
 * - 500 Elo (medium): may use 3-Pawn Defense (and anti-mate variant when built)
 * - 1000 Elo (hard): may use 3-Pawn Defense, Anti-Mate Variant, and Castle Breach Attack
 * - 1500 Elo (nightmare): higher chance for all 3 academy playbooks
 */
export function rollBotLessonPlan(difficulty: BotDifficultyId): BotLessonPlan {
  if (difficulty === 'easy') {
    return {
      useThreePawnDefense: false,
      useAntiMateVariant: false,
      useCastleBreachAttack: false,
    };
  }
  if (difficulty === 'medium') {
    const useThreePawnDefense = Math.random() < 0.5;
    return {
      useThreePawnDefense,
      useAntiMateVariant: useThreePawnDefense && Math.random() < 0.55,
      useCastleBreachAttack: false,
    };
  }
  if (difficulty === 'hard') {
    const useThreePawnDefense = Math.random() < 0.55;
    return {
      useThreePawnDefense,
      useAntiMateVariant: useThreePawnDefense && Math.random() < 0.75,
      useCastleBreachAttack: Math.random() < 0.65,
    };
  }
  const useThreePawnDefense = Math.random() < 0.6;
  return {
    useThreePawnDefense,
    useAntiMateVariant: useThreePawnDefense,
    useCastleBreachAttack: Math.random() < 0.8,
  };
}

function getEffectiveLessonPlan(
  difficulty: BotDifficultyId,
  context?: BotStrategyContext
): BotLessonPlan {
  const raw = context?.lessonPlan;
  if (!raw || difficulty === 'easy') {
    return {
      useThreePawnDefense: false,
      useAntiMateVariant: false,
      useCastleBreachAttack: false,
    };
  }
  return {
    useThreePawnDefense: Boolean(raw.useThreePawnDefense),
    useAntiMateVariant: Boolean(raw.useAntiMateVariant && raw.useThreePawnDefense),
    useCastleBreachAttack:
      Boolean(raw.useCastleBreachAttack) && (difficulty === 'hard' || difficulty === 'nightmare'),
  };
}

export interface BotStrategyContext {
  totalMoves?: number;
  totalSummons?: number;
  captureCount?: number;
  hadMidgameClash?: boolean;
  lessonPlan?: BotLessonPlan;
  worldStage?: WorldStageConfig | null;
  /** Enables high-speed search budgets for bulk background Lab wave simulation */
  fastSimulation?: boolean;
}

export interface BotStrategyPlan {
  phase: BotGamePhase;
  centerState: BotCenterState;
  mode: BotStrategyMode;
  label: string;
  blackMat: number;
  whiteMat: number;
  blackCenterPower: number;
  whiteCenterPower: number;
  blackCenterCount: number;
  whiteCenterCount: number;
  wave2Ready: boolean;
  hasAdvantage: boolean;
  shouldAdvanceAll: boolean;
  shouldReclaimCenter: boolean;
  shouldFortifyKing: boolean;
  preferHeavySummons: boolean;
  preferOpeningUnits: boolean;
  avoidHoarding: boolean;
}

export const BOT_STRATEGY_LABELS: Record<BotStrategyMode, string> = {
  opening: 'Khai cuộc: Đưa quân lên đóng ở trung tâm (7–14)',
  middlegame_push: 'Trung cuộc: Tập trung quân tại căn cứ trung tâm',
  middlegame_reclaim: 'Trung cuộc: Lập lực lượng & giành lại căn cứ trung tâm',
  endgame_advantage: 'Tàn cuộc: Có lợi thế — dồn quân từ trung tâm chiếu hết',
  endgame_disadvantage_empty: 'Tàn cuộc: Chiếm & đóng giữ trung tâm chuẩn bị đợt 2',
  endgame_disadvantage_lost: 'Tàn cuộc: Bất lợi — cố thủ Vua & âm thầm phản công',
};

export interface BotMoveHistory extends BotStrategyContext {
  recentBoardHashes?: Set<string>;
  recentMoves?: MainBoardMove[];
}

export const CENTER_BATTLE_MIN_RANK = 7;
export const CENTER_BATTLE_MAX_RANK = 14;
/** Core "second residence" staging ranks where Black gathers its army before attacking */
export const BLACK_CENTER_HOME_MIN_RANK = 9;
export const BLACK_CENTER_HOME_MAX_RANK = 13;

/**
 * Classifies the 8×20 position into the bot's 3-phase strategic framework:
 * - Opening: summon Pawns, Knights, Bishops to invade the center (ranks 7–14).
 * - Middlegame:
 *   1) Center owned -> push all units up & summon heavy pieces (Rook/Queen) to crack enemy defense.
 *   2) Center lost -> reinforce around home zone & summon heavy pieces to reclaim center.
 * - Endgame (after clash):
 *   1) Advantage -> rush all pieces straight to checkmate without hoarding more troops.
 *   2) Disadvantage:
 *      a) Empty center -> immediately occupy & hold center until strong enough for wave 2 attack.
 *      b) Lost center -> fortify King shelter against counterattack while quietly building up.
 */
export function analyzeBotStrategy(
  board: BoardPiecesMap,
  context: BotStrategyContext = {}
): BotStrategyPlan {
  let blackMat = 0;
  let whiteMat = 0;
  let blackNonKing = 0;
  let whiteNonKing = 0;
  let blackCombatCount = 0;
  let whiteCombatCount = 0;
  let blackHeavyCount = 0;
  let whiteHeavyCount = 0;
  let blackCenterCount = 0;
  let blackCenterCombatCount = 0;
  let whiteCenterCount = 0;
  let blackCenterPower = 0;
  let whiteCenterPower = 0;
  let minBlackRank = 20;
  let maxWhiteRank = 1;
  let whiteThreatNearBlack = false;
  let blackThreatNearWhite = false;

  const weightByType = (t: string): number => {
    if (t === 'queen') return 6.2;
    if (t === 'rook') return 4.2;
    if (t === 'bishop' || t === 'knight') return 2.8;
    if (t === 'pawn') return 1.15;
    return 0;
  };

  for (const [sq, p] of Object.entries(board)) {
    if (p.type === 'king' || p.type === 'worker') continue;
    const pos = parseSquare(sq);
    if (!pos) continue;

    const val = PIECE_MATERIAL_VALUES[p.type];
    const inCenter =
      pos.rank >= CENTER_BATTLE_MIN_RANK && pos.rank <= CENTER_BATTLE_MAX_RANK;
    const inCoreFiles = pos.fileIndex >= 2 && pos.fileIndex <= 5;
    const fileMult = inCoreFiles ? 1.25 : pos.fileIndex === 1 || pos.fileIndex === 6 ? 1.0 : 0.72;

    if (p.color === 'black') {
      blackMat += val;
      blackNonKing += 1;
      if (p.type === 'queen' || p.type === 'rook' || p.type === 'bishop' || p.type === 'knight') {
        blackCombatCount += 1;
      }
      if (p.type === 'queen' || p.type === 'rook') blackHeavyCount += 1;
      if (pos.rank < minBlackRank) minBlackRank = pos.rank;
      if (pos.rank <= 8) blackThreatNearWhite = true;
      if (inCenter) {
        blackCenterCount += 1;
        if (p.type === 'queen' || p.type === 'rook' || p.type === 'bishop' || p.type === 'knight') {
          blackCenterCombatCount += 1;
        }
        blackCenterPower += weightByType(p.type) * fileMult;
      }
    } else {
      whiteMat += val;
      whiteNonKing += 1;
      if (p.type === 'queen' || p.type === 'rook' || p.type === 'bishop' || p.type === 'knight') {
        whiteCombatCount += 1;
      }
      if (p.type === 'queen' || p.type === 'rook') whiteHeavyCount += 1;
      if (pos.rank > maxWhiteRank) maxWhiteRank = pos.rank;
      if (pos.rank >= 13) whiteThreatNearBlack = true;
      if (inCenter) {
        whiteCenterCount += 1;
        whiteCenterPower += weightByType(p.type) * fileMult;
      }
    }
  }

  // Factor square influence inside the center band (ranks 7–14)
  if (!context.fastSimulation) {
    for (const [sq, p] of Object.entries(board)) {
      if (p.type === 'king' || p.type === 'worker') continue;
      const moves = getMainBoardLegalMoves(board, sq);
      let ctrl = 0;
      for (const m of moves) {
        const mp = parseSquare(m);
        if (mp && mp.rank >= CENTER_BATTLE_MIN_RANK && mp.rank <= CENTER_BATTLE_MAX_RANK) {
          ctrl += mp.fileIndex >= 2 && mp.fileIndex <= 5 ? 0.28 : 0.14;
        }
      }
      const capped = Math.min(2.2, ctrl);
      if (p.color === 'black') blackCenterPower += capped;
      else whiteCenterPower += capped;
    }
  }

  let centerState: BotCenterState;
  if (blackCenterCount === 0 && whiteCenterCount === 0) {
    centerState = 'empty';
  } else if (
    (blackCenterCount >= 2 && whiteCenterCount === 0) ||
    (blackCenterPower >= 3.2 && blackCenterPower >= whiteCenterPower * 1.32 + 1.1)
  ) {
    centerState = 'owned';
  } else if (
    (whiteCenterCount >= 2 && blackCenterCount === 0) ||
    (whiteCenterPower >= 3.2 && whiteCenterPower >= blackCenterPower * 1.32 + 1.1)
  ) {
    centerState = 'lost';
  } else {
    centerState = 'contested';
  }

  const blackInCheck = isMainKingInCheck(board, 'black');
  const whiteInCheck = isMainKingInCheck(board, 'white');
  const totalNonKing = blackNonKing + whiteNonKing;
  const totalMat = blackMat + whiteMat;
  const totalMoves = context.totalMoves ?? 0;
  const totalSummons = context.totalSummons ?? 0;
  const captureCount = context.captureCount ?? 0;

  const inferredHeavyDisparityEndgame =
    blackHeavyCount + whiteHeavyCount >= 2 &&
    centerState === 'empty' &&
    Math.abs(blackMat - whiteMat) >= 4.5;

  const hadClash = Boolean(
    context.hadMidgameClash ||
      captureCount >= 2 ||
      blackInCheck ||
      whiteInCheck ||
      inferredHeavyDisparityEndgame ||
      (totalMoves >= 24 && totalNonKing >= 4 && totalSummons >= 8)
  );

  const evalAdvantage =
    (blackMat - whiteMat) +
    (blackNonKing - whiteNonKing) * 0.35 +
    (blackCenterPower - whiteCenterPower) * 0.2 +
    (whiteInCheck ? 3.5 : 0) -
    (blackInCheck ? 3.5 : 0);

  const hasAdvantage =
    evalAdvantage >= 2.0 ||
    (blackMat >= whiteMat && blackThreatNearWhite && blackNonKing >= 2 && !whiteThreatNearBlack) ||
    (whiteInCheck && blackMat >= whiteMat - 1.5 && blackNonKing >= 2);

  const isEndgame =
    (whiteNonKing <= 2 && totalMoves >= 14) ||
    (Math.abs(blackMat - whiteMat) >= 7.5 && totalMoves >= 18) ||
    (hadClash &&
      (totalMat <= 32 ||
        captureCount >= 3 ||
        (captureCount >= 2 && Math.abs(blackMat - whiteMat) >= 6.5) ||
        (totalMat <= 48 && captureCount >= 2 && (blackThreatNearWhite || whiteThreatNearBlack)) ||
        blackInCheck ||
        whiteInCheck ||
        inferredHeavyDisparityEndgame));

  let phase: BotGamePhase;
  let mode: BotStrategyMode;

  const wave2Ready =
    (blackCenterCombatCount >= 3 && blackCenterCount >= 4) ||
    (blackHeavyCount >= 2 && blackCenterCount >= 3) ||
    (blackCombatCount >= 5 && blackMat >= whiteMat);

  if (isEndgame) {
    phase = 'endgame';
    if (hasAdvantage) {
      mode = 'endgame_advantage';
    } else if (centerState === 'empty' || (whiteCenterCount === 0 && blackCenterCount <= 1)) {
      mode = 'endgame_disadvantage_empty';
    } else if (centerState === 'lost' || whiteCenterPower >= blackCenterPower + 1.0) {
      mode = 'endgame_disadvantage_lost';
    } else {
      // Contested or holding partial center while behind: consolidate in center until wave 2 ready
      mode = 'endgame_disadvantage_empty';
    }
  } else if (
    centerState === 'owned' &&
    blackCenterCount >= 2 &&
    blackNonKing >= 3
  ) {
    phase = 'middlegame';
    mode = 'middlegame_push';
  } else if (
    centerState === 'lost' &&
    (whiteCenterCount >= 2 || whiteCenterPower >= 3.2)
  ) {
    phase = 'middlegame';
    mode = 'middlegame_reclaim';
  } else if (
    blackNonKing >= 7 ||
    blackHeavyCount >= 1 ||
    whiteHeavyCount >= 1 ||
    totalMoves >= 18 ||
    (centerState === 'contested' && (blackNonKing >= 4 || totalNonKing >= 8))
  ) {
    phase = 'middlegame';
    if (centerState === 'owned' || blackCenterPower >= whiteCenterPower) {
      mode = 'middlegame_push';
    } else {
      mode = 'middlegame_reclaim';
    }
  } else {
    phase = 'opening';
    mode = 'opening';
  }

  // Only launch a deep assault past the center once a real force is garrisoned inside ranks 7–14!
  const shouldAdvanceAll =
    mode === 'endgame_advantage' ||
    ((mode === 'middlegame_push' || mode === 'endgame_disadvantage_empty') && wave2Ready);

  return {
    phase,
    centerState,
    mode,
    label: shouldAdvanceAll && mode === 'middlegame_push'
      ? 'Trung cuộc: Đủ quân ở trung tâm — mở đợt tổng công!'
      : BOT_STRATEGY_LABELS[mode],
    blackMat,
    whiteMat,
    blackCenterPower,
    whiteCenterPower,
    blackCenterCount,
    whiteCenterCount,
    wave2Ready,
    hasAdvantage,
    shouldAdvanceAll,
    shouldReclaimCenter:
      mode === 'middlegame_reclaim' ||
      (mode === 'endgame_disadvantage_empty' && !wave2Ready),
    shouldFortifyKing: mode === 'endgame_disadvantage_lost',
    preferHeavySummons: mode === 'middlegame_push' || mode === 'middlegame_reclaim',
    preferOpeningUnits: mode === 'opening',
    avoidHoarding: mode === 'endgame_advantage',
  };
}

/**
 * Produces a canonical string signature for a board position so both the bot
 * and the post-game analyzer can detect repeated board states.
 */
export function boardSignature(board: BoardPiecesMap): string {
  return Object.keys(board)
    .sort()
    .map((sq) => {
      const p = board[sq];
      return `${sq}:${p.color[0]}${p.type[0]}`;
    })
    .join('|');
}

function isMoveRepetitive(
  board: BoardPiecesMap,
  nextBoard: BoardPiecesMap,
  move: MainBoardMove,
  history?: BotMoveHistory
): boolean {
  if (!history) return false;
  if (board[move.to]) return false;
  const recent = history.recentMoves ?? [];
  const lastMove = recent[recent.length - 1];
  if (lastMove && lastMove.from === move.to && lastMove.to === move.from) {
    return true;
  }
  for (let i = Math.max(0, recent.length - 4); i < recent.length; i++) {
    const prev = recent[i];
    if (prev.from === move.to && prev.to === move.from) {
      return true;
    }
  }
  if (history.recentBoardHashes && history.recentBoardHashes.has(boardSignature(nextBoard))) {
    return true;
  }
  return false;
}

function manhattanDistance(a: string, b: string): number {
  const pa = parseSquare(a);
  const pb = parseSquare(b);
  if (!pa || !pb) return 20;
  return Math.abs(pa.fileIndex - pb.fileIndex) + Math.abs(pa.rank - pb.rank);
}

function countFriendlyDefenders(board: BoardPiecesMap, target: string, color: PieceColor): number {
  return isMainSquareAttacked(board, target, color) ? 1 : 0;
}

function expandPromotionMoves(board: BoardPiecesMap, rawMoves: MainBoardMove[]): MainBoardMove[] {
  const expanded: MainBoardMove[] = [];
  for (const m of rawMoves) {
    if (isMainPawnPromotionMove(board, m.from, m.to)) {
      for (const promo of PROMOTION_OPTIONS) {
        expanded.push({ from: m.from, to: m.to, promotion: promo });
      }
    } else {
      expanded.push(m);
    }
  }
  return expanded;
}

function isAttackedByEnemyPawn(board: BoardPiecesMap, sq: string, enemyColor: PieceColor): boolean {
  const pos = parseSquare(sq);
  if (!pos) return false;
  const pawnRank = enemyColor === 'white' ? pos.rank - 1 : pos.rank + 1;
  if (pawnRank < 1 || pawnRank > BOARD_RANKS) return false;
  for (const df of [-1, 1]) {
    const pf = pos.fileIndex + df;
    if (pf < 0 || pf >= BOARD_FILES) continue;
    const p = board[`${FILES[pf]}${pawnRank}`];
    if (p && p.color === enemyColor && (p.type === 'pawn' || p.type === 'worker')) {
      return true;
    }
  }
  return false;
}

function isPassedPawn(board: BoardPiecesMap, sq: string, color: PieceColor): boolean {
  const pos = parseSquare(sq);
  if (!pos) return false;
  const opp: PieceColor = color === 'white' ? 'black' : 'white';
  for (const [oSq, op] of Object.entries(board)) {
    if (op.color !== opp || (op.type !== 'pawn' && op.type !== 'worker')) continue;
    const oPos = parseSquare(oSq);
    if (!oPos) continue;
    if (Math.abs(oPos.fileIndex - pos.fileIndex) <= 1) {
      if (color === 'white' && oPos.rank > pos.rank) return false;
      if (color === 'black' && oPos.rank < pos.rank) return false;
    }
  }
  return true;
}

function isCentralOutpost(sq: string): boolean {
  const pos = parseSquare(sq);
  if (!pos) return false;
  return pos.fileIndex >= 2 && pos.fileIndex <= 5 && pos.rank >= 7 && pos.rank <= 14;
}

function isStrongCenterTarget(sq: string, color: PieceColor): number {
  const pos = parseSquare(sq);
  if (!pos) return 0;
  // Core staging hub ("second residence"): ranks 9–13 for Black (mirrored 8–12 for White), core files c..f
  const inPrimaryBand =
    color === 'black'
      ? pos.rank >= BLACK_CENTER_HOME_MIN_RANK && pos.rank <= BLACK_CENTER_HOME_MAX_RANK
      : pos.rank >= 8 && pos.rank <= 12;
  const inMidBand =
    pos.rank >= CENTER_BATTLE_MIN_RANK && pos.rank <= CENTER_BATTLE_MAX_RANK;
  if (!inPrimaryBand && !inMidBand) return 0;
  const fileTier =
    pos.fileIndex >= 2 && pos.fileIndex <= 5
      ? 1.0
      : pos.fileIndex === 1 || pos.fileIndex === 6
        ? 0.6
        : 0.25;
  return (inPrimaryBand ? 1.0 : 0.62) * fileTier;
}

function evaluateKingEnclosureScore(board: BoardPiecesMap, color: PieceColor): number {
  const kingSq = findMainKingSquare(board, color);
  const kp = kingSq ? parseSquare(kingSq) : null;
  if (!kp) return 0;

  const frontDir = color === 'white' ? 1 : -1;
  const front1 = kp.rank + frontDir;
  const front2 = kp.rank + frontDir * 2;
  let innerSealed = 0;
  let innerTotal = 0;
  let outerSealed = 0;

  // Inner ring: flanks on King's rank + 3 squares directly in front of King
  for (const df of [-1, 1]) {
    const f = kp.fileIndex + df;
    if (f >= 0 && f < BOARD_FILES) {
      innerTotal += 1;
      const p = board[`${FILES[f]}${kp.rank}`];
      if (p && p.color === color && (p.type === 'pawn' || p.type === 'worker')) innerSealed += 1;
    }
  }
  if (front1 >= 1 && front1 <= BOARD_RANKS) {
    for (const df of [-1, 0, 1]) {
      const f = kp.fileIndex + df;
      if (f >= 0 && f < BOARD_FILES) {
        innerTotal += 1;
        const p = board[`${FILES[f]}${front1}`];
        if (p && p.color === color && (p.type === 'pawn' || p.type === 'worker')) innerSealed += 1;
      }
    }
    // Side flanks on front1
    for (const df of [-2, 2]) {
      const f = kp.fileIndex + df;
      if (f >= 0 && f < BOARD_FILES) {
        const p = board[`${FILES[f]}${front1}`];
        if (p && p.color === color && (p.type === 'pawn' || p.type === 'worker')) outerSealed += 1;
      }
    }
  }
  // Second layer wall in front
  if (front2 >= 1 && front2 <= BOARD_RANKS) {
    for (const df of [-2, -1, 0, 1, 2]) {
      const f = kp.fileIndex + df;
      if (f >= 0 && f < BOARD_FILES) {
        const p = board[`${FILES[f]}${front2}`];
        if (p && p.color === color && (p.type === 'pawn' || p.type === 'worker')) outerSealed += 1;
      }
    }
  }

  let score = innerSealed * 0.55 + outerSealed * 0.35;
  if (innerTotal > 0 && innerSealed >= innerTotal) score += 1.4;
  else if (innerSealed >= 4) score += 0.9;
  if (outerSealed >= 3) score += 0.8;
  return score;
}

function countAttackingCombatPieces(board: BoardPiecesMap, color: PieceColor): number {
  let count = 0;
  for (const p of Object.values(board)) {
    if (
      p.color === color &&
      (p.type === 'queen' || p.type === 'rook' || p.type === 'bishop' || p.type === 'knight')
    ) {
      count += 1;
    }
  }
  return count;
}

function countKingZoneControl(
  board: BoardPiecesMap,
  targetKingColor: PieceColor,
  attackerColor: PieceColor
): number {
  const kingSq = findMainKingSquare(board, targetKingColor);
  const kp = kingSq ? parseSquare(kingSq) : null;
  if (!kp) return 0;
  let controlled = 0;
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const nf = kp.fileIndex + df;
      const nr = kp.rank + dr;
      if (nf < 0 || nf >= BOARD_FILES || nr < 1 || nr > BOARD_RANKS) continue;
      if (isMainSquareAttacked(board, `${FILES[nf]}${nr}`, attackerColor)) {
        controlled += 1;
      }
    }
  }
  return controlled;
}

function hasImmediateMateIn1(board: BoardPiecesMap, attacker: PieceColor): boolean {
  const defender: PieceColor = attacker === 'white' ? 'black' : 'white';
  const defKingSq = findMainKingSquare(board, defender);
  if (!defKingSq) return true;
  const defPos = parseSquare(defKingSq);
  if (!defPos) return false;

  // On the 8x20 board, Queens and Rooks slide max 4 squares (move 4 + attack 4 = 8 ranks max),
  // Knights jump max 2 (reach 4), and Pawns attack max 1 forward (reach 3). Only Bishops slide farther.
  let canPossiblyCheck = false;
  for (const [sq, p] of Object.entries(board)) {
    if (p.color !== attacker || p.type === 'king') continue;
    const pos = parseSquare(sq);
    if (!pos) continue;
    const dr = Math.abs(pos.rank - defPos.rank);
    const df = Math.abs(pos.fileIndex - defPos.fileIndex);
    if (p.type === 'bishop') {
      // Unlimited diagonal range (check if already aligned or close enough to swing onto a diagonal)
      if (dr <= 9 || dr === df) {
        canPossiblyCheck = true;
        break;
      }
    } else if (p.type === 'queen' || p.type === 'rook') {
      if (dr <= 8) {
        canPossiblyCheck = true;
        break;
      }
    } else if (dr <= 4 && df <= 4) {
      canPossiblyCheck = true;
      break;
    }
  }
  if (!canPossiblyCheck) return false;

  const moves = expandPromotionMoves(board, getAllMainBoardLegalMoves(board, attacker));
  for (const m of moves) {
    const next = applyMainBoardMove(board, m.from, m.to, m.promotion);
    if (isMainCheckmate(next, defender)) return true;
  }
  return false;
}

function countKingEscapeSquares(board: BoardPiecesMap, kingColor: PieceColor): number {
  const kingSq = findMainKingSquare(board, kingColor);
  if (!kingSq) return 0;
  return getMainBoardLegalMoves(board, kingSq).length;
}

function findForcingCheckMateIn2(
  board: BoardPiecesMap,
  attacker: PieceColor,
  budgetMs = 35
): MainBoardMove | null {
  const defender: PieceColor = attacker === 'white' ? 'black' : 'white';
  const defKingSq = findMainKingSquare(board, defender);
  if (!defKingSq) return null;
  const defPos = parseSquare(defKingSq);
  if (!defPos) return null;

  // Quick reach check: if no attacker piece can even threaten the defender king within 2 moves, skip cleanly
  let canThreaten = false;
  for (const [sq, p] of Object.entries(board)) {
    if (p.color !== attacker || p.type === 'king') continue;
    const pos = parseSquare(sq);
    if (!pos) continue;
    const dr = Math.abs(pos.rank - defPos.rank);
    const df = Math.abs(pos.fileIndex - defPos.fileIndex);
    if (p.type === 'bishop') {
      if (dr <= 12 || dr === df) {
        canThreaten = true;
        break;
      }
    } else if (p.type === 'queen' || p.type === 'rook') {
      if (dr <= 12) {
        canThreaten = true;
        break;
      }
    } else if (dr <= 6 && df <= 6) {
      canThreaten = true;
      break;
    }
  }
  if (!canThreaten) return null;

  const deadline = Date.now() + budgetMs;
  const moves = expandPromotionMoves(board, getAllMainBoardLegalMoves(board, attacker));
  for (const m of moves) {
    if (Date.now() >= deadline) return null;
    const afterAttacker = applyMainBoardMove(board, m.from, m.to, m.promotion);
    if (isMainCheckmate(afterAttacker, defender)) return m;
    const defInCheck = isMainKingInCheck(afterAttacker, defender);
    if (!defInCheck && countKingEscapeSquares(afterAttacker, defender) > 2) continue;
    const defReplies = getAllMainBoardLegalMoves(afterAttacker, defender);
    // Check either forcing checks OR quiet mate-nets when defender already has <= 2 escapes
    if (!defInCheck && defReplies.length > 2) continue;
    if (defReplies.length === 0 || defReplies.length > 12) continue;
    let allLeadToMate = true;
    for (const dr of defReplies) {
      const afterDef = applyMainBoardMove(afterAttacker, dr.from, dr.to);
      if (!hasImmediateMateIn1(afterDef, attacker)) {
        allLeadToMate = false;
        break;
      }
    }
    if (allLeadToMate) return m;
  }
  return null;
}

function countPawnStructureScore(board: BoardPiecesMap, color: PieceColor): number {
  const pawns: Array<{ f: number; r: number }> = [];
  for (const [sq, p] of Object.entries(board)) {
    if (p.color === color && (p.type === 'pawn' || p.type === 'worker')) {
      const parsed = parseSquare(sq);
      if (parsed) pawns.push({ f: parsed.fileIndex, r: parsed.rank });
    }
  }
  let score = 0;
  for (const pawn of pawns) {
    const supportRank = color === 'white' ? pawn.r - 1 : pawn.r + 1;
    const supported = pawns.some(
      (other) => other.r === supportRank && Math.abs(other.f - pawn.f) === 1
    );
    if (supported) score += 0.65;
    const doubled = pawns.some((other) => other !== pawn && other.f === pawn.f);
    if (doubled) score -= 0.28;
    const progress = color === 'white' ? pawn.r - 2 : 19 - pawn.r;
    score += Math.max(0, progress) * 0.16;
  }
  return score;
}

/**
 * Evaluates brilliant fortress-smashing or structure-breaking sacrifices
 * (e.g. sacrificing a Rook/Queen/minor piece on an attacked defender or shield pawn
 * near the enemy King when follow-up calculations prove mate threats, heavy win, or collapse of King shelter).
 */
function evaluateFortressSacrificeBonus(
  before: BoardPiecesMap,
  move: MainBoardMove,
  after: BoardPiecesMap,
  attacker: PieceColor,
  speculative: boolean,
  fastMode = false
): number {
  const movedPiece = before[move.from];
  if (!movedPiece || movedPiece.type === 'king' || movedPiece.type === 'pawn' || movedPiece.type === 'worker') {
    return 0;
  }
  const defender: PieceColor = attacker === 'white' ? 'black' : 'white';
  const movedEffType = move.promotion ?? movedPiece.type;
  const movedVal = PIECE_MATERIAL_VALUES[movedEffType];
  const captured = before[move.to];
  const capturedVal = captured ? PIECE_MATERIAL_VALUES[captured.type] : 0;

  // Must actually be risking material (landing on square enemy can take for less/equal value)
  if (!isMainSquareAttacked(after, move.to, defender) || movedVal <= capturedVal + 0.5) {
    return 0;
  }

  const oppKingSq = findMainKingSquare(after, defender);
  if (!oppKingSq) return 0;
  const distOppKing = manhattanDistance(move.to, oppKingSq);
  const givesCheck = isMainKingInCheck(after, defender);

  if (fastMode && !givesCheck && distOppKing > 4) {
    return 0;
  }

  // Check if capture smashes a shield/structure piece near enemy King or pawn chain
  const isFortressTarget = Boolean(
    captured &&
      (distOppKing <= 4 ||
        (captured.type === 'pawn' && isMainSquareAttacked(before, move.to, defender)))
  );
  if (!givesCheck && !isFortressTarget && distOppKing > 3) {
    return 0;
  }

  const recapMoves = getAllMainBoardLegalMoves(after, defender).filter((m) => m.to === move.to);
  if (recapMoves.length === 0) return 0;

  const baseEval = evaluateMainBoard(before, attacker);
  const attackersRemaining = countAttackingCombatPieces(after, attacker) - 1;
  let worstCompensation = Infinity;
  let createsMateThreat = false;
  let tightensKingNet = false;

  for (const rm of recapMoves.slice(0, fastMode ? 2 : 4)) {
    const afterRecap = applyMainBoardMove(after, rm.from, rm.to);
    if (isMainCheckmate(afterRecap, defender)) {
      createsMateThreat = true;
      worstCompensation = Math.min(worstCompensation, 900);
      continue;
    }

    const rawFollowUps = getAllMainBoardLegalMoves(afterRecap, attacker);
    const followUps = fastMode
      ? rawFollowUps
          .filter(
            (fu) =>
              Boolean(afterRecap[fu.to]) ||
              manhattanDistance(fu.to, oppKingSq) <= 4 ||
              afterRecap[fu.from]?.type === 'queen' ||
              afterRecap[fu.from]?.type === 'rook'
          )
          .slice(0, 16)
      : rawFollowUps;
    let bestFollowScore = evaluateMainBoard(afterRecap, attacker);
    for (const fu of followUps) {
      const afterFu = applyMainBoardMove(afterRecap, fu.from, fu.to);
      if (isMainCheckmate(afterFu, defender)) {
        createsMateThreat = true;
        bestFollowScore = 900;
        break;
      }
      if (isMainKingInCheck(afterFu, defender)) {
        const esc = countKingEscapeSquares(afterFu, defender);
        if (esc <= 2) tightensKingNet = true;
      }
      const sc = evaluateMainBoard(afterFu, attacker);
      if (sc > bestFollowScore) bestFollowScore = sc;
    }
    if (bestFollowScore < worstCompensation) {
      worstCompensation = bestFollowScore;
    }
  }

  if (createsMateThreat) return 300;
  if (worstCompensation >= baseEval + 1.4) {
    return 155 + (tightensKingNet ? 45 : 0);
  }
  if (tightensKingNet && attackersRemaining >= 1 && worstCompensation >= baseEval - 2.2) {
    return speculative ? 115 : 85;
  }
  // Hard (1000 Elo) occasionally finds aggressive fortress-breaking sacrifices that are slightly speculative!
  if (speculative && isFortressTarget && distOppKing <= 3 && attackersRemaining >= 2 && worstCompensation >= baseEval - 4.2) {
    return 68;
  }
  return 0;
}

const THREE_PAWN_SLOTS = ['f19', 'g19', 'h19'] as const;

function isBlackThreePawnComplete(board: BoardPiecesMap): boolean {
  const king = board.g20;
  if (!king || king.color !== 'black' || king.type !== 'king') return false;
  return THREE_PAWN_SLOTS.every((sq) => {
    const p = board[sq];
    return p && p.color === 'black' && p.type === 'pawn';
  });
}

function getThreePawnOpeningKingMove(board: BoardPiecesMap): MainBoardMove | null {
  let candidate: MainBoardMove | null = null;
  if (board.e20?.color === 'black' && board.e20.type === 'king' && !board.f20) {
    candidate = { from: 'e20', to: 'f20' };
  } else if (board.f20?.color === 'black' && board.f20.type === 'king' && !board.g20) {
    candidate = { from: 'f20', to: 'g20' };
  }
  if (!candidate) return null;
  const legal = getMainBoardLegalMoves(board, candidate.from);
  if (!legal.includes(candidate.to)) return null;
  const next = applyMainBoardMove(board, candidate.from, candidate.to);
  if (isMainKingInCheck(next, 'black') || hasImmediateMateIn1(next, 'white')) return null;
  if (isMainSquareAttacked(next, candidate.to, 'white')) return null;
  return candidate;
}

function getThreePawnSummonSquare(board: BoardPiecesMap): string | null {
  const kingSq = findMainKingSquare(board, 'black');
  if (kingSq !== 'e20' && kingSq !== 'f20' && kingSq !== 'g20') return null;
  for (const sq of THREE_PAWN_SLOTS) {
    if (!board[sq] && !isMainSquareAttacked(board, sq, 'white')) {
      return sq;
    }
  }
  return null;
}

function getAntiMateVariantPawnMove(board: BoardPiecesMap): MainBoardMove | null {
  if (!isBlackThreePawnComplete(board)) return null;
  const whiteHeavyThreat = Object.entries(board).some(([sq, p]) => {
    if (p.color !== 'white') return false;
    const r = parseSquare(sq)?.rank ?? 0;
    return (p.type === 'queen' || p.type === 'rook') && r >= 11;
  });
  const whiteSwarmNear =
    Object.entries(board).filter(
      ([sq, p]) => p.color === 'white' && p.type !== 'king' && (parseSquare(sq)?.rank ?? 0) >= 12
    ).length >= 2;
  if (!whiteHeavyThreat && !whiteSwarmNear && !hasImmediateMateIn1(board, 'white')) {
    return null;
  }

  // Prefer pushing F or H pawn (creates clean luft for g20 King while keeping direct g19 shield), then G
  const order: Array<{ from: string; to: string }> = [
    { from: 'f19', to: 'f18' },
    { from: 'h19', to: 'h18' },
    { from: 'g19', to: 'g18' },
  ];
  for (const m of order) {
    if (!getMainBoardLegalMoves(board, m.from).includes(m.to)) continue;
    const next = applyMainBoardMove(board, m.from, m.to);
    if (isMainKingInCheck(next, 'black') || hasImmediateMateIn1(next, 'white')) continue;
    const safe = !isMainSquareAttacked(next, m.to, 'white') || countFriendlyDefenders(next, m.to, 'black') > 0;
    if (safe) return m;
  }
  return null;
}

interface WhiteCastleBreachPlan {
  targetLinkSq: string | null;
  lowerGuardSq: string | null;
  breachFile: number;
  invasionSq: string;
  isChainStructure: boolean;
}

/**
 * Analyzes White's castle pawn structure (connected diagonal pawn chain OR flat shield)
 * to pick a breach target where sacrificing a pawn/minor forces the lower pawn to vacate
 * a lane straight down to White's back rank (rank 1–2).
 */
function analyzeWhiteCastleBreach(board: BoardPiecesMap): WhiteCastleBreachPlan | null {
  const wkSq = findMainKingSquare(board, 'white');
  const wkPos = wkSq ? parseSquare(wkSq) : null;
  if (!wkPos) return null;

  const whitePawns: Array<{ sq: string; f: number; r: number }> = [];
  for (const [sq, p] of Object.entries(board)) {
    if (p.color === 'white' && p.type === 'pawn') {
      const pos = parseSquare(sq);
      if (pos && pos.rank >= 2 && pos.rank <= 6 && Math.abs(pos.fileIndex - wkPos.fileIndex) <= 4) {
        whitePawns.push({ sq, f: pos.fileIndex, r: pos.rank });
      }
    }
  }
  if (whitePawns.length === 0) return null;

  // Prefer chained structure: an upper pawn defended by a lower pawn closer to rank 1
  let bestChain: { score: number; plan: WhiteCastleBreachPlan } | null = null;
  for (const upper of whitePawns) {
    if (upper.r < 3) continue;
    const lowerGuards = whitePawns.filter(
      (lp) => lp.r === upper.r - 1 && Math.abs(lp.f - upper.f) === 1
    );
    if (lowerGuards.length === 0) continue;
    for (const lower of lowerGuards) {
      if (lower.r > 4 || Math.abs(lower.f - wkPos.fileIndex) > 3) continue;
      // Check how open the lower pawn's file is behind it down to rank 1
      let blockersBehind = 0;
      for (let rr = lower.r - 1; rr >= 1; rr -= 1) {
        const sqBehind = `${FILES[lower.f]}${rr}`;
        if (board[sqBehind]) blockersBehind += 1;
      }
      const rank1Sq = `${FILES[lower.f]}1`;
      const invasionSq = !board[rank1Sq] || board[rank1Sq]?.color === 'black' ? rank1Sq : `${FILES[lower.f]}2`;
      const distFile = Math.abs(lower.f - wkPos.fileIndex);
      const score =
        (lowerGuards.length === 1 ? 14 : 6) +
        (4 - distFile) * 5 +
        (blockersBehind === 0 ? 12 : blockersBehind === 1 ? 4 : -8) +
        (upper.r <= 4 ? 5 : 2);
      if (!bestChain || score > bestChain.score) {
        bestChain = {
          score,
          plan: {
            targetLinkSq: upper.sq,
            lowerGuardSq: lower.sq,
            breachFile: lower.f,
            invasionSq,
            isChainStructure: true,
          },
        };
      }
    }
  }
  if (bestChain) return bestChain.plan;

  // Fallback: flat pawn shield near White King
  const shield = whitePawns
    .filter((p) => p.r <= 3 && Math.abs(p.f - wkPos.fileIndex) <= 2)
    .sort((a, b) => Math.abs(a.f - wkPos.fileIndex) - Math.abs(b.f - wkPos.fileIndex));
  const primary = shield[0];
  if (!primary) return null;
  return {
    targetLinkSq: primary.sq,
    lowerGuardSq: null,
    breachFile: primary.f,
    invasionSq: `${FILES[primary.f]}1`,
    isChainStructure: false,
  };
}

/**
 * Bonus when a Black pawn/minor sacrifices onto a White chain link whose forced recapture
 * opens a direct file straight down to rank 1–2 where a Black Queen/Rook is ready to invade.
 */
function evaluateCastleBreachSacrificeBonus(
  before: BoardPiecesMap,
  move: MainBoardMove,
  after: BoardPiecesMap,
  breach: WhiteCastleBreachPlan
): number {
  if (!breach.isChainStructure || !breach.targetLinkSq || !breach.lowerGuardSq) return 0;
  if (move.to !== breach.targetLinkSq) return 0;
  const mover = before[move.from];
  if (!mover || (mover.type !== 'bishop' && mover.type !== 'knight' && mover.type !== 'pawn')) {
    return 0;
  }
  const recapLegal = getMainBoardLegalMoves(after, breach.lowerGuardSq);
  if (!recapLegal.includes(move.to)) return 0;

  const afterRecap = applyMainBoardMove(after, breach.lowerGuardSq, move.to);
  // Look for a Black heavy piece (Queen/Rook) already lined up on breachFile to invade straight past lowerGuardSq!
  const heavyReady = Object.entries(afterRecap).filter(([sq, p]) => {
    if (p.color !== 'black' || (p.type !== 'queen' && p.type !== 'rook')) return false;
    const pos = parseSquare(sq);
    return pos && pos.fileIndex === breach.breachFile && pos.rank <= 6;
  });
  if (heavyReady.length === 0) return 0;

  for (const [hSq] of heavyReady) {
    const hMoves = getMainBoardLegalMoves(afterRecap, hSq);
    for (const hTo of hMoves) {
      const tp = parseSquare(hTo);
      if (!tp || tp.fileIndex !== breach.breachFile || tp.rank > 2) continue;
      const afterInvade = applyMainBoardMove(afterRecap, hSq, hTo);
      if (isMainCheckmate(afterInvade, 'white')) return 240;
      const invSafe =
        !isMainSquareAttacked(afterInvade, hTo, 'white') ||
        countFriendlyDefenders(afterInvade, hTo, 'black') > 0;
      if (invSafe && (isMainKingInCheck(afterInvade, 'white') || tp.rank === 1)) {
        return 110;
      }
    }
  }
  return 0;
}

/**
 * Rich static position evaluation from `perspective`'s point of view on the 8×20 board.
 * Used by Hard/Nightmare lookahead AND the post-game analysis engine.
 */
export function evaluateMainBoard(board: BoardPiecesMap, perspective: PieceColor): number {
  const opp: PieceColor = perspective === 'white' ? 'black' : 'white';

  if (!findMainKingSquare(board, opp) || isMainCheckmate(board, opp)) return 1000;
  if (!findMainKingSquare(board, perspective) || isMainCheckmate(board, perspective)) return -1000;

  let score = 0;

  const myKingSq = findMainKingSquare(board, perspective) ?? (perspective === 'white' ? 'e1' : 'e20');
  const oppKingSq = findMainKingSquare(board, opp) ?? (opp === 'white' ? 'e1' : 'e20');
  const myKingPos = parseSquare(myKingSq);
  const oppKingPos = parseSquare(oppKingSq);

  // Compute combat pack centroids & material totals for coordination / endgame detection
  const myCombatRanks: number[] = [];
  const oppCombatRanks: number[] = [];
  const myHeavyFiles: number[] = [];
  const oppHeavyFiles: number[] = [];
  let myMat = 0;
  let oppMat = 0;
  let oppNonKingCount = 0;
  for (const [sq, p] of Object.entries(board)) {
    if (p.type !== 'king') {
      if (p.color === perspective) myMat += PIECE_MATERIAL_VALUES[p.type];
      else {
        oppMat += PIECE_MATERIAL_VALUES[p.type];
        oppNonKingCount += 1;
      }
    }
    if (p.type !== 'queen' && p.type !== 'rook' && p.type !== 'bishop' && p.type !== 'knight') continue;
    const pos = parseSquare(sq);
    if (!pos) continue;
    if (p.color === perspective) {
      myCombatRanks.push(pos.rank);
      if (p.type === 'queen' || p.type === 'rook') myHeavyFiles.push(pos.fileIndex);
    } else {
      oppCombatRanks.push(pos.rank);
      if (p.type === 'queen' || p.type === 'rook') oppHeavyFiles.push(pos.fileIndex);
    }
  }
  const myCrushingAdvantage =
    (myMat >= oppMat + 6 || oppNonKingCount <= 2) && myCombatRanks.length >= 1;
  const myAvgRank =
    myCombatRanks.length > 0 ? myCombatRanks.reduce((a, b) => a + b, 0) / myCombatRanks.length : 10.5;
  const oppAvgRank =
    oppCombatRanks.length > 0
      ? oppCombatRanks.reduce((a, b) => a + b, 0) / oppCombatRanks.length
      : 10.5;

  const myVanguardRanks = myCombatRanks.filter((r) =>
    perspective === 'black'
      ? r >= CENTER_BATTLE_MIN_RANK && r <= BLACK_CENTER_HOME_MAX_RANK
      : r >= 8 && r <= CENTER_BATTLE_MAX_RANK
  );
  const oppVanguardRanks = oppCombatRanks.filter((r) =>
    opp === 'black'
      ? r >= CENTER_BATTLE_MIN_RANK && r <= BLACK_CENTER_HOME_MAX_RANK
      : r >= 8 && r <= CENTER_BATTLE_MAX_RANK
  );
  const myVanguardCount = myVanguardRanks.length;
  const oppVanguardCount = oppVanguardRanks.length;
  const myVanguardAvg =
    myVanguardCount > 0
      ? myVanguardRanks.reduce((a, b) => a + b, 0) / myVanguardCount
      : myAvgRank;
  const oppVanguardAvg =
    oppVanguardCount > 0
      ? oppVanguardRanks.reduce((a, b) => a + b, 0) / oppVanguardCount
      : oppAvgRank;

  for (const [sq, piece] of Object.entries(board)) {
    const sign = piece.color === perspective ? 1 : -1;
    const pos = parseSquare(sq);
    if (!pos) continue;

    // 1. Material value
    let pieceScore = PIECE_MATERIAL_VALUES[piece.type];

    // 2. Central staging residence (ranks 9–13 for Black, 8–12 for White), then coordinated wave assault once >= 3 combat units staged
    if (piece.type !== 'king') {
      const mySideAttackReady =
        (piece.color === perspective && myCrushingAdvantage) ||
        ((piece.color === perspective ? myVanguardCount : oppVanguardCount) >= 3 &&
          (piece.color === perspective ? myCombatRanks.length : oppCombatRanks.length) >= 4);
      const suppressCenterPullback = piece.color === perspective && myCrushingAdvantage;
      const centerFileDist = Math.abs(pos.fileIndex - 3.5);
      const centerRankDist = Math.abs(pos.rank - 10.5);
      if (!suppressCenterPullback) {
        pieceScore +=
          Math.max(0, 3.5 - centerFileDist) * 0.16 +
          Math.max(0, 7 - centerRankDist) * (mySideAttackReady ? 0.04 : 0.12);
      }

      const strongCenter = isStrongCenterTarget(sq, piece.color);
      if (!suppressCenterPullback) {
        if (mySideAttackReady) {
          // Coordinated attack wave launched from the center hub
          const inEnemyPushZone =
            piece.color === 'black' ? pos.rank >= 3 && pos.rank <= 10 : pos.rank >= 11 && pos.rank <= 18;
          if (inEnemyPushZone && piece.type !== 'worker') {
            const fBonus = pos.fileIndex >= 1 && pos.fileIndex <= 6 ? 1.0 : 0.55;
            pieceScore += fBonus * (piece.type === 'pawn' ? 0.75 : 1.35);
          } else if (strongCenter > 0 && piece.type !== 'worker') {
            pieceScore += strongCenter * 0.65;
          }
        } else if (strongCenter > 0 && piece.type !== 'worker') {
          // Strongly reward residing and consolidating inside the center "second home"
          pieceScore += strongCenter * (piece.type === 'pawn' ? 1.35 : 2.15);
        } else if (isCentralOutpost(sq)) {
          pieceScore += 0.65;
        }
      }

      const enemyKing = piece.color === perspective ? oppKingSq : myKingSq;
      const ownKing = piece.color === perspective ? myKingSq : oppKingSq;
      const distToEnemyKing = manhattanDistance(sq, enemyKing);
      const distToOwnKing = manhattanDistance(sq, ownKing);

      const isCombat =
        piece.type === 'queen' ||
        piece.type === 'rook' ||
        piece.type === 'bishop' ||
        piece.type === 'knight';
      const packAvg = mySideAttackReady
        ? piece.color === perspective
          ? myVanguardAvg
          : oppVanguardAvg
        : piece.color === perspective
          ? myAvgRank
          : oppAvgRank;
      const packCount =
        piece.color === perspective ? myCombatRanks.length : oppCombatRanks.length;
      const defended = isMainSquareAttacked(board, sq, piece.color);

      if (isCombat) {
        const outsideHome = piece.color === 'black' ? pos.rank <= 17 : pos.rank >= 4;
        const underAttack = isMainSquareAttacked(
          board,
          sq,
          piece.color === 'white' ? 'black' : 'white'
        );
        // Reward pack cohesion & mutual defense inside the center staging zone
        if (defended && (outsideHome || underAttack)) pieceScore += 0.6;
        if (outsideHome) {
          const advanceOut = piece.color === 'black' ? Math.min(7, 18 - pos.rank) : Math.min(7, pos.rank - 3);
          pieceScore += advanceOut * 0.16;
        }
        // Discourage diving alone past the center straight to the opponent's king castle before staging is ready
        const tooDeepAlone =
          !mySideAttackReady &&
          !suppressCenterPullback &&
          (piece.color === 'black' ? pos.rank <= 6 : pos.rank >= 15);
        if (tooDeepAlone) {
          pieceScore -= defended ? 0.9 : 2.1;
        }
        if (!suppressCenterPullback && packCount >= 2 && Math.abs(pos.rank - packAvg) <= 3.2) {
          pieceScore += mySideAttackReady ? 0.9 : 0.55;
        }
        const leadDist =
          piece.color === 'black' ? packAvg - pos.rank : pos.rank - packAvg;
        if (!suppressCenterPullback && packCount >= 2 && leadDist > 4.2 && !defended) {
          pieceScore -= (leadDist - 4.2) * 0.55;
        }
        const kingApproachScale = suppressCenterPullback
          ? 4.2
          : mySideAttackReady
            ? 2.8
            : 0.35;
        if (piece.type === 'queen' || piece.type === 'rook') {
          pieceScore += Math.max(0, 18 - distToEnemyKing) * 0.12 * kingApproachScale;
          const sameFiles = (piece.color === perspective ? myHeavyFiles : oppHeavyFiles).filter(
            (f) => Math.abs(f - pos.fileIndex) <= 1
          ).length;
          if (sameFiles >= 2) pieceScore += 0.65;
        } else {
          pieceScore += Math.max(0, 17 - distToEnemyKing) * 0.1 * kingApproachScale;
        }
      }

      if (piece.type === 'pawn' || piece.type === 'worker') {
        const advanceProg = piece.color === 'black' ? 19 - pos.rank : pos.rank - 2;
        if (piece.type === 'worker') {
          if (distToOwnKing <= 3) pieceScore += 0.35;
        } else {
          // Regular pawns are attacking vanguard units: reward marching forward together!
          if (advanceProg >= 1 && advanceProg <= 16) {
            pieceScore += advanceProg * (mySideAttackReady ? 0.14 : 0.11);
          }
          if (advanceProg === 0 && distToOwnKing <= 2) {
            pieceScore -= 0.15;
          }
        }
      }
    } else if (myKingPos && oppKingPos) {
      const backDist = piece.color === 'white' ? pos.rank - 1 : 20 - pos.rank;
      if (backDist > 3) pieceScore -= (backDist - 3) * 0.28;
    }

    // 3. Strong hanging-piece & overextension check (prevents suicidal lone attacks)
    const enemyColor: PieceColor = piece.color === 'white' ? 'black' : 'white';
    if (piece.type !== 'king' && isMainSquareAttacked(board, sq, enemyColor)) {
      const defended = isMainSquareAttacked(board, sq, piece.color);
      pieceScore -= defended
        ? PIECE_MATERIAL_VALUES[piece.type] * 0.22
        : PIECE_MATERIAL_VALUES[piece.type] * 0.78;
    }

    score += sign * pieceScore;
  }

  // 4. King bunker multi-layer enclosure + Pawn structure + Passed pawns
  score +=
    evaluateKingEnclosureScore(board, perspective) - evaluateKingEnclosureScore(board, opp);
  score += countPawnStructureScore(board, perspective) - countPawnStructureScore(board, opp);
  for (const [sq, piece] of Object.entries(board)) {
    if (piece.type !== 'pawn') continue;
    const pos = parseSquare(sq);
    if (!pos) continue;
    if (isPassedPawn(board, sq, piece.color)) {
      const prog = piece.color === 'white' ? pos.rank - 2 : 19 - pos.rank;
      const bonus = 0.45 + Math.max(0, prog) * 0.1;
      score += piece.color === perspective ? bonus : -bonus;
    }
  }

  // 5. King danger, check pressure & King-zone fortress control
  const oppZonePress = countKingZoneControl(board, opp, perspective);
  const myZonePress = countKingZoneControl(board, perspective, opp);
  score += oppZonePress * (myCrushingAdvantage ? 0.75 : 0.45) - myZonePress * 0.5;
  if (myCrushingAdvantage && oppKingPos) {
    const oppEscapes = countKingEscapeSquares(board, opp);
    score += Math.max(0, 8 - oppEscapes) * 0.55;
    const edgeDist = Math.min(oppKingPos.fileIndex, 7 - oppKingPos.fileIndex);
    score += (3 - edgeDist) * 0.25;
  }
  if (isMainKingInCheck(board, opp)) score += 1.6;
  if (isMainKingInCheck(board, perspective)) score -= 1.8;

  return score;
}

/**
 * Picks a summon decision for the Black bot strictly obeying:
 * - Identical puzzle-point costs (pawn 3, knight/bishop 7, rook 10, queen 20)
 * - NEVER summons player-only 'worker' pawn
 * - Black deployment zone ranks 18–20 only (mirror of White's 1–3)
 * - Tier-calibrated army building, layered shields, and puzzle point saving
 */
export function chooseBotSummon(
  board: BoardPiecesMap,
  botPoints: number,
  difficulty: BotDifficultyId,
  context?: BotStrategyContext
): BotSummonDecision | null {
  if (botPoints < SUMMON_COSTS.pawn) return null;
  const emptySquares = getSummonSquares(board, 'black');
  if (emptySquares.length === 0) return null;

  const blackInCheck = isMainKingInCheck(board, 'black');
  // Forced King move rule: while Black King is in check, Bot cannot summon — must move King.
  if (blackInCheck) return null;
  if (isMainCheckmate(board, 'white')) return null;

  const whiteInCheck = isMainKingInCheck(board, 'white');
  if (whiteInCheck && (difficulty === 'hard' || difficulty === 'nightmare') && botPoints >= SUMMON_COSTS.pawn) {
    const baseEscapes = countKingEscapeSquares(board, 'white');
    const sealOrder: Array<Exclude<SummonablePieceType, 'worker'>> = [
      'pawn',
      'bishop',
      'knight',
      'rook',
      'queen',
    ];
    let bestSeal: { decision: BotSummonDecision; nextEscapes: number; safe: boolean; cost: number } | null = null;

    for (const type of sealOrder) {
      const cost = SUMMON_COSTS[type];
      if (botPoints < cost) continue;
      for (const sq of emptySquares) {
        const next: BoardPiecesMap = { ...board, [sq]: { type, color: 'black' } };
        if (isMainCheckmate(next, 'white')) {
          return { type, square: sq };
        }
        if (isMainKingInCheck(next, 'white')) {
          const nextEscapes = countKingEscapeSquares(next, 'white');
          if (nextEscapes < baseEscapes) {
            const safe = !isMainSquareAttacked(next, sq, 'white');
            if (
              !bestSeal ||
              nextEscapes < bestSeal.nextEscapes ||
              (nextEscapes === bestSeal.nextEscapes && Number(safe) > Number(bestSeal.safe)) ||
              (nextEscapes === bestSeal.nextEscapes && safe === bestSeal.safe && cost < bestSeal.cost)
            ) {
              bestSeal = { decision: { type, square: sq }, nextEscapes, safe, cost };
            }
          }
        }
      }
    }
    if (bestSeal) return bestSeal.decision;
  }

  const whiteHasM1 = difficulty !== 'easy' && hasImmediateMateIn1(board, 'white');

  // If White threatens Mate-in-1, urgently summon a defender that stops it
  if (whiteHasM1 && botPoints >= SUMMON_COSTS.pawn) {
    const pickOrder: Array<Exclude<SummonablePieceType, 'worker'>> = [
      'pawn',
      'knight',
      'bishop',
      'rook',
      'queen',
    ];
    for (const type of pickOrder) {
      if (botPoints < SUMMON_COSTS[type]) continue;
      for (const sq of emptySquares) {
        const next: BoardPiecesMap = { ...board, [sq]: { type, color: 'black' } };
        if (!isMainKingInCheck(next, 'black') && !hasImmediateMateIn1(next, 'white')) {
          return { type, square: sq };
        }
      }
    }
  }

  const lessonPlan = getEffectiveLessonPlan(difficulty, context);
  const plan = analyzeBotStrategy(board, context);
  const castleBreachPlan =
    lessonPlan.useCastleBreachAttack && plan.mode !== 'endgame_disadvantage_lost'
      ? analyzeWhiteCastleBreach(board)
      : null;
  const whiteKingSq = findMainKingSquare(board, 'white') ?? 'e1';
  const blackKingSq = findMainKingSquare(board, 'black') ?? 'e20';
  const whiteKingPos = parseSquare(whiteKingSq);
  const blackKingPos = parseSquare(blackKingSq);
  const whiteKingFile = whiteKingPos?.fileIndex ?? 4;
  const blackKingFile = blackKingPos?.fileIndex ?? 4;
  const blackKingRank = blackKingPos?.rank ?? 20;

  const worldStage = context?.worldStage ?? null;
  const maxBotSnipers = worldStage ? worldStage.maxBotSnipers : 0;
  const currentBotSnipers = countSniperPieces(board, 'black');
  const needMoreSnipers = maxBotSnipers > 0 && currentBotSnipers < maxBotSnipers;

  const crushingEndgame =
    plan.mode === 'endgame_advantage' && plan.blackMat >= plan.whiteMat + 8;

  // World Island 1: Summon Sniper units (up to exact stage cap: 0/3/5/8/10) behind the pawn wall.
  // Balance snipers with wall pawns and combat pieces by gating each next sniper behind non-sniper count
  // so bots save to 12 pts when due, without spamming snipers back-to-back.
  if (needMoreSnipers && !whiteHasM1 && !(crushingEndgame && currentBotSnipers >= 2)) {
    const blackNonKingCount = countPiecesByColor(board, 'black') - 1;
    const nonSniperBlack = Math.max(0, blackNonKingCount - currentBotSnipers);
    const sniperTargetRatio =
      worldStage && worldStage.stageNumber >= 5
        ? 0.46
        : worldStage && worldStage.stageNumber >= 4
          ? 0.42
          : worldStage && worldStage.stageNumber === 3
            ? 0.35
            : 0.28;
    const desiredSnipers =
      nonSniperBlack < 2
        ? 0
        : Math.min(maxBotSnipers, Math.max(1, Math.floor(nonSniperBlack * sniperTargetRatio)));
    const whiteDeepThreat = Object.entries(board).some(
      ([sq, p]) => p.color === 'white' && p.type !== 'king' && (parseSquare(sq)?.rank ?? 0) >= 16
    );
    const shouldSaveForSniper = !whiteDeepThreat && currentBotSnipers < desiredSnipers;

    if (shouldSaveForSniper) {
      if (botPoints < SUMMON_COSTS.sniper) {
        // Hold points while solving the next puzzle so we reliably reach 12 pts for the next scheduled sniper
        return null;
      }
      const gapSet = new Set(worldStage?.wallGapFiles ?? [2, 5]);
      // Prefer ranks 18–19 aligned with center/open lanes so snipers can support the wall
      const sniperCandidates = emptySquares
        .map((sq) => {
          const p = parseSquare(sq);
          if (!p) return { sq, score: -999 };
          const rankScore = p.rank === 18 ? 10 : p.rank === 19 ? 7 : 3;
          const laneBonus = gapSet.has(p.fileIndex) ? 5 : 2;
          const centerBonus = 3.5 - Math.abs(p.fileIndex - 3.5);
          return { sq, score: rankScore + laneBonus + centerBonus + Math.random() * 0.4 };
        })
        .sort((a, b) => b.score - a.score);
      if (sniperCandidates[0]) {
        return { type: 'sniper', square: sniperCandidates[0].sq };
      }
    }
  }

  // World Island 2: Balanced Hypnotist summoning (up to exact stage cap: 0/3/5/8/10) behind the pawn wall
  const maxBotHypnotists = worldStage?.maxBotHypnotists ?? 0;
  const currentBotHypnotists = countHypnotistPieces(board, 'black');
  const needMoreHypnotists = maxBotHypnotists > 0 && currentBotHypnotists < maxBotHypnotists;

  if (needMoreHypnotists && !whiteHasM1 && !(crushingEndgame && currentBotHypnotists >= 2)) {
    const blackNonKingCount = countPiecesByColor(board, 'black') - 1;
    const nonHypnotistBlack = Math.max(0, blackNonKingCount - currentBotHypnotists);
    const hypRatio =
      worldStage && worldStage.stageNumber >= 5
        ? 0.44
        : worldStage && worldStage.stageNumber >= 4
          ? 0.40
          : worldStage && worldStage.stageNumber === 3
            ? 0.34
            : 0.28;
    const desiredHypnotists =
      nonHypnotistBlack < 2
        ? 0
        : Math.min(maxBotHypnotists, Math.max(1, Math.floor(nonHypnotistBlack * hypRatio)));
    const whiteDeepThreat = Object.entries(board).some(
      ([sq, p]) => p.color === 'white' && p.type !== 'king' && (parseSquare(sq)?.rank ?? 0) >= 16
    );
    if (!whiteDeepThreat && currentBotHypnotists < desiredHypnotists) {
      if (botPoints < SUMMON_COSTS.hypnotist) {
        // Hold points until 15 pts so scheduled hypnotists reliably appear without spamming
        return null;
      }
      const gapSet = new Set(worldStage?.wallGapFiles ?? [2, 5]);
      const hypCandidates = emptySquares
        .map((sq) => {
          const p = parseSquare(sq);
          if (!p) return { sq, score: -999 };
          const rankScore = p.rank === 18 ? 10 : p.rank === 19 ? 7 : 3;
          const laneBonus = gapSet.has(p.fileIndex) ? 5 : 2;
          const centerBonus = 3.5 - Math.abs(p.fileIndex - 3.5);
          return { sq, score: rankScore + laneBonus + centerBonus + Math.random() * 0.4 };
        })
        .sort((a, b) => b.score - a.score);
      if (hypCandidates[0]) {
        return { type: 'hypnotist', square: hypCandidates[0].sq };
      }
    }
  }

  // World Island 1: Dividing pawn wall strategy — build pawns on non-gap files to divide the board with 2 lanes open
  if (worldStage?.wallStrategy && !whiteHasM1 && !crushingEndgame && botPoints >= SUMMON_COSTS.pawn) {
    const gapSet = new Set(worldStage.wallGapFiles);
    const wallFiles = [0, 1, 2, 3, 4, 5, 6, 7].filter((fi) => !gapSet.has(fi));
    const existingWallPawnsByFile = new Set<number>();
    for (const [sq, p] of Object.entries(board)) {
      if (p.color === 'black' && p.type === 'pawn') {
        const pos = parseSquare(sq);
        if (pos && !gapSet.has(pos.fileIndex) && pos.rank >= 10 && pos.rank <= 18) {
          existingWallPawnsByFile.add(pos.fileIndex);
        }
      }
    }
    const missingWallFiles = wallFiles.filter((fi) => !existingWallPawnsByFile.has(fi));
    const whiteThreateningHalf = Object.entries(board).some(
      ([sq, p]) => p.color === 'white' && p.type !== 'king' && (parseSquare(sq)?.rank ?? 0) >= 11
    );
    if (
      (missingWallFiles.length > 0 && botPoints < SUMMON_COSTS.queen) ||
      (whiteThreateningHalf && botPoints >= SUMMON_COSTS.pawn && botPoints < SUMMON_COSTS.knight)
    ) {
      const targetFiles = missingWallFiles.length > 0 ? missingWallFiles : wallFiles;
      for (const fi of targetFiles) {
        const preferred = [`${FILES[fi]}18`, `${FILES[fi]}19`, `${FILES[fi]}20`].find(
          (sq) => !board[sq]
        );
        if (preferred) {
          if (whiteThreateningHalf || Math.random() < 0.72) {
            return { type: 'pawn', square: preferred };
          }
        }
      }
    }
  }

  // Lesson 1 (3-Pawn Defense): 500/1000/1500 Elo bots randomly choose to open with f19, g19, h19!
  const openingWindow =
    (context?.totalMoves ?? 0) <= 18 &&
    !context?.hadMidgameClash &&
    (context?.captureCount ?? 0) === 0 &&
    (context?.totalSummons ?? 0) <= 8;
  if (
    !worldStage?.wallStrategy &&
    lessonPlan.useThreePawnDefense &&
    openingWindow &&
    !whiteHasM1 &&
    botPoints >= SUMMON_COSTS.pawn &&
    botPoints < SUMMON_COSTS.queen
  ) {
    const threePawnSq = getThreePawnSummonSquare(board);
    if (threePawnSq) {
      return { type: 'pawn', square: threePawnSq };
    }
  }

  let queensCount = 0;
  let rooksCount = 0;
  let knightsCount = 0;
  let bishopsCount = 0;
  let totalPawnsCount = 0;
  let homePawnsCount = 0;
  let innerRingPawns = 0;
  let outerRingPawns = 0;
  let innerMissingEmpty = 0;
  let outerMissingEmpty = 0;
  let attackStructurePawns = 0;
  let homeReinforcers = 0;

  for (const [sq, p] of Object.entries(board)) {
    if (p.color !== 'black' || p.type === 'king') continue;
    const pos = parseSquare(sq);
    if (pos && pos.rank >= 16) homeReinforcers += 1;
    if (p.type === 'queen') queensCount += 1;
    else if (p.type === 'rook') rooksCount += 1;
    else if (p.type === 'knight') knightsCount += 1;
    else if (p.type === 'bishop') bishopsCount += 1;
    else if (p.type === 'pawn') {
      totalPawnsCount += 1;
      if (pos && pos.rank >= BLACK_SUMMON_MIN_RANK) homePawnsCount += 1;
      if (pos && (pos.rank <= 18 || Math.abs(pos.fileIndex - blackKingFile) >= 2)) {
        attackStructurePawns += 1;
      }
    }
  }
  const minorsCount = knightsCount + bishopsCount;
  const heaviesCount = rooksCount + queensCount;

  // Exact inner ring squares directly enclosing Black King (same rank flanks + front-1 3 files)
  const innerRingSlots: Array<{ f: number; r: number }> = [];
  for (const df of [-1, 1]) {
    const f = blackKingFile + df;
    if (f >= 0 && f < BOARD_FILES) innerRingSlots.push({ f, r: blackKingRank });
  }
  if (blackKingRank - 1 >= BLACK_SUMMON_MIN_RANK) {
    for (const df of [-1, 0, 1]) {
      const f = blackKingFile + df;
      if (f >= 0 && f < BOARD_FILES) innerRingSlots.push({ f, r: blackKingRank - 1 });
    }
  }
  for (const slot of innerRingSlots) {
    const sq = `${FILES[slot.f]}${slot.r}`;
    const p = board[sq];
    if (p && p.color === 'black' && p.type === 'pawn') {
      innerRingPawns += 1;
    } else if (!p) {
      innerMissingEmpty += 1;
    }
  }

  // Outer fortress layer (rank 18 center + rank 19 wide flanks within |df| <= 2)
  const outerRingSlots: Array<{ f: number; r: number }> = [];
  if (blackKingRank - 1 >= BLACK_SUMMON_MIN_RANK) {
    for (const df of [-2, 2]) {
      const f = blackKingFile + df;
      if (f >= 0 && f < BOARD_FILES) outerRingSlots.push({ f, r: blackKingRank - 1 });
    }
  }
  const outerRank = Math.max(BLACK_SUMMON_MIN_RANK, blackKingRank - 2);
  if (outerRank < blackKingRank - 1) {
    for (const df of [-1, 0, 1]) {
      const f = blackKingFile + df;
      if (f >= 0 && f < BOARD_FILES) outerRingSlots.push({ f, r: outerRank });
    }
  }
  for (const slot of outerRingSlots) {
    const sq = `${FILES[slot.f]}${slot.r}`;
    const p = board[sq];
    if (p && p.color === 'black' && p.type === 'pawn') {
      outerRingPawns += 1;
    } else if (!p) {
      outerMissingEmpty += 1;
    }
  }

  const pickBalancedMinor = (): 'knight' | 'bishop' => {
    if (knightsCount < bishopsCount) return 'knight';
    if (bishopsCount < knightsCount) return 'bishop';
    return Math.random() < 0.5 ? 'bishop' : 'knight';
  };

  // Only treat White as an immediate castle threat when White actually breaches ranks 15–20 (NOT center ranks 11–12!)
  const whiteAttackersNearBlack = Object.entries(board).filter(
    ([sq, p]) => p.color === 'white' && p.type !== 'king' && (parseSquare(sq)?.rank ?? 0) >= 15
  ).length;
  const underImmediateThreat = whiteAttackersNearBlack >= 1;

  let chosenType: Exclude<SummonablePieceType, 'worker'> | null = null;
  let placementMode: 'shield' | 'attack_pawn' | 'combat' | 'reclaim' | 'random' =
    'combat';

  // Cadence helper: summon attacking vanguard pawns ONLY after light pieces lead,
  // and never pile more than 2 pawns on home summon ranks (18–20).
  const canSpawnAttackPawn = (maxTotal: number): boolean =>
    botPoints >= SUMMON_COSTS.pawn &&
    botPoints < SUMMON_COSTS.knight &&
    homePawnsCount < 2 &&
    totalPawnsCount < maxTotal &&
    (minorsCount > totalPawnsCount || (underImmediateThreat && innerRingPawns < 1));

  if (difficulty === 'easy') {
    // 100 Elo: Swarm Knights/Bishops paired with attacking Pawns (still slow & blunder-prone)
    const affordable: Array<Exclude<SummonablePieceType, 'worker'>> = [];
    if (botPoints >= SUMMON_COSTS.queen) affordable.push('queen');
    if (botPoints >= SUMMON_COSTS.rook) affordable.push('rook');
    if (botPoints >= SUMMON_COSTS.knight) affordable.push('knight', 'bishop');
    if (botPoints >= SUMMON_COSTS.pawn) affordable.push('pawn');

    const wantAttackPawn = canSpawnAttackPawn(Math.min(5, Math.max(1, minorsCount)));

    if (affordable.length > 0 && Math.random() < 0.9) {
      if (botPoints >= SUMMON_COSTS.queen) {
        chosenType = 'queen';
        placementMode = 'combat';
      } else if (botPoints >= SUMMON_COSTS.rook && minorsCount >= 4 && rooksCount < 2) {
        chosenType = 'rook';
        placementMode = 'combat';
      } else if (botPoints >= SUMMON_COSTS.knight) {
        chosenType = pickBalancedMinor();
        placementMode = plan.mode === 'middlegame_reclaim' || plan.mode === 'endgame_disadvantage_lost' ? 'reclaim' : 'combat';
      } else if (wantAttackPawn) {
        chosenType = 'pawn';
        placementMode = underImmediateThreat && innerRingPawns < 1 ? 'shield' : 'attack_pawn';
      } else {
        return null;
      }
      if (Math.random() < 0.25) {
        placementMode = 'random';
      }
    }
  } else {
    // Medium (500), Hard (1000), Nightmare (1500) & World Bosses:
    // Deploy early Knights/Bishops/Pawns for center control, then actively SAVE puzzle points
    // for Rooks (10 pts) and Queens (20 pts) so armies carry real checkmating firepower!
    const needEmergencyShield =
      underImmediateThreat &&
      innerRingPawns < 1 &&
      innerMissingEmpty > 0 &&
      botPoints >= SUMMON_COSTS.pawn &&
      botPoints < SUMMON_COSTS.knight;

    const saveForQueen =
      !whiteHasM1 &&
      !underImmediateThreat &&
      queensCount < 2 &&
      (crushingEndgame ||
        (rooksCount >= 1 && minorsCount >= 2) ||
        minorsCount >= 3 ||
        botPoints >= 14);
    const saveForRook =
      !whiteHasM1 &&
      !underImmediateThreat &&
      rooksCount < 2 &&
      (crushingEndgame ||
        minorsCount >= 2 ||
        (castleBreachPlan && minorsCount >= 1) ||
        botPoints >= 8);

    const pickCombatWithHeavySaving = (
      mode: 'combat' | 'reclaim',
      maxPawns: number,
      allowWallShield: boolean
    ): {
      type: Exclude<SummonablePieceType, 'worker'>;
      placementMode: 'shield' | 'attack_pawn' | 'combat' | 'reclaim' | 'random';
    } | null => {
      if (crushingEndgame && (queensCount < 2 || rooksCount < 2)) {
        if (botPoints >= SUMMON_COSTS.queen && queensCount < 2) {
          return { type: 'queen', placementMode: mode };
        }
        if (botPoints >= SUMMON_COSTS.rook && rooksCount < 1) {
          return { type: 'rook', placementMode: mode };
        }
        // Otherwise hold points until 20 pts for Queen (or 10 for first Rook)
        return null;
      }

      if (botPoints >= SUMMON_COSTS.queen) {
        return { type: 'queen', placementMode: mode };
      }
      if (saveForQueen && !(rooksCount === 0 && botPoints >= SUMMON_COSTS.rook && minorsCount >= 2)) {
        // Hold points cleanly to reach 20 pts for a Queen (still grab first Rook if rooksCount === 0 and points >= 10)
        return null;
      }
      if (botPoints >= SUMMON_COSTS.rook && rooksCount < 2 && (saveForRook || minorsCount >= 2 || castleBreachPlan)) {
        return { type: 'rook', placementMode: mode };
      }
      if (saveForRook && botPoints >= SUMMON_COSTS.knight) {
        // Hold points from 7..9 to reach 10 pts for a Rook!
        return null;
      }
      if (botPoints >= SUMMON_COSTS.knight) {
        return { type: pickBalancedMinor(), placementMode: mode };
      }
      if (allowWallShield && needEmergencyShield) {
        return { type: 'pawn', placementMode: 'shield' };
      }
      if (!saveForQueen && !saveForRook && canSpawnAttackPawn(maxPawns)) {
        return { type: 'pawn', placementMode: 'attack_pawn' };
      }
      return null;
    };

    const picked =
      plan.mode === 'opening'
        ? pickCombatWithHeavySaving('combat', 5, true)
        : plan.mode === 'middlegame_push'
          ? pickCombatWithHeavySaving('combat', 5, true)
          : plan.mode === 'middlegame_reclaim'
            ? pickCombatWithHeavySaving('reclaim', 5, true)
            : plan.mode === 'endgame_advantage'
              ? pickCombatWithHeavySaving('combat', 4, false)
              : plan.mode === 'endgame_disadvantage_empty'
                ? pickCombatWithHeavySaving('combat', 4, true)
                : pickCombatWithHeavySaving('reclaim', 4, true);

    if (picked) {
      chosenType = picked.type;
      placementMode = picked.placementMode;
    }
  }

  if (!chosenType) return null;

  const whiteCenterPieces = Object.entries(board)
    .filter(([sq, p]) => {
      if (p.color !== 'white' || p.type === 'king') return false;
      const r = parseSquare(sq)?.rank ?? 0;
      return r >= CENTER_BATTLE_MIN_RANK && r <= CENTER_BATTLE_MAX_RANK;
    })
    .map(([sq]) => sq);

  const whiteIntruders = Object.entries(board)
    .filter(([sq, p]) => p.color === 'white' && p.type !== 'king' && (parseSquare(sq)?.rank ?? 0) >= 11)
    .map(([sq]) => sq);

  const innerSlotSet = new Set(innerRingSlots.map((s) => `${FILES[s.f]}${s.r}`));
  const outerSlotSet = new Set(outerRingSlots.map((s) => `${FILES[s.f]}${s.r}`));
  const existingBlackPawns = Object.entries(board)
    .filter(([, p]) => p.color === 'black' && p.type === 'pawn')
    .map(([sq]) => parseSquare(sq))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const scoredSquares = emptySquares
    .map((sq) => {
      const p = parseSquare(sq);
      if (!p) return { sq, score: -999 };
      if (placementMode === 'random') {
        return { sq, score: Math.random() * 20 };
      }

      const inZone = p.rank >= BLACK_SUMMON_MIN_RANK && p.rank <= BLACK_SUMMON_MAX_RANK ? 0 : -100;
      let rankBonus = 0;
      let fileAlign = 0;

      if (placementMode === 'shield') {
        const distK = Math.abs(p.fileIndex - blackKingFile);
        if (innerSlotSet.has(sq)) {
          rankBonus = p.rank === blackKingRank ? 9.5 : 8.8;
          fileAlign = distK <= 1 ? 4.2 : 1.0;
        } else if (outerSlotSet.has(sq)) {
          rankBonus = 6.2;
          fileAlign = distK <= 1 ? 3.5 : 2.6;
        } else {
          rankBonus = (BLACK_SUMMON_MAX_RANK - p.rank) * 1.4;
          fileAlign = -Math.abs(p.fileIndex - blackKingFile);
        }
        if (difficulty === 'medium' && Math.random() < 0.2) {
          fileAlign += (Math.random() - 0.5) * 3.0;
        }
      } else if (placementMode === 'reclaim') {
        // Place units on rank 18–19 centered to strike back into White-occupied center ranks 7–14
        rankBonus = p.rank === 18 ? 6.4 : p.rank === 19 ? 4.0 : 1.2;
        const centerFileFit = 3.5 - Math.abs(p.fileIndex - 3.5);
        fileAlign = centerFileFit * 1.4;
        if (innerSlotSet.has(sq) && chosenType !== 'pawn') fileAlign -= 2.6;
      } else if (placementMode === 'attack_pawn') {
        // Front summon line (rank 18), center files c..f, connected pawn chain links
        rankBonus = p.rank === 18 ? 6.8 : p.rank === 19 ? 2.4 : 0.2;
        const centerFileFit = 3.5 - Math.abs(p.fileIndex - 3.5);
        const chainNeighbor = existingBlackPawns.filter(
          (ep) => Math.abs(ep.fileIndex - p.fileIndex) === 1 && Math.abs(ep.rank - p.rank) <= 1
        ).length;
        const sameFilePenalty = existingBlackPawns.some((ep) => ep.fileIndex === p.fileIndex && ep.rank === p.rank - 1) ? -2.2 : 0;
        fileAlign = centerFileFit * 1.25 + Math.min(2, chainNeighbor) * 2.1 + sameFilePenalty;
        if (innerSlotSet.has(sq)) fileAlign -= 3.5;
      } else {
        // Combat piece / endgame_advantage: front summon line (rank 18) aligned with center & White King
        rankBonus = (BLACK_SUMMON_MAX_RANK - p.rank) * 3.4;
        const centerFileFit = 3.5 - Math.abs(p.fileIndex - 3.5);
        const kingAlignWeight = plan.mode === 'endgame_advantage' ? 0.95 : 0.5;
        fileAlign = centerFileFit * 1.1 + (BOARD_FILES - Math.abs(p.fileIndex - whiteKingFile)) * kingAlignWeight;
        if (innerSlotSet.has(sq)) fileAlign -= 2.4;
      }

      const safe = !isMainSquareAttacked(board, sq, 'white') ? 4.5 : -13.0;

      let tacticalSumBonus = 0;
      if (
        !context?.fastSimulation &&
        (difficulty === 'hard' || difficulty === 'nightmare' || placementMode === 'reclaim') &&
        safe > 0
      ) {
        const sim: BoardPiecesMap = { ...board, [sq]: { type: chosenType, color: 'black' } };
        const simTargets = new Set(getMainBoardLegalMoves(sim, sq));
        for (const wSq of whiteIntruders) {
          if (simTargets.has(wSq)) tacticalSumBonus += 3.8;
        }
        if (placementMode === 'reclaim') {
          for (const cSq of whiteCenterPieces) {
            if (simTargets.has(cSq)) tacticalSumBonus += 4.2;
          }
        }
        if (chosenType === 'bishop' || chosenType === 'queen' || chosenType === 'rook') {
          tacticalSumBonus += Math.min(8, simTargets.size) * 0.42;
        }
      }

      if (castleBreachPlan && safe > 0 && placementMode === 'combat') {
        if (chosenType === 'queen' || chosenType === 'rook') {
          const df = Math.abs(p.fileIndex - castleBreachPlan.breachFile);
          if (df === 0) tacticalSumBonus += 3.6;
          else if (df === 1) tacticalSumBonus += 1.6;
        } else if (chosenType === 'bishop' || chosenType === 'knight') {
          const sim: BoardPiecesMap = { ...board, [sq]: { type: chosenType, color: 'black' } };
          const simTargets = new Set(getMainBoardLegalMoves(sim, sq));
          if (castleBreachPlan.targetLinkSq && simTargets.has(castleBreachPlan.targetLinkSq)) {
            tacticalSumBonus += 2.6;
          }
          if (simTargets.has(castleBreachPlan.invasionSq)) {
            tacticalSumBonus += 2.4;
          }
        }
      }

      const noise = difficulty === 'medium' ? Math.random() * 1.2 : Math.random() * 0.25;
      return { sq, score: rankBonus + fileAlign + safe + inZone + tacticalSumBonus + noise };
    })
    .sort((a, b) => b.score - a.score);

  const pick = scoredSquares[0]?.sq;
  if (!pick) return null;
  return { type: chosenType, square: pick };
}

/**
 * Evaluates and chooses a legal move for the Black bot following ALL player rules
 * (Black King restricted to ranks 13–20, Queen max 4, Rook max 4, etc.)
 * across 4 distinct Elo behaviors: 100 Easy, 500 Medium, 1000 Hard, 1500 Nightmare.
 */
export function chooseBotMove(
  board: BoardPiecesMap,
  difficulty: BotDifficultyId,
  history?: BotMoveHistory
): MainBoardMove | null {
  const rawMoves = getAllMainBoardLegalMoves(board, 'black');
  if (rawMoves.length === 0) return null;
  const allMoves = expandPromotionMoves(board, rawMoves);
  const isFastSim = Boolean(history?.fastSimulation);

  const cfg = getBotConfig(difficulty);
  const effectiveBlunderRate = history?.worldStage?.blunderRate ?? cfg.blunderRate;
  const lessonPlan = getEffectiveLessonPlan(difficulty, history);
  const plan = analyzeBotStrategy(board, history);
  const whiteKingSq = findMainKingSquare(board, 'white') ?? 'e1';
  const blackKingSq = findMainKingSquare(board, 'black') ?? 'e20';
  const blackInCheck = isMainKingInCheck(board, 'black');
  const castleBreachPlan =
    lessonPlan.useCastleBreachAttack && plan.mode !== 'endgame_disadvantage_lost'
      ? analyzeWhiteCastleBreach(board)
      : null;

  // 1. Immediate checkmate (M1): Easy misses ~75% of M1s; Medium/Hard/Nightmare always take M1!
  for (const move of allMoves) {
    const next = applyMainBoardMove(board, move.from, move.to, move.promotion);
    if (isMainCheckmate(next, 'white')) {
      if (difficulty !== 'easy' || Math.random() < 0.25) {
        return move;
      }
    }
  }

  // 2. Hard & Nightmare: spot forcing Mate-in-2 (checks or tight mate-net) immediately!
  if (difficulty === 'hard' || difficulty === 'nightmare') {
    const mate2Threshold = plan.mode === 'endgame_advantage' ? 4 : 2;
    if (!isFastSim || countKingEscapeSquares(board, 'white') <= mate2Threshold) {
      const mate2 = findForcingCheckMateIn2(board, 'black', isFastSim ? 4 : 35);
      if (mate2) return mate2;
    }
  }

  // 2b. Lesson 1 (3-Pawn Defense) — 500/1000/1500 Elo bots step King e20→f20→g20 when randomly chosen!
  const whiteNearBlackHome = Object.entries(board).some(
    ([sq, p]) => p.color === 'white' && p.type !== 'king' && (parseSquare(sq)?.rank ?? 0) >= 12
  );
  if (
    lessonPlan.useThreePawnDefense &&
    !blackInCheck &&
    !whiteNearBlackHome &&
    !history?.hadMidgameClash &&
    (history?.totalMoves ?? 0) <= 18
  ) {
    const kingOpeningMove = getThreePawnOpeningKingMove(board);
    if (kingOpeningMove) return kingOpeningMove;
  }

  // 2c. Lesson 2 (Anti-Mate Variant for 3-Pawn Defense) — push exactly ONE shield pawn for luft when threatened!
  const antiMateMove =
    lessonPlan.useAntiMateVariant && !blackInCheck ? getAntiMateVariantPawnMove(board) : null;
  if (antiMateMove) {
    return antiMateMove;
  }

  // 3. Filter out repetitive moves for Hard/Nightmare when NOT in check (fastSim handles repetition via score penalty)
  let moves = allMoves;
  if (!isFastSim && !blackInCheck && (difficulty === 'hard' || difficulty === 'nightmare')) {
    const nonRepeating = allMoves.filter((m) => {
      const next = applyMainBoardMove(board, m.from, m.to, m.promotion);
      return !isMoveRepetitive(board, next, m, history);
    });
    if (nonRepeating.length > 0) {
      moves = nonRepeating;
    } else if (countPiecesByColor(board, 'black') <= 1) {
      return null;
    }
  }

  // 4. Easy (100 Elo): Wanders loosely with frequent mistakes, gently biased toward current phase goal
  if (difficulty === 'easy') {
    if (Math.random() < effectiveBlunderRate) {
      return moves[Math.floor(Math.random() * moves.length)];
    }

    const spotGoodCapture = Math.random() < 0.4;
    const easyScored = moves.map((move) => {
      const piece = board[move.from];
      const captured = board[move.to];
      const fromPos = parseSquare(move.from);
      const toPos = parseSquare(move.to);
      if (!piece || !fromPos || !toPos) return { move, score: -999 };
      let score = 0;

      if (piece.type === 'king') {
        score += Math.random() * (plan.shouldFortifyKing ? 1.5 : 5.5);
      } else {
        if (plan.mode === 'opening' || plan.mode === 'endgame_disadvantage_empty' || !plan.shouldAdvanceAll) {
          const fromInStaging =
            fromPos.rank >= BLACK_CENTER_HOME_MIN_RANK &&
            fromPos.rank <= BLACK_CENTER_HOME_MAX_RANK;
          const toInStaging =
            toPos.rank >= BLACK_CENTER_HOME_MIN_RANK &&
            toPos.rank <= BLACK_CENTER_HOME_MAX_RANK;
          const inCenter =
            toPos.rank >= CENTER_BATTLE_MIN_RANK && toPos.rank <= CENTER_BATTLE_MAX_RANK;
          if (fromPos.rank > BLACK_CENTER_HOME_MAX_RANK && toPos.rank < fromPos.rank) {
            score += (fromPos.rank - toPos.rank) * 2.4 + (toInStaging ? 7.5 : inCenter ? 4.5 : 0);
          } else if (fromInStaging && toPos.rank < CENTER_BATTLE_MIN_RANK && !captured) {
            // Stay stationed in center rather than wandering blindly toward rank 1
            score -= 4.5;
          } else if (toInStaging) {
            score += 3.0;
          }
        } else if (plan.mode === 'middlegame_push' || plan.mode === 'endgame_advantage') {
          score += (fromPos.rank - toPos.rank) * 2.6;
        } else if (plan.mode === 'middlegame_reclaim') {
          score += (fromPos.rank - toPos.rank) * 1.6;
          if (
            captured &&
            toPos.rank >= CENTER_BATTLE_MIN_RANK &&
            toPos.rank <= CENTER_BATTLE_MAX_RANK
          ) {
            score += 6.0;
          }
        } else {
          // endgame_disadvantage_lost
          const oldKDist = manhattanDistance(move.from, blackKingSq);
          const newKDist = manhattanDistance(move.to, blackKingSq);
          score += (oldKDist - newKDist) * 1.8;
        }
      }
      if (captured && spotGoodCapture) {
        score += PIECE_MATERIAL_VALUES[captured.type] * 4.0;
      } else if (captured) {
        score += PIECE_MATERIAL_VALUES[captured.type] * 1.2;
      }
      score += Math.random() * 11;
      return { move, score };
    });

    easyScored.sort((a, b) => b.score - a.score);
    return easyScored[0]?.move ?? moves[0];
  }

  const blackCount = countPiecesByColor(board, 'black');
  const whiteCount = countPiecesByColor(board, 'white');
  const blackAttackers = countAttackingCombatPieces(board, 'black');

  // 5. Medium (500 Elo) & Hard (1000 Elo) imperfect/human slips (refusing instant M1 suicide!)
  const activeBlunderRate =
    plan.mode === 'endgame_advantage' ? effectiveBlunderRate * 0.25 : effectiveBlunderRate;
  if (activeBlunderRate > 0 && Math.random() < activeBlunderRate) {
    const safePool = moves.filter((m) => {
      const next = applyMainBoardMove(board, m.from, m.to, m.promotion);
      if (isMainKingInCheck(next, 'black')) return false;
      if (hasImmediateMateIn1(next, 'white')) return false;
      return true;
    });
    const pool = safePool.length > 0 ? safePool : moves;
    if (difficulty === 'medium') {
      // Medium might toss a piece into an unsound trade
      const risky = pool.filter((m) => board[m.from]?.type !== 'king');
      const pickPool = risky.length > 0 ? risky : pool;
      return pickPool[Math.floor(Math.random() * pickPool.length)];
    }
    // Hard (1000 Elo): occasional imperfect/speculative move from upper-mid non-king, non-inner-shield moves
    const bkPos = parseSquare(blackKingSq);
    const rankedNonKing = pool
      .filter((m) => {
        const mp = board[m.from];
        if (!mp || mp.type === 'king') return false;
        if (mp.type === 'pawn' && bkPos && whiteCount >= 2 && !board[m.to]) {
          const fp = parseSquare(m.from);
          if (
            fp &&
            ((fp.rank === bkPos.rank && Math.abs(fp.fileIndex - bkPos.fileIndex) <= 1) ||
              (fp.rank === bkPos.rank - 1 && Math.abs(fp.fileIndex - bkPos.fileIndex) <= 1))
          ) {
            return false;
          }
        }
        return true;
      })
      .map((move) => ({
        move,
        evalScore: evaluateMainBoard(
          applyMainBoardMove(board, move.from, move.to, move.promotion),
          'black'
        ),
      }))
      .sort((a, b) => b.evalScore - a.evalScore)
      .map((item) => item.move);
    const slice = rankedNonKing.slice(0, Math.min(5, rankedNonKing.length));
    if (slice.length > 1) {
      return slice[1 + Math.floor(Math.random() * (slice.length - 1))];
    }
  }

  const whiteMat = Object.values(board).reduce(
    (s, p) => (p.color === 'white' && p.type !== 'king' ? s + PIECE_MATERIAL_VALUES[p.type] : s),
    0
  );
  const blackMat = Object.values(board).reduce(
    (s, p) => (p.color === 'black' && p.type !== 'king' ? s + PIECE_MATERIAL_VALUES[p.type] : s),
    0
  );
  const blackHasInitiative = blackMat >= whiteMat && blackCount >= whiteCount;
  const whiteThreatNearBlack = Object.entries(board).some(
    ([sq, p]) => p.color === 'white' && p.type !== 'king' && (parseSquare(sq)?.rank ?? 0) >= 10
  );
  const whiteThreatensMateNow = hasImmediateMateIn1(board, 'white');
  const whiteInCheckNow = isMainKingInCheck(board, 'white');
  const currentWhiteEscapes = countKingEscapeSquares(board, 'white');
  const baseKingZonePress = countKingZoneControl(board, 'white', 'black');

  // Precompute hanging pieces, combat staging positions & pawn chain structure
  const hangingBlackSquares = new Set<string>();
  const blackCombatPositions: Array<{ sq: string; fileIndex: number; rank: number; type: string }> = [];
  const blackPawnPositions: Array<{ sq: string; fileIndex: number; rank: number }> = [];
  for (const [sq, p] of Object.entries(board)) {
    if (p.color === 'black' && p.type !== 'king') {
      if (isMainSquareAttacked(board, sq, 'white')) {
        const def = countFriendlyDefenders(board, sq, 'black');
        if (def === 0 || p.type === 'queen' || p.type === 'rook') {
          hangingBlackSquares.add(sq);
        }
      }
      const pos = parseSquare(sq);
      if (!pos) continue;
      if (p.type === 'queen' || p.type === 'rook' || p.type === 'bishop' || p.type === 'knight') {
        blackCombatPositions.push({ sq, fileIndex: pos.fileIndex, rank: pos.rank, type: p.type });
      } else if (p.type === 'pawn') {
        blackPawnPositions.push({ sq, fileIndex: pos.fileIndex, rank: pos.rank });
      }
    }
  }
  const vanguardCombatPositions = blackCombatPositions.filter(
    (c) => c.rank >= CENTER_BATTLE_MIN_RANK && c.rank <= BLACK_CENTER_HOME_MAX_RANK
  );
  const vanguardCombatCount = vanguardCombatPositions.length;
  const avgBlackCombatRank =
    blackCombatPositions.length > 0
      ? blackCombatPositions.reduce((s, c) => s + c.rank, 0) / blackCombatPositions.length
      : 16;
  const avgVanguardRank =
    vanguardCombatPositions.length > 0
      ? vanguardCombatPositions.reduce((s, c) => s + c.rank, 0) / vanguardCombatPositions.length
      : 12;
  const minCombatRank =
    blackCombatPositions.length > 0
      ? Math.min(...blackCombatPositions.map((c) => c.rank))
      : 18;
  const hasForwardVanguard = vanguardCombatCount > 0;
  const laggingCombatCount = blackCombatPositions.filter(
    (c) => c.rank > BLACK_CENTER_HOME_MAX_RANK
  ).length;
  const centerCombatCount = blackCombatPositions.filter(
    (c) => c.rank >= CENTER_BATTLE_MIN_RANK && c.rank <= CENTER_BATTLE_MAX_RANK
  ).length;
  const centerArmyCount =
    centerCombatCount +
    blackPawnPositions.filter(
      (p) => p.rank >= CENTER_BATTLE_MIN_RANK && p.rank <= CENTER_BATTLE_MAX_RANK
    ).length;
  // Ready to push out of the center "second residence" only once enough troops are gathered there
  const readyForCoordinatedAttack =
    plan.shouldAdvanceAll ||
    (centerCombatCount >= 3 && centerArmyCount >= 4 && !plan.shouldFortifyKing);
  const blackKingPos = parseSquare(blackKingSq);
  const nonRingAttackPawns = blackPawnPositions.filter((p) => {
    if (!blackKingPos) return true;
    const inInnerRing =
      (p.rank === blackKingPos.rank && Math.abs(p.fileIndex - blackKingPos.fileIndex) <= 1) ||
      (p.rank === blackKingPos.rank - 1 && Math.abs(p.fileIndex - blackKingPos.fileIndex) <= 1);
    return !inInnerRing;
  });
  const maxAttackPawnRank =
    nonRingAttackPawns.length > 0 ? Math.max(...nonRingAttackPawns.map((p) => p.rank)) : 18;
  const laggingAttackPawnCount = nonRingAttackPawns.filter((p) => p.rank >= 16).length;

  const scored = moves.map((move) => {
    const piece = board[move.from];
    const captured = board[move.to];
    const fromPos = parseSquare(move.from);
    const toPos = parseSquare(move.to);
    if (!piece || !fromPos || !toPos) return { move, score: -9999 };

    const next = applyMainBoardMove(board, move.from, move.to, move.promotion);
    let score = 0;

    if (isMainCheckmate(next, 'white')) return { move, score: 100000 };

    // Promotion choice scoring
    if (move.promotion) {
      score += PIECE_MATERIAL_VALUES[move.promotion] * 10;
    }

    // Critical: prevent leaving White with Mate-in-1!
    // In fastSimulation mode, deferred to the top lookahead candidates to avoid 50x full White move-gens per ply.
    if (!isFastSim) {
      const allowsWhiteM1 = hasImmediateMateIn1(next, 'white');
      if (allowsWhiteM1) {
        score -= difficulty === 'medium' ? 22000 : 50000;
      } else if (whiteThreatensMateNow) {
        score += 120;
      }
    }

    const givesWhiteCheck = isMainKingInCheck(next, 'white');
    const nextWhiteEscapes = givesWhiteCheck ? countKingEscapeSquares(next, 'white') : 8;

    // Bots > 500 Elo (Hard 1000 / Nightmare 1500): trap checked White King relentlessly
    if (whiteInCheckNow && (difficulty === 'hard' || difficulty === 'nightmare')) {
      if (givesWhiteCheck) {
        if (nextWhiteEscapes === 0) return { move, score: 100000 };
        const sealedCount = Math.max(0, currentWhiteEscapes - nextWhiteEscapes);
        score += sealedCount * 240 + (8 - nextWhiteEscapes) * 95;
        if (nextWhiteEscapes <= 1) score += 130;
        const moveSafe =
          !isMainSquareAttacked(next, move.to, 'white') ||
          countFriendlyDefenders(next, move.to, 'black') > 0;
        score += moveSafe ? 42 : -28;
      } else {
        score -= 800;
      }
    } else if (givesWhiteCheck) {
      const checkSafe =
        !isMainSquareAttacked(next, move.to, 'white') ||
        countFriendlyDefenders(next, move.to, 'black') > 0;
      const tightCheckBonus =
        difficulty === 'nightmare' || difficulty === 'hard'
          ? Math.max(0, 6 - nextWhiteEscapes) * (difficulty === 'nightmare' ? 10.5 : 7.0)
          : 0;
      // Only give a big check boost in endgame_advantage if the check actually traps the King (<= 3 escapes)
      // or we already have reserves close by; otherwise prefer bringing a 2nd piece into the mating net!
      const isLooseEndgameCheck =
        plan.mode === 'endgame_advantage' &&
        nextWhiteEscapes >= 4 &&
        laggingCombatCount >= 1 &&
        !captured;
      const endgameCheckBoost =
        plan.mode === 'endgame_advantage' ? (isLooseEndgameCheck ? 2 : 18) : 0;
      score +=
        (checkSafe
          ? (isLooseEndgameCheck
              ? 10
              : difficulty === 'nightmare'
                ? 24
                : difficulty === 'hard'
                  ? 18
                  : 10) + endgameCheckBoost
          : 3) + (checkSafe ? tightCheckBonus : tightCheckBonus * 0.3);
    }

    // Hard & Nightmare: Detect Brilliant Fortress-Smashing / Structure-Breaking Sacrifices!
    let sacBonus = 0;
    if (
      (difficulty === 'hard' || difficulty === 'nightmare') &&
      (!isFastSim || givesWhiteCheck || manhattanDistance(move.to, whiteKingSq) <= 4)
    ) {
      sacBonus = evaluateFortressSacrificeBonus(
        board,
        move,
        next,
        'black',
        difficulty === 'hard',
        isFastSim
      );
      if (castleBreachPlan) {
        sacBonus += evaluateCastleBreachSacrificeBonus(board, move, next, castleBreachPlan);
      }
      score += sacBonus;
    } else if (castleBreachPlan && (difficulty === 'hard' || difficulty === 'nightmare')) {
      sacBonus = evaluateCastleBreachSacrificeBonus(board, move, next, castleBreachPlan);
      score += sacBonus;
    }

    // Material capture & trade evaluation
    const movedEffType = move.promotion ?? piece.type;
    if (captured) {
      const capVal = PIECE_MATERIAL_VALUES[captured.type];
      score += capVal * 12;
      if (toPos.rank >= 10) {
        score += difficulty === 'nightmare' ? 18 : difficulty === 'hard' ? 14 : 8;
      }
      if (
        (difficulty === 'nightmare' || difficulty === 'hard') &&
        (captured.type === 'pawn' || captured.type === 'worker')
      ) {
        const supportsWhite = Object.entries(board).some(([sq, p]) => {
          if (p.color !== 'white' || p.type !== 'pawn' || sq === move.to) return false;
          const op = parseSquare(sq);
          return op && op.rank === toPos.rank + 1 && Math.abs(op.fileIndex - toPos.fileIndex) === 1;
        });
        if (supportsWhite) score += difficulty === 'nightmare' ? 9.5 : 7.0;
      }
      const attacked = isMainSquareAttacked(next, move.to, 'white');
      if (attacked && piece.type !== 'king' && sacBonus === 0) {
        const myDefenders = countFriendlyDefenders(next, move.to, 'black');
        const penaltyScale = difficulty === 'nightmare' ? 11.5 : difficulty === 'hard' ? 9.2 : 5.2;
        score -=
          PIECE_MATERIAL_VALUES[movedEffType] *
          (myDefenders > 0 ? penaltyScale * 0.52 : penaltyScale);
      }
    } else if (piece.type !== 'king') {
      const attacked = isMainSquareAttacked(next, move.to, 'white');
      if (attacked && sacBonus === 0) {
        const myDefenders = countFriendlyDefenders(next, move.to, 'black');
        const penaltyScale = difficulty === 'nightmare' ? 12.5 : difficulty === 'hard' ? 9.5 : 4.8;
        score -=
          PIECE_MATERIAL_VALUES[movedEffType] *
          (myDefenders > 0 ? penaltyScale * 0.55 : penaltyScale);
      }
    }

    // Hard & Nightmare: enemy-pawn threat check, forks & enemy King-zone siege
    if ((difficulty === 'hard' || difficulty === 'nightmare') && piece.type !== 'king') {
      if (movedEffType !== 'pawn' && sacBonus === 0 && isAttackedByEnemyPawn(next, move.to, 'white')) {
        score -= PIECE_MATERIAL_VALUES[movedEffType] * (difficulty === 'nightmare' ? 8.5 : 7.0);
      }
      if (!isFastSim) {
        const destTargets = getMainBoardLegalMoves(next, move.to);
        let highTargets = 0;
        for (const tSq of destTargets) {
          const tp = next[tSq];
          if (!tp || tp.color !== 'white' || tp.type === 'king') continue;
          if (
            PIECE_MATERIAL_VALUES[tp.type] > PIECE_MATERIAL_VALUES[movedEffType] ||
            !isMainSquareAttacked(next, tSq, 'white')
          ) {
            highTargets += 1;
          }
        }
        if (highTargets >= 2) {
          score += difficulty === 'nightmare' ? 28 : 20;
        }
      }
      if (!isFastSim || manhattanDistance(move.to, whiteKingSq) <= 5) {
        const zoneGain = countKingZoneControl(next, 'white', 'black') - baseKingZonePress;
        if (zoneGain > 0) {
          const zoneWeight =
            plan.mode === 'endgame_advantage'
              ? difficulty === 'nightmare'
                ? 15.0
                : 10.5
              : plan.mode === 'middlegame_push'
                ? difficulty === 'nightmare'
                  ? 11.5
                  : 8.0
                : difficulty === 'nightmare'
                  ? 8.5
                  : 5.5;
          score += zoneGain * zoneWeight;
        }
      }
    }

    // Defensive Tactics for Medium / Hard / Nightmare:
    let savesOrDefendsAlly = false;
    if (hangingBlackSquares.has(move.from) && !isMainSquareAttacked(next, move.to, 'white')) {
      savesOrDefendsAlly = true;
      score += PIECE_MATERIAL_VALUES[piece.type] * (difficulty === 'nightmare' ? 9.0 : difficulty === 'hard' ? 7.0 : 4.5);
    }
    if (!isFastSim && hangingBlackSquares.size > 0 && piece.type !== 'king') {
      const destLegal = getMainBoardLegalMoves(next, move.to);
      for (const hSq of hangingBlackSquares) {
        if (hSq === move.from) continue;
        if (!isMainSquareAttacked(next, hSq, 'white') || destLegal.includes(hSq)) {
          savesOrDefendsAlly = true;
          const savedVal = PIECE_MATERIAL_VALUES[board[hSq]?.type ?? 'pawn'];
          score += savedVal * (difficulty === 'nightmare' ? 6.5 : difficulty === 'hard' ? 4.8 : 2.5);
        }
      }
    }
    if (whiteThreatNearBlack && piece.type !== 'king' && blackKingPos) {
      const distToOwnKing = manhattanDistance(move.to, blackKingSq);
      if (distToOwnKing <= 5 && !isMainSquareAttacked(next, move.to, 'white')) {
        savesOrDefendsAlly = true;
        score += difficulty === 'nightmare' ? 13.5 : difficulty === 'hard' ? 10.0 : 5.5;
      }
      if (captured && manhattanDistance(move.to, blackKingSq) <= 8) {
        score += difficulty === 'medium' ? 10 : 22;
      }
    }

    // Multi-piece Coordination, Central Ranks 12-14 Occupation, & Anti-Solo Pack Cohesion!
    const destSafe = !isMainSquareAttacked(next, move.to, 'white');
    if (piece.type !== 'king') {
      const defenders = countFriendlyDefenders(next, move.to, 'black');
      const oldDist = manhattanDistance(move.from, whiteKingSq);
      const newDist = manhattanDistance(move.to, whiteKingSq);
      const advance = oldDist - newDist;
      const inCenterFrom =
        fromPos.rank >= CENTER_BATTLE_MIN_RANK && fromPos.rank <= CENTER_BATTLE_MAX_RANK;
      const inCenterTo =
        toPos.rank >= CENTER_BATTLE_MIN_RANK && toPos.rank <= CENTER_BATTLE_MAX_RANK;
      const inCoreFilesTo = toPos.fileIndex >= 2 && toPos.fileIndex <= 5;
      const tierMult = difficulty === 'nightmare' ? 1.0 : difficulty === 'hard' ? 0.8 : 0.55;

      // ===== 3-PHASE STRATEGIC OVERLAY (ALL 6 MODES) =====
      const inStagingFrom =
        fromPos.rank >= BLACK_CENTER_HOME_MIN_RANK &&
        fromPos.rank <= BLACK_CENTER_HOME_MAX_RANK;
      const inStagingTo =
        toPos.rank >= BLACK_CENTER_HOME_MIN_RANK &&
        toPos.rank <= BLACK_CENTER_HOME_MAX_RANK;

      if (plan.mode === 'opening') {
        // KHAI CUỘC: Đưa Tốt, Mã, Tượng lên chiếm và đóng giữ căn cứ trung tâm (ranks 9–13, ưu tiên cột c..f)
        if (piece.type === 'pawn' || piece.type === 'knight' || piece.type === 'bishop') {
          if (fromPos.rank > BLACK_CENTER_HOME_MAX_RANK && toPos.rank < fromPos.rank) {
            score += (fromPos.rank - toPos.rank) * 6.5 * tierMult;
          }
          if (inStagingTo && !inStagingFrom && (destSafe || defenders > 0)) {
            score += (inCoreFilesTo ? 46 : 32) * tierMult;
          } else if (inCenterTo && !inCenterFrom && destSafe) {
            score += (inCoreFilesTo ? 34 : 24) * tierMult;
          }
        }
        // Giữ quân ở lại trung tâm làm nơi cư trú thứ 2, không lao lẻ vượt qua trung tâm xuống sân địch
        if (
          toPos.rank < BLACK_CENTER_HOME_MIN_RANK &&
          !captured &&
          !givesWhiteCheck &&
          !savesOrDefendsAlly &&
          whiteCount >= 2
        ) {
          score -= 38 * tierMult;
        }
      } else if (plan.mode === 'middlegame_push') {
        if (!plan.shouldAdvanceAll) {
          // TRUNG CUỘC (Tập kết): Đưa toàn bộ quân dự bị từ sân nhà lên ĐÓNG ở trung tâm (hàng 9–13) chuẩn bị tấn công!
          if (fromPos.rank > BLACK_CENTER_HOME_MAX_RANK && toPos.rank < fromPos.rank && (destSafe || defenders > 0)) {
            const heavyPush = piece.type === 'queen' || piece.type === 'rook' ? 1.35 : 1.0;
            score += (fromPos.rank - toPos.rank) * 6.8 * heavyPush * tierMult;
            if (inStagingTo) {
              score += (inCoreFilesTo ? 44 : 30) * tierMult;
            }
          }
          // Chặn quân đã ở trung tâm lao sớm sang thành Vua đối thủ khi lực lượng tập kết chưa đủ!
          if (
            inStagingFrom &&
            toPos.rank < BLACK_CENTER_HOME_MIN_RANK &&
            !captured &&
            !givesWhiteCheck &&
            !savesOrDefendsAlly &&
            whiteCount >= 2
          ) {
            score -= 36 * tierMult;
          }
          // Không kéo quân đã đóng ở trung tâm lùi về sân nhà
          if (inCenterFrom && toPos.rank > BLACK_CENTER_HOME_MAX_RANK && !captured && !savesOrDefendsAlly) {
            score -= 30 * tierMult;
          }
        } else {
          // Đã tập kết đủ quân lực tại trung tâm -> dâng đội hình tổng công phá thành!
          if (toPos.rank < fromPos.rank && (destSafe || defenders > 0)) {
            const heavyPush = piece.type === 'queen' || piece.type === 'rook' ? 1.5 : 1.0;
            score += (fromPos.rank - toPos.rank) * 6.2 * heavyPush * tierMult;
            if (toPos.rank <= 9) {
              score += (piece.type === 'queen' || piece.type === 'rook' ? 26 : 16) * tierMult;
            }
          }
          if (captured && (captured.type === 'pawn' || captured.type === 'worker') && toPos.rank <= 9) {
            score += 24 * tierMult; // Crack White's pawn structure & defense!
          }
          if (fromPos.rank <= 15 && toPos.rank > fromPos.rank && !captured && !savesOrDefendsAlly) {
            score -= 22 * tierMult;
          }
        }
      } else if (plan.mode === 'middlegame_reclaim') {
        // TRUNG CUỘC 2: Bị chiếm trung tâm -> đánh bật quân địch ở trung tâm 7–14 & kéo quân nhà lên giành lại
        if (captured && inCenterTo) {
          score += 38 * tierMult;
        }
        if (inStagingTo && !inStagingFrom && (destSafe || defenders > 0)) {
          score += (inCoreFilesTo ? 36 : 24) * tierMult;
        } else if (inCenterTo && !inCenterFrom && (destSafe || defenders > 0)) {
          score += (inCoreFilesTo ? 30 : 20) * tierMult;
        }
        if (fromPos.rank >= 15 && toPos.rank < fromPos.rank && toPos.rank >= 11 && destSafe) {
          score += (piece.type === 'queen' || piece.type === 'rook' ? 24 : 18) * tierMult;
        }
        // Threaten White pieces holding the center
        if (!isFastSim && (destSafe || defenders > 0)) {
          const threats = getMainBoardLegalMoves(next, move.to);
          const hitsCenterEnemy = threats.some((tSq) => {
            const tp = next[tSq];
            const tpr = parseSquare(tSq)?.rank ?? 0;
            return (
              tp &&
              tp.color === 'white' &&
              tp.type !== 'king' &&
              tpr >= CENTER_BATTLE_MIN_RANK &&
              tpr <= CENTER_BATTLE_MAX_RANK
            );
          });
          if (hitsCenterEnemy) score += 16 * tierMult;
        }
        // Don't recklessly dive past White's occupied center into rank <= 6 alone
        if (toPos.rank <= 6 && !captured && !givesWhiteCheck && !savesOrDefendsAlly) {
          score -= 34 * tierMult;
        }
      } else if (plan.mode === 'endgame_advantage') {
        // TÀN CUỘC 1: Có lợi thế -> DỒN TOÀN BỘ quân tấn công chiếu hết, khép góc Vua đối thủ!
        const bigLead = blackMat >= whiteMat + 6 || whiteCount <= 2;
        if (advance > 0 && (destSafe || defenders > 0 || givesWhiteCheck)) {
          score += advance * (bigLead ? 12.5 : 8.5) * tierMult;
        } else if (bigLead && advance < 0 && !captured && !givesWhiteCheck) {
          score -= 10.0 * tierMult;
        }
        if (toPos.rank <= 8 && toPos.rank < fromPos.rank && (destSafe || defenders > 0)) {
          score += (bigLead && (piece.type === 'queen' || piece.type === 'rook') ? 38 : 24) * tierMult;
        }
        if (bigLead && fromPos.rank >= 10 && toPos.rank < fromPos.rank && (destSafe || defenders > 0)) {
          // Strongly rally lagging Rooks/Queens/Minors from the back half into the mating zone!
          score += (piece.type === 'queen' || piece.type === 'rook' ? 42 : 24) * tierMult;
        }
        if (
          bigLead &&
          (destSafe || defenders > 0) &&
          (givesWhiteCheck || toPos.rank <= 6 || whiteCount <= 3)
        ) {
          // Box the enemy King down to fewer escape squares!
          const nxtEsc = countKingEscapeSquares(next, 'white');
          if (nxtEsc < currentWhiteEscapes) {
            score += (currentWhiteEscapes - nxtEsc) * (givesWhiteCheck ? 28 : 16) * tierMult;
          }
        }
        if (
          captured &&
          PIECE_MATERIAL_VALUES[captured.type] >= PIECE_MATERIAL_VALUES[piece.type] - 0.5 &&
          !isMainKingInCheck(next, 'black')
        ) {
          score += 18 * tierMult; // Favorable simplification accelerates checkmate
        }
        if (piece.type === 'pawn' && toPos.rank < fromPos.rank) {
          score += (20 - toPos.rank) * 1.4 * tierMult; // Drive passed pawns to promotion
        }
      } else if (plan.mode === 'endgame_disadvantage_empty') {
        // TÀN CUỘC 2a: Bất lợi & trung tâm trống
        if (!plan.wave2Ready) {
          // Lập tức chiếm & giữ trung tâm trống cho đến khi đủ lực lượng đợt 2
          if (inCenterTo && !inCenterFrom && (destSafe || defenders > 0)) {
            score += (inCoreFilesTo ? 42 : 28) * tierMult;
          } else if (fromPos.rank > CENTER_BATTLE_MAX_RANK && toPos.rank < fromPos.rank && (destSafe || defenders > 0)) {
            score += (fromPos.rank - toPos.rank) * 5.2 * tierMult;
          }
          // Hold inside center band until Wave 2 is ready (avoid premature solo dive past rank 6)
          if (
            toPos.rank < CENTER_BATTLE_MIN_RANK &&
            !captured &&
            !givesWhiteCheck &&
            !savesOrDefendsAlly &&
            piece.type !== 'pawn'
          ) {
            score -= 28 * tierMult;
          }
        } else {
          // Đã đủ lực lượng đợt 2 -> Tấn công tổng lực!
          if (toPos.rank < fromPos.rank && (destSafe || defenders > 0)) {
            score += (fromPos.rank - toPos.rank) * 6.0 * tierMult;
          }
          if (advance > 0 && (destSafe || defenders > 0)) {
            score += advance * 4.5 * tierMult;
          }
        }
      } else {
        // TÀN CUỘC 2b (endgame_disadvantage_lost): Bất lợi & trung tâm bị chiếm
        // Gia cố phòng thủ Vua chống phản công, chặn quân xâm nhập & tránh đổi liều ở trung tâm
        const oldKDist = manhattanDistance(move.from, blackKingSq);
        const newKDist = manhattanDistance(move.to, blackKingSq);
        if (captured && toPos.rank >= 11) {
          score += 34 * tierMult; // Eliminate intruders attacking Black castle!
        }
        if (fromPos.rank <= 12 && toPos.rank > fromPos.rank && newKDist < oldKDist && destSafe) {
          score += 24 * tierMult; // Pull exposed pieces back to guard Black King
        }
        if (newKDist <= 5 && destSafe && toPos.rank >= 14) {
          score += 12 * tierMult;
        }
        if (
          toPos.rank <= 10 &&
          !captured &&
          !givesWhiteCheck &&
          !savesOrDefendsAlly
        ) {
          score -= 36 * tierMult; // Don't dive recklessly while behind and King exposed
        }
      }

      score +=
        Math.min(2, defenders) *
        (difficulty === 'nightmare' ? 6.0 : difficulty === 'hard' ? 3.8 : 0.9);

      const isCombatPiece =
        piece.type === 'queen' ||
        piece.type === 'rook' ||
        piece.type === 'bishop' ||
        piece.type === 'knight';

      if (isCombatPiece && (difficulty === 'nightmare' || difficulty === 'hard')) {
        const otherCombat = blackCombatPositions.filter((c) => c.sq !== move.from);
        const nearbyAllies = otherCombat.filter(
          (c) => Math.abs(c.fileIndex - toPos.fileIndex) + Math.abs(c.rank - toPos.rank) <= 5
        ).length;
        if (nearbyAllies > 0 && (destSafe || defenders > 0)) {
          score += nearbyAllies * (difficulty === 'nightmare' ? 5.8 : 3.4);
        }

        // Battery coordination: Queen+Rook / Rook+Rook sharing attack file or adjacent file
        if (piece.type === 'queen' || piece.type === 'rook') {
          const alignedHeavy = otherCombat.some(
            (c) =>
              (c.type === 'queen' || c.type === 'rook') &&
              Math.abs(c.fileIndex - toPos.fileIndex) <= 1 &&
              c.rank <= 16
          );
          if (alignedHeavy && destSafe) {
            score += difficulty === 'nightmare' ? 7.5 : 4.5;
          }
        }

        // Lesson 3 (Castle Breach Attack): 1000/1500 Elo align heavy battery on breach file,
        // lock chain link & back-rank landing square, and rush past vacated pawn straight to rank 1–2!
        if (castleBreachPlan && (destSafe || defenders > 0 || givesWhiteCheck)) {
          if (piece.type === 'queen' || piece.type === 'rook') {
            if (toPos.fileIndex === castleBreachPlan.breachFile && toPos.rank <= 14) {
              score += difficulty === 'nightmare' ? 20.0 : 14.0;
            }
            if (toPos.rank <= 2 && toPos.fileIndex === castleBreachPlan.breachFile) {
              score += difficulty === 'nightmare' ? 85.0 : 65.0;
            }
          } else if (piece.type === 'bishop' || piece.type === 'knight') {
            const destMoves = new Set(getMainBoardLegalMoves(next, move.to));
            if (castleBreachPlan.targetLinkSq && destMoves.has(castleBreachPlan.targetLinkSq)) {
              score += difficulty === 'nightmare' ? 22.0 : 16.0;
            }
            if (destMoves.has(castleBreachPlan.invasionSq)) {
              score += difficulty === 'nightmare' ? 20.0 : 14.0;
            }
          }
        }

        // Regroup / Rally bonus: bring lagging back-rank combat pieces into the center residence (ranks 9–13) to join the army!
        if (!plan.shouldFortifyKing && fromPos.rank > BLACK_CENTER_HOME_MAX_RANK && toPos.rank <= BLACK_CENTER_HOME_MAX_RANK && destSafe) {
          score += readyForCoordinatedAttack
            ? difficulty === 'nightmare'
              ? 16.0
              : 11.0
            : (difficulty === 'nightmare' ? 28.0 : 18.0) +
              (hasForwardVanguard ? (difficulty === 'nightmare' ? 10.0 : 6.0) : 0);
        }

        // Hold inside the center staging hub (ranks 9–13): block deep solo dives before attack wave is massed!
        if (
          !plan.shouldAdvanceAll &&
          whiteCount >= 2 &&
          toPos.rank < BLACK_CENTER_HOME_MIN_RANK &&
          !readyForCoordinatedAttack &&
          !captured &&
          !givesWhiteCheck &&
          !savesOrDefendsAlly
        ) {
          score -= difficulty === 'nightmare' ? 40.0 : 28.0;
        }

        // Group Wave Attack: once advancing, march forward TOGETHER in tight formation!
        if (readyForCoordinatedAttack) {
          if (
            toPos.rank < fromPos.rank &&
            toPos.rank <= 11 &&
            (nearbyAllies >= 1 || defenders >= 1 || plan.mode === 'endgame_advantage') &&
            (destSafe || defenders > 0)
          ) {
            score += difficulty === 'nightmare' ? 22.0 : 15.0;
          }
          if (fromPos.rank > minCombatRank + 2 && fromPos.rank <= 15 && toPos.rank < fromPos.rank && (destSafe || defenders > 0)) {
            score += difficulty === 'nightmare' ? 18.0 : 12.0;
          }
          if (
            plan.mode !== 'endgame_advantage' &&
            whiteCount >= 2 &&
            toPos.rank < avgVanguardRank - 4.0 &&
            nearbyAllies === 0 &&
            !captured &&
            !givesWhiteCheck &&
            !savesOrDefendsAlly
          ) {
            score -= difficulty === 'nightmare' ? 24.0 : 16.0;
          }
        }

        // Anti-solo overextension relative to pack centroid
        if (
          plan.mode !== 'endgame_advantage' &&
          blackAttackers >= 2 &&
          whiteCount >= 2 &&
          toPos.rank < avgBlackCombatRank - 4 &&
          nearbyAllies === 0 &&
          defenders === 0 &&
          !captured &&
          !givesWhiteCheck
        ) {
          score -= difficulty === 'nightmare' ? 22.0 : 14.0;
        }

        // Anti-wandering: never shuffle sideways inside center staging zone 11-14
        const fromInCenterBand = fromPos.rank >= 11 && fromPos.rank <= 14;
        const toInCenterBand = toPos.rank >= 11 && toPos.rank <= 14;
        const isPureLateralInCenter =
          fromInCenterBand && toInCenterBand && (!readyForCoordinatedAttack || toPos.rank >= fromPos.rank);
        if (
          isPureLateralInCenter &&
          !captured &&
          !givesWhiteCheck &&
          !savesOrDefendsAlly
        ) {
          score -= difficulty === 'nightmare' ? 32.0 : 22.0;
        } else if (
          !plan.shouldFortifyKing &&
          fromPos.rank <= 15 &&
          toPos.rank > fromPos.rank &&
          !captured &&
          !givesWhiteCheck &&
          !savesOrDefendsAlly
        ) {
          score -= difficulty === 'nightmare' ? 22.0 : 14.0;
        }
      }

      // Medium & Hard wait to gather >= 2 attacking pieces before charging deep alone (unless phase demands advance)
      if (
        !plan.shouldAdvanceAll &&
        (difficulty === 'medium' || difficulty === 'hard') &&
        blackAttackers < 2 &&
        whiteCount >= 2 &&
        !captured &&
        !givesWhiteCheck &&
        toPos.rank <= 11
      ) {
        score -= difficulty === 'medium' ? 14.0 : 12.0;
      }

      // World Island 1 dividing pawn-wall & 2-open-lane strategy
      const worldStage = history?.worldStage ?? null;
      if (worldStage?.wallStrategy) {
        const gapSet = new Set(worldStage.wallGapFiles);
        const wallRank = worldStage.wallRank;
        const blackCombatReady =
          plan.mode === 'endgame_advantage' ||
          whiteCount <= 3 ||
          countAttackingCombatPieces(board, 'black') >=
            (worldStage.stageNumber >= 4 ? 5 : worldStage.stageNumber >= 2 ? 4 : 4);
        const isWallFile = !gapSet.has(toPos.fileIndex);

        if (piece.type === 'pawn') {
          if (isWallFile) {
            if (toPos.rank === wallRank && !captured) {
              score += 28.0; // Anchor directly onto the dividing wall
            } else if (fromPos.rank > wallRank && toPos.rank >= wallRank && toPos.rank < fromPos.rank) {
              score += (fromPos.rank - toPos.rank) * 9.5;
            } else if (fromPos.rank === wallRank && toPos.rank < wallRank && !captured && !blackCombatReady) {
              score -= 26.0; // Hold the dividing wall intact!
            }
          } else if (gapSet.has(toPos.fileIndex) && !blackCombatReady && !captured) {
            score -= 18.0; // Keep the 2 attack lane gaps clear for combat pieces!
          }
        } else if (piece.type === 'sniper') {
          // Snipers hold vantage ranks 12–16 (5-square firing range covering center & open lanes)
          if (toPos.rank >= 12 && toPos.rank <= 16) {
            score += 18.0;
          } else if (fromPos.rank > 16 && toPos.rank < fromPos.rank) {
            score += (fromPos.rank - toPos.rank) * 8.0;
          } else if (toPos.rank < 11 && !blackCombatReady) {
            score -= 18.0;
          }
          // Reward moving onto a square that gives immediate sniper shot targets
          const nextShotCount = getSniperShotTargets(next, move.to).length;
          if (nextShotCount > 0) score += 22.0 + nextShotCount * 6.0;
        } else if (piece.type === 'hypnotist') {
          const learned =
            history?.worldStage?.id === 'hypnotist_stage_5' ? getActiveLearnedModel() : null;
          const hypMult = learned?.enabled ? learned.tunedWeights.hypnotistTargetValueWeight : 1.0;

          // Hypnotists hold vantage ranks 11–16 (6-square hypnosis range)
          if (toPos.rank >= 11 && toPos.rank <= 16) {
            score += 18.0 * hypMult;
          } else if (fromPos.rank > 16 && toPos.rank < fromPos.rank) {
            score += (fromPos.rank - toPos.rank) * 9.0 * hypMult;
          } else if (toPos.rank < 10 && !blackCombatReady) {
            score -= 18.0;
          }

          // Prefer squares whose hypnosis range covers HIGH-VALUE enemies (Queen/Rook/Bishop/Hypnotist), not just pawns!
          const nextHypTargets = getHypnotistTargets(next, move.to);
          if (nextHypTargets.length > 0) {
            let bestTargetVal = 0;
            for (const tSq of nextHypTargets) {
              const tPiece = next[tSq];
              if (tPiece) {
                bestTargetVal = Math.max(bestTargetVal, PIECE_MATERIAL_VALUES[tPiece.type]);
              }
            }
            score += (22.0 + nextHypTargets.length * 4.5 + bestTargetVal * 5.2) * hypMult;
          }
        } else {
          // Push all non-king combat pieces into center residence; attack through the 2 open lane gaps once force is sufficient
          if (blackCombatReady && gapSet.has(toPos.fileIndex) && toPos.rank < fromPos.rank) {
            score += 20.0;
          } else if (toPos.rank >= 9 && toPos.rank <= 14 && fromPos.rank > 14) {
            score += 14.0;
          }
        }
      }

      if (piece.type === 'pawn') {
        const isTightInnerKingWall =
          blackKingPos &&
          ((fromPos.rank === blackKingPos.rank && Math.abs(fromPos.fileIndex - blackKingPos.fileIndex) <= 1) ||
            (fromPos.rank === blackKingPos.rank - 1 && Math.abs(fromPos.fileIndex - blackKingPos.fileIndex) <= 1));

        if ((difficulty === 'hard' || difficulty === 'nightmare') && isTightInnerKingWall && !captured) {
          const wallLockPenalty =
            plan.shouldFortifyKing
              ? difficulty === 'nightmare'
                ? 110.0
                : 80.0
              : plan.mode === 'endgame_advantage' && whiteCount <= 2
                ? 12.0
                : difficulty === 'nightmare'
                  ? 85.0
                  : 55.0;
          if (whiteCount >= 2 || plan.shouldFortifyKing) {
            score -= wallLockPenalty;
          }
        }

        // Check diagonal pawn-chain structure links (protected by or protecting another Black pawn)
        const chainSupportBehind = blackPawnPositions.some(
          (op) => op.sq !== move.from && op.rank === toPos.rank + 1 && Math.abs(op.fileIndex - toPos.fileIndex) === 1
        );
        const chainSupportAhead = blackPawnPositions.some(
          (op) => op.sq !== move.from && op.rank === toPos.rank - 1 && Math.abs(op.fileIndex - toPos.fileIndex) === 1
        );
        const formsPawnChain = chainSupportBehind || chainSupportAhead;

        const hasFriendlySupport = defenders > 0 || chainSupportBehind;
        const passed = isPassedPawn(board, move.from, 'black');
        if (passed && (difficulty === 'hard' || difficulty === 'nightmare')) {
          score += difficulty === 'nightmare' ? 9.0 : 6.0;
          if (toPos.rank <= 8) score += difficulty === 'nightmare' ? 9.0 : 5.5;
        }
        if ((difficulty === 'nightmare' || difficulty === 'hard') && !isTightInnerKingWall) {
          score += (fromPos.rank - toPos.rank) * (difficulty === 'nightmare' ? 2.6 : 1.9);
          if (formsPawnChain && destSafe) score += difficulty === 'nightmare' ? 12.5 : 8.0;
          if (hasFriendlySupport) score += 4.5;
          if (
            toPos.rank >= BLACK_CENTER_HOME_MIN_RANK &&
            toPos.rank <= BLACK_CENTER_HOME_MAX_RANK &&
            toPos.fileIndex >= 2 &&
            toPos.fileIndex <= 5
          ) {
            score += difficulty === 'nightmare' ? 14.5 : 10.0;
          }
          if (fromPos.rank > BLACK_CENTER_HOME_MAX_RANK && !readyForCoordinatedAttack && !plan.shouldFortifyKing) {
            score += difficulty === 'nightmare' ? 16.5 : 11.5;
          }
          if (readyForCoordinatedAttack && fromPos.rank > minCombatRank + 1 && toPos.rank <= BLACK_CENTER_HOME_MAX_RANK && destSafe) {
            score += difficulty === 'nightmare' ? 7.5 : 5.0;
          }
          if (
            !plan.shouldAdvanceAll &&
            !captured &&
            !givesWhiteCheck &&
            toPos.rank > 5 &&
            laggingAttackPawnCount >= 1 &&
            fromPos.rank < maxAttackPawnRank - 2
          ) {
            score -= difficulty === 'nightmare' ? 24.0 : 16.0;
          }
          if (
            !plan.shouldAdvanceAll &&
            whiteCount >= 2 &&
            !captured &&
            !givesWhiteCheck &&
            toPos.rank < BLACK_CENTER_HOME_MIN_RANK &&
            !readyForCoordinatedAttack
          ) {
            score -= difficulty === 'nightmare' ? 26.0 : 18.0;
          }
          if (toPos.rank <= 4) score += 10;
          if (toPos.rank === 1) score += 85;
        } else if (captured || toPos.rank <= 4 || hasFriendlySupport || passed) {
          score += (fromPos.rank - toPos.rank) * 1.1;
          if (toPos.rank <= 4) score += 9;
          if (toPos.rank === 1) score += 85;
        } else {
          score += (fromPos.rank - toPos.rank) * 0.45;
        }
      } else {
        const attackMultiplier = readyForCoordinatedAttack
          ? difficulty === 'nightmare'
            ? 2.8
            : difficulty === 'hard'
              ? 2.1
              : 1.5
          : blackHasInitiative
            ? difficulty === 'nightmare'
              ? 1.8
              : difficulty === 'hard'
                ? 1.45
                : 1.25
            : difficulty === 'nightmare'
              ? 0.85
              : 0.65;
        const learnedStage5 =
          history?.worldStage?.id === 'hypnotist_stage_5' ? getActiveLearnedModel() : null;
        const atkWeight = learnedStage5?.enabled ? learnedStage5.tunedWeights.kingAttackWeight : 1.0;
        const ctrWeight = learnedStage5?.enabled
          ? learnedStage5.tunedWeights.centerPressureWeight
          : 1.0;
        const avoidWeight = learnedStage5?.enabled
          ? learnedStage5.tunedWeights.mistakeAvoidanceWeight
          : 1.0;

        if (!plan.shouldFortifyKing) {
          score += advance * attackMultiplier * atkWeight;
        }

        const centerTargetStrength = isStrongCenterTarget(move.to, 'black');
        const wasInCenter = isStrongCenterTarget(move.from, 'black');
        if (
          centerTargetStrength > 0 &&
          wasInCenter === 0 &&
          !plan.shouldAdvanceAll &&
          !plan.shouldFortifyKing &&
          (destSafe || defenders > 0)
        ) {
          const mult =
            difficulty === 'nightmare' ? 24.0 : difficulty === 'hard' ? 16.0 : 5.5;
          score += centerTargetStrength * mult * ctrWeight;
        }

        // Apply real analyzer-learned move pattern bonuses/penalties (Boss Thôi Miên 2250 Elo)
        if (learnedStage5?.enabled && learnedStage5.gamesAnalyzed > 0) {
          const pKey = makeLearnedMoveKey(piece.type, move.from, move.to);
          const strongHit = learnedStage5.bestMovePatterns[pKey];
          if (strongHit) {
            score += Math.min(12.0, Math.log1p(strongHit.count) * 4.5);
          }
          const avoidHit = learnedStage5.avoidMovePatterns[pKey];
          if (avoidHit) {
            score -= Math.min(20.0, avoidHit.avgBonus * 14.0 * avoidWeight);
          }
        }

        const centerFileBonus = 3.5 - Math.abs(toPos.fileIndex - 3.5);
        score += centerFileBonus * (difficulty === 'nightmare' ? 1.0 : difficulty === 'hard' ? 0.65 : 0.25);

        if (isCentralOutpost(move.to) && !isCentralOutpost(move.from) && destSafe && !plan.shouldFortifyKing) {
          const pawnAnchored = isAttackedByEnemyPawn(next, move.to, 'black');
          score +=
            difficulty === 'nightmare'
              ? pawnAnchored
                ? 11.5
                : 7.0
              : difficulty === 'hard'
                ? 4.5
                : 1.2;
        }

        if (!isFastSim && (difficulty === 'nightmare' || difficulty === 'hard') && (piece.type === 'queen' || piece.type === 'rook' || piece.type === 'bishop')) {
          score += Math.max(0, 12 - newDist) * (difficulty === 'nightmare' ? 0.7 : 0.45);
          score += getMainBoardLegalMoves(next, move.to).length * (difficulty === 'nightmare' ? 0.35 : 0.2);
        }
      }
    } else {
      if (!blackInCheck) {
        score -= difficulty === 'nightmare' ? 60.0 : difficulty === 'hard' ? 28.0 : 8.5;
        if (toPos.rank < fromPos.rank) score -= 6.0;
      }
    }

    if (!blackInCheck && isMoveRepetitive(board, next, move, history)) {
      score -= difficulty === 'medium' ? 180 : 260;
    }

    score += Math.random() * (difficulty === 'medium' ? 3.0 : difficulty === 'hard' ? 0.25 : 0.02);

    return { move, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // If Hard/Nightmare is NOT in check and every legal move is weak/aimless (or just moving King/shield pawn),
  // hold formation cleanly so the Bot goes right back to solving puzzles to build more troops.
  // Never freeze passively when in endgame_advantage or when pressing a coordinated attack!
  if (
    !blackInCheck &&
    plan.mode !== 'endgame_advantage' &&
    !plan.shouldAdvanceAll &&
    whiteCount > 3 &&
    (difficulty === 'hard' || difficulty === 'nightmare') &&
    scored[0]
  ) {
    const top = scored[0];
    const topNext = applyMainBoardMove(board, top.move.from, top.move.to, top.move.promotion);
    const isRepeat = isMoveRepetitive(board, topNext, top.move, history);
    const isKingMove = board[top.move.from]?.type === 'king';
    const minScoreToAct =
      plan.shouldReclaimCenter
        ? -2.0
        : difficulty === 'nightmare'
          ? 2.5
          : 1.0;
    const onlyKingOrNegative = isKingMove || top.score < minScoreToAct;
    if (isRepeat || (onlyKingOrNegative && !board[top.move.to] && !isMainKingInCheck(topNext, 'white'))) {
      return null;
    }
  }

  // Hard (1000 Elo) and Nightmare (1500 Elo): tactical + top minimax lookahead with fast counter-capture quiescence
  if (difficulty === 'nightmare' || difficulty === 'hard') {
    const candidateLimit = isFastSim ? (difficulty === 'nightmare' ? 4 : 3) : difficulty === 'nightmare' ? 14 : 10;
    const maxPoolSize = isFastSim ? (difficulty === 'nightmare' ? 5 : 4) : difficulty === 'nightmare' ? 18 : 13;
    const replyLimit = isFastSim ? (difficulty === 'nightmare' ? 4 : 3) : difficulty === 'nightmare' ? 14 : 10;
    const searchDeadlineMs =
      Date.now() + (isFastSim ? (difficulty === 'nightmare' ? 5 : 3) : difficulty === 'nightmare' ? 140 : 90);
    const pool = [...scored.slice(0, candidateLimit)];
    const seenKeys = new Set(pool.map((p) => `${p.move.from}-${p.move.to}-${p.move.promotion ?? ''}`));

    for (const item of scored.slice(candidateLimit)) {
      if (pool.length >= maxPoolSize) break;
      const key = `${item.move.from}-${item.move.to}-${item.move.promotion ?? ''}`;
      if (seenKeys.has(key)) continue;
      const isTactical = Boolean(board[item.move.to]) || Boolean(item.move.promotion);
      if (isTactical) {
        pool.push(item);
        seenKeys.add(key);
        continue;
      }
      if (
        (!isFastSim || manhattanDistance(item.move.to, whiteKingSq) <= 4) &&
        Date.now() < searchDeadlineMs
      ) {
        const nextB = applyMainBoardMove(board, item.move.from, item.move.to, item.move.promotion);
        if (isMainKingInCheck(nextB, 'white')) {
          pool.push(item);
          seenKeys.add(key);
        }
      }
    }

    let bestChoice = pool[0]?.move ?? moves[0];
    let bestEval = -Infinity;

    for (const item of pool) {
      if (Date.now() >= searchDeadlineMs && bestEval > -Infinity) break;

      const afterBlack = applyMainBoardMove(board, item.move.from, item.move.to, item.move.promotion);
      if (isMainCheckmate(afterBlack, 'white')) return item.move;
      if (isFastSim && hasImmediateMateIn1(afterBlack, 'white')) {
        if (bestEval === -Infinity) {
          bestEval = -50000;
          bestChoice = item.move;
        }
        continue;
      }

      const afterBlackEval = evaluateMainBoard(afterBlack, 'black');
      const sacBonus =
        evaluateFortressSacrificeBonus(
          board,
          item.move,
          afterBlack,
          'black',
          difficulty === 'hard',
          isFastSim
        ) +
        (castleBreachPlan
          ? evaluateCastleBreachSacrificeBonus(board, item.move, afterBlack, castleBreachPlan)
          : 0);

      const allWhiteMoves = getAllMainBoardLegalMoves(afterBlack, 'white');
      // Order White replies quickly by MVV-LVA + promotion so captures & big threats are always searched first
      const orderedWhiteMoves = allWhiteMoves
        .map((wm) => {
          const cap = afterBlack[wm.to];
          const mover = afterBlack[wm.from];
          const mvv = cap
            ? PIECE_MATERIAL_VALUES[cap.type] * 10 - (mover ? PIECE_MATERIAL_VALUES[mover.type] : 0)
            : 0;
          const promoBonus = wm.promotion ? 25 : 0;
          return { wm, priority: mvv + promoBonus };
        })
        .sort((a, b) => b.priority - a.priority)
        .slice(0, replyLimit);

      let worstForBlack = afterBlackEval;
      if (orderedWhiteMoves.length > 0) {
        let bestWhiteReply = -Infinity;
        for (const { wm } of orderedWhiteMoves) {
          if (Date.now() >= searchDeadlineMs && bestWhiteReply > -Infinity) break;
          const afterWhite = applyMainBoardMove(afterBlack, wm.from, wm.to);
          if (isMainCheckmate(afterWhite, 'black')) {
            bestWhiteReply = 1000;
            break;
          }
          let replyScore = evaluateMainBoard(afterWhite, 'white');
          const wasCapture = Boolean(afterBlack[wm.to]);
          const blackInCheckAfterReply = !isFastSim && !wasCapture && isMainKingInCheck(afterWhite, 'black');
          // Counter-capture quiescence only on captures or checks (avoids 15s blowup on quiet 8x20 positions!)
          if ((!isFastSim || sacBonus > 0) && (wasCapture || blackInCheckAfterReply)) {
            const blackRecaps = getAllMainBoardLegalMoves(afterWhite, 'black').filter(
              (bm) => bm.to === wm.to || Boolean(afterWhite[bm.to])
            );
            if (blackRecaps.length > 0) {
              let bestCounterForBlack = -Infinity;
              for (const bm of blackRecaps.slice(0, 6)) {
                const afterRecap = applyMainBoardMove(afterWhite, bm.from, bm.to);
                if (isMainCheckmate(afterRecap, 'white')) {
                  bestCounterForBlack = 1000;
                  break;
                }
                const sc = evaluateMainBoard(afterRecap, 'black');
                if (sc > bestCounterForBlack) bestCounterForBlack = sc;
              }
              if (bestCounterForBlack > -Infinity) {
                replyScore = Math.min(replyScore, -bestCounterForBlack * 0.74 + replyScore * 0.26);
              }
            }
          }
          if (replyScore > bestWhiteReply) {
            bestWhiteReply = replyScore;
          }
        }
        if (bestWhiteReply > -Infinity) {
          const replyWeight = difficulty === 'nightmare' ? 0.84 : 0.72;
          worstForBlack = -bestWhiteReply * replyWeight + afterBlackEval * (1 - replyWeight);
        }
      }

      const tieBreak =
        Math.abs(item.score) < 500
          ? Math.max(-4.0, Math.min(4.0, item.score * 0.06)) + sacBonus * 0.14
          : item.score * 0.04 + sacBonus * 0.14;
      const checkTrapBonus =
        whiteInCheckNow
          ? isMainKingInCheck(afterBlack, 'white')
            ? Math.max(0, currentWhiteEscapes - countKingEscapeSquares(afterBlack, 'white')) * 16 +
              (8 - countKingEscapeSquares(afterBlack, 'white')) * 6
            : -180
          : 0;
      if (worstForBlack + tieBreak + checkTrapBonus > bestEval) {
        bestEval = worstForBlack + tieBreak + checkTrapBonus;
        bestChoice = item.move;
      }
    }
    return bestChoice;
  }

  return scored[0]?.move ?? moves[0];
}

export function chooseBotSniperShot(
  board: BoardPiecesMap,
  color: PieceColor,
  cooldowns: Record<string, number>,
  now: number
): { from: string; to: string } | null {
  if (isMainKingInCheck(board, color)) return null;
  let best: { from: string; to: string; score: number } | null = null;
  for (const [sq, piece] of Object.entries(board)) {
    if (piece.color !== color || piece.type !== 'sniper') continue;
    const readyAt = cooldowns[sq] ?? 0;
    if (now < readyAt) continue;
    const targets = getSniperShotTargets(board, sq);
    for (const target of targets) {
      const victim = board[target];
      if (!victim) continue;
      const baseVal = PIECE_MATERIAL_VALUES[victim.type];
      const tPos = parseSquare(target);
      // Prioritize high-value enemies and those pressing closer to our side
      const threatBonus =
        tPos && color === 'black' ? Math.max(0, tPos.rank - 8) * 0.35 : 0;
      const score = baseVal * 10 + threatBonus;
      if (!best || score > best.score) {
        best = { from: sq, to: target, score };
      }
    }
  }
  return best ? { from: best.from, to: best.to } : null;
}

export function chooseBotHypnotistCast(
  board: BoardPiecesMap,
  color: PieceColor,
  cooldowns: Record<string, number>,
  hypnotizedSquares: Record<string, unknown>,
  now: number
): { from: string; to: string } | null {
  if (isMainKingInCheck(board, color)) return null;
  const ownKingSq = findMainKingSquare(board, color);
  const ownKingPos = ownKingSq ? parseSquare(ownKingSq) : null;
  const learned = getActiveLearnedModel();
  const valueWeight = learned.enabled ? learned.tunedWeights.hypnotistTargetValueWeight : 1.0;

  let best: { from: string; to: string; score: number } | null = null;
  for (const [sq, piece] of Object.entries(board)) {
    if (piece.color !== color || piece.type !== 'hypnotist') continue;
    const readyAt = cooldowns[sq] ?? 0;
    if (now < readyAt) continue;
    const targets = getHypnotistTargets(board, sq, hypnotizedSquares);
    for (const target of targets) {
      const victim = board[target];
      if (!victim) continue;
      const baseVal = PIECE_MATERIAL_VALUES[victim.type];
      const tPos = parseSquare(target);
      const threatBonus =
        tPos && color === 'black'
          ? Math.max(0, tPos.rank - 8) * 0.55
          : tPos && color === 'white'
            ? Math.max(0, 13 - tPos.rank) * 0.55
            : 0;
      const kingDangerBonus =
        tPos && ownKingPos
          ? Math.max(
              0,
              14 -
                (Math.abs(tPos.fileIndex - ownKingPos.fileIndex) +
                  Math.abs(tPos.rank - ownKingPos.rank))
            ) * 1.4
          : 0;
      const score = (baseVal * 13 + threatBonus + kingDangerBonus) * valueWeight;
      if (!best || score > best.score) {
        best = { from: sq, to: target, score };
      }
    }
  }
  return best ? { from: best.from, to: best.to } : null;
}

export function chooseHypnotizedAutoMove(
  board: BoardPiecesMap,
  from: string,
  controllerColor: PieceColor,
  originalColor: PieceColor
): MainBoardMove | null {
  const piece = board[from];
  if (!piece || piece.color !== controllerColor) return null;
  const legal = getMainBoardLegalMoves(board, from);
  if (legal.length === 0) return null;

  const enemyKingSq = findMainKingSquare(board, originalColor);
  const enemyKingPos = enemyKingSq ? parseSquare(enemyKingSq) : null;
  const fromPos = parseSquare(from);

  let best: { to: string; score: number } | null = null;
  for (const to of legal) {
    const next = applyMainBoardMove(board, from, to);
    if (isMainCheckmate(next, originalColor)) {
      return { from, to };
    }
    const targetPiece = board[to];
    let score = 0;
    if (targetPiece && targetPiece.color === originalColor) {
      score += PIECE_MATERIAL_VALUES[targetPiece.type] * 14 + 4;
    }
    if (isMainKingInCheck(next, originalColor)) {
      score += 18;
    }
    const toPos = parseSquare(to);
    if (enemyKingPos && fromPos && toPos) {
      const prevDist =
        Math.abs(fromPos.fileIndex - enemyKingPos.fileIndex) +
        Math.abs(fromPos.rank - enemyKingPos.rank);
      const nextDist =
        Math.abs(toPos.fileIndex - enemyKingPos.fileIndex) +
        Math.abs(toPos.rank - enemyKingPos.rank);
      score += (prevDist - nextDist) * 2.2;
    }
    score += Math.random() * 0.6;
    if (!best || score > best.score) {
      best = { to, score };
    }
  }
  return best ? { from, to: best.to } : null;
}

export function formatMoveNotation(
  board: BoardPiecesMap,
  from: string,
  to: string,
  color: PieceColor,
  promoteTo?: PromotionPieceType
): string {
  const piece = board[from];
  const labels: Record<string, string> = {
    king: 'Vua',
    queen: 'Hậu',
    rook: 'Xe',
    bishop: 'Tượng',
    knight: 'Mã',
    pawn: 'Tốt',
    worker: 'Tốt CN',
    sniper: 'Bắn Tỉa',
    hypnotist: 'Thôi Miên',
  };
  const promoCodes: Record<PromotionPieceType, string> = {
    queen: '=H',
    rook: '=X',
    bishop: '=T',
    knight: '=M',
  };
  const label = piece ? labels[piece.type] : '';
  const capture = board[to] ? ' × ' : ' → ';
  const side = color === 'white' ? 'Trắng' : 'Đen';
  const fileCheck = FILES.includes(to[0] as (typeof FILES)[number]);
  const promoSuffix =
    promoteTo && isMainPawnPromotionMove(board, from, to) ? promoCodes[promoteTo] : '';
  return `${side}: ${label} ${from}${capture}${fileCheck ? to : ''}${promoSuffix}`;
}

