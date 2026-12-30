import {
  BOARD_RANKS,
  HYPNOTIST_AUTO_MOVE_COOLDOWN_MS,
  HYPNOTIST_CONTROL_DURATION_MS,
  HYPNOTIST_COOLDOWN_MS,
  INITIAL_PIECES,
  SNIPER_SHOT_COOLDOWN_MS,
  SUMMON_COSTS,
  applyHypnotize,
  applyMainBoardMove,
  applySniperShot,
  countHypnotistPieces,
  countSniperPieces,
  countWorkerPawns,
  getAllMainBoardLegalMoves,
  getWorkerSolveDurationMs,
  isMainCheckmate,
  isMainKingInCheck,
  parseSquare,
  type BoardPiecesMap,
  type MainBoardMove,
  type PieceColor,
  type PieceType,
  type PromotionPieceType,
} from './boardConfig';
import {
  BOT_DIFFICULTIES,
  chooseBotHypnotistCast,
  chooseBotMove,
  chooseBotSniperShot,
  chooseBotSummon,
  chooseHypnotizedAutoMove,
  rollBotLessonPlan,
  type BotDifficultyId,
  type BotLessonPlan,
  type BotMoveHistory,
  type BotStrategyContext,
} from './botEngine';
import {
  DEFAULT_PRO_ANALYSIS_CONFIG,
  analyzeMatchFrames,
  analyzeSinglePositionMultiPv,
  type AnalysisEngineConfig,
  type MoveGrade,
  type MultiPvLine,
  type MultiPvPositionReport,
} from './analysisEngine';
import type { ReplayFrame } from './matchHistory';
import { makeLearnedMoveKey } from './botLearnedModel';
import {
  HYPNOTIST_ISLAND_STAGES,
  SNIPER_ISLAND_STAGES,
  type WorldStageConfig,
} from './worldMode';

interface HypnotizedPieceState {
  originalColor: PieceColor;
  controllerColor: PieceColor;
  expiresAt: number;
  nextAutoMoveAt: number;
}

const FILE_LETTERS = 'abcdefgh';
function toSquare(fileIndex: number, rank: number): string {
  return `${FILE_LETTERS[fileIndex] ?? 'a'}${rank}`;
}

export const WAVE_BATCH_SIZE = 100;
export const DEFAULT_BENCHMARK_TARGET_GAMES = 100;
export const SNIPER_BOSS_STAGE: WorldStageConfig =
  SNIPER_ISLAND_STAGES[SNIPER_ISLAND_STAGES.length - 1];
export const HYPNOTIST_BOSS_STAGE: WorldStageConfig =
  HYPNOTIST_ISLAND_STAGES[HYPNOTIST_ISLAND_STAGES.length - 1];
export const DEFAULT_BENCHMARK_STAGE: WorldStageConfig = HYPNOTIST_BOSS_STAGE;

export type BotArenaCategory = 'normal' | 'island_1' | 'island_2';

export interface BotArenaFighter {
  id: string;
  name: string;
  shortName: string;
  category: BotArenaCategory;
  elo: number;
  baseDifficulty: BotDifficultyId;
  worldStage?: WorldStageConfig;
  solveSpeedMultiplier: number;
  moveCooldownMs: number;
  maxBotSnipers: number;
  maxBotHypnotists: number;
}

const NORMAL_BOT_TUNING: Record<
  BotDifficultyId,
  { shortName: string; solveSpeedMultiplier: number; moveCooldownMs: number }
> = {
  easy: { shortName: 'Bot 100', solveSpeedMultiplier: 2.0, moveCooldownMs: 2200 },
  medium: { shortName: 'Bot 500', solveSpeedMultiplier: 1.4, moveCooldownMs: 1850 },
  hard: { shortName: 'Bot 1000', solveSpeedMultiplier: 1.05, moveCooldownMs: 1500 },
  nightmare: { shortName: 'Bot 1500', solveSpeedMultiplier: 0.78, moveCooldownMs: 1250 },
};

