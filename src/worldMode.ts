import { ref, get, set } from 'firebase/database';
import { rtdb } from './firebase';
import type { BotDifficultyId } from './botEngine';

export const WORLD_DAILY_ATTEMPTS = 10;
export const MAX_EQUIPPED_SPECIAL_PIECES = 3;

export type SpecialWorldPieceId = 'sniper' | 'hypnotist';

export interface SpecialWorldPieceConfig {
  id: SpecialWorldPieceId;
  name: string;
  cost: number;
  sourceLabel: string;
  description: string;
  comingSoon: boolean;
}

export const SPECIAL_WORLD_PIECES: SpecialWorldPieceConfig[] = [
  {
    id: 'sniper',
    name: 'Kẻ Bắn Tỉa',
    cost: 12,
    sourceLabel: 'Đảo 1: Kẻ Bắn Tỉa',
    description:
      'Quân Tốt khoác áo choàng từ miệng xuống (Trắng áo đen · Đen áo trắng), đeo súng tỉa chéo lưng (/). Đi thẳng 1 ô hoặc lùi 1 ô, bắn như Hậu tầm 5 ô (đứng yên, hồi chiêu 5 giây/lượt).',
    comingSoon: false,
  },
  {
    id: 'hypnotist',
    name: 'Quân Thôi Miên',
    cost: 15,
    sourceLabel: 'Đảo 2: Kẻ Thôi Miên',
    description:
      'Quân Tốt đội mũ phù thủy tương phản (Trắng mũ đen · Đen mũ trắng). Đi thẳng/lùi 1 ô, thôi miên 1 quân đối thủ tầm 6 ô thành đồng đội trong 30s — quân bị thôi miên tự đi mỗi 2s mà bạn không mất lượt!',
    comingSoon: false,
  },
];

export type WorldIslandId = 'sniper_island' | 'island_2' | 'island_3';

export type WorldStageId =
  | 'sniper_stage_1'
  | 'sniper_stage_2'
  | 'sniper_stage_3'
  | 'sniper_stage_4'
  | 'sniper_stage_5'
  | 'hypnotist_stage_1'
  | 'hypnotist_stage_2'
  | 'hypnotist_stage_3'
  | 'hypnotist_stage_4'
  | 'hypnotist_stage_5';

export interface WorldStageConfig {
  id: WorldStageId;
  islandId: WorldIslandId;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  name: string;
  elo: number;
  baseDifficulty: BotDifficultyId;
  maxBotSnipers: number;
  maxBotHypnotists?: number;
  wallStrategy: boolean;
  /** Open files kept clear as the 2 attack lanes in the pawn wall (0-indexed: a=0..h=7). */
  wallGapFiles: [number, number];
  /** Target rank for Black's dividing pawn wall. */
  wallRank: number;
  /** Multiplier on puzzle solve durations (< 1.0 = faster solving). */
  solveSpeedMultiplier: number;
  /** Override blunder rate for the bot in this stage. */
  blunderRate: number;
  /** Cooldown (ms) between bot tactical moves when not in check. */
  moveCooldownMs: number;
  /** Brief Vietnamese strategy description shown in the World panel. */
  description: string;
}

export interface WorldIslandConfig {
  id: WorldIslandId;
  order: 1 | 2 | 3;
  name: string;
  subtitle: string;
  rewardPiece?: SpecialWorldPieceId;
  rewardLabel: string;
  comingSoon: boolean;
  stages: WorldStageConfig[];
}

