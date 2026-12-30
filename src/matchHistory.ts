import type { BoardPiecesMap, PieceColor } from './boardConfig';
import type { BotDifficultyId } from './botEngine';

export type MatchMode = 'sandbox' | 'bot' | 'online';
export type MatchResult = 'win' | 'loss' | 'draw' | 'abandoned';

export interface ReplayFrame {
  board: BoardPiecesMap;
  label: string;
  actor: 'white' | 'black' | 'system';
  elapsedSec: number;
}

export interface MatchRecord {
  id: string;
  mode: MatchMode;
  playerColor?: PieceColor;
  botDifficulty?: BotDifficultyId;
  botElo?: number;
  result: MatchResult;
  startedAt: number;
  endedAt: number;
  totalSolved: number;
  whiteSummons: number;
  blackSummons: number;
  moveCount: number;
  endReason: string;
  frames: ReplayFrame[];
}

const HISTORY_STORAGE_KEY = 'ban-co-vua-match-history-v1';
const MAX_HISTORY_RECORDS = 30;
const MAX_FRAMES_PER_MATCH = 160;

export function cloneBoard(board: BoardPiecesMap): BoardPiecesMap {
  const copy: BoardPiecesMap = {};
  for (const [k, v] of Object.entries(board)) {
    copy[k] = { type: v.type, color: v.color };
  }
  return copy;
}

export function loadMatchHistory(): MatchRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is MatchRecord =>
        Boolean(r && typeof r === 'object' && typeof (r as MatchRecord).id === 'string' && Array.isArray((r as MatchRecord).frames))
    );
  } catch {
    return [];
  }
}

export function saveMatchRecord(record: MatchRecord): MatchRecord[] {
  const existing = loadMatchHistory();
  const trimmedFrames =
    record.frames.length > MAX_FRAMES_PER_MATCH
      ? [record.frames[0], ...record.frames.slice(-(MAX_FRAMES_PER_MATCH - 1))]
      : record.frames;
  const safeRecord: MatchRecord = { ...record, frames: trimmedFrames };
  const next = [safeRecord, ...existing.filter((r) => r.id !== record.id)].slice(
    0,
    MAX_HISTORY_RECORDS
  );
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Fallback: trim frames further if storage quota is tight
    const compact = next.map((r, i) => (i > 4 ? { ...r, frames: r.frames.slice(-40) } : r));
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
  return next;
}

export function deleteMatchRecord(id: string): MatchRecord[] {
  const next = loadMatchHistory().filter((r) => r.id !== id);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearMatchHistory(): void {
  try {
    window.localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function formatMatchResult(result: MatchResult): { label: string; className: string } {
  switch (result) {
    case 'win':
      return { label: 'Thắng', className: 'text-[#8fd19e]' };
    case 'loss':
      return { label: 'Thua', className: 'text-[#f08b7d]' };
    case 'draw':
      return { label: 'Hòa', className: 'text-[#d4a853]' };
    case 'abandoned':
      return { label: 'Thoát giữa chừng', className: 'text-[#a8a096]' };
  }
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}p ${String(secs).padStart(2, '0')}s`;
}