export const ALL_ARENA_BOTS: BotArenaFighter[] = [
  ...BOT_DIFFICULTIES.map((cfg) => ({
    id: `normal_${cfg.id}`,
    name: `Bot ${cfg.label}`,
    shortName: NORMAL_BOT_TUNING[cfg.id].shortName,
    category: 'normal' as const,
    elo: cfg.elo,
    baseDifficulty: cfg.id,
    worldStage: undefined,
    solveSpeedMultiplier: NORMAL_BOT_TUNING[cfg.id].solveSpeedMultiplier,
    moveCooldownMs: NORMAL_BOT_TUNING[cfg.id].moveCooldownMs,
    maxBotSnipers: 0,
    maxBotHypnotists: 0,
  })),
  ...SNIPER_ISLAND_STAGES.map((stage) => ({
    id: stage.id,
    name: `Đ1 M${stage.stageNumber}: ${stage.name} (${stage.elo})`,
    shortName: `Đ1·M${stage.stageNumber}`,
    category: 'island_1' as const,
    elo: stage.elo,
    baseDifficulty: stage.baseDifficulty,
    worldStage: stage,
    solveSpeedMultiplier: stage.solveSpeedMultiplier,
    moveCooldownMs: stage.moveCooldownMs,
    maxBotSnipers: stage.maxBotSnipers ?? 0,
    maxBotHypnotists: 0,
  })),
  ...HYPNOTIST_ISLAND_STAGES.map((stage) => ({
    id: stage.id,
    name: `Đ2 M${stage.stageNumber}: ${stage.name} (${stage.elo})`,
    shortName: `Đ2·M${stage.stageNumber}`,
    category: 'island_2' as const,
    elo: stage.elo,
    baseDifficulty: stage.baseDifficulty,
    worldStage: stage,
    solveSpeedMultiplier: stage.solveSpeedMultiplier,
    moveCooldownMs: stage.moveCooldownMs,
    maxBotSnipers: 0,
    maxBotHypnotists: stage.maxBotHypnotists ?? 0,
  })),
];

export type BossMatchupId = 'sniper_vs_hypnotist' | 'hypnotist_vs_sniper';

export interface ArenaMatchupPair {
  whiteBot: BotArenaFighter;
  blackBot: BotArenaFighter;
}

export function pickRandomBossMatchup(): BossMatchupId {
  return Math.random() < 0.5 ? 'sniper_vs_hypnotist' : 'hypnotist_vs_sniper';
}

export function pickRandomArenaMatchup(): ArenaMatchupPair {
  const n = ALL_ARENA_BOTS.length;
  // Weighted random picker: favor high Elo / boss bots (Đảo 1 & Đảo 2) so they get matched much more frequently
  const pickWeightedIndex = (): number => {
    const r = Math.random();
    if (r < 0.65) {
      // Pick from high Elo / island bots (index 4 to n-1)
      const islandBots = ALL_ARENA_BOTS.map((b, idx) => ({ idx, elo: b.elo })).filter((b) => b.elo >= 1000);
      if (islandBots.length > 0) {
        const chosen = islandBots[Math.floor(Math.random() * islandBots.length)];
        if (chosen) return chosen.idx;
      }
    }
    return Math.floor(Math.random() * n);
  };

  const whiteIdx = pickWeightedIndex();
  let blackIdx = pickWeightedIndex();
  if (blackIdx === whiteIdx) {
    blackIdx = (whiteIdx + 1 + Math.floor(Math.random() * (n - 1))) % n;
  }
  return {
    whiteBot: ALL_ARENA_BOTS[whiteIdx],
    blackBot: ALL_ARENA_BOTS[blackIdx],
  };
}

export function getMatchupStages(matchup: BossMatchupId): {
  whiteStage: WorldStageConfig;
  blackStage: WorldStageConfig;
} {
  if (matchup === 'sniper_vs_hypnotist') {
    return { whiteStage: SNIPER_BOSS_STAGE, blackStage: HYPNOTIST_BOSS_STAGE };
  }
  return { whiteStage: HYPNOTIST_BOSS_STAGE, blackStage: SNIPER_BOSS_STAGE };
}

export type BossGameWinner = 'white' | 'black' | 'draw';
export type BossGameEndReason = 'checkmate' | 'no_moves' | 'max_plies' | 'repetition';

export interface BossGameSummary {
  winner: BossGameWinner;
  reason: BossGameEndReason;
  whiteBotId: string;
  whiteBotName: string;
  whiteBotShort: string;
  whiteBotCategory: BotArenaCategory;
  whiteBotElo: number;
  blackBotId: string;
  blackBotName: string;
  blackBotShort: string;
  blackBotCategory: BotArenaCategory;
  blackBotElo: number;
  moves: number;
  whiteSnipers: number;
  blackSnipers: number;
  sniperShots: number;
  whiteHypnotists: number;
  blackHypnotists: number;
  hypnosisCasts: number;
  wallPawnsBuilt: number;
  durationMs: number;
}