export const WORLD_ISLANDS: WorldIslandConfig[] = [
  {
    id: 'sniper_island',
    order: 1,
    name: 'Đảo 1: Kẻ Bắn Tỉa',
    subtitle: '5 màn chơi · Phá đảo để mở khóa quân Bắn Tỉa',
    rewardPiece: 'sniper',
    rewardLabel: 'Quân Bắn Tỉa (Sniper)',
    comingSoon: false,
    stages: [
      {
        id: 'sniper_stage_1',
        islandId: 'sniper_island',
        stageNumber: 1,
        name: 'Bot Canh Gác',
        elo: 600,
        baseDifficulty: 'medium',
        maxBotSnipers: 0,
        wallStrategy: true,
        wallGapFiles: [2, 5], // c & f
        wallRank: 13,
        solveSpeedMultiplier: 1.0,
        blunderRate: 0.14,
        moveCooldownMs: 2000,
        description:
          'Chưa có quân Bắn Tỉa. Phát triển quân lên trung tâm, dựng bức tường tốt chia cắt 2 bên (chừa 2 lối c/f). Bị tấn công sẽ triệu hồi phòng thủ cầm cự rồi phản công.',
      },
      {
        id: 'sniper_stage_2',
        islandId: 'sniper_island',
        stageNumber: 2,
        name: 'Làng Bắn Tỉa',
        elo: 1100,
        baseDifficulty: 'hard',
        maxBotSnipers: 3,
        wallStrategy: true,
        wallGapFiles: [2, 5],
        wallRank: 13,
        solveSpeedMultiplier: 0.68,
        blunderRate: 0.06,
        moveCooldownMs: 1450,
        description:
          'Xuất hiện quân Bắn Tỉa (tối đa 3 quân). Dựng tường tốt kiên cố, giữ 2 đường tấn công, phản ứng nhanh hơn và bắn tỉa tầm 5 ô (hồi 5s).',
      },
      {
        id: 'sniper_stage_3',
        islandId: 'sniper_island',
        stageNumber: 3,
        name: 'Trung Tâm Làng Bắn Tỉa',
        elo: 1750,
        baseDifficulty: 'nightmare',
        maxBotSnipers: 5,
        wallStrategy: true,
        wallGapFiles: [1, 6], // b & g
        wallRank: 12,
        solveSpeedMultiplier: 0.56,
        blunderRate: 0.015,
        moveCooldownMs: 1300,
        description:
          'Đánh cực kỳ giỏi, phản ứng nhanh, phối hợp hỏa lực tầm xa với tối đa 5 quân Bắn Tỉa và phản công chính xác.',
      },
      {
        id: 'sniper_stage_4',
        islandId: 'sniper_island',
        stageNumber: 4,
        name: 'Bot Lính Canh',
        elo: 1850,
        baseDifficulty: 'nightmare',
        maxBotSnipers: 8,
        wallStrategy: true,
        wallGapFiles: [2, 5],
        wallRank: 12,
        solveSpeedMultiplier: 0.50,
        blunderRate: 0.005,
        moveCooldownMs: 1200,
        description:
          'Hàng phòng ngự dày đặc với tối đa 8 quân Bắn Tỉa, kiểm soát chặt 2 khe tường, phản xạ nhanh và khai thác sơ hở tức thì.',
      },
      {
        id: 'sniper_stage_5',
        islandId: 'sniper_island',
        stageNumber: 5,
        name: 'Bot Boss',
        elo: 2000,
        baseDifficulty: 'nightmare',
        maxBotSnipers: 10,
        wallStrategy: true,
        wallGapFiles: [2, 5],
        wallRank: 12,
        solveSpeedMultiplier: 0.42,
        blunderRate: 0,
        moveCooldownMs: 1100,
        description:
          'Trùm cuối Đảo 1: tốc độ giải đố vượt trội, phản xạ cực nhanh, dựng thế trận đa tầng khó đỡ. Hạ gục để nhận quân Bắn Tỉa vĩnh viễn!',
      },
    ],
  },
  {
    id: 'island_2',
    order: 2,
    name: 'Đảo 2: Kẻ Thôi Miên',
    subtitle: '5 màn chơi · Phá đảo để mở khóa quân Thôi Miên',
    rewardPiece: 'hypnotist',
    rewardLabel: 'Quân Thôi Miên (Hypnotist)',
    comingSoon: false,
    stages: [
      {
        id: 'hypnotist_stage_1',
        islandId: 'island_2',
        stageNumber: 1,
        name: 'Bot Lính',
        elo: 850,
        baseDifficulty: 'hard',
        maxBotSnipers: 0,
        maxBotHypnotists: 0,
        wallStrategy: true,
        wallGapFiles: [2, 5],
        wallRank: 13,
        solveSpeedMultiplier: 0.85,
        blunderRate: 0.1,
        moveCooldownMs: 1750,
        description:
          'Đánh cao tay, khá giỏi và áp dụng chiến thuật tường tốt chia 2 cánh như Đảo 1. Chưa sử dụng quân Thôi Miên.',
      },
      {
        id: 'hypnotist_stage_2',
        islandId: 'island_2',
        stageNumber: 2,
        name: 'Bot Thôi Miên',
        elo: 1250,
        baseDifficulty: 'hard',
        maxBotSnipers: 0,
        maxBotHypnotists: 3,
        wallStrategy: true,
        wallGapFiles: [2, 5],
        wallRank: 13,
        solveSpeedMultiplier: 0.65,
        blunderRate: 0.045,
        moveCooldownMs: 1450,
        description:
          'Đánh giỏi, suy luận nhiều chiến thuật và triệu hồi đúng tối đa 3 quân Thôi Miên để biến quân bạn thành đồng minh 30s.',
      },
      {
        id: 'hypnotist_stage_3',
        islandId: 'island_2',
        stageNumber: 3,
        name: 'Bot Làng Thôi Miên',
        elo: 1950,
        baseDifficulty: 'nightmare',
        maxBotSnipers: 0,
        maxBotHypnotists: 5,
        wallStrategy: true,
        wallGapFiles: [1, 6],
        wallRank: 12,
        solveSpeedMultiplier: 0.48,
        blunderRate: 0.008,
        moveCooldownMs: 1200,
        description:
          'Đánh rất giỏi, suy luận đa chiến thuật, giải câu đố nhanh và phản xạ tốt hơn. Triệu hồi tối đa 5 quân Thôi Miên.',
      },
      {
        id: 'hypnotist_stage_4',
        islandId: 'island_2',
        stageNumber: 4,
        name: 'Bot Thành Thôi Miên',
        elo: 2100,
        baseDifficulty: 'nightmare',
        maxBotSnipers: 0,
        maxBotHypnotists: 8,
        wallStrategy: true,
        wallGapFiles: [2, 5],
        wallRank: 12,
        solveSpeedMultiplier: 0.42,
        blunderRate: 0.002,
        moveCooldownMs: 1080,
        description:
          'Vượt trội về chiến thuật và kiểm soát thế trận, phòng ngự kiên cố cùng tối đa 8 quân Thôi Miên.',
      },
      {
        id: 'hypnotist_stage_5',
        islandId: 'island_2',
        stageNumber: 5,
        name: 'Bot Boss Thôi Miên',
        elo: 2250,
        baseDifficulty: 'nightmare',
        maxBotSnipers: 0,
        maxBotHypnotists: 10,
        wallStrategy: true,
        wallGapFiles: [2, 5],
        wallRank: 12,
        solveSpeedMultiplier: 0.36,
        blunderRate: 0,
        moveCooldownMs: 950,
        description:
          'Trùm cuối Đảo 2: giải đố cực nhanh, phản xạ siêu tốc, dựng nhiều tường thành và tấn công đúng nhịp. Hạ gục để nhận quân Thôi Miên vĩnh viễn!',
      },
    ],
  },
  {
    id: 'island_3',
    order: 3,
    name: 'Đảo 3',
    subtitle: 'Phải chinh phục Đảo 2 trước',
    rewardLabel: 'Chưa ra mắt',
    comingSoon: true,
    stages: [],
  },
];

