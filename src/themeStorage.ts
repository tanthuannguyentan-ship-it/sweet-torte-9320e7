import { auth } from './firebase';
import {
  BRILLIANT_DARK_FRAME_THRESHOLD,
  BRILLIANT_MASTER_FRAME_THRESHOLD,
  countTotalBrilliantMoves,
  loadLocalAchievements,
  loadLocalBrilliantMoves,
  loadLocalGeniusDarkExpanded,
  type AchievementProgressMap,
} from './achievements';
import {
  type BoardThemeId,
  type CoordinateMode,
  type PieceSetId,
} from './boardConfig';
import { isAdminAccount } from './friendsService';

export const SWATCH_CLASSES: Record<BoardThemeId, { light: string; dark: string }> = {
  walnut: { light: 'swatch-walnut-light', dark: 'swatch-walnut-dark' },
  tournament: { light: 'swatch-tournament-light', dark: 'swatch-tournament-dark' },
  marble: { light: 'swatch-marble-light', dark: 'swatch-marble-dark' },
  monochrome: { light: 'swatch-monochrome-light', dark: 'swatch-monochrome-dark' },
  genius: { light: 'swatch-genius-light', dark: 'swatch-genius-dark' },
  genius_dark: { light: 'swatch-genius-dark-light', dark: 'swatch-genius-dark-dark' },
  genius_master: { light: 'swatch-genius-master-light', dark: 'swatch-genius-master-dark' },
};

export const COORD_OPTIONS: { id: CoordinateMode; label: string }[] = [
  { id: 'outer', label: 'Viền ngoài' },
  { id: 'inner', label: 'Trong ô' },
  { id: 'none', label: 'Ẩn' },
];

export function getSafeCurrentUid(): string | null {
  try {
    return auth?.currentUser?.uid || null;
  } catch {
    return null;
  }
}

export function isValidBoardThemeId(val: string | null): val is BoardThemeId {
  return (
    val === 'walnut' ||
    val === 'tournament' ||
    val === 'marble' ||
    val === 'monochrome' ||
    val === 'genius' ||
    val === 'genius_dark' ||
    val === 'genius_master'
  );
}

export function isBoardThemeAllowed(
  candidate: BoardThemeId,
  isAdminUser: boolean,
  localAch: AchievementProgressMap,
  totalBrilliant: number,
  darkExpanded: boolean
): boolean {
  if (
    candidate === 'walnut' ||
    candidate === 'tournament' ||
    candidate === 'marble' ||
    candidate === 'monochrome'
  ) {
    return true;
  }
  if (isAdminUser) return true;
  const unlocked = Boolean(localAch.first_brilliant) || totalBrilliant >= 1;
  if (candidate === 'genius') return unlocked;
  if (candidate === 'genius_dark') {
    return unlocked && totalBrilliant >= BRILLIANT_DARK_FRAME_THRESHOLD && darkExpanded;
  }
  if (candidate === 'genius_master') {
    return unlocked && totalBrilliant >= BRILLIANT_MASTER_FRAME_THRESHOLD;
  }
  return false;
}

export function loadInitialBoardTheme(): BoardThemeId {
  try {
    const saved = window.localStorage.getItem('chess-legacy-board-theme');
    if (!isValidBoardThemeId(saved)) return 'walnut';
    const uid = getSafeCurrentUid();
    const adminUser = isAdminAccount({ uid, email: auth?.currentUser?.email || null });
    const localAch = loadLocalAchievements(uid);
    const totalBrilliant = countTotalBrilliantMoves(loadLocalBrilliantMoves(uid));
    const darkExpanded = loadLocalGeniusDarkExpanded(uid);
    if (isBoardThemeAllowed(saved, adminUser, localAch, totalBrilliant, darkExpanded)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'walnut';
}

export function saveBoardThemeToStorage(nextId: BoardThemeId): void {
  try {
    window.localStorage.setItem('chess-legacy-board-theme', nextId);
  } catch {
    // ignore storage errors
  }
}

export function loadInitialPieceSet(): PieceSetId {
  try {
    const saved = window.localStorage.getItem('chess-legacy-piece-set');
    if (saved === 'classic' || saved === 'chesscom' || saved === 'tournament') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'classic';
}

export function savePieceSetToStorage(pieceSetId: PieceSetId): void {
  try {
    window.localStorage.setItem('chess-legacy-piece-set', pieceSetId);
  } catch {
    // ignore storage errors
  }
}
