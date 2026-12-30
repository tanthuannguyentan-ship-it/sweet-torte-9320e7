import type { ReactNode } from 'react';
import {
  Award,
  BookOpen,
  Bookmark,
  ChevronRight,
  Cpu,
  Crosshair,
  Download,
  Eye,
  Globe2,
  Grid,
  HelpCircle,
  History,
  MessageCircle,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ACHIEVEMENTS_LIST,
  countUnlockedAchievements,
  type AchievementProgressMap,
} from '../achievements';
import {
  BOARD_THEMES,
  PIECE_LABELS,
  PIECE_SET_LIST,
  isLightSquare,
  parseSquare,
  type BoardThemeId,
  type ChessPieceData,
  type CoordinateMode,
  type PieceColor,
  type PieceSetId,
} from '../boardConfig';
import type { FriendRequestEntry, PlayerDirectoryEntry } from '../friendsService';
import type { LobbySimState } from '../lobbySimulation';
import type { MatchRecord } from '../matchHistory';
import { COORD_OPTIONS, SWATCH_CLASSES } from '../themeStorage';
import type { BoardArrow } from './BoardArrows';
import { ChessBoard, type ScrollTarget } from './ChessBoard';

const EMPTY_LOBBY_MARKS = new Set<string>();
const EMPTY_LOBBY_ARROWS: BoardArrow[] = [];
const EMPTY_LOBBY_ALLOWED_COLORS: PieceColor[] = [];
const NOOP = () => {};