export const SNIPER_ISLAND_STAGES: WorldStageConfig[] = WORLD_ISLANDS[0].stages;
export const HYPNOTIST_ISLAND_STAGES: WorldStageConfig[] = WORLD_ISLANDS[1].stages;

export function getWorldStageById(stageId: WorldStageId | null | undefined): WorldStageConfig | null {
  if (!stageId) return null;
  for (const island of WORLD_ISLANDS) {
    const found = island.stages.find((s) => s.id === stageId);
    if (found) return found;
  }
  return null;
}

export interface WorldProgress {
  attemptsLeft: number;
  /** Local calendar date YYYY-MM-DD when attempts were last reset to exactly 10. */
  lastResetDate: string;
  /** Highest unlocked stage number on Island 1 (1..5). */
  sniperIslandUnlockedStage: number;
  /** Highest unlocked stage number on Island 2 (1..5). */
  hypnotistIslandUnlockedStage?: number;
  /** Map of cleared stage IDs. */
  clearedStages: Record<string, boolean>;
  /** Permanently conquered islands (never revoked even when attempts hit 0). */
  conqueredIslands: Partial<Record<WorldIslandId, boolean>>;
  /** Permanently unlocked exclusive pieces (never revoked even when attempts hit 0). */
  unlockedPieces: {
    sniper?: boolean;
    hypnotist?: boolean;
  };
  /** Explicitly configured special pieces equipped into the 3 loadout slots (undefined = not yet customized). */
  equippedSpecialPieces?: SpecialWorldPieceId[];
  /** Special pieces explicitly unequipped by the player/admin (prevents auto-equipping them again on reload). */
  unequippedSpecialPieces?: SpecialWorldPieceId[];
}

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultWorldProgress(now: Date = new Date()): WorldProgress {
  return {
    attemptsLeft: WORLD_DAILY_ATTEMPTS,
    lastResetDate: getTodayDateKey(now),
    sniperIslandUnlockedStage: 1,
    hypnotistIslandUnlockedStage: 1,
    clearedStages: {},
    conqueredIslands: {},
    unlockedPieces: {},
  };
}

