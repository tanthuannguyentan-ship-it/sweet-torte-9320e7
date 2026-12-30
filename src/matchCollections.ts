import { formatMatchResult, type MatchRecord } from './matchHistory';

export interface BrilliantMatchEntry {
  record: MatchRecord;
  brilliantCount: number;
  brilliantMoves: string[];
  recordedAt: number;
}

export interface MemorableMatchEntry {
  record: MatchRecord;
  title: string;
  note: string;
  savedAt: number;
}

const MAX_COLLECTION_ENTRIES = 50;

function brilliantMatchesKey(uid?: string | null): string {
  return `chess-legacy-brilliant-matches-v1-${uid || 'guest'}`;
}

function memorableMatchesKey(uid?: string | null): string {
  return `chess-legacy-memorable-matches-v1-${uid || 'guest'}`;
}

function safeCloneRecord(record: MatchRecord): MatchRecord {
  const frames = Array.isArray(record.frames)
    ? record.frames.map((f) => ({
        ...f,
        board: { ...f.board },
      }))
    : [];
  return { ...record, frames };
}

function isValidRecord(val: unknown): val is MatchRecord {
  if (!val || typeof val !== 'object') return false;
  const r = val as Partial<MatchRecord>;
  return typeof r.id === 'string' && Array.isArray(r.frames);
}

export function getDefaultMemorableTitle(record: MatchRecord): string {
  const res = formatMatchResult(record.result).label;
  if (record.mode === 'bot') {
    return `${res} Bot ${record.botElo ?? ''} Elo`.replace(/\s+/g, ' ').trim();
  }
  if (record.mode === 'online') {
    return `${res} trực tuyến`;
  }
  return 'Ván tự chơi đáng nhớ';
}

export function loadLocalBrilliantMatches(
  uid?: string | null
): BrilliantMatchEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(brilliantMatchesKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BrilliantMatchEntry =>
        Boolean(
          item &&
            typeof item === 'object' &&
            isValidRecord((item as BrilliantMatchEntry).record) &&
            typeof (item as BrilliantMatchEntry).brilliantCount === 'number' &&
            (item as BrilliantMatchEntry).brilliantCount > 0
        )
    );
  } catch {
    return [];
  }
}

export function saveLocalBrilliantMatches(
  list: BrilliantMatchEntry[],
  uid?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      brilliantMatchesKey(uid),
      JSON.stringify(list.slice(0, MAX_COLLECTION_ENTRIES))
    );
  } catch {
    // Fallback: keep compact frame snapshots if quota is tight
    const compact = list.slice(0, 20).map((entry) => ({
      ...entry,
      record: { ...entry.record, frames: entry.record.frames.slice(-60) },
    }));
    try {
      window.localStorage.setItem(
        brilliantMatchesKey(uid),
        JSON.stringify(compact)
      );
    } catch {
      // Ignore storage errors
    }
  }
}

export function upsertBrilliantMatch(
  current: BrilliantMatchEntry[],
  record: MatchRecord,
  brilliantCount: number,
  brilliantMoves: string[],
  uid?: string | null
): { list: BrilliantMatchEntry[]; changed: boolean } {
  const safeCount = Math.max(0, Math.floor(brilliantCount));
  if (safeCount <= 0) return { list: current, changed: false };

  const existingIdx = current.findIndex((e) => e.record.id === record.id);
  const cleanedMoves = Array.from(
    new Set(brilliantMoves.map((m) => m.trim()).filter(Boolean))
  ).slice(0, 12);

  if (existingIdx >= 0) {
    const existing = current[existingIdx];
    const shouldUpdate =
      safeCount > existing.brilliantCount ||
      (cleanedMoves.length > existing.brilliantMoves.length &&
        safeCount >= existing.brilliantCount);
    if (!shouldUpdate) return { list: current, changed: false };

    const updatedEntry: BrilliantMatchEntry = {
      record: safeCloneRecord(record),
      brilliantCount: Math.max(existing.brilliantCount, safeCount),
      brilliantMoves:
        cleanedMoves.length >= existing.brilliantMoves.length
          ? cleanedMoves
          : existing.brilliantMoves,
      recordedAt: existing.recordedAt,
    };
    const next = [
      updatedEntry,
      ...current.filter((_, idx) => idx !== existingIdx),
    ].slice(0, MAX_COLLECTION_ENTRIES);
    saveLocalBrilliantMatches(next, uid);
    return { list: next, changed: true };
  }

  const nextEntry: BrilliantMatchEntry = {
    record: safeCloneRecord(record),
    brilliantCount: safeCount,
    brilliantMoves: cleanedMoves,
    recordedAt: Date.now(),
  };
  const next = [nextEntry, ...current].slice(0, MAX_COLLECTION_ENTRIES);
  saveLocalBrilliantMatches(next, uid);
  return { list: next, changed: true };
}

export function deleteBrilliantMatch(
  current: BrilliantMatchEntry[],
  matchId: string,
  uid?: string | null
): BrilliantMatchEntry[] {
  const next = current.filter((e) => e.record.id !== matchId);
  saveLocalBrilliantMatches(next, uid);
  return next;
}

export function loadLocalMemorableMatches(
  uid?: string | null
): MemorableMatchEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(memorableMatchesKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MemorableMatchEntry =>
        Boolean(
          item &&
            typeof item === 'object' &&
            isValidRecord((item as MemorableMatchEntry).record) &&
            typeof (item as MemorableMatchEntry).title === 'string'
        )
    );
  } catch {
    return [];
  }
}

export function saveLocalMemorableMatches(
  list: MemorableMatchEntry[],
  uid?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      memorableMatchesKey(uid),
      JSON.stringify(list.slice(0, MAX_COLLECTION_ENTRIES))
    );
  } catch {
    const compact = list.slice(0, 20).map((entry) => ({
      ...entry,
      record: { ...entry.record, frames: entry.record.frames.slice(-60) },
    }));
    try {
      window.localStorage.setItem(
        memorableMatchesKey(uid),
        JSON.stringify(compact)
      );
    } catch {
      // Ignore storage errors
    }
  }
}

export function upsertMemorableMatch(
  current: MemorableMatchEntry[],
  record: MatchRecord,
  title: string,
  note: string,
  uid?: string | null
): MemorableMatchEntry[] {
  const safeTitle = title.trim() || getDefaultMemorableTitle(record);
  const safeNote = note.trim();
  const existing = current.find((e) => e.record.id === record.id);
  const entry: MemorableMatchEntry = {
    record: safeCloneRecord(record),
    title: safeTitle,
    note: safeNote,
    savedAt: existing?.savedAt ?? Date.now(),
  };
  const next = [entry, ...current.filter((e) => e.record.id !== record.id)].slice(
    0,
    MAX_COLLECTION_ENTRIES
  );
  saveLocalMemorableMatches(next, uid);
  return next;
}

export function updateMemorableMatchMeta(
  current: MemorableMatchEntry[],
  matchId: string,
  title: string,
  note: string,
  uid?: string | null
): MemorableMatchEntry[] {
  const next = current.map((e) => {
    if (e.record.id !== matchId) return e;
    return {
      ...e,
      title: title.trim() || getDefaultMemorableTitle(e.record),
      note: note.trim(),
    };
  });
  saveLocalMemorableMatches(next, uid);
  return next;
}

export function deleteMemorableMatch(
  current: MemorableMatchEntry[],
  matchId: string,
  uid?: string | null
): MemorableMatchEntry[] {
  const next = current.filter((e) => e.record.id !== matchId);
  saveLocalMemorableMatches(next, uid);
  return next;
}