export interface BossGameResult extends BossGameSummary {
  frames: ReplayFrame[];
  snapshotBoard: BoardPiecesMap;
  snapshotActor: PieceColor;
}

export type GradeCountsMap = Record<MoveGrade, number>;

export function emptyGradeCounts(): GradeCountsMap {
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

export interface BossBrilliantMoveHighlight {
  actor: PieceColor;
  moveNumber: number;
  from: string;
  to: string;
  promotion?: PromotionPieceType;
  pieceType: PieceType;
  capturedType?: PieceType;
  evalAfterWhite: number;
  searchDepth: number;
  explanation: string;
  pvLine: MainBoardMove[];
  beforeBoard: BoardPiecesMap;
  afterBoard: BoardPiecesMap;
}

export interface BossGameFullAnalysis {
  whiteAccuracy: number;
  blackAccuracy: number;
  analyzedMoves: number;
  depthSum: number;
  avgDepth: number;
  evalLossSum: number;
  avgEvalLoss: number;
  whiteCounts: GradeCountsMap;
  blackCounts: GradeCountsMap;
  worstMove?: {
    actor: PieceColor;
    from?: string;
    to?: string;
    grade: MoveGrade;
    evalLoss: number;
    explanation: string;
  };
  highlightMultiPv?: {
    actor: PieceColor;
    depth: number;
    evalWhite: number;
    lines: MultiPvLine[];
  };
  brilliantMoves?: BossBrilliantMoveHighlight[];
  strongMoves: Array<{ key: string; score: number }>;
  weakMoves: Array<{ key: string; evalLoss: number }>;
}

export interface BenchmarkDeltaStats {
  completed: number;
  analyzedGames: number;
  whiteWins: number;
  blackWins: number;
  draws: number;
  totalMoves: number;
  totalWhiteHypnotists: number;
  totalBlackHypnotists: number;
  totalHypnosisCasts: number;
  totalWallPawns: number;
  totalWhiteAccuracy: number;
  totalBlackAccuracy: number;
  totalAnalyzedMoves: number;
  totalDepthSum: number;
  totalEvalLossSum: number;
  totalWhiteGrades: GradeCountsMap;
  totalBlackGrades: GradeCountsMap;
  elapsedMs: number;
  recentGames: BossGameSummary[];
  latestAnalysis?: {
    gameIndexOffset: number;
    actor: PieceColor;
    report: MultiPvPositionReport;
  };
  latestGameAnalysis?: BossGameFullAnalysis & {
    winner: BossGameWinner;
    reason: BossGameEndReason;
    moves: number;
  };
}

function mirrorSquare(sq: string): string {
  const pos = parseSquare(sq);
  if (!pos) return sq;
  const mirroredRank = BOARD_RANKS + 1 - pos.rank;
  return toSquare(pos.fileIndex, mirroredRank);
}

function mirrorBoardColors(board: BoardPiecesMap): BoardPiecesMap {
  const out: BoardPiecesMap = {};
  for (const [sq, piece] of Object.entries(board)) {
    out[mirrorSquare(sq)] = {
      type: piece.type,
      color: piece.color === 'white' ? 'black' : 'white',
    };
  }
  return out;
}

function mirrorCooldownMap(cooldowns: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [sq, readyAt] of Object.entries(cooldowns)) {
    out[mirrorSquare(sq)] = readyAt;
  }
  return out;
}

function mirrorHypnotizedMap(
  map: Record<string, HypnotizedPieceState>
): Record<string, HypnotizedPieceState> {
  const out: Record<string, HypnotizedPieceState> = {};
  for (const [sq, state] of Object.entries(map)) {
    out[mirrorSquare(sq)] = {
      ...state,
      originalColor: state.originalColor === 'white' ? 'black' : 'white',
      controllerColor: state.controllerColor === 'white' ? 'black' : 'white',
    };
  }
  return out;
}

function mirrorMove(move: MainBoardMove): MainBoardMove {
  return move.promotion
    ? { from: mirrorSquare(move.from), to: mirrorSquare(move.to), promotion: move.promotion }
    : { from: mirrorSquare(move.from), to: mirrorSquare(move.to) };
}

function mirrorMoveList(moves: MainBoardMove[]): MainBoardMove[] {
  return moves.map(mirrorMove);
}