function formatMatchDate(ts: number): string {
  try {
    return new Date(ts).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getMatchResultMeta(result: 'win' | 'loss' | 'draw' | 'abandoned') {
  switch (result) {
    case 'win':
      return { label: 'Thắng', color: 'text-[#7db580]', accent: 'border-l-[#7db580]' };
    case 'loss':
      return { label: 'Thua', color: 'text-[#d97d7d]', accent: 'border-l-[#d97d7d]' };
    case 'draw':
      return { label: 'Hòa', color: 'text-[#e8c16d]', accent: 'border-l-[#e8c16d]' };
    default:
      return { label: 'Bỏ cuộc', color: 'text-[#9c9489]', accent: 'border-l-white/25' };
  }
}

function getMatchModeLabel(rec: MatchRecord): string {
  if (rec.mode === 'bot') {
    return rec.botElo ? `Bot ${rec.botElo} Elo` : 'Đấu Bot';
  }
  if (rec.mode === 'online') return 'Trực tuyến';
  return 'Tự do';
}

interface LobbyScreenProps {
  mobileMode: boolean;
  themeId: BoardThemeId;
  pieceSetId: PieceSetId;
  coordinateMode: CoordinateMode;
  onChangeCoordinateMode: (mode: CoordinateMode) => void;
  showCenterGuide: boolean;
  onToggleCenterGuide: () => void;
  showLineGuides: boolean;
  onToggleLineGuides: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  lobbySim: LobbySimState;
  lobbyScrollTarget: ScrollTarget;
  currentUser: User | null;
  myRtdbProfile: PlayerDirectoryEntry | null;
  isAdmin: boolean;
  friendsList: PlayerDirectoryEntry[];
  incomingRequests: FriendRequestEntry[];
  achievements: AchievementProgressMap;
  brilliantMatchesCount: number;
  memorableMatchesCount: number;
  mobileLobbyTab: 'friends' | 'customize' | 'info';
  onChangeMobileLobbyTab: (tab: 'friends' | 'customize' | 'info') => void;
  activeCoord: string | null;
  activePiece: ChessPieceData | null;
  kingsMoved: boolean;
  hasAnnotations: boolean;
  markedSquaresCount: number;
  arrowsCount: number;
  whiteKingSq: string;
  blackKingSq: string;
  onResetKings: () => void;
  onClearAnnotations: () => void;
  historyRecords: MatchRecord[];
  onOpenPlayModal: () => void;
  onOpenHelpModal: () => void;
  onOpenSettingsModal: () => void;
  onOpenStudyModal: () => void;
  onOpenAchievementsModal: () => void;
  onOpenBrilliantModal: () => void;
  onOpenMemorableModal: () => void;
  onOpenWorldModal: () => void;
  worldAttemptsLeft: number;
  onOpenEquipModal: () => void;
  onOpenAdminLab?: () => void;
  equippedSpecialCount: number;
  onOpenBoardThemeModal: () => void;
  onOpenAuthModal: () => void;
  onOpenAddFriendModal: (tab: 'search' | 'requests') => void;
  onSelectFriend: (uid: string) => void;
  onOpenHistoryModal: (initialId: string | null, autoAnalyze: boolean) => void;
  onOpenInstallModal: () => void;
}

export function LobbyScreen({
  mobileMode,
  themeId,
  pieceSetId,
  coordinateMode,
  onChangeCoordinateMode,
  showCenterGuide,
  onToggleCenterGuide,
  showLineGuides,
  onToggleLineGuides,
  soundEnabled,
  onToggleSound,
  lobbySim,
  lobbyScrollTarget,
  currentUser,
  myRtdbProfile,
  isAdmin,
  friendsList,
  incomingRequests,
  achievements,
  brilliantMatchesCount,
  memorableMatchesCount,
  mobileLobbyTab,
  onChangeMobileLobbyTab,
  activeCoord,
  activePiece,
  kingsMoved,
  hasAnnotations,
  markedSquaresCount,
  arrowsCount,
  whiteKingSq,
  blackKingSq,
  onResetKings,
  onClearAnnotations,
  historyRecords,
  onOpenPlayModal,
  onOpenHelpModal,
  onOpenSettingsModal,
  onOpenStudyModal,
  onOpenAchievementsModal,
  onOpenBrilliantModal,
  onOpenMemorableModal,
  onOpenWorldModal,
  worldAttemptsLeft,
  onOpenEquipModal,
  onOpenAdminLab,
  equippedSpecialCount,
  onOpenBoardThemeModal,
  onOpenAuthModal,
  onOpenAddFriendModal,
  onSelectFriend,
  onOpenHistoryModal,
  onOpenInstallModal,
}: LobbyScreenProps) {
  const activeInfo = activeCoord ? parseSquare(activeCoord) : null;
  const activeIsLight = activeInfo ? isLightSquare(activeInfo.fileIndex, activeInfo.rank) : null;

  // Shared helper so logged-in emails (or email-prefix default names) are never shown in the lobby
  const getSafeUserLabel = (fallback: string): string => {
    if (!currentUser) return fallback;
    const raw = (myRtdbProfile?.displayName || currentUser.displayName || '').trim();
    const emailLower = (currentUser.email || '').toLowerCase();
    const prefix = emailLower.split('@')[0] || '';
    if (
      !raw ||
      raw.includes('@') ||
      raw.toLowerCase() === emailLower ||
      (prefix.length > 0 && raw.toLowerCase() === prefix)
    ) {
      return fallback;
    }
    return raw;
  };

  return (
    <>
      <header className="w-full border-b app-header-surface">
        <div
          className={`w-full flex items-center justify-between gap-4 ${
            mobileMode ? 'px-3 h-14' : 'px-4 sm:px-6 lg:px-8 h-16'
          }`}
        >
          <h1
            className={`font-display font-semibold tracking-tight app-header-title whitespace-nowrap shrink-0 ${
              mobileMode ? 'text-lg' : 'text-xl sm:text-2xl'
            }`}
          >
            Chess Legacy
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && onOpenAdminLab && (
              <button
                type="button"
                onClick={onOpenAdminLab}
                aria-label="Mở phòng ẩn phân tích QTV"
                className={`inline-flex items-center gap-1.5 font-semibold bg-[#a855f7]/20 hover:bg-[#a855f7]/35 border border-[#c084fc]/45 text-[#e9d5ff] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  mobileMode ? 'px-2 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{mobileMode ? 'Lab' : 'Phòng Lab'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAuthModal}
              className={`inline-flex items-center gap-2 font-medium app-header-btn border rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                mobileMode ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm'
              }`}
            >
              <UserCheck className="w-4 h-4 text-[#7db580] shrink-0" aria-hidden="true" />
              <span className={mobileMode ? 'max-w-[110px] truncate' : 'max-w-[160px] truncate'}>
                {currentUser ? getSafeUserLabel('Hồ sơ') : 'Đăng nhập'}
              </span>
              {isAdmin && (
                <span className="px-1.5 py-0.5 rounded bg-[#1cb3a5]/20 border border-[#2ad4c0]/45 text-[10px] font-semibold text-[#7ae6db] leading-none shrink-0">
                  QTV
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {mobileMode ? (
        <main className="flex-1 w-full max-w-[540px] mx-auto px-3 py-3 pb-8 flex flex-col gap-3">
          {/* Mobile Lobby: Board on the left, Play / Cách chơi / Cài đặt / Bạn on the right */}
          <section aria-label="Khu vực bàn cờ">
            <div className="w-full grid grid-cols-[minmax(0,1fr)_104px] gap-2.5 items-stretch">
              <div className="min-w-0">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] app-hero-label">
                  Mô phỏng
                </div>
                <ChessBoard
                  themeId={themeId}
                  orientation={lobbySim.viewOrientation}
                  coordinateMode={coordinateMode}
                  pieces={lobbySim.board}
                  selectedSquare={null}
                  markedSquares={EMPTY_LOBBY_MARKS}
                  arrows={EMPTY_LOBBY_ARROWS}
                  showCenterGuide={false}
                  showLineGuides={false}
                  soundEnabled={false}
                  allowedMoveColors={EMPTY_LOBBY_ALLOWED_COLORS}
                  lastMove={lobbySim.lastMove}
                  mobileMode={true}
                  compactViewport={true}
                  scrollTarget={lobbyScrollTarget}
                  onSelectSquare={NOOP}
                  onMovePiece={NOOP}
                  onClearAnnotations={NOOP}
                  onToggleMarkSquare={NOOP}
                  onToggleArrow={NOOP}
                  onHoverSquare={NOOP}
                />
              </div>

              <aside
                aria-label="Nút điều khiển nhanh"
                className="flex flex-col gap-2 min-w-0"
              >
                <button
                  type="button"
                  onClick={onOpenPlayModal}
                  className="flex-1 min-h-[54px] inline-flex flex-col items-center justify-center gap-1 px-2 py-2.5 text-sm font-semibold text-[#141210] bg-[#d4a853] hover:bg-[#e0b868] rounded-xl transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                  <span>Play</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenWorldModal}
                  className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl bg-[#112423] hover:bg-[#173230] border border-[#2ad4c0]/45 text-[11px] font-semibold text-[#7ae6db] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAdmin ? 'World ∞' : `World ${worldAttemptsLeft}/10`}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenEquipModal}
                  className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl bg-[#241e15] hover:bg-[#30271b] border border-[#d4a853]/45 text-[11px] font-semibold text-[#e8c16d] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Trang bị {equippedSpecialCount}/3</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenHelpModal}
                  className="inline-flex items-center justify-center gap-1 px-2 py-2.5 rounded-xl bg-[#1c1916] hover:bg-[#25211d] border border-white/[0.1] text-[11px] font-semibold text-[#e6dfd5] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#a8a096] shrink-0" aria-hidden="true" />
                  <span>Cách chơi</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSettingsModal}
                  className="inline-flex items-center justify-center gap-1 px-2 py-2.5 rounded-xl bg-[#1c1916] hover:bg-[#25211d] border border-white/[0.1] text-[11px] font-semibold text-[#e6dfd5] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5 text-[#a8a096] shrink-0" aria-hidden="true" />
                  <span>Cài đặt</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenInstallModal}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-gradient-to-r from-[#d4a853]/25 to-[#f6e05e]/20 hover:from-[#d4a853]/35 hover:to-[#f6e05e]/30 border border-[#d4a853]/55 text-[11px] font-bold text-[#f6e05e] transition-all cursor-pointer whitespace-nowrap shadow-sm active:scale-95"
                  title="Cài đặt ra Desktop như file .EXE hoặc Android như file .APK"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Tải App (.EXE / .APK)</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenStudyModal}
                  className="inline-flex items-center justify-center gap-1 px-2 py-2.5 rounded-xl bg-[#d4a853]/15 hover:bg-[#d4a853]/25 border border-[#d4a853]/40 text-[11px] font-semibold text-[#e8c16d] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Học</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAchievementsModal}
                  className="inline-flex items-center justify-center gap-1 px-2 py-2.5 rounded-xl bg-[#1c1916] hover:bg-[#25211d] border border-[#d4a853]/30 text-[11px] font-semibold text-[#e8c16d] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Thành tựu</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenBrilliantModal}
                  className="inline-flex items-center justify-center gap-1 px-2 py-2.5 rounded-xl bg-[#132120] hover:bg-[#192c2a] border border-[#1cb3a5]/40 text-[11px] font-semibold text-[#6eece0] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Thiên tài{brilliantMatchesCount > 0 ? ` (${brilliantMatchesCount})` : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenMemorableModal}
                  className="inline-flex items-center justify-center gap-1 px-2 py-2.5 rounded-xl bg-[#1c1916] hover:bg-[#25211d] border border-[#d4a853]/35 text-[11px] font-semibold text-[#f3d48b] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Đáng nhớ{memorableMatchesCount > 0 ? ` (${memorableMatchesCount})` : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      onOpenAuthModal();
                      return;
                    }
                    onOpenAddFriendModal(incomingRequests.length > 0 ? 'requests' : 'search');
                  }}
                  aria-label="Thêm bạn bè"
                  className="px-2 py-2 rounded-xl bg-[#1c1916] hover:bg-[#25211d] border border-white/[0.1] text-[#e8c16d] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer tabular-nums whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Bạn{incomingRequests.length > 0 ? ` (${incomingRequests.length})` : ''}</span>
                </button>
              </aside>
            </div>
          </section>

          {/* Compact 3-Tab Mobile Lobby Panel */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#1c1916] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => onChangeMobileLobbyTab('friends')}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mobileLobbyTab === 'friends' ? 'bg-[#d4a853] text-[#141210]' : 'text-[#a8a096] hover:text-[#f3efe9]'
              }`}
            >
              Bạn bè{currentUser ? ` (${friendsList.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => onChangeMobileLobbyTab('customize')}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mobileLobbyTab === 'customize' ? 'bg-[#d4a853] text-[#141210]' : 'text-[#a8a096] hover:text-[#f3efe9]'
              }`}
            >
              Tùy chỉnh
            </button>
            <button
              type="button"
              onClick={() => onChangeMobileLobbyTab('info')}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mobileLobbyTab === 'info' ? 'bg-[#d4a853] text-[#141210]' : 'text-[#a8a096] hover:text-[#f3efe9]'
              }`}
            >
              Thông tin ô
            </button>
          </div>

          <section className="rounded-xl bg-[#1c1916] border border-white/[0.08] p-4">
            {mobileLobbyTab === 'friends' && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 text-xs text-[#a8a096] tabular-nums">
                    <span className="font-semibold text-[#f3efe9]">
                      Bạn bè{currentUser ? ` · ${friendsList.length}` : ''}
                    </span>
                    {currentUser && incomingRequests.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenAddFriendModal('requests')}
                        className="text-[#e8c16d] font-semibold hover:underline cursor-pointer"
                      >
                        · {incomingRequests.length} lời mời mới
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        onOpenAuthModal();
                        return;
                      }
                      onOpenAddFriendModal('search');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#d4a853]/15 hover:bg-[#d4a853]/25 text-xs font-semibold text-[#e8c16d] cursor-pointer"
                  >
                    <UserPlus className="w-3 h-3" aria-hidden="true" />
                    <span>Thêm</span>
                  </button>
                </div>

                {!currentUser ? (
                  <div className="space-y-3 pt-1">
                    <p className="text-xs text-[#a8a096] leading-relaxed">
                      Đăng nhập để tìm kỳ thủ khác, kết bạn, xem hồ sơ Elo và trò chuyện riêng.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAuthModal}
                      className="w-full py-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[#f6f2eb] text-xs font-semibold cursor-pointer"
                    >
                      Đăng nhập tài khoản
                    </button>
                  </div>
                ) : friendsList.length === 0 ? (
                  <div className="py-3 text-center space-y-2.5">
                    <p className="text-xs text-[#8e867c]">Chưa có bạn bè trong danh sách.</p>
                    <button
                      type="button"
                      onClick={() => onOpenAddFriendModal(incomingRequests.length > 0 ? 'requests' : 'search')}
                      className="w-full py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-[#f3efe9] cursor-pointer"
                    >
                      {incomingRequests.length > 0
                        ? `Xem ${incomingRequests.length} lời mời kết bạn`
                        : 'Tìm người chơi để kết bạn'}
                    </button>
                  </div>
                ) : (
                  <div className="max-h-52 overflow-y-auto divide-y divide-white/[0.06]">
                    {friendsList.map((friend) => (
                      <button
                        key={friend.uid}
                        type="button"
                        onClick={() => onSelectFriend(friend.uid)}
                        className="w-full flex items-center justify-between gap-2.5 py-2.5 px-1 hover:bg-white/[0.04] rounded-lg text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[#d4a853]/18 flex items-center justify-center text-xs font-bold text-[#e8c16d] shrink-0">
                            {friend.displayName[0]?.toUpperCase() || 'K'}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#f6f2eb] truncate">
                              {friend.displayName}
                            </div>
                            <div className="text-[11px] font-mono text-[#a8a096] tabular-nums">
                              {friend.elo} Elo
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-[#8e867c] shrink-0">
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mobileLobbyTab === 'customize' && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={onOpenBoardThemeModal}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-9 h-9 rounded-lg overflow-hidden grid grid-cols-2 grid-rows-2 shrink-0 border border-black/35"
                    >
                      <span className={(SWATCH_CLASSES[themeId] ?? SWATCH_CLASSES.walnut).light} />
                      <span className={(SWATCH_CLASSES[themeId] ?? SWATCH_CLASSES.walnut).dark} />
                      <span className={(SWATCH_CLASSES[themeId] ?? SWATCH_CLASSES.walnut).dark} />
                      <span className={(SWATCH_CLASSES[themeId] ?? SWATCH_CLASSES.walnut).light} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#f6f2eb]">Chủ đề bàn cờ</div>
                      <div className="text-[11px] text-[#a8a096] truncate">
                        {(BOARD_THEMES[themeId] ?? BOARD_THEMES.walnut).name} ·{' '}
                        {PIECE_SET_LIST.find((p) => p.id === pieceSetId)?.name ?? 'Cổ Điển'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#a8a096] shrink-0" aria-hidden="true" />
                </button>

                <div>
                  <p className="text-xs font-medium text-[#a8a096] mb-2">Hiển thị tọa độ</p>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-white/[0.04]">
                    {COORD_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeCoordinateMode(opt.id)}
                        className={`py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer ${
                          coordinateMode === opt.id ? 'bg-[#2a2520] text-[#f6f2eb]' : 'text-[#a8a096]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onResetKings}
                    disabled={!kingsMoved}
                    className="py-2 px-3 text-xs font-medium rounded-lg border border-white/[0.08] bg-white/[0.04] text-[#e6dfd5] disabled:opacity-35 cursor-pointer"
                  >
                    Đặt lại vua
                  </button>
                  <button
                    type="button"
                    onClick={onClearAnnotations}
                    disabled={!hasAnnotations}
                    className="py-2 px-3 text-xs font-medium rounded-lg border border-white/[0.08] bg-white/[0.04] text-[#e6dfd5] disabled:opacity-35 cursor-pointer"
                  >
                    Xóa đánh dấu
                  </button>
                </div>
              </div>
            )}

            {mobileLobbyTab === 'info' && (
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="font-mono text-3xl font-semibold text-[#f6f2eb] tabular-nums">
                    {activeCoord ?? '—'}
                  </div>
                  <div className="text-right text-xs text-[#b7afa4] tabular-nums">
                    {activeInfo && activeIsLight !== null ? (
                      <>
                        <div>
                          {activePiece
                            ? `${PIECE_LABELS[activePiece.type]} ${
                                activePiece.color === 'white' ? 'trắng' : 'đen'
                              }`
                            : activeIsLight
                              ? 'Ô sáng'
                              : 'Ô tối'}
                        </div>
                        <div className="text-[#8e867c]">
                          Cột {activeInfo.file} · Hàng {activeInfo.rank}
                        </div>
                      </>
                    ) : (
                      <span>Chạm một ô bất kỳ trên bàn cờ</span>
                    )}
                  </div>
                </div>
                <div className="text-xs text-[#8e867c] tabular-nums">
                  Vua trắng: {whiteKingSq} (1–8) · Vua đen: {blackKingSq} (13–20)
                </div>
              </div>
            )}
          </section>

          {/* Dedicated Match History Section (Mobile) */}
          <section
            aria-label="Lịch sử ván đấu"
            className="mt-2 rounded-2xl bg-[#1c1916] border border-white/[0.08] p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <History className="w-4 h-4 text-[#e8c16d] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-[#f6f2eb] truncate">
                  Lịch sử ván đấu
                </h2>
                <span className="text-xs text-[#9c9489] tabular-nums shrink-0">
                  · {historyRecords.length} ván
                </span>
              </div>
              {historyRecords.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenHistoryModal(null, false)}
                  className="text-xs font-medium text-[#e8c16d] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Mở toàn bộ
                </button>
              )}
            </div>

            {historyRecords.length === 0 ? (
              <p className="text-xs text-[#8e867c] py-3 text-center">
                Chưa có ván đấu nào được lưu. Bấm Play để bắt đầu ván đầu tiên.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {historyRecords.map((rec) => {
                  const meta = getMatchResultMeta(rec.result);
                  return (
                    <article
                      key={rec.id}
                      className={`rounded-xl bg-[#141210] border border-white/[0.07] border-l-[3px] ${meta.accent} p-3 flex flex-col gap-2`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`text-xs font-semibold ${meta.color} shrink-0`}>
                            {meta.label}
                          </span>
                          <span className="text-xs font-medium text-[#f3efe9] truncate">
                            {getMatchModeLabel(rec)}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#8e867c] tabular-nums shrink-0">
                          {formatMatchDate(rec.endedAt || rec.startedAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#9c9489] tabular-nums">
                        <span>
                          {rec.moveCount} nước · Triệu hồi {rec.whiteSummons}/{rec.blackSummons}
                        </span>
                        <span className="truncate max-w-[140px]">{rec.endReason}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenHistoryModal(rec.id, false)}
                          className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-[#e6dfd5] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Xem lại</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenHistoryModal(rec.id, true)}
                          className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-[#d4a853]/15 hover:bg-[#d4a853]/25 text-xs font-medium text-[#e8c16d] cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Phân tích</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      ) : (
        <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex flex-col gap-10">
          {/* Top Row: Left-aligned Chessboard + Play/Cách chơi/Cài đặt ALWAYS to its right */}
          <div className="w-full grid grid-cols-[minmax(0,1fr)_126px] min-[640px]:grid-cols-[minmax(0,1fr)_250px] md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_345px] xl:grid-cols-[minmax(0,1fr)_365px] min-[640px]:grid-rows-[auto_1fr] gap-3 sm:gap-5 lg:gap-x-8 lg:gap-y-4 items-start">
            {/* Left: Chessboard restored to its original left position */}
            <section
              aria-label="Khu vực bàn cờ"
              className="w-full min-w-0 flex flex-col items-start justify-start min-[640px]:row-span-2"
            >
              <div className="w-full max-w-[min(calc(100vh-146px),840px)]">
                <div className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] app-hero-label">
                  Mô phỏng
                </div>
                <ChessBoard
                  themeId={themeId}
                  orientation={lobbySim.viewOrientation}
                  coordinateMode={coordinateMode}
                  pieces={lobbySim.board}
                  selectedSquare={null}
                  markedSquares={EMPTY_LOBBY_MARKS}
                  arrows={EMPTY_LOBBY_ARROWS}
                  showCenterGuide={false}
                  showLineGuides={false}
                  soundEnabled={false}
                  allowedMoveColors={EMPTY_LOBBY_ALLOWED_COLORS}
                  lastMove={lobbySim.lastMove}
                  scrollTarget={lobbyScrollTarget}
                  onSelectSquare={NOOP}
                  onMovePiece={NOOP}
                  onClearAnnotations={NOOP}
                  onToggleMarkSquare={NOOP}
                  onToggleArrow={NOOP}
                  onHoverSquare={NOOP}
                />
              </div>
            </section>

            {/* Right Top: Play + Cách chơi + Cài đặt + Đổi Skin (always right beside the board) */}
            <aside
              aria-label="Sảnh điều khiển"
              className="w-full min-w-0 rounded-2xl bg-[#1c1916] border border-white/[0.08] p-2.5 sm:p-4 flex flex-col gap-2 sm:gap-2.5"
            >
              <button
                type="button"
                onClick={onOpenPlayModal}
                className="w-full inline-flex items-center justify-center gap-2 py-3 sm:py-3.5 px-3 sm:px-5 rounded-xl bg-[#d4a853] hover:bg-[#e0b868] text-[#141210] text-sm sm:text-base font-semibold transition-colors duration-150 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                <span>Play</span>
              </button>

              <button
                type="button"
                onClick={onOpenWorldModal}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#112423] hover:bg-[#173230] border border-[#2ad4c0]/45 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Globe2 className="w-4 h-4 text-[#6eece0] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#f3efe9] flex items-center gap-1.5">
                      <span>World</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#1cb3a5]/25 text-[9px] font-semibold text-[#7ae6db] uppercase leading-none">
                        3 đảo
                      </span>
                    </div>
                    <div className="hidden sm:block text-[10px] text-[#8fd4cd] truncate">
                      {isAdmin ? 'Mở khóa QTV · Đảo 1 & Đảo 2' : 'Đảo 1 & Đảo 2 · 10 lượt/ngày'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#7ae6db] tabular-nums shrink-0">
                  {isAdmin ? '∞ QTV' : `${worldAttemptsLeft}/10`}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenEquipModal}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#241e15] hover:bg-[#30271b] border border-[#d4a853]/45 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Shield className="w-4 h-4 text-[#e8c16d] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#f3efe9] flex items-center gap-1.5">
                      <span>Trang bị</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#d4a853]/22 text-[9px] font-semibold text-[#e8c16d] uppercase leading-none">
                        Tối đa 3 ô
                      </span>
                    </div>
                    <div className="hidden sm:block text-[10px] text-[#c7b48a] truncate">
                      Quân đặc biệt từ World (tối đa 3 ô)
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#e8c16d] tabular-nums shrink-0">
                  {equippedSpecialCount}/3
                </span>
              </button>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenHelpModal}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-[#e6dfd5] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <HelpCircle className="w-4 h-4 text-[#a8a096] shrink-0" aria-hidden="true" />
                  <span>Cách chơi</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSettingsModal}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-[#e6dfd5] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-4 h-4 text-[#a8a096] shrink-0" aria-hidden="true" />
                  <span>Cài đặt</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenInstallModal}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#d4a853]/20 to-[#f6e05e]/15 hover:from-[#d4a853]/30 hover:to-[#f6e05e]/25 border border-[#d4a853]/50 text-xs font-bold text-[#f6e05e] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Cài đặt & Tải App (EXE cho PC · APK cho Android)</span>
              </button>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenStudyModal}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-xl bg-[#d4a853]/15 hover:bg-[#d4a853]/25 border border-[#d4a853]/40 text-xs font-semibold text-[#e8c16d] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Học</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAchievementsModal}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-xl bg-[#d4a853]/10 hover:bg-[#d4a853]/20 border border-[#d4a853]/35 text-xs font-semibold text-[#e8c16d] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Thành tựu</span>
                  <span className="font-mono text-[10px] text-[#e8c16d]/85">
                    {countUnlockedAchievements(achievements)}/{ACHIEVEMENTS_LIST.length}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenBrilliantModal}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-xl bg-[#1cb3a5]/14 hover:bg-[#1cb3a5]/24 border border-[#2ad4c0]/40 text-xs font-semibold text-[#6eece0] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Ván thiên tài</span>
                  <span className="font-mono text-[10px] text-[#6eece0]/85">
                    {brilliantMatchesCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenMemorableModal}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-xl bg-[#d4a853]/10 hover:bg-[#d4a853]/20 border border-[#d4a853]/35 text-xs font-semibold text-[#f3d48b] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Đáng nhớ</span>
                  <span className="font-mono text-[10px] text-[#f3d48b]/85">
                    {memorableMatchesCount}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenBoardThemeModal}
                className="w-full flex items-center justify-between gap-2 px-2.5 sm:px-3.5 py-2.5 rounded-xl bg-[#141210] hover:bg-white/[0.06] border border-white/[0.08] text-left transition-colors cursor-pointer min-w-0"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    aria-hidden="true"
                    className="w-5 h-5 sm:w-6 sm:h-6 rounded-md overflow-hidden grid grid-cols-2 grid-rows-2 shrink-0 border border-black/40"
                  >
                    <span className={(SWATCH_CLASSES[themeId] ?? SWATCH_CLASSES.walnut).light} />
                    <span className={(SWATCH_CLASSES[themeId] ?? SWATCH_CLASSES.walnut).dark} />
                    <span className={(SWATCH_CLASSES[themeId] ?? SWATCH_CLASSES.walnut).dark} />
                    <span className={(SWATCH_CLASSES[themeId] ?? SWATCH_CLASSES.walnut).light} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-[#f6f2eb] truncate">Chủ đề bàn cờ</span>
                    <span className="hidden sm:block text-[11px] text-[#9c9489] truncate">
                      {(BOARD_THEMES[themeId] ?? BOARD_THEMES.walnut).name} ·{' '}
                      {PIECE_SET_LIST.find((p) => p.id === pieceSetId)?.name ?? 'Cổ Điển'}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#9c9489] shrink-0 hidden sm:block" aria-hidden="true" />
              </button>
            </aside>

            {/* Right Bottom (full-width under board on narrow screens): Compact 3-Tab Hub */}
            <div className="col-span-2 min-[640px]:col-span-1 min-[640px]:col-start-2 min-w-0 rounded-2xl bg-[#1c1916] border border-white/[0.08] p-4 flex flex-col gap-4">
              <div
                role="tablist"
                aria-label="Bảng thông tin sảnh"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#141210]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileLobbyTab === 'friends'}
                  onClick={() => onChangeMobileLobbyTab('friends')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    mobileLobbyTab === 'friends'
                      ? 'bg-[#2a2520] text-[#f6f2eb]'
                      : 'text-[#9c9489] hover:text-[#e6dfd5]'
                  }`}
                >
                  Bạn bè{currentUser ? ` (${friendsList.length})` : ''}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileLobbyTab === 'customize'}
                  onClick={() => onChangeMobileLobbyTab('customize')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mobileLobbyTab === 'customize'
                      ? 'bg-[#2a2520] text-[#f6f2eb]'
                      : 'text-[#9c9489] hover:text-[#e6dfd5]'
                  }`}
                >
                  Tùy chỉnh
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileLobbyTab === 'info'}
                  onClick={() => onChangeMobileLobbyTab('info')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mobileLobbyTab === 'info'
                      ? 'bg-[#2a2520] text-[#f6f2eb]'
                      : 'text-[#9c9489] hover:text-[#e6dfd5]'
                  }`}
                >
                  Thông tin ô
                </button>
              </div>

              {mobileLobbyTab === 'friends' && (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-[#a8a096] tabular-nums">
                      <span>Danh sách bạn bè</span>
                      {currentUser && incomingRequests.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenAddFriendModal('requests')}
                          className="text-[#e8c16d] font-semibold hover:underline cursor-pointer"
                        >
                          · {incomingRequests.length} lời mời
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!currentUser) {
                          onOpenAuthModal();
                          return;
                        }
                        onOpenAddFriendModal('search');
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-[#e8c16d] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Thêm bạn</span>
                    </button>
                  </div>

                  {!currentUser ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-xs text-[#a8a096] leading-relaxed">
                        Đăng nhập để tìm kỳ thủ khác, kết bạn, xem hồ sơ Elo và trò chuyện riêng.
                      </p>
                      <button
                        type="button"
                        onClick={onOpenAuthModal}
                        className="w-full py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-[#f6f2eb] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Đăng nhập tài khoản
                      </button>
                    </div>
                  ) : friendsList.length === 0 ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-xs text-[#8e867c]">
                        Bạn chưa kết bạn với kỳ thủ nào.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenAddFriendModal(incomingRequests.length > 0 ? 'requests' : 'search')
                        }
                        className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-[#f3efe9] transition-colors cursor-pointer"
                      >
                        {incomingRequests.length > 0
                          ? `Xem ${incomingRequests.length} lời mời kết bạn`
                          : 'Tìm người chơi để kết bạn'}
                      </button>
                    </div>
                  ) : (
                    <div className="max-h-60 overflow-y-auto divide-y divide-white/[0.06] pr-0.5">
                      {friendsList.map((friend) => (
                        <button
                          key={friend.uid}
                          type="button"
                          onClick={() => onSelectFriend(friend.uid)}
                          className="w-full flex items-center justify-between gap-3 py-2.5 px-1.5 hover:bg-white/[0.04] rounded-lg text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-[#d4a853]/16 flex items-center justify-center text-xs font-bold text-[#e8c16d] shrink-0">
                              {friend.displayName[0]?.toUpperCase() || 'K'}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#f6f2eb] truncate">
                                {friend.displayName}
                              </div>
                              <div className="text-xs font-mono text-[#a8a096] tabular-nums">
                                {friend.elo} Elo
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 text-[#8e867c] group-hover:text-[#e8c16d] transition-colors shrink-0">
                            <MessageCircle className="w-4 h-4" aria-hidden="true" />
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {mobileLobbyTab === 'customize' && (
                <div className="flex flex-col gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#a8a096] mb-2">Hiển thị tọa độ</p>
                    <div
                      role="group"
                      aria-label="Vị trí tọa độ"
                      className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#141210]"
                    >
                      {COORD_OPTIONS.map((opt) => {
                        const active = coordinateMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChangeCoordinateMode(opt.id)}
                            aria-pressed={active}
                            className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                              active ? 'bg-[#2a2520] text-[#f6f2eb]' : 'text-[#9c9489] hover:text-[#e6dfd5]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <ToggleRow
                      icon={<Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />}
                      label="Vùng trung tâm (d4–e5)"
                      active={showCenterGuide}
                      onToggle={onToggleCenterGuide}
                    />
                    <ToggleRow
                      icon={<Grid className="w-4 h-4 shrink-0" aria-hidden="true" />}
                      label="Đường ngang, dọc & chéo"
                      active={showLineGuides}
                      onToggle={onToggleLineGuides}
                    />
                    <ToggleRow
                      icon={
                        soundEnabled ? (
                          <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )
                      }
                      label="Âm thanh gõ bàn cờ"
                      active={soundEnabled}
                      onToggle={onToggleSound}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={onResetKings}
                      disabled={!kingsMoved}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#e6dfd5] hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Đặt lại vua</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClearAnnotations}
                      disabled={!hasAnnotations}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#e6dfd5] hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Xóa đánh dấu</span>
                    </button>
                  </div>
                </div>
              )}

              {mobileLobbyTab === 'info' && (
                <div className="flex flex-col gap-3 py-1">
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="font-mono text-4xl font-semibold tracking-tight text-[#f6f2eb] tabular-nums">
                      {activeCoord ?? '—'}
                    </div>
                    <div className="text-right text-xs text-[#b7afa4] tabular-nums">
                      {activeInfo && activeIsLight !== null ? (
                        <>
                          <div className="text-sm font-medium text-[#f6f2eb]">
                            {activePiece
                              ? `${PIECE_LABELS[activePiece.type]} ${
                                  activePiece.color === 'white' ? 'trắng' : 'đen'
                                }`
                              : activeIsLight
                                ? 'Ô sáng'
                                : 'Ô tối'}
                          </div>
                          <div className="text-[#8e867c] mt-0.5">
                            Cột {activeInfo.file} · Hàng {activeInfo.rank}
                            {activePiece ? ` · ${activeIsLight ? 'Ô sáng' : 'Ô tối'}` : ''}
                          </div>
                        </>
                      ) : (
                        <span>Chọn một ô bất kỳ trên bàn cờ</span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9c9489] tabular-nums">
                    <span>Vua trắng: {whiteKingSq} (1–8)</span>
                    <span aria-hidden="true">·</span>
                    <span>Vua đen: {blackKingSq} (13–20)</span>
                    <span aria-hidden="true">·</span>
                    <span>Đánh dấu: {markedSquaresCount}</span>
                    {arrowsCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Mũi tên: {arrowsCount}</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-[#7d756b]">
                    Chuột giữa kéo xem bàn cờ · Chuột phải vẽ mũi tên (Mã tự bẻ chữ L).
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Dedicated Match History Section below the board — scroll down to browse all games */}
          <section
            aria-label="Lịch sử ván đấu"
            className="w-full border-t border-white/[0.08] pt-6 pb-8"
          >
            <div className="rounded-2xl bg-[#1c1916] border border-white/[0.08] p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <History className="w-5 h-5 text-[#e8c16d] shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-xl font-semibold text-[#f6f2eb]">
                    Lịch sử ván đấu
                  </h2>
                  <span className="text-sm text-[#9c9489] tabular-nums">
                    · {historyRecords.length} ván
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenHistoryModal(null, false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-[#e8c16d] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Mở toàn bộ</span>
                  <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {historyRecords.length === 0 ? (
                <div className="rounded-xl bg-[#141210] border border-white/[0.06] py-10 px-4 text-center space-y-2">
                  <p className="text-sm text-[#b7afa4]">
                    Chưa có ván đấu nào được lưu.
                  </p>
                  <p className="text-xs text-[#8e867c]">
                    Hoàn thành một ván đấu với Bot hoặc người chơi trực tuyến để xem lại và phân tích nước đi tại đây.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {historyRecords.map((rec) => {
                    const meta = getMatchResultMeta(rec.result);
                    return (
                      <article
                        key={rec.id}
                        className={`rounded-xl bg-[#141210] border border-white/[0.07] border-l-[3px] ${meta.accent} p-4 flex flex-col gap-3 transition-colors hover:border-white/[0.14]`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`text-sm font-semibold ${meta.color} shrink-0`}>
                                {meta.label}
                              </span>
                              <span className="text-xs text-[#7d756b]" aria-hidden="true">·</span>
                              <span className="text-sm font-medium text-[#f6f2eb] truncate">
                                {getMatchModeLabel(rec)}
                              </span>
                            </div>
                            <p className="text-xs text-[#9c9489] mt-1 truncate">
                              {rec.endReason}
                            </p>
                          </div>
                          <span className="text-[11px] text-[#8e867c] tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                            {formatMatchDate(rec.endedAt || rec.startedAt)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs text-[#a8a096] tabular-nums pt-2 border-t border-white/[0.06]">
                          <span>{rec.moveCount} nước đi</span>
                          <span>Triệu hồi: Trắng {rec.whiteSummons} · Đen {rec.blackSummons}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenHistoryModal(rec.id, false)}
                            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-[#e6dfd5] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Xem lại</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenHistoryModal(rec.id, true)}
                            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#d4a853]/15 hover:bg-[#d4a853]/25 border border-[#d4a853]/30 text-xs font-semibold text-[#e8c16d] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Phân tích</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </main>
      )}
    </>
  );
}

interface ToggleRowProps {
  icon: ReactNode;
  label: string;
  active: boolean;
  onToggle: () => void;
}

function ToggleRow({ icon, label, active, onToggle }: ToggleRowProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      onClick={onToggle}
      className="w-full min-h-[42px] flex items-center justify-between gap-3 py-1.5 px-2 -mx-2 rounded-lg hover:bg-white/[0.04] transition-colors duration-150 cursor-pointer text-left"
    >
      <span className="flex items-center gap-2.5 text-sm text-[#ddd6cb]">
        <span className={active ? 'text-[#d4a853]' : 'text-[#7e776e]'}>{icon}</span>
        <span className="truncate">{label}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative w-9 h-5 rounded-full transition-colors duration-150 shrink-0 ${
          active ? 'bg-[#d4a853]' : 'bg-white/[0.14]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#161412] transition-transform duration-150 ${
            active ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}