/**
 * Ensures daily attempts ALWAYS reset to EXACTLY WORLD_DAILY_ATTEMPTS (10)
 * on a new calendar day—never accumulating above 10 even if unused previously.
 * Also preserves permanently conquered islands and unlocked pieces.
 */
export function normalizeWorldProgress(
  raw: Partial<WorldProgress> | null | undefined,
  now: Date = new Date()
): WorldProgress {
  const today = getTodayDateKey(now);
  const base = createDefaultWorldProgress(now);
  if (!raw || typeof raw !== 'object') return base;

  const clearedStages: Record<string, boolean> = {};
  if (raw.clearedStages && typeof raw.clearedStages === 'object') {
    for (const [k, v] of Object.entries(raw.clearedStages)) {
      if (v) clearedStages[k] = true;
    }
  }

  const conqueredIslands: Partial<Record<WorldIslandId, boolean>> = {};
  if (raw.conqueredIslands && typeof raw.conqueredIslands === 'object') {
    if (raw.conqueredIslands.sniper_island) conqueredIslands.sniper_island = true;
    if (raw.conqueredIslands.island_2) conqueredIslands.island_2 = true;
    if (raw.conqueredIslands.island_3) conqueredIslands.island_3 = true;
  }

  // Keep sniper reward permanent if stage 5 or island 1 was conquered
  const hasConqueredSniper = Boolean(
    conqueredIslands.sniper_island || clearedStages.sniper_stage_5 || raw.unlockedPieces?.sniper
  );
  if (hasConqueredSniper) {
    conqueredIslands.sniper_island = true;
  }

  const unlockedPieces: { sniper?: boolean; hypnotist?: boolean } = {};
  if (hasConqueredSniper) {
    unlockedPieces.sniper = true;
  }

  const hasConqueredHypnotist = Boolean(
    conqueredIslands.island_2 || clearedStages.hypnotist_stage_5 || raw.unlockedPieces?.hypnotist
  );
  if (hasConqueredHypnotist) {
    conqueredIslands.island_2 = true;
    unlockedPieces.hypnotist = true;
  }

  let highestUnlocked = 1;
  for (let i = 1; i <= 5; i++) {
    if (clearedStages[`sniper_stage_${i}`]) {
      highestUnlocked = Math.min(5, i + 1);
    }
  }
  const rawUnlocked =
    typeof raw.sniperIslandUnlockedStage === 'number' && Number.isFinite(raw.sniperIslandUnlockedStage)
      ? Math.max(1, Math.min(5, Math.floor(raw.sniperIslandUnlockedStage)))
      : 1;
  const sniperIslandUnlockedStage = Math.max(rawUnlocked, highestUnlocked);

  let highestHypnotistUnlocked = 1;
  for (let i = 1; i <= 5; i++) {
    if (clearedStages[`hypnotist_stage_${i}`]) {
      highestHypnotistUnlocked = Math.min(5, i + 1);
    }
  }
  const rawHypnotistUnlocked =
    typeof raw.hypnotistIslandUnlockedStage === 'number' &&
    Number.isFinite(raw.hypnotistIslandUnlockedStage)
      ? Math.max(1, Math.min(5, Math.floor(raw.hypnotistIslandUnlockedStage)))
      : 1;
  const hypnotistIslandUnlockedStage = Math.max(rawHypnotistUnlocked, highestHypnotistUnlocked);

  const isSameDay = raw.lastResetDate === today;
  const rawAttempts =
    typeof raw.attemptsLeft === 'number' && Number.isFinite(raw.attemptsLeft)
      ? Math.floor(raw.attemptsLeft)
      : WORLD_DAILY_ATTEMPTS;
  // Strictly cap at WORLD_DAILY_ATTEMPTS (10) — never exceed 10, reset to exact 10 on new day
  const attemptsLeft = isSameDay
    ? Math.max(0, Math.min(WORLD_DAILY_ATTEMPTS, rawAttempts))
    : WORLD_DAILY_ATTEMPTS;

  const validSpecialIds = new Set<string>(SPECIAL_WORLD_PIECES.map((p) => p.id));
  let equippedSpecialPieces: SpecialWorldPieceId[] | undefined;
  if (Array.isArray(raw.equippedSpecialPieces)) {
    const deduped: SpecialWorldPieceId[] = [];
    for (const id of raw.equippedSpecialPieces) {
      if (
        typeof id === 'string' &&
        validSpecialIds.has(id) &&
        !deduped.includes(id as SpecialWorldPieceId)
      ) {
        deduped.push(id as SpecialWorldPieceId);
        if (deduped.length >= MAX_EQUIPPED_SPECIAL_PIECES) break;
      }
    }
    equippedSpecialPieces = deduped;
  }

  let unequippedSpecialPieces: SpecialWorldPieceId[] | undefined;
  if (Array.isArray(raw.unequippedSpecialPieces)) {
    const dedupedUnequipped: SpecialWorldPieceId[] = [];
    for (const id of raw.unequippedSpecialPieces) {
      if (
        typeof id === 'string' &&
        validSpecialIds.has(id) &&
        !dedupedUnequipped.includes(id as SpecialWorldPieceId) &&
        !(equippedSpecialPieces && equippedSpecialPieces.includes(id as SpecialWorldPieceId))
      ) {
        dedupedUnequipped.push(id as SpecialWorldPieceId);
      }
    }
    unequippedSpecialPieces = dedupedUnequipped;
  }

  return {
    attemptsLeft,
    lastResetDate: today,
    sniperIslandUnlockedStage,
    hypnotistIslandUnlockedStage,
    clearedStages,
    conqueredIslands,
    unlockedPieces,
    ...(equippedSpecialPieces !== undefined ? { equippedSpecialPieces } : {}),
    ...(unequippedSpecialPieces !== undefined ? { unequippedSpecialPieces } : {}),
  };
}

