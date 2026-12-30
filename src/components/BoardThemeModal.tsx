import { useState } from 'react';
import { Check, Lock, Palette, Plus, X } from 'lucide-react';
import {
  PIECE_SET_LIST,
  THEME_LIST,
  type BoardThemeId,
  type PieceSetId,
  type PieceType,
} from '../boardConfig';
import {
  BRILLIANT_DARK_FRAME_THRESHOLD,
  BRILLIANT_MASTER_FRAME_THRESHOLD,
} from '../achievements';
import { ChessPiece } from './ChessPiece';

interface BoardThemeModalProps {
  themeId: BoardThemeId;
  pieceSetId: PieceSetId;
  geniusUnlocked: boolean;
  brilliantMoveCount: number;
  geniusDarkExpanded: boolean;
  isAdmin?: boolean;
  onExpandGeniusDark: () => void;
  onChangeTheme: (id: BoardThemeId) => void;
  onChangePieceSet: (id: PieceSetId) => void;
  onClose: () => void;
}

const SWATCH_CLASSES: Record<BoardThemeId, { light: string; dark: string }> = {
  walnut: { light: 'swatch-walnut-light', dark: 'swatch-walnut-dark' },
  tournament: { light: 'swatch-tournament-light', dark: 'swatch-tournament-dark' },
  marble: { light: 'swatch-marble-light', dark: 'swatch-marble-dark' },
  monochrome: { light: 'swatch-monochrome-light', dark: 'swatch-monochrome-dark' },
  genius: { light: 'swatch-genius-light', dark: 'swatch-genius-dark' },
  genius_dark: { light: 'swatch-genius-dark-light', dark: 'swatch-genius-dark-dark' },
  genius_master: { light: 'swatch-genius-master-light', dark: 'swatch-genius-master-dark' },
};

const FRAME_PREVIEW_CLASSES: Record<BoardThemeId, string> = {
  walnut: 'bg-[#2e1f15] border-[#4a3424]',
  tournament: 'bg-[#222a21] border-[#3a4a38]',
  marble: 'bg-[#20262b] border-[#37414a]',
  monochrome: 'bg-[#1d1c1a] border-[#383632]',
  genius: 'bg-[#78ded4] border-[#a8f0e9]',
  genius_dark: 'bg-[#08423d] border-[#126b63]',
  genius_master: 'genius-master-frame-preview border-[#20c4b2]',
};

const PREVIEW_PIECES: PieceType[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'pawn'];

