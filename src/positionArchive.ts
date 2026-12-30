import { INITIAL_PIECES, type BoardPiecesMap } from './boardConfig';
import type { MatchRecord, MatchResult, ReplayFrame } from './matchHistory';

export type ArchivedGameSource = 'player' | 'boss_lab';

export interface ArchivedGameRecord {
  id: string;
  source: ArchivedGameSource;
  mode?: string;
  result?: MatchResult;
  winner?: 'white' | 'black' | 'draw';
  reason?: string;
  moveCount: number;
  createdAt: number;
  label: string;
  positionCount: number;
  /** Unique non-starting position hashes contained in this game. */
  positionHashes: string[];
  /** Full frame history kept for player games (and compactly optional for Boss Lab runs to conserve disk). */
  frames?: ReplayFrame[];
}

export interface PositionSampleRef {
  gameId: string;
  source: ArchivedGameSource;
  frameIndex: number;
  label: string;
  gameLabel: string;
  outcome?: string;
}

export interface ArchivedPositionEntry {
  hash: string;
  totalOccurrences: number;
  lastSeenAt: number;
  gameIds: string[];
  samples: PositionSampleRef[];
}

export interface PositionArchiveStats {
  totalGames: number;
  playerGames: number;
  bossLabGames: number;
  uniquePositions: number;
  totalPositionsIndexed: number;
  updatedAt: number;
}

export interface MatchedPositionDetail {
  hash: string;
  winFrameIndex: number;
  winMoveLabel: string;
  previousOccurrences: number;
  matchedGames: Array<{
    gameId: string;
    source: ArchivedGameSource;
    gameLabel: string;
    frameIndex: number;
    moveLabel: string;
    outcome?: string;
  }>;
}

export interface PositionCrossCheckReport {
  checkedMatchId: string;
  checkedPositions: number;
  matchedPositions: number;
  matchedGameCount: number;
  archiveTotalGames: number;
  archivePlayerGames: number;
  archiveBossLabGames: number;
  archiveUniquePositions: number;
  matches: MatchedPositionDetail[];
}

const DB_NAME = 'co-vua-position-archive-v1';
const DB_VERSION = 1;
const STORE_GAMES = 'games';
const STORE_POSITIONS = 'positions';
const STATS_STORAGE_KEY = 'co-vua-position-archive-stats-v1';

const MAX_GAME_IDS_PER_POSITION = 50;
const MAX_SAMPLES_PER_POSITION = 16;
const MAX_BOSS_LAB_FRAMES_STORED = 0; // Keep full frames for player games; store all hashes + summaries for Boss Lab so 10,000+ games fit effortlessly.

/**
 * Deterministic 64-bit FNV-1a pair hash for a board position (independent of move insertion order).
 */
export function computeBoardPositionHash(board: BoardPiecesMap): string {
  const squares = Object.keys(board).sort();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < squares.length; i++) {
    const sq = squares[i];
    const p = board[sq];
    if (!p) continue;
    const token = `${sq}:${p.color}:${p.type};`;
    for (let j = 0; j < token.length; j++) {
      const code = token.charCodeAt(j);
      h1 ^= code;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= code + ((i + 1) * 31);
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export const STARTING_POSITION_HASH = computeBoardPositionHash(INITIAL_PIECES);

function emptyStats(): PositionArchiveStats {
  return {
    totalGames: 0,
    playerGames: 0,
    bossLabGames: 0,
    uniquePositions: 0,
    totalPositionsIndexed: 0,
    updatedAt: Date.now(),
  };
}

function readCachedStats(): PositionArchiveStats {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return emptyStats();
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return emptyStats();
    const parsed = JSON.parse(raw) as Partial<PositionArchiveStats>;
    return {
      totalGames: Number(parsed.totalGames) || 0,
      playerGames: Number(parsed.playerGames) || 0,
      bossLabGames: Number(parsed.bossLabGames) || 0,
      uniquePositions: Number(parsed.uniquePositions) || 0,
      totalPositionsIndexed: Number(parsed.totalPositionsIndexed) || 0,
      updatedAt: Number(parsed.updatedAt) || Date.now(),
    };
  } catch {
    return emptyStats();
  }
}

function writeCachedStats(stats: PositionArchiveStats): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}

export function getCachedArchiveStats(): PositionArchiveStats {
  return readCachedStats();
}

