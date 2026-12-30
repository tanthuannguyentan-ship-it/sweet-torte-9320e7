export interface LearnedMovePattern {
  count: number;
  avgBonus: number;
}

export interface LearnedBossWeights {
  hypnotistTargetValueWeight: number;
  centerPressureWeight: number;
  kingAttackWeight: number;
  mistakeAvoidanceWeight: number;
}

export interface LearnedBossModel {
  version: 1;
  enabled: boolean;
  gamesAnalyzed: number;
  movesAnalyzed: number;
  totalAccuracySum: number;
  totalEvalLossSum: number;
  totalDraws: number;
  totalHypnosisCasts: number;
  tunedWeights: LearnedBossWeights;
  bestMovePatterns: Record<string, LearnedMovePattern>;
  avoidMovePatterns: Record<string, LearnedMovePattern>;
  updatedAt: number;
}

export interface LearningUpdateInput {
  winner: 'white' | 'black' | 'draw';
  hypnosisCasts: number;
  whiteAccuracy: number;
  blackAccuracy: number;
  analyzedMoves: number;
  evalLossSum: number;
  strongMoves: Array<{ key: string; score: number }>;
  weakMoves: Array<{ key: string; evalLoss: number }>;
}

const STORAGE_KEY = 'co-vua-boss-learned-v1';
const MAX_PATTERNS = 400;

export const DEFAULT_BOSS_WEIGHTS: LearnedBossWeights = {
  hypnotistTargetValueWeight: 1.0,
  centerPressureWeight: 1.0,
  kingAttackWeight: 1.0,
  mistakeAvoidanceWeight: 1.0,
};