function cloneBoard(board: BoardPiecesMap): BoardPiecesMap {
  const out: BoardPiecesMap = {};
  for (const [sq, p] of Object.entries(board)) {
    out[sq] = { type: p.type, color: p.color };
  }
  return out;
}

function fastBoardSignature(board: BoardPiecesMap, side: PieceColor): string {
  const keys = Object.keys(board).sort();
  let sig = side === 'white' ? 'W:' : 'B:';
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const p = board[k];
    sig += `${k}${p.color[0]}${p.type[0]};`;
  }
  return sig;
}

function countWallPawns(board: BoardPiecesMap): number {
  let count = 0;
  for (const [sq, p] of Object.entries(board)) {
    if (p.type !== 'pawn') continue;
    const pos = parseSquare(sq);
    if (!pos) continue;
    if (p.color === 'black' && pos.rank >= 11 && pos.rank <= 14) count++;
    if (p.color === 'white' && pos.rank >= 7 && pos.rank <= 10) count++;
  }
  return count;
}

function accrueVirtualPoints(
  board: BoardPiecesMap,
  color: PieceColor,
  elapsedMs: number,
  fighter: BotArenaFighter
): number {
  const workers = countWorkerPawns(board, color);
  const inWorld = Boolean(fighter.worldStage);
  const avgSolveMs = getWorkerSolveDurationMs('medium', Math.max(0, workers), inWorld);
  const effectiveSolveMs = Math.max(950, avgSolveMs * (0.65 + fighter.solveSpeedMultiplier * 0.65));
  const pointsPerSolve = workers >= 2 ? 3 : 2.5;
  return (elapsedMs / effectiveSolveMs) * pointsPerSolve;
}

function transferSpecialTimers(
  from: string,
  to: string,
  cooldowns: Record<string, number>,
  hypnotized: Record<string, HypnotizedPieceState>
): void {
  if (cooldowns[from] !== undefined) {
    cooldowns[to] = cooldowns[from];
    delete cooldowns[from];
  } else {
    delete cooldowns[to];
  }
  if (hypnotized[from]) {
    hypnotized[to] = hypnotized[from];
    delete hypnotized[from];
  } else {
    delete hypnotized[to];
  }
}

function stageToFighter(stage: WorldStageConfig): BotArenaFighter {
  return ALL_ARENA_BOTS.find((b) => b.id === stage.id) ?? ALL_ARENA_BOTS[ALL_ARENA_BOTS.length - 1];
}

function resolveArenaPair(
  input?: ArenaMatchupPair | BossMatchupId | WorldStageConfig
): ArenaMatchupPair {
  if (!input) return pickRandomArenaMatchup();
  if (typeof input === 'string') {
    const { whiteStage, blackStage } = getMatchupStages(input);
    return { whiteBot: stageToFighter(whiteStage), blackBot: stageToFighter(blackStage) };
  }
  if ('whiteBot' in input && 'blackBot' in input) {
    return input;
  }
  const f = stageToFighter(input);
  return { whiteBot: f, blackBot: f };
}

/**
 * Simulates one real solo game between any two bots from the entire 14-bot roster
 * (4 normal bots + 5 Island 1 Sniper bots + 5 Island 2 Hypnotist bots) using their live AI.
 */