export function getEffectiveEquippedSpecialPieces(
  progress: WorldProgress,
  isAdmin: boolean
): SpecialWorldPieceId[] {
  const isOwned = (id: SpecialWorldPieceId) =>
    isAdmin || Boolean(progress.unlockedPieces[id]);
  const unequippedSet = new Set<SpecialWorldPieceId>(
    Array.isArray(progress.unequippedSpecialPieces) ? progress.unequippedSpecialPieces : []
  );

  if (Array.isArray(progress.equippedSpecialPieces)) {
    const result = progress.equippedSpecialPieces
      .filter((id) => isOwned(id))
      .slice(0, MAX_EQUIPPED_SPECIAL_PIECES);

    // Admins automatically receive & auto-equip any newly added special pieces
    // when a slot is free and they have not explicitly unequipped that piece.
    if (isAdmin && result.length < MAX_EQUIPPED_SPECIAL_PIECES) {
      for (const spec of SPECIAL_WORLD_PIECES) {
        if (result.length >= MAX_EQUIPPED_SPECIAL_PIECES) break;
        if (!result.includes(spec.id) && !unequippedSet.has(spec.id)) {
          result.push(spec.id);
        }
      }
    }
    return result;
  }

  // Default loadout before the user manually edits "Trang bị":
  // admins and owners start with all owned special pieces equipped (up to 3).
  const defaults: SpecialWorldPieceId[] = [];
  for (const spec of SPECIAL_WORLD_PIECES) {
    if (defaults.length >= MAX_EQUIPPED_SPECIAL_PIECES) break;
    if (isOwned(spec.id) && !unequippedSet.has(spec.id)) {
      defaults.push(spec.id);
    }
  }
  return defaults;
}

export function canUseSpecialWorldPiece(
  progress: WorldProgress,
  pieceId: SpecialWorldPieceId,
  isAdmin: boolean
): boolean {
  return getEffectiveEquippedSpecialPieces(progress, isAdmin).includes(pieceId);
}