// In-memory fallback for SSR / Node tests / browsers without IndexedDB
const memoryGames = new Map<string, ArchivedGameRecord>();
const memoryPositions = new Map<string, ArchivedPositionEntry>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openArchiveDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_GAMES)) {
          db.createObjectStore(STORE_GAMES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_POSITIONS)) {
          db.createObjectStore(STORE_POSITIONS, { keyPath: 'hash' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function formatOutcome(record: {
  source: ArchivedGameSource;
  result?: MatchResult;
  winner?: 'white' | 'black' | 'draw';
}): string | undefined {
  if (record.source === 'boss_lab') {
    if (record.winner === 'white') return 'Trắng thắng';
    if (record.winner === 'black') return 'Đen thắng';
    if (record.winner === 'draw') return 'Hòa';
    return undefined;
  }
  switch (record.result) {
    case 'win':
      return 'Thắng';
    case 'loss':
      return 'Thua';
    case 'draw':
      return 'Hòa';
    case 'abandoned':
      return 'Thoát sớm';
    default:
      return undefined;
  }
}

export interface IndexedFramePosition {
  hash: string;
  frameIndex: number;
  label: string;
}

export function extractIndexedPositions(frames: ReplayFrame[]): IndexedFramePosition[] {
  const seen = new Set<string>();
  const out: IndexedFramePosition[] = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (!f || !f.board) continue;
    const hash = computeBoardPositionHash(f.board);
    if (hash === STARTING_POSITION_HASH) continue;
    if (seen.has(hash)) continue;
    seen.add(hash);
    out.push({ hash, frameIndex: i, label: f.label || `Thế #${i}` });
  }
  return out;
}

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function computeStatsFromMemory(): PositionArchiveStats {
  let playerGames = 0;
  let bossLabGames = 0;
  let totalPositionsIndexed = 0;
  for (const g of memoryGames.values()) {
    if (g.source === 'player') playerGames++;
    else bossLabGames++;
    totalPositionsIndexed += g.positionCount;
  }
  return {
    totalGames: memoryGames.size,
    playerGames,
    bossLabGames,
    uniquePositions: memoryPositions.size,
    totalPositionsIndexed,
    updatedAt: Date.now(),
  };
}

export interface SaveGameToArchiveInput {
  id: string;
  source: ArchivedGameSource;
  mode?: string;
  result?: MatchResult;
  winner?: 'white' | 'black' | 'draw';
  reason?: string;
  moveCount: number;
  createdAt?: number;
  label: string;
  frames: ReplayFrame[];
}

export interface SavePreindexedGameInput {
  id: string;
  source: ArchivedGameSource;
  mode?: string;
  result?: MatchResult;
  winner?: 'white' | 'black' | 'draw';
  reason?: string;
  moveCount: number;
  createdAt?: number;
  label: string;
  positions: IndexedFramePosition[];
  frames?: ReplayFrame[];
}

/**
 * Persists a complete game and indexes every non-starting board position into IndexedDB
 * (with automatic in-memory fallback when IndexedDB is unavailable).
 */
export async function archiveGameWithPositions(
  input: SaveGameToArchiveInput
): Promise<PositionArchiveStats> {
  const positions = extractIndexedPositions(input.frames);
  return archivePreindexedGame({
    id: input.id,
    source: input.source,
    mode: input.mode,
    result: input.result,
    winner: input.winner,
    reason: input.reason,
    moveCount: input.moveCount,
    createdAt: input.createdAt,
    label: input.label,
    positions,
    frames:
      input.source === 'player'
        ? input.frames
        : MAX_BOSS_LAB_FRAMES_STORED > 0
          ? input.frames.slice(0, MAX_BOSS_LAB_FRAMES_STORED)
          : undefined,
  });
}

export async function archivePreindexedGame(
  input: SavePreindexedGameInput
): Promise<PositionArchiveStats> {
  const createdAt = input.createdAt ?? Date.now();
  const positions = input.positions;
  const outcome = formatOutcome(input);
  const gameRecord: ArchivedGameRecord = {
    id: input.id,
    source: input.source,
    mode: input.mode,
    result: input.result,
    winner: input.winner,
    reason: input.reason,
    moveCount: input.moveCount,
    createdAt,
    label: input.label,
    positionCount: positions.length,
    positionHashes: positions.map((p) => p.hash),
    frames: input.frames,
  };

  const db = await openArchiveDb();
  if (!db) {
    // In-memory fallback
    const existed = memoryGames.has(gameRecord.id);
    memoryGames.set(gameRecord.id, gameRecord);
    if (!existed) {
      for (const pos of positions) {
        const prev = memoryPositions.get(pos.hash);
        const sample: PositionSampleRef = {
          gameId: gameRecord.id,
          source: gameRecord.source,
          frameIndex: pos.frameIndex,
          label: pos.label,
          gameLabel: gameRecord.label,
          outcome,
        };
        if (prev) {
          prev.totalOccurrences += 1;
          prev.lastSeenAt = createdAt;
          if (!prev.gameIds.includes(gameRecord.id) && prev.gameIds.length < MAX_GAME_IDS_PER_POSITION) {
            prev.gameIds.push(gameRecord.id);
          }
          if (!prev.samples.some((s) => s.gameId === gameRecord.id) && prev.samples.length < MAX_SAMPLES_PER_POSITION) {
            prev.samples.push(sample);
          }
        } else {
          memoryPositions.set(pos.hash, {
            hash: pos.hash,
            totalOccurrences: 1,
            lastSeenAt: createdAt,
            gameIds: [gameRecord.id],
            samples: [sample],
          });
        }
      }
    }
    const stats = computeStatsFromMemory();
    writeCachedStats(stats);
    return stats;
  }

  try {
    const tx = db.transaction([STORE_GAMES, STORE_POSITIONS], 'readwrite');
    const gamesStore = tx.objectStore(STORE_GAMES);
    const posStore = tx.objectStore(STORE_POSITIONS);

    const existing = await idbReq<ArchivedGameRecord | undefined>(gamesStore.get(gameRecord.id));
    await idbReq(gamesStore.put(gameRecord));

    let newlyAddedUnique = 0;
    let newlyIndexedCount = 0;

    if (!existing) {
      for (const pos of positions) {
        const prev = await idbReq<ArchivedPositionEntry | undefined>(posStore.get(pos.hash));
        const sample: PositionSampleRef = {
          gameId: gameRecord.id,
          source: gameRecord.source,
          frameIndex: pos.frameIndex,
          label: pos.label,
          gameLabel: gameRecord.label,
          outcome,
        };
        if (prev) {
          prev.totalOccurrences += 1;
          prev.lastSeenAt = createdAt;
          if (!prev.gameIds.includes(gameRecord.id) && prev.gameIds.length < MAX_GAME_IDS_PER_POSITION) {
            prev.gameIds.push(gameRecord.id);
          }
          if (!prev.samples.some((s) => s.gameId === gameRecord.id) && prev.samples.length < MAX_SAMPLES_PER_POSITION) {
            prev.samples.push(sample);
          }
          await idbReq(posStore.put(prev));
        } else {
          newlyAddedUnique += 1;
          await idbReq(
            posStore.put({
              hash: pos.hash,
              totalOccurrences: 1,
              lastSeenAt: createdAt,
              gameIds: [gameRecord.id],
              samples: [sample],
            })
          );
        }
        newlyIndexedCount += 1;
      }
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });

    const prevStats = readCachedStats();
    const stats: PositionArchiveStats = existing
      ? { ...prevStats, updatedAt: Date.now() }
      : {
          totalGames: prevStats.totalGames + 1,
          playerGames: prevStats.playerGames + (gameRecord.source === 'player' ? 1 : 0),
          bossLabGames: prevStats.bossLabGames + (gameRecord.source === 'boss_lab' ? 1 : 0),
          uniquePositions: prevStats.uniquePositions + newlyAddedUnique,
          totalPositionsIndexed: prevStats.totalPositionsIndexed + newlyIndexedCount,
          updatedAt: Date.now(),
        };
    writeCachedStats(stats);
    return stats;
  } catch {
    return readCachedStats();
  }
}

export async function archiveMatchRecord(record: MatchRecord): Promise<PositionArchiveStats> {
  const label =
    record.mode === 'online'
      ? 'Đấu Online'
      : record.mode === 'bot'
        ? `Đấu Bot (${record.botElo ?? '?' } Elo)`
        : 'Tự luyện';
  return archiveGameWithPositions({
    id: record.id,
    source: 'player',
    mode: record.mode,
    result: record.result,
    moveCount: record.moveCount,
    createdAt: record.endedAt || record.startedAt || Date.now(),
    label,
    frames: record.frames,
  });
}

export async function getArchiveStats(): Promise<PositionArchiveStats> {
  const db = await openArchiveDb();
  if (!db) {
    const stats = computeStatsFromMemory();
    writeCachedStats(stats);
    return stats;
  }

  try {
    const tx = db.transaction([STORE_GAMES, STORE_POSITIONS], 'readonly');
    const gamesStore = tx.objectStore(STORE_GAMES);
    const posStore = tx.objectStore(STORE_POSITIONS);
    const allGames = await idbReq<ArchivedGameRecord[]>(gamesStore.getAll());
    const uniquePositions = await idbReq<number>(posStore.count());

    let playerGames = 0;
    let bossLabGames = 0;
    let totalPositionsIndexed = 0;
    for (const g of allGames) {
      if (g.source === 'player') playerGames++;
      else bossLabGames++;
      totalPositionsIndexed += g.positionCount || 0;
    }

    const stats: PositionArchiveStats = {
      totalGames: allGames.length,
      playerGames,
      bossLabGames,
      uniquePositions,
      totalPositionsIndexed,
      updatedAt: Date.now(),
    };
    writeCachedStats(stats);
    return stats;
  } catch {
    return readCachedStats();
  }
}

/**
 * Imports any pre-existing MatchHistory records into the archive (idempotent).
 */
export async function syncLegacyMatchHistoryToArchive(
  records: MatchRecord[]
): Promise<PositionArchiveStats> {
  let latest = readCachedStats();
  for (const r of records) {
    if (!r.frames || r.frames.length <= 1) continue;
    latest = await archiveMatchRecord(r);
  }
  return latest;
}

/**
 * Cross-checks every non-starting board position of a winning match against
 * ALL games stored in the archive (both player games and Boss Thôi Miên Lab games),
 * excluding the winning match itself.
 */
export async function crossCheckWinningGamePositions(
  winningMatchId: string,
  frames: ReplayFrame[],
  legacyHistoryRecords: MatchRecord[] = []
): Promise<PositionCrossCheckReport> {
  if (legacyHistoryRecords.length > 0) {
    await syncLegacyMatchHistoryToArchive(legacyHistoryRecords);
  }

  const positions = extractIndexedPositions(frames);
  const db = await openArchiveDb();
  const stats = await getArchiveStats();

  const matches: MatchedPositionDetail[] = [];
  const matchedGameIdSet = new Set<string>();

  if (!db) {
    for (const pos of positions) {
      const entry = memoryPositions.get(pos.hash);
      if (!entry) continue;
      const otherSamples = entry.samples.filter((s) => s.gameId !== winningMatchId);
      const otherGameIds = entry.gameIds.filter((gid) => gid !== winningMatchId);
      if (otherGameIds.length === 0) continue;
      otherGameIds.forEach((gid) => matchedGameIdSet.add(gid));
      matches.push({
        hash: pos.hash,
        winFrameIndex: pos.frameIndex,
        winMoveLabel: pos.label,
        previousOccurrences: otherGameIds.length,
        matchedGames: otherSamples.slice(0, 6).map((s) => ({
          gameId: s.gameId,
          source: s.source,
          gameLabel: s.gameLabel,
          frameIndex: s.frameIndex,
          moveLabel: s.label,
          outcome: s.outcome,
        })),
      });
    }
  } else {
    try {
      const tx = db.transaction([STORE_POSITIONS], 'readonly');
      const posStore = tx.objectStore(STORE_POSITIONS);
      for (const pos of positions) {
        const entry = await idbReq<ArchivedPositionEntry | undefined>(posStore.get(pos.hash));
        if (!entry) continue;
        const otherSamples = entry.samples.filter((s) => s.gameId !== winningMatchId);
        const otherGameIds = entry.gameIds.filter((gid) => gid !== winningMatchId);
        if (otherGameIds.length === 0) continue;
        otherGameIds.forEach((gid) => matchedGameIdSet.add(gid));
        matches.push({
          hash: pos.hash,
          winFrameIndex: pos.frameIndex,
          winMoveLabel: pos.label,
          previousOccurrences: otherGameIds.length,
          matchedGames: otherSamples.slice(0, 6).map((s) => ({
            gameId: s.gameId,
            source: s.source,
            gameLabel: s.gameLabel,
            frameIndex: s.frameIndex,
            moveLabel: s.label,
            outcome: s.outcome,
          })),
        });
      }
    } catch {
      // Return empty match list gracefully if read fails
    }
  }

  // Sort richest matches first (deepest/most interesting positions first)
  matches.sort((a, b) => {
    if (b.winFrameIndex !== a.winFrameIndex) return b.winFrameIndex - a.winFrameIndex;
    return b.previousOccurrences - a.previousOccurrences;
  });

  return {
    checkedMatchId: winningMatchId,
    checkedPositions: positions.length,
    matchedPositions: matches.length,
    matchedGameCount: matchedGameIdSet.size,
    archiveTotalGames: stats.totalGames,
    archivePlayerGames: stats.playerGames,
    archiveBossLabGames: stats.bossLabGames,
    archiveUniquePositions: stats.uniquePositions,
    matches,
  };
}

export async function clearPositionArchive(): Promise<PositionArchiveStats> {
  memoryGames.clear();
  memoryPositions.clear();
  const db = await openArchiveDb();
  if (db) {
    try {
      const tx = db.transaction([STORE_GAMES, STORE_POSITIONS], 'readwrite');
      tx.objectStore(STORE_GAMES).clear();
      tx.objectStore(STORE_POSITIONS).clear();
      await new Promise<void>((resolve) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore errors
    }
  }
  const empty = emptyStats();
  writeCachedStats(empty);
  return empty;
}