export function simulateOneBossVsBossGame(
  matchupInput?: ArenaMatchupPair | BossMatchupId | WorldStageConfig,
  maxPlies = 90
): BossGameResult {
  const startedAt = Date.now();
  const { whiteBot, blackBot } = resolveArenaPair(matchupInput);
  const whiteLesson: BotLessonPlan = rollBotLessonPlan(whiteBot.baseDifficulty);
  const blackLesson: BotLessonPlan = rollBotLessonPlan(blackBot.baseDifficulty);

  let board: BoardPiecesMap = cloneBoard(INITIAL_PIECES);
  let virtualNowMs = 0;

  const points: Record<PieceColor, number> = { white: 0, black: 0 };
  const sniperCooldowns: Record<string, number> = {};
  const cooldowns: Record<string, number> = {};
  const hypnotized: Record<string, HypnotizedPieceState> = {};

  const whiteRecentMoves: MainBoardMove[] = [];
  const blackRecentMoves: MainBoardMove[] = [];
  const whiteBoardHashes = new Set<string>();
  const blackBoardHashes = new Set<string>();
  const seenGlobalCounts = new Map<string, number>();

  const frames: ReplayFrame[] = [
    {
      board: cloneBoard(board),
      label: `Trắng: ${whiteBot.name} vs Đen: ${blackBot.name}`,
      actor: 'system',
      elapsedSec: 0,
    },
  ];

  let whiteSnipersPeak = 0;
  let blackSnipersPeak = 0;
  let sniperShots = 0;
  let whiteHypnotistsPeak = 0;
  let blackHypnotistsPeak = 0;
  let hypnosisCasts = 0;
  let totalMoves = 0;
  let totalSummons = 0;
  let captureCount = 0;

  let snapshotBoard: BoardPiecesMap = cloneBoard(board);
  let snapshotActor: PieceColor = 'black';
  let capturedSnapshot = false;

  let winner: BossGameWinner = 'draw';
  let reason: BossGameEndReason = 'max_plies';

  const moveStepMs = Math.max(
    1200,
    Math.round((whiteBot.moveCooldownMs + blackBot.moveCooldownMs) * 0.6)
  );

  const runHypnotizedTick = () => {
    const entries = Object.entries(hypnotized);
    for (const [sq, state] of entries) {
      const piece = board[sq];
      if (!piece) {
        delete hypnotized[sq];
        continue;
      }
      if (virtualNowMs >= state.expiresAt) {
        board = {
          ...board,
          [sq]: { ...piece, color: state.originalColor },
        };
        delete hypnotized[sq];
        continue;
      }
      if (virtualNowMs >= state.nextAutoMoveAt) {
        const autoMove = chooseHypnotizedAutoMove(
          board,
          sq,
          state.controllerColor,
          state.originalColor
        );
        if (autoMove) {
          const movedState: HypnotizedPieceState = {
            ...state,
            nextAutoMoveAt: virtualNowMs + HYPNOTIST_AUTO_MOVE_COOLDOWN_MS,
          };
          board = applyMainBoardMove(board, autoMove.from, autoMove.to);
          delete hypnotized[autoMove.from];
          if (cooldowns[autoMove.from] !== undefined) {
            cooldowns[autoMove.to] = cooldowns[autoMove.from];
            delete cooldowns[autoMove.from];
          }
          hypnotized[autoMove.to] = movedState;
          if (isMainCheckmate(board, state.originalColor)) {
            winner = state.controllerColor;
            reason = 'checkmate';
            return true;
          }
        } else {
          hypnotized[sq] = {
            ...state,
            nextAutoMoveAt: virtualNowMs + HYPNOTIST_AUTO_MOVE_COOLDOWN_MS,
          };
        }
      }
    }
    return false;
  };

  for (let ply = 0; ply < maxPlies; ply++) {
    const actor: PieceColor = ply % 2 === 0 ? 'white' : 'black';
    const opp: PieceColor = actor === 'white' ? 'black' : 'white';
    const actorBot = actor === 'white' ? whiteBot : blackBot;
    const actorStage = actorBot.worldStage ?? null;
    const actorLesson = actor === 'white' ? whiteLesson : blackLesson;
    const maxSnipers = actorBot.maxBotSnipers;
    const maxHyp = actorBot.maxBotHypnotists;

    virtualNowMs += moveStepMs;
    points.white += accrueVirtualPoints(board, 'white', moveStepMs, whiteBot);
    points.black += accrueVirtualPoints(board, 'black', moveStepMs, blackBot);

    if (runHypnotizedTick()) break;

    const isWhite = actor === 'white';
    let currentView = isWhite ? mirrorBoardColors(board) : board;
    const viewSniperCooldowns = isWhite ? mirrorCooldownMap(sniperCooldowns) : sniperCooldowns;
    const viewCooldowns = isWhite ? mirrorCooldownMap(cooldowns) : cooldowns;
    const viewHypnotized = isWhite ? mirrorHypnotizedMap(hypnotized) : hypnotized;

    // 1a. Optional independent Sniper shot (doesn't consume move turn, matching real game rules)
    if (maxSnipers > 0 && countSniperPieces(currentView, 'black') > 0) {
      const shot = chooseBotSniperShot(currentView, 'black', viewSniperCooldowns, virtualNowMs);
      if (shot) {
        const realFrom = isWhite ? mirrorSquare(shot.from) : shot.from;
        const realTo = isWhite ? mirrorSquare(shot.to) : shot.to;
        const victim = board[realTo];
        if (victim) {
          board = applySniperShot(board, realFrom, realTo);
          sniperCooldowns[realFrom] = virtualNowMs + SNIPER_SHOT_COOLDOWN_MS;
          delete cooldowns[realTo];
          delete sniperCooldowns[realTo];
          delete hypnotized[realTo];
          sniperShots += 1;
          captureCount += 1;
          frames.push({
            board: cloneBoard(board),
            label: `${isWhite ? 'Trắng' : 'Đen'} bắn tỉa ${realFrom}→${realTo}`,
            actor,
            elapsedSec: Math.round(virtualNowMs / 1000),
          });
          if (isMainCheckmate(board, opp)) {
            winner = actor;
            reason = 'checkmate';
            break;
          }
          currentView = isWhite ? mirrorBoardColors(board) : board;
        }
      }
    }

    // 1b. Optional independent Hypnosis cast (doesn't consume move turn, matching real game rules)
    if (maxHyp > 0 && countHypnotistPieces(currentView, 'black') > 0) {
      const cast = chooseBotHypnotistCast(
        currentView,
        'black',
        viewCooldowns,
        viewHypnotized,
        virtualNowMs
      );
      if (cast) {
        const realFrom = isWhite ? mirrorSquare(cast.from) : cast.from;
        const realTo = isWhite ? mirrorSquare(cast.to) : cast.to;
        const updated = applyHypnotize(board, realFrom, realTo);
        if (updated !== board) {
          board = updated;
          cooldowns[realFrom] = virtualNowMs + HYPNOTIST_COOLDOWN_MS;
          hypnotized[realTo] = {
            originalColor: opp,
            controllerColor: actor,
            expiresAt: virtualNowMs + HYPNOTIST_CONTROL_DURATION_MS,
            nextAutoMoveAt: virtualNowMs + HYPNOTIST_AUTO_MOVE_COOLDOWN_MS,
          };
          hypnosisCasts += 1;
          currentView = isWhite ? mirrorBoardColors(board) : board;
        }
      }
    }

    const currentSniperCount = maxSnipers > 0 ? countSniperPieces(currentView, 'black') : 0;
    const currentHypCount = maxHyp > 0 ? countHypnotistPieces(currentView, 'black') : 0;
    const strategyCtx: BotStrategyContext = {
      totalMoves,
      totalSummons,
      captureCount,
      lessonPlan: actorLesson,
      worldStage: actorStage,
      fastSimulation: true,
    };

    // 2. Try bot summon (same economy & World/Normal rules)
    const summon = chooseBotSummon(
      currentView,
      Math.floor(points[actor]),
      actorBot.baseDifficulty,
      strategyCtx
    );
    if (summon && points[actor] >= SUMMON_COSTS[summon.type]) {
      const canSummonSniper = summon.type !== 'sniper' || currentSniperCount < maxSnipers;
      const canSummonHyp = summon.type !== 'hypnotist' || currentHypCount < maxHyp;
      if (canSummonSniper && canSummonHyp) {
        const realSq = isWhite ? mirrorSquare(summon.square) : summon.square;
        if (!board[realSq]) {
          board = {
            ...board,
            [realSq]: { type: summon.type, color: actor },
          };
          points[actor] -= SUMMON_COSTS[summon.type];
          totalSummons += 1;
          frames.push({
            board: cloneBoard(board),
            label: `${isWhite ? 'Trắng' : 'Đen'} gọi ${summon.type} tại ${realSq}`,
            actor,
            elapsedSec: Math.round(virtualNowMs / 1000),
          });
          const newSniperCount = maxSnipers > 0 ? countSniperPieces(board, actor) : 0;
          const newHypCount = maxHyp > 0 ? countHypnotistPieces(board, actor) : 0;
          if (actor === 'white') {
            whiteSnipersPeak = Math.max(whiteSnipersPeak, newSniperCount);
            whiteHypnotistsPeak = Math.max(whiteHypnotistsPeak, newHypCount);
          } else {
            blackSnipersPeak = Math.max(blackSnipersPeak, newSniperCount);
            blackHypnotistsPeak = Math.max(blackHypnotistsPeak, newHypCount);
          }

          if (isMainCheckmate(board, opp)) {
            winner = actor;
            reason = 'checkmate';
            break;
          }
          totalMoves += 1;
          continue;
        }
      }
    }

    // 3. Choose & execute bot move using each bot's own difficulty & stage config
    const recentView = isWhite ? mirrorMoveList(whiteRecentMoves) : blackRecentMoves;
    const hashesView = isWhite ? whiteBoardHashes : blackBoardHashes;
    const history: BotMoveHistory = {
      totalMoves,
      totalSummons,
      captureCount,
      lessonPlan: actorLesson,
      worldStage: actorStage,
      recentMoves: recentView,
      recentBoardHashes: hashesView,
      fastSimulation: true,
    };

    const chosenViewMove = chooseBotMove(currentView, actorBot.baseDifficulty, history);
    if (!chosenViewMove) {
      if (getAllMainBoardLegalMoves(board, actor).length === 0) {
        if (isMainKingInCheck(board, actor)) {
          winner = opp;
          reason = 'checkmate';
        } else {
          winner = 'draw';
          reason = 'no_moves';
        }
        break;
      }
      continue;
    }

    const realMove = isWhite ? mirrorMove(chosenViewMove) : chosenViewMove;
    if (board[realMove.to]) captureCount += 1;
    board = applyMainBoardMove(board, realMove.from, realMove.to, realMove.promotion);
    transferSpecialTimers(realMove.from, realMove.to, cooldowns, hypnotized);
    if (sniperCooldowns[realMove.from] !== undefined) {
      sniperCooldowns[realMove.to] = sniperCooldowns[realMove.from];
      delete sniperCooldowns[realMove.from];
    } else {
      delete sniperCooldowns[realMove.to];
    }
    totalMoves += 1;
    frames.push({
      board: cloneBoard(board),
      label: `${actor === 'white' ? 'Trắng' : 'Đen'} đi ${realMove.from}→${realMove.to}`,
      actor,
      elapsedSec: Math.round(virtualNowMs / 1000),
    });

    const actorRecent = isWhite ? whiteRecentMoves : blackRecentMoves;
    actorRecent.push(realMove);
    if (actorRecent.length > 10) actorRecent.shift();

    const viewSig = fastBoardSignature(isWhite ? mirrorBoardColors(board) : board, 'black');
    hashesView.add(viewSig);

    const globalSig = fastBoardSignature(board, opp);
    const repeatCount = (seenGlobalCounts.get(globalSig) ?? 0) + 1;
    seenGlobalCounts.set(globalSig, repeatCount);

    if (!capturedSnapshot && ply >= 18 && Object.keys(board).length >= 16) {
      snapshotBoard = cloneBoard(board);
      snapshotActor = opp;
      capturedSnapshot = true;
    }

    if (isMainCheckmate(board, opp)) {
      winner = actor;
      reason = 'checkmate';
      snapshotBoard = cloneBoard(board);
      snapshotActor = actor;
      capturedSnapshot = true;
      break;
    }

    if (repeatCount >= 4) {
      winner = 'draw';
      reason = 'repetition';
      break;
    }
  }

  if (!capturedSnapshot) {
    snapshotBoard = cloneBoard(board);
    snapshotActor = 'white';
  }

  return {
    winner,
    reason,
    whiteBotId: whiteBot.id,
    whiteBotName: whiteBot.name,
    whiteBotShort: whiteBot.shortName,
    whiteBotCategory: whiteBot.category,
    whiteBotElo: whiteBot.elo,
    blackBotId: blackBot.id,
    blackBotName: blackBot.name,
    blackBotShort: blackBot.shortName,
    blackBotCategory: blackBot.category,
    blackBotElo: blackBot.elo,
    moves: totalMoves,
    whiteSnipers: Math.max(whiteSnipersPeak, countSniperPieces(board, 'white')),
    blackSnipers: Math.max(blackSnipersPeak, countSniperPieces(board, 'black')),
    sniperShots,
    whiteHypnotists: Math.max(whiteHypnotistsPeak, countHypnotistPieces(board, 'white')),
    blackHypnotists: Math.max(blackHypnotistsPeak, countHypnotistPieces(board, 'black')),
    hypnosisCasts,
    wallPawnsBuilt: countWallPawns(board),
    durationMs: Date.now() - startedAt,
    frames,
    snapshotBoard,
    snapshotActor,
  };
}