export function toggleEquipSpecialPiece(
  progress: WorldProgress,
  pieceId: SpecialWorldPieceId,
  isAdmin: boolean,
  now: Date = new Date()
): { progress: WorldProgress; action: 'equipped' | 'unequipped' | 'locked' | 'full' } {
  const norm = normalizeWorldProgress(progress, now);
  const owned = isAdmin || Boolean(norm.unlockedPieces[pieceId]);
  if (!owned) {
    return { progress: norm, action: 'locked' };
  }
  const current = getEffectiveEquippedSpecialPieces(norm, isAdmin);
  const prevUnequipped = Array.isArray(norm.unequippedSpecialPieces)
    ? norm.unequippedSpecialPieces
    : [];
  if (current.includes(pieceId)) {
    const nextUnequipped = prevUnequipped.includes(pieceId)
      ? prevUnequipped
      : [...prevUnequipped, pieceId];
    return {
      progress: {
        ...norm,
        equippedSpecialPieces: current.filter((id) => id !== pieceId),
        unequippedSpecialPieces: nextUnequipped,
      },
      action: 'unequipped',
    };
  }
  if (current.length >= MAX_EQUIPPED_SPECIAL_PIECES) {
    return { progress: norm, action: 'full' };
  }
  return {
    progress: {
      ...norm,
      equippedSpecialPieces: [...current, pieceId],
      unequippedSpecialPieces: prevUnequipped.filter((id) => id !== pieceId),
    },
    action: 'equipped',
  };
}

export function consumeWorldAttempt(
  progress: WorldProgress,
  now: Date = new Date()
): { progress: WorldProgress; allowed: boolean } {
  const norm = normalizeWorldProgress(progress, now);
  if (norm.attemptsLeft <= 0) {
    return { progress: norm, allowed: false };
  }
  return {
    progress: {
      ...norm,
      attemptsLeft: Math.max(0, norm.attemptsLeft - 1),
    },
    allowed: true,
  };
}

export function markWorldStageCleared(
  progress: WorldProgress,
  stageId: WorldStageId,
  now: Date = new Date()
): { progress: WorldProgress; newlyUnlockedSniper: boolean; newlyUnlockedHypnotist: boolean } {
  const norm = normalizeWorldProgress(progress, now);
  const stage = getWorldStageById(stageId);
  if (!stage) return { progress: norm, newlyUnlockedSniper: false, newlyUnlockedHypnotist: false };

  const wasSniperUnlocked = Boolean(norm.unlockedPieces.sniper);
  const wasHypnotistUnlocked = Boolean(norm.unlockedPieces.hypnotist);
  const clearedStages: Record<string, boolean> = {
    ...norm.clearedStages,
    [stageId]: true,
  };

  let nextUnlockedStage = norm.sniperIslandUnlockedStage;
  let nextHypnotistUnlockedStage = norm.hypnotistIslandUnlockedStage ?? 1;
  const conqueredIslands = { ...norm.conqueredIslands };
  const unlockedPieces = { ...norm.unlockedPieces };

  if (stage.islandId === 'sniper_island') {
    nextUnlockedStage = Math.max(
      nextUnlockedStage,
      Math.min(5, stage.stageNumber + 1)
    );
    if (stage.stageNumber === 5) {
      conqueredIslands.sniper_island = true;
      unlockedPieces.sniper = true;
    }
  } else if (stage.islandId === 'island_2') {
    nextHypnotistUnlockedStage = Math.max(
      nextHypnotistUnlockedStage,
      Math.min(5, stage.stageNumber + 1)
    );
    if (stage.stageNumber === 5) {
      conqueredIslands.island_2 = true;
      unlockedPieces.hypnotist = true;
    }
  }

  return {
    progress: {
      ...norm,
      clearedStages,
      sniperIslandUnlockedStage: nextUnlockedStage,
      hypnotistIslandUnlockedStage: nextHypnotistUnlockedStage,
      conqueredIslands,
      unlockedPieces,
    },
    newlyUnlockedSniper: !wasSniperUnlocked && Boolean(unlockedPieces.sniper),
    newlyUnlockedHypnotist: !wasHypnotistUnlocked && Boolean(unlockedPieces.hypnotist),
  };
}

export function isWorldIslandUnlocked(
  progress: WorldProgress,
  islandId: WorldIslandId,
  isAdmin = false
): boolean {
  if (isAdmin) {
    const island = WORLD_ISLANDS.find((i) => i.id === islandId);
    return Boolean(island && !island.comingSoon);
  }
  if (islandId === 'sniper_island') return true;
  if (islandId === 'island_2') return Boolean(progress.conqueredIslands.sniper_island);
  if (islandId === 'island_3') return Boolean(progress.conqueredIslands.island_2);
  return false;
}