export function createDefaultLearnedModel(): LearnedBossModel {
  return {
    version: 1,
    enabled: true,
    gamesAnalyzed: 0,
    movesAnalyzed: 0,
    totalAccuracySum: 0,
    totalEvalLossSum: 0,
    totalDraws: 0,
    totalHypnosisCasts: 0,
    tunedWeights: { ...DEFAULT_BOSS_WEIGHTS },
    bestMovePatterns: {},
    avoidMovePatterns: {},
    updatedAt: Date.now(),
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function trimPatterns(map: Record<string, LearnedMovePattern>): Record<string, LearnedMovePattern> {
  const entries = Object.entries(map);
  if (entries.length <= MAX_PATTERNS) return map;
  entries.sort((a, b) => b[1].count * b[1].avgBonus - a[1].count * a[1].avgBonus);
  const next: Record<string, LearnedMovePattern> = {};
  for (let i = 0; i < MAX_PATTERNS; i++) {
    next[entries[i][0]] = entries[i][1];
  }
  return next;
}

let inMemoryModel: LearnedBossModel | null = null;

export function loadLearnedModel(): LearnedBossModel {
  if (inMemoryModel) return inMemoryModel;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LearnedBossModel>;
        if (parsed && parsed.version === 1) {
          inMemoryModel = {
            ...createDefaultLearnedModel(),
            ...parsed,
            tunedWeights: {
              ...DEFAULT_BOSS_WEIGHTS,
              ...(parsed.tunedWeights ?? {}),
            },
            bestMovePatterns: parsed.bestMovePatterns ?? {},
            avoidMovePatterns: parsed.avoidMovePatterns ?? {},
          };
          return inMemoryModel;
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
  inMemoryModel = createDefaultLearnedModel();
  return inMemoryModel;
}

export function saveLearnedModel(model: LearnedBossModel): LearnedBossModel {
  const normalized: LearnedBossModel = {
    ...model,
    bestMovePatterns: trimPatterns(model.bestMovePatterns),
    avoidMovePatterns: trimPatterns(model.avoidMovePatterns),
    updatedAt: Date.now(),
  };
  inMemoryModel = normalized;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    }
  } catch {
    // Ignore storage quota errors
  }
  return normalized;
}

export function resetLearnedModel(): LearnedBossModel {
  return saveLearnedModel(createDefaultLearnedModel());
}

export function setActiveLearnedModel(model: LearnedBossModel | null): void {
  inMemoryModel = model;
}

export function getActiveLearnedModel(): LearnedBossModel {
  return loadLearnedModel();
}

export function makeLearnedMoveKey(pieceType: string, from: string, to: string): string {
  return `${pieceType}:${from}->${to}`;
}

/**
 * Updates the Boss Thôi Miên learned model directly from a real analyzer report.
 * Every weight and move pattern comes strictly from analyzed self-play games.
 */
export function applyLearningUpdate(
  current: LearnedBossModel,
  update: LearningUpdateInput
): LearnedBossModel {
  const gamesAnalyzed = current.gamesAnalyzed + 1;
  const movesAnalyzed = current.movesAnalyzed + update.analyzedMoves;
  const avgGameAcc = (update.whiteAccuracy + update.blackAccuracy) / 2;
  const totalAccuracySum = current.totalAccuracySum + avgGameAcc;
  const totalEvalLossSum = current.totalEvalLossSum + update.evalLossSum;
  const totalDraws = current.totalDraws + (update.winner === 'draw' ? 1 : 0);
  const totalHypnosisCasts = current.totalHypnosisCasts + update.hypnosisCasts;

  const avgLossPerMove =
    update.analyzedMoves > 0 ? update.evalLossSum / update.analyzedMoves : 0;

  // Gentle online adaptation bounded cleanly so weights never destabilize play.
  const lr = 0.025;
  const weights: LearnedBossWeights = { ...current.tunedWeights };

  if (update.winner === 'draw') {
    weights.kingAttackWeight = clamp(weights.kingAttackWeight + lr * 0.9, 0.85, 1.65);
    weights.centerPressureWeight = clamp(weights.centerPressureWeight + lr * 0.5, 0.85, 1.45);
  } else {
    weights.kingAttackWeight = clamp(weights.kingAttackWeight + lr * 0.15, 0.85, 1.65);
  }

  if (update.hypnosisCasts > 0 && update.winner !== 'draw') {
    weights.hypnotistTargetValueWeight = clamp(
      weights.hypnotistTargetValueWeight + lr * 0.8,
      0.9,
      1.75
    );
  } else if (update.hypnosisCasts === 0) {
    weights.hypnotistTargetValueWeight = clamp(
      weights.hypnotistTargetValueWeight + lr * 0.35,
      0.9,
      1.75
    );
  }

  if (avgLossPerMove >= 0.08) {
    weights.mistakeAvoidanceWeight = clamp(
      weights.mistakeAvoidanceWeight + lr * Math.min(2, avgLossPerMove * 5),
      0.9,
      1.8
    );
  } else {
    weights.mistakeAvoidanceWeight = clamp(weights.mistakeAvoidanceWeight - lr * 0.05, 0.9, 1.8);
  }

  const bestMovePatterns: Record<string, LearnedMovePattern> = { ...current.bestMovePatterns };
  for (const sm of update.strongMoves) {
    const prev = bestMovePatterns[sm.key];
    if (prev) {
      const nextCount = prev.count + 1;
      bestMovePatterns[sm.key] = {
        count: nextCount,
        avgBonus: (prev.avgBonus * prev.count + sm.score) / nextCount,
      };
    } else {
      bestMovePatterns[sm.key] = { count: 1, avgBonus: sm.score };
    }
  }

  const avoidMovePatterns: Record<string, LearnedMovePattern> = { ...current.avoidMovePatterns };
  for (const wm of update.weakMoves) {
    const prev = avoidMovePatterns[wm.key];
    if (prev) {
      const nextCount = prev.count + 1;
      avoidMovePatterns[wm.key] = {
        count: nextCount,
        avgBonus: (prev.avgBonus * prev.count + wm.evalLoss) / nextCount,
      };
    } else {
      avoidMovePatterns[wm.key] = { count: 1, avgBonus: wm.evalLoss };
    }
  }

  return {
    ...current,
    gamesAnalyzed,
    movesAnalyzed,
    totalAccuracySum,
    totalEvalLossSum,
    totalDraws,
    totalHypnosisCasts,
    tunedWeights: weights,
    bestMovePatterns: trimPatterns(bestMovePatterns),
    avoidMovePatterns: trimPatterns(avoidMovePatterns),
    updatedAt: Date.now(),
  };
}