export function BoardThemeModal({
  themeId,
  pieceSetId,
  geniusUnlocked,
  brilliantMoveCount,
  geniusDarkExpanded,
  isAdmin = false,
  onExpandGeniusDark,
  onChangeTheme,
  onChangePieceSet,
  onClose,
}: BoardThemeModalProps) {
  const [tab, setTab] = useState<'board' | 'pieces'>('board');
  const [previewThemeId, setPreviewThemeId] = useState<BoardThemeId>(themeId);
  const canUnlockDarkGenius = brilliantMoveCount >= BRILLIANT_DARK_FRAME_THRESHOLD;
  const canUnlockMasterGenius = brilliantMoveCount >= BRILLIANT_MASTER_FRAME_THRESHOLD;
  const visibleThemes = THEME_LIST.filter((t) => {
    if (t.id === 'genius_dark') {
      return geniusDarkExpanded || isAdmin;
    }
    return true;
  });
  const isPreviewLocked =
    !isAdmin &&
    ((previewThemeId === 'genius' && !geniusUnlocked) ||
      (previewThemeId === 'genius_dark' && (!geniusUnlocked || !canUnlockDarkGenius)) ||
      (previewThemeId === 'genius_master' && (!geniusUnlocked || !canUnlockMasterGenius)));
  const activeSwatch = SWATCH_CLASSES[previewThemeId] ?? SWATCH_CLASSES.walnut;
  const isPreviewMaster = previewThemeId === 'genius_master';
  const previewCellLight = isPreviewMaster ? 'swatch-genius-master-grid-light' : activeSwatch.light;
  const previewCellDark = isPreviewMaster ? 'swatch-genius-master-grid-dark' : activeSwatch.dark;
  const equippedSwatch = SWATCH_CLASSES[themeId] ?? SWATCH_CLASSES.walnut;
  const activeTheme = THEME_LIST.find((t) => t.id === themeId);
  const previewTheme = THEME_LIST.find((t) => t.id === previewThemeId);
  const activePieceSet = PIECE_SET_LIST.find((s) => s.id === pieceSetId);

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 bg-black/78 backdrop-blur-[3px] flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="board-theme-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-panel w-full max-w-[1040px] h-[min(860px,92vh)] flex flex-col rounded-2xl bg-[#1f1b17] border border-white/[0.14] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-7 py-4 sm:py-5 border-b border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#d4a853]/15 border border-[#d4a853]/35 flex items-center justify-center text-[#e8c16d] shrink-0">
              <Palette className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="board-theme-modal-title"
                className="font-display text-xl sm:text-2xl font-semibold text-[#f6f2eb] truncate"
              >
                Chủ đề bàn cờ &amp; Skin quân cờ
              </h2>
              <p className="text-xs sm:text-sm text-[#a8a096] truncate">
                {isAdmin
                  ? 'Quản trị viên: Sở hữu toàn bộ chủ đề bàn cờ (không tự mở khóa thành tựu)'
                  : 'Chọn màu bàn cờ miễn phí và thay đổi bộ quân cờ bất cứ lúc nào'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-10 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.1] flex items-center justify-center text-[#d5cdc2] hover:text-[#f6f2eb] transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Body: Side-by-side on desktop, stacked on mobile */}
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[360px_1fr] overflow-hidden">
          {/* Left: Live Preview Panel */}
          <div className="px-5 sm:px-7 lg:px-6 pt-4 pb-3 lg:py-6 border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col justify-between gap-4 shrink-0 bg-[#1a1613]">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#b7afa4]">
                  Xem trước trực tiếp
                </span>
                <span
                  className={`text-xs font-medium ${
                    isPreviewLocked ? 'text-[#e8c16d]' : 'text-[#7db580]'
                  }`}
                >
                  {isPreviewLocked ? 'Chỉ xem trước' : 'Có thể dùng'}
                </span>
              </div>

              <div
                className={`rounded-lg border shadow-lg ${
                  isPreviewMaster ? 'p-1' : 'p-[2px]'
                } ${FRAME_PREVIEW_CLASSES[previewThemeId] ?? FRAME_PREVIEW_CLASSES.walnut}`}
              >
                <div
                  className={`rounded-md overflow-hidden border border-black/30 ${
                    isPreviewMaster ? 'genius-master-surface-preview' : ''
                  }`}
                >
                  <div className="grid grid-cols-6">
                  {PREVIEW_PIECES.map((pieceType, idx) => (
                    <div
                      key={`b-${pieceType}`}
                      className={`aspect-square flex items-center justify-center ${
                        idx % 2 === 0 ? previewCellLight : previewCellDark
                      }`}
                    >
                      <ChessPiece type={pieceType} color="black" pieceSetOverride={pieceSetId} />
                    </div>
                  ))}
                  {PREVIEW_PIECES.map((pieceType, idx) => (
                    <div
                      key={`w-${pieceType}`}
                      className={`aspect-square flex items-center justify-center ${
                        idx % 2 === 1 ? previewCellLight : previewCellDark
                      }`}
                    >
                      <ChessPiece type={pieceType} color="white" pieceSetOverride={pieceSetId} />
                    </div>
                  ))}
                  </div>
                </div>
              </div>

              {/* Extra larger showcase row on desktop */}
              <div className="hidden lg:grid grid-cols-2 gap-2.5 pt-1">
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3">
                  <div className="text-[11px] text-[#9c9489] mb-1">
                    {isPreviewLocked ? 'Đang xem (chưa mở)' : 'Màu bàn cờ đang xem'}
                  </div>
                  <div className="text-sm font-semibold text-[#f6f2eb] truncate">
                    {previewTheme?.name ?? previewThemeId}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3">
                  <div className="text-[11px] text-[#9c9489] mb-1">Bộ quân đang dùng</div>
                  <div className="text-sm font-semibold text-[#f6f2eb] truncate">
                    {activePieceSet?.name ?? pieceSetId}
                  </div>
                </div>
              </div>
            </div>

            <div className="hidden lg:flex items-center gap-3 rounded-xl bg-[#d4a853]/10 border border-[#d4a853]/25 p-3.5 text-xs text-[#e6dfd5] leading-relaxed">
              <div className="w-10 h-10 rounded-lg overflow-hidden grid grid-cols-2 grid-rows-2 shrink-0 border border-black/40">
                <span className={equippedSwatch.light} />
                <span className={equippedSwatch.dark} />
                <span className={equippedSwatch.dark} />
                <span className={equippedSwatch.light} />
              </div>
              <p>
                {isPreviewLocked
                  ? 'Bàn cờ này đang ở chế độ chỉ xem. Hãy đạt đủ nước đi thiên tài để mở khóa trang bị.'
                  : 'Thay đổi sẽ được áp dụng ngay lập tức lên bàn cờ chính và tự động lưu lại cho các ván sau.'}
              </p>
            </div>
          </div>

          {/* Right: Tabs + Scrollable Selection Grid */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Tabs */}
            <div className="px-5 sm:px-7 pt-4 sm:pt-5 shrink-0">
              <div
                role="tablist"
                aria-label="Danh mục tùy chỉnh bàn cờ"
                className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'board'}
                  onClick={() => setTab('board')}
                  className={`py-2.5 px-4 rounded-lg text-sm font-semibold transition cursor-pointer ${
                    tab === 'board'
                      ? 'bg-[#2e2822] text-[#f6f2eb] border border-[#d4a853]/45 shadow-sm'
                      : 'text-[#a8a096] hover:text-[#f3efe9] border border-transparent'
                  }`}
                >
                  Màu bàn cờ ({visibleThemes.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'pieces'}
                  onClick={() => setTab('pieces')}
                  className={`py-2.5 px-4 rounded-lg text-sm font-semibold transition cursor-pointer ${
                    tab === 'pieces'
                      ? 'bg-[#2e2822] text-[#f6f2eb] border border-[#d4a853]/45 shadow-sm'
                      : 'text-[#a8a096] hover:text-[#f3efe9] border border-transparent'
                  }`}
                >
                  Quân cờ ({PIECE_SET_LIST.length})
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5">
              {tab === 'board' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {visibleThemes.map((theme) => {
                    const isGenius = theme.id === 'genius';
                    const isGeniusDark = theme.id === 'genius_dark';
                    const isGeniusMaster = theme.id === 'genius_master';
                    const geniusLockedByRule = isGenius && !geniusUnlocked;
                    const geniusDarkLockedByRule =
                      isGeniusDark && (!geniusUnlocked || !canUnlockDarkGenius);
                    const geniusMasterLockedByRule =
                      isGeniusMaster && (!geniusUnlocked || !canUnlockMasterGenius);
                    const grantedByAdmin =
                      isAdmin &&
                      (geniusLockedByRule || geniusDarkLockedByRule || geniusMasterLockedByRule);
                    const geniusDarkLocked = !isAdmin && geniusDarkLockedByRule;
                    const geniusMasterLocked = !isAdmin && geniusMasterLockedByRule;
                    const locked = !isAdmin && (geniusLockedByRule || geniusDarkLocked || geniusMasterLocked);
                    const active = themeId === theme.id;
                    const isPreviewing = previewThemeId === theme.id;
                    const swatch = SWATCH_CLASSES[theme.id] ?? SWATCH_CLASSES.walnut;
                    const showPlusButton = isGenius && !geniusDarkExpanded && !isAdmin;
                    const clampedCount = Math.min(brilliantMoveCount, BRILLIANT_DARK_FRAME_THRESHOLD);
                    const clampedMasterCount = Math.min(brilliantMoveCount, BRILLIANT_MASTER_FRAME_THRESHOLD);
                    const subtitle = grantedByAdmin
                      ? 'Đặc quyền Quản trị viên · Sở hữu sẵn'
                      : geniusMasterLocked
                        ? `Chỉ xem · Cần ${BRILLIANT_MASTER_FRAME_THRESHOLD} nước !! (${clampedMasterCount}/${BRILLIANT_MASTER_FRAME_THRESHOLD})`
                        : geniusDarkLocked
                          ? `Chỉ xem · Cần ${BRILLIANT_DARK_FRAME_THRESHOLD} nước !! (${clampedCount}/${BRILLIANT_DARK_FRAME_THRESHOLD})`
                          : locked
                            ? 'Chỉ xem · Thành tựu: Thiên tài đầu tiên'
                            : isGenius
                              ? 'Khung xanh nhạt · Thưởng thành tựu'
                              : isGeniusDark
                                ? 'Khung xanh đậm · Mở rộng (5 !!)'
                                : isGeniusMaster
                                  ? 'Khung icon !! · Nền xanh ngọc (10 !!)'
                                  : 'Miễn phí';
                    const subtitleClass = locked
                      ? 'text-[#a8a096]'
                      : isGenius || isGeniusDark || isGeniusMaster
                        ? 'text-[#2ad4c0]'
                        : 'text-[#7db580]';

                    return (
                      <div
                        key={theme.id}
                        className="flex items-stretch gap-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewThemeId(theme.id);
                            if (!locked) onChangeTheme(theme.id);
                          }}
                          aria-pressed={active}
                          className={`flex-1 min-w-0 flex flex-col gap-3.5 p-4 rounded-2xl border text-left transition cursor-pointer ${
                            locked
                              ? isPreviewing
                                ? 'bg-[#1cb3a5]/10 border-[#2ad4c0]/50 text-[#d5cdc2]'
                                : 'bg-white/[0.025] border-white/[0.09] text-[#a8a096] hover:bg-white/[0.05]'
                              : active
                                ? 'bg-[#d4a853]/14 border-[#d4a853]/75 text-[#f6f2eb] shadow-md'
                                : 'bg-white/[0.03] border-white/[0.1] text-[#d5cdc2] hover:bg-white/[0.065]'
                          }`}
                        >
                          {/* Large board swatch strip inside its real frame color/image */}
                          <div
                            className={`w-full rounded-xl border-2 shadow-inner ${
                              isGeniusMaster ? 'p-3' : 'p-2'
                            } ${FRAME_PREVIEW_CLASSES[theme.id] ?? FRAME_PREVIEW_CLASSES.walnut}`}
                          >
                            <div
                              className={`w-full h-20 rounded-md overflow-hidden grid grid-cols-4 grid-rows-2 border border-black/35 ${
                                isGeniusMaster ? 'genius-master-surface-preview' : ''
                              }`}
                            >
                              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
                                const row = Math.floor(i / 4);
                                const col = i % 4;
                                const isLight = (row + col) % 2 === 0;
                                return (
                                  <span
                                    key={i}
                                    className={
                                      isGeniusMaster
                                        ? isLight
                                          ? 'swatch-genius-master-grid-light'
                                          : 'swatch-genius-master-grid-dark'
                                        : isLight
                                          ? swatch.light
                                          : swatch.dark
                                    }
                                  />
                                );
                              })}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-base font-semibold truncate">{theme.name}</div>
                              <div className={`text-xs font-medium mt-0.5 ${subtitleClass}`}>
                                {subtitle}
                              </div>
                            </div>

                            {locked ? (
                              <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.05] text-[#c5bdb2] border border-white/[0.1]">
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Chỉ xem</span>
                              </span>
                            ) : (
                              <span
                                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                                  active
                                    ? 'bg-[#d4a853] text-[#161412]'
                                    : 'bg-white/[0.07] text-[#d5cdc2] border border-white/[0.1]'
                                }`}
                              >
                                {active ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Đang dùng</span>
                                  </>
                                ) : (
                                  <span>Trang bị</span>
                                )}
                              </span>
                            )}
                          </div>
                        </button>

                        {showPlusButton && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onExpandGeniusDark();
                              setPreviewThemeId('genius_dark');
                            }}
                            title={
                              canUnlockDarkGenius
                                ? 'Mở thêm Bàn cờ thiên tài (Khung xanh đậm)'
                                : 'Xem trước Bàn cờ thiên tài khung xanh đậm (cần 5 nước !! để sử dụng)'
                            }
                            aria-label="Mở thêm Bàn cờ thiên tài khung xanh đậm"
                            className="w-12 shrink-0 rounded-2xl bg-[#1cb3a5]/18 hover:bg-[#1cb3a5]/32 border border-[#2ad4c0]/55 text-[#7ae6db] hover:text-white flex items-center justify-center transition cursor-pointer shadow-md"
                          >
                            <Plus className="w-6 h-6" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {PIECE_SET_LIST.map((set) => {
                    const active = pieceSetId === set.id;
                    return (
                      <button
                        key={set.id}
                        type="button"
                        onClick={() => onChangePieceSet(set.id)}
                        aria-pressed={active}
                        className={`w-full p-4 sm:p-5 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-3.5 ${
                          active
                            ? 'bg-[#d4a853]/14 border-[#d4a853]/75 text-[#f6f2eb] shadow-md'
                            : 'bg-white/[0.03] border-white/[0.1] text-[#d5cdc2] hover:bg-white/[0.065]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="text-base sm:text-lg font-semibold">
                                {set.name}
                              </span>
                              <span className="text-xs font-medium text-[#7db580]">
                                Miễn phí
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm text-[#a8a096] mt-0.5">
                              {set.description}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold ${
                              active
                                ? 'bg-[#d4a853] text-[#161412]'
                                : 'bg-white/[0.07] text-[#d5cdc2] border border-white/[0.1]'
                            }`}
                          >
                            {active ? (
                              <>
                                <Check className="w-4 h-4" />
                                <span>Đang dùng</span>
                              </>
                            ) : (
                              <span>Trang bị</span>
                            )}
                          </span>
                        </div>

                        <div className="grid grid-cols-6 rounded-xl overflow-hidden border border-black/35 shadow-inner">
                          {PREVIEW_PIECES.map((pieceType, idx) => (
                            <div
                              key={`${set.id}-${pieceType}`}
                              className={`aspect-square flex items-center justify-center p-1 ${
                                idx % 2 === 0 ? activeSwatch.light : activeSwatch.dark
                              }`}
                            >
                              <ChessPiece
                                type={pieceType}
                                color={idx < 3 ? 'white' : 'black'}
                                pieceSetOverride={set.id}
                              />
                            </div>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-7 py-3.5 border-t border-white/[0.08] flex items-center justify-between gap-3 shrink-0 bg-[#1a1613]">
          <span className="text-xs text-[#9c9489] truncate">
            Đang chọn: <strong className="text-[#e6dfd5]">{activeTheme?.name}</strong> ·{' '}
            <strong className="text-[#e6dfd5]">{activePieceSet?.name}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] text-sm font-semibold transition cursor-pointer shrink-0"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}