export function isWorldStageUnlocked(
  progress: WorldProgress,
  stage: WorldStageConfig,
  isAdmin = false
): boolean {
  if (isAdmin) {
    return isWorldIslandUnlocked(progress, stage.islandId, true);
  }
  if (!isWorldIslandUnlocked(progress, stage.islandId, false)) return false;
  if (stage.islandId === 'sniper_island') {
    return stage.stageNumber <= progress.sniperIslandUnlockedStage;
  }
  if (stage.islandId === 'island_2') {
    return stage.stageNumber <= (progress.hypnotistIslandUnlockedStage ?? 1);
  }
  return false;
}

export function getWorldStorageKey(uid: string | null | undefined): string {
  return `chess-legacy-world-${uid || 'guest'}`;
}

export function loadLocalWorldProgress(uid: string | null | undefined, now: Date = new Date()): WorldProgress {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultWorldProgress(now);
    }
    const raw = window.localStorage.getItem(getWorldStorageKey(uid));
    if (!raw) return createDefaultWorldProgress(now);
    const parsed = JSON.parse(raw) as Partial<WorldProgress>;
    return normalizeWorldProgress(parsed, now);
  } catch {
    return createDefaultWorldProgress(now);
  }
}

export function saveLocalWorldProgress(
  uid: string | null | undefined,
  progress: WorldProgress
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(getWorldStorageKey(uid), JSON.stringify(progress));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadWorldProgressFromRtdb(
  uid: string,
  now: Date = new Date()
): Promise<WorldProgress> {
  const local = loadLocalWorldProgress(uid, now);
  try {
    const snap = await get(ref(rtdb, `users/${uid}/worldProgress`));
    if (!snap.exists()) return local;
    const remote = snap.val() as Partial<WorldProgress>;
    const normRemote = normalizeWorldProgress(remote, now);
    const mergedCleared = { ...local.clearedStages, ...normRemote.clearedStages };
    const mergedConquered = {
      ...local.conqueredIslands,
      ...normRemote.conqueredIslands,
    };
    const mergedUnlockedPieces = {
      ...(local.unlockedPieces.sniper || normRemote.unlockedPieces.sniper ? { sniper: true } : {}),
      ...(local.unlockedPieces.hypnotist || normRemote.unlockedPieces.hypnotist
        ? { hypnotist: true }
        : {}),
    };
    // If both are from today, take the lower attemptsLeft (prevents exploit by clearing cache)
    const today = getTodayDateKey(now);
    const remoteSameDay = remote.lastResetDate === today;
    const localSameDay = local.lastResetDate === today;
    let attemptsLeft = WORLD_DAILY_ATTEMPTS;
    if (remoteSameDay && localSameDay) {
      attemptsLeft = Math.min(normRemote.attemptsLeft, local.attemptsLeft);
    } else if (remoteSameDay) {
      attemptsLeft = normRemote.attemptsLeft;
    } else if (localSameDay) {
      attemptsLeft = local.attemptsLeft;
    }

    const mergedEquipped =
      Array.isArray(local.equippedSpecialPieces)
        ? local.equippedSpecialPieces
        : Array.isArray(normRemote.equippedSpecialPieces)
          ? normRemote.equippedSpecialPieces
          : undefined;

    const mergedUnequipped =
      Array.isArray(local.unequippedSpecialPieces)
        ? local.unequippedSpecialPieces
        : Array.isArray(normRemote.unequippedSpecialPieces)
          ? normRemote.unequippedSpecialPieces
          : undefined;

    return normalizeWorldProgress(
      {
        attemptsLeft,
        lastResetDate: today,
        sniperIslandUnlockedStage: Math.max(
          local.sniperIslandUnlockedStage,
          normRemote.sniperIslandUnlockedStage
        ),
        hypnotistIslandUnlockedStage: Math.max(
          local.hypnotistIslandUnlockedStage ?? 1,
          normRemote.hypnotistIslandUnlockedStage ?? 1
        ),
        clearedStages: mergedCleared,
        conqueredIslands: mergedConquered,
        unlockedPieces: mergedUnlockedPieces,
        ...(mergedEquipped !== undefined ? { equippedSpecialPieces: mergedEquipped } : {}),
        ...(mergedUnequipped !== undefined ? { unequippedSpecialPieces: mergedUnequipped } : {}),
      },
      now
    );
  } catch {
    return local;
  }
}

export function saveWorldProgressToRtdb(uid: string, progress: WorldProgress): void {
  set(ref(rtdb, `users/${uid}/worldProgress`), progress).catch(() => {});
}