export function analyzeBossGameFull(
  frames: ReplayFrame[],
  config: Partial<AnalysisEngineConfig> = {}
): BossGameFullAnalysis {
  const report = analyzeMatchFrames(frames, {
    threads: config.threads ?? DEFAULT_PRO_ANALYSIS_CONFIG.threads,
    hashMb: config.hashMb ?? DEFAULT_PRO_ANALYSIS_CONFIG.hashMb,
    multiPv: Math.min(2, config.multiPv ?? DEFAULT_PRO_ANALYSIS_CONFIG.multiPv),
    maxDepth: Math.min(5, config.maxDepth ?? DEFAULT_PRO_ANALYSIS_CONFIG.maxDepth),
    moveBudgetMs: Math.min(25, config.moveBudgetMs ?? 25),
  });

  let analyzedMoves = 0;
  let depthSum = 0;
  let evalLossSum = 0;
  let worstMove: BossGameFullAnalysis['worstMove'];
  let highlightMultiPv: BossGameFullAnalysis['highlightMultiPv'];
  let highlightScore = -1;
  const brilliantMoves: BossBrilliantMoveHighlight[] = [];
  const strongMoves: Array<{ key: string; score: number }> = [];
  const weakMoves: Array<{ key: string; evalLoss: number }> = [];

  for (const f of report.frames) {
    if (f.kind !== 'move' || f.actor === 'system') continue;
    analyzedMoves += 1;
    depthSum += f.searchDepth ?? 0;
    const loss = Math.max(0, f.evalLoss ?? 0);
    evalLossSum += loss;

    if (f.from && f.to) {
      const prevBoard = frames[f.frameIndex - 1]?.board;
      const afterBoard = frames[f.frameIndex]?.board;
      const movedPiece = prevBoard?.[f.from];
      if (movedPiece) {
        const key = makeLearnedMoveKey(movedPiece.type, f.from, f.to);
        if (f.grade === 'brilliant' || f.grade === 'great' || f.grade === 'best') {
          strongMoves.push({
            key,
            score: f.grade === 'brilliant' ? 2.5 : f.grade === 'great' ? 1.8 : 1.0,
          });
        } else if (loss >= 0.2) {
          weakMoves.push({ key, evalLoss: loss });
        }
      }

      if (f.grade === 'brilliant' && prevBoard && afterBoard) {
        brilliantMoves.push({
          actor: f.actor,
          moveNumber: analyzedMoves,
          from: f.from,
          to: f.to,
          promotion: f.promotion,
          pieceType: movedPiece?.type ?? afterBoard[f.to]?.type ?? 'pawn',
          capturedType: prevBoard[f.to]?.type,
          evalAfterWhite: f.evalAfterWhite,
          searchDepth: f.searchDepth ?? 0,
          explanation: f.explanation,
          pvLine: f.multiPvLines?.[0]?.pvLine ?? f.pvLine ?? [],
          beforeBoard: cloneBoard(prevBoard),
          afterBoard: cloneBoard(afterBoard),
        });
      }
    }

    if (f.grade && (!worstMove || loss > worstMove.evalLoss)) {
      worstMove = {
        actor: f.actor,
        from: f.from,
        to: f.to,
        grade: f.grade,
        evalLoss: Math.round(loss * 100) / 100,
        explanation: f.explanation,
      };
    }

    if (f.multiPvLines && f.multiPvLines.length > 0) {
      const rankWeight = f.multiPvLines.length * 100 + loss * 10 + (f.searchDepth ?? 0);
      if (rankWeight > highlightScore) {
        highlightScore = rankWeight;
        highlightMultiPv = {
          actor: f.actor,
          depth: f.searchDepth ?? 0,
          evalWhite: f.evalAfterWhite,
          lines: f.multiPvLines,
        };
      }
    }
  }

  return {
    whiteAccuracy: report.whiteAccuracy,
    blackAccuracy: report.blackAccuracy,
    analyzedMoves,
    depthSum,
    avgDepth: analyzedMoves > 0 ? Math.round((depthSum / analyzedMoves) * 10) / 10 : 0,
    evalLossSum,
    avgEvalLoss: analyzedMoves > 0 ? Math.round((evalLossSum / analyzedMoves) * 100) / 100 : 0,
    whiteCounts: report.whiteCounts,
    blackCounts: report.blackCounts,
    worstMove,
    highlightMultiPv,
    brilliantMoves: brilliantMoves.slice(0, 8),
    strongMoves: strongMoves.slice(0, 24),
    weakMoves: weakMoves.slice(0, 24),
  };
}

export function analyzeBossSnapshot(
  board: BoardPiecesMap,
  actor: PieceColor,
  config: Partial<AnalysisEngineConfig> = {}
): MultiPvPositionReport {
  return analyzeSinglePositionMultiPv(board, actor, {
    ...DEFAULT_PRO_ANALYSIS_CONFIG,
    ...config,
  });
}
