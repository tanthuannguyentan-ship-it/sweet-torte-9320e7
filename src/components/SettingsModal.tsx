import {
  Crosshair,
  Grid,
  Monitor,
  Settings,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  THEME_LIST,
  type BoardThemeId,
  type CoordinateMode,
} from '../boardConfig';

interface SettingsModalProps {
  mobileMode: boolean;
  onToggleMobileMode: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  themeId: BoardThemeId;
  onChangeTheme: (id: BoardThemeId) => void;
  geniusUnlocked?: boolean;
  geniusDarkAvailable?: boolean;
  geniusMasterAvailable?: boolean;
  isAdmin?: boolean;
  coordinateMode: CoordinateMode;
  onChangeCoordinateMode: (mode: CoordinateMode) => void;
  showCenterGuide: boolean;
  onToggleCenterGuide: () => void;
  showLineGuides: boolean;
  onToggleLineGuides: () => void;
  onClose: () => void;
}

const COORD_OPTIONS: { id: CoordinateMode; label: string }[] = [
  { id: 'outer', label: 'Viền ngoài' },
  { id: 'inner', label: 'Trong ô' },
  { id: 'none', label: 'Ẩn' },
];

export function SettingsModal({
  mobileMode,
  onToggleMobileMode,
  soundEnabled,
  onToggleSound,
  themeId,
  onChangeTheme,
  geniusUnlocked = false,
  geniusDarkAvailable = false,
  geniusMasterAvailable = false,
  isAdmin = false,
  coordinateMode,
  onChangeCoordinateMode,
  showCenterGuide,
  onToggleCenterGuide,
  showLineGuides,
  onToggleLineGuides,
  onClose,
}: SettingsModalProps) {
  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 bg-black/75 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-panel w-full max-w-[460px] rounded-2xl bg-[#1f1b17] border border-white/[0.14] p-5 sm:p-6 shadow-2xl text-[#f3efe9] flex flex-col max-h-[90vh]"
      >
        <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#d4a853]/20 border border-[#d4a853]/40 flex items-center justify-center text-[#e8c16d] shrink-0">
              <Settings className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="font-display text-lg font-semibold text-[#f6f2eb]"
              >
                Cài đặt
              </h2>
              <p className="text-xs text-[#a8a096]">
                Tùy chỉnh chế độ hiển thị và trải nghiệm bàn cờ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="text-[#a8a096] hover:text-[#f3efe9] p-1.5 rounded-lg hover:bg-white/[0.08] transition cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-4 pr-0.5">
          {/* Mục chính: Dành cho điện thoại */}
          <div
            className={`rounded-xl border p-3.5 transition-colors ${
              mobileMode
                ? 'bg-[#d4a853]/12 border-[#d4a853]/55'
                : 'bg-white/[0.03] border-white/[0.1]'
            }`}
          >
            <button
              type="button"
              role="switch"
              aria-checked={mobileMode}
              onClick={onToggleMobileMode}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                    mobileMode
                      ? 'bg-[#d4a853] border-[#e8c16d] text-[#161412]'
                      : 'bg-white/[0.05] border-white/[0.1] text-[#b7afa4]'
                  }`}
                >
                  {mobileMode ? (
                    <Smartphone className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Monitor className="w-4 h-4" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#f6f2eb]">
                      Dành cho điện thoại
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        mobileMode
                          ? 'bg-[#d4a853] text-[#161412]'
                          : 'bg-white/[0.08] text-[#9c9489]'
                      }`}
                    >
                      {mobileMode ? 'Đang bật' : 'Tắt'}
                    </span>
                  </div>
                  <p className="text-xs text-[#a8a096] mt-1 leading-relaxed">
                    Thu gọn toàn bộ giao diện cho màn hình dọc, dễ vuốt/chạm trên điện thoại mà vẫn
                    quan sát được đồng thời các ván cờ. Tắt để giữ nguyên màn hình chuẩn.
                  </p>
                </div>
              </div>

              <span
                aria-hidden="true"
                className={`relative w-11 h-6 rounded-full transition-colors duration-150 shrink-0 ${
                  mobileMode ? 'bg-[#d4a853]' : 'bg-white/[0.16]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-[#161412] transition-transform duration-150 ${
                    mobileMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Cài đặt bàn cờ & âm thanh */}
          <div className="rounded-xl bg-white/[0.025] border border-white/[0.08] p-3.5 space-y-3">
            <p className="text-xs font-semibold text-[#d5cdc2]">Âm thanh &amp; Hỗ trợ</p>

            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              onClick={onToggleSound}
              className="w-full flex items-center justify-between gap-3 py-1 cursor-pointer text-left"
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm text-[#e6dfd5]">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#d4a853]" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[#7e776e]" aria-hidden="true" />
                )}
                <span>Âm thanh gõ bàn cờ</span>
              </span>
              <span
                aria-hidden="true"
                className={`relative w-9 h-5 rounded-full transition-colors duration-150 shrink-0 ${
                  soundEnabled ? 'bg-[#d4a853]' : 'bg-white/[0.14]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#161412] transition-transform duration-150 ${
                    soundEnabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={showCenterGuide}
              onClick={onToggleCenterGuide}
              className="w-full flex items-center justify-between gap-3 py-1 cursor-pointer text-left"
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm text-[#e6dfd5]">
                <Crosshair
                  className={`w-4 h-4 ${showCenterGuide ? 'text-[#d4a853]' : 'text-[#7e776e]'}`}
                  aria-hidden="true"
                />
                <span>Vùng trung tâm (d4–e5)</span>
              </span>
              <span
                aria-hidden="true"
                className={`relative w-9 h-5 rounded-full transition-colors duration-150 shrink-0 ${
                  showCenterGuide ? 'bg-[#d4a853]' : 'bg-white/[0.14]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#161412] transition-transform duration-150 ${
                    showCenterGuide ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={showLineGuides}
              onClick={onToggleLineGuides}
              className="w-full flex items-center justify-between gap-3 py-1 cursor-pointer text-left"
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm text-[#e6dfd5]">
                <Grid
                  className={`w-4 h-4 ${showLineGuides ? 'text-[#d4a853]' : 'text-[#7e776e]'}`}
                  aria-hidden="true"
                />
                <span>Đường ngang, dọc &amp; chéo</span>
              </span>
              <span
                aria-hidden="true"
                className={`relative w-9 h-5 rounded-full transition-colors duration-150 shrink-0 ${
                  showLineGuides ? 'bg-[#d4a853]' : 'bg-white/[0.14]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#161412] transition-transform duration-150 ${
                    showLineGuides ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Chất liệu & Tọa độ */}
          <div className="rounded-xl bg-white/[0.025] border border-white/[0.08] p-3.5 space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#d5cdc2] mb-2">Chất liệu bàn</p>
              <div className="grid grid-cols-2 gap-2">
                {THEME_LIST.filter((theme) => {
                  if (isAdmin) return true;
                  if (theme.id === 'genius') return geniusUnlocked;
                  if (theme.id === 'genius_dark') return geniusUnlocked && geniusDarkAvailable;
                  if (theme.id === 'genius_master') return geniusUnlocked && geniusMasterAvailable;
                  return true;
                }).map((theme) => {
                  const active = themeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onChangeTheme(theme.id)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition cursor-pointer ${
                        active
                          ? 'bg-[#d4a853]/18 border-[#d4a853]/70 text-[#f6f2eb]'
                          : 'bg-white/[0.03] border-white/[0.08] text-[#b7afa4] hover:bg-white/[0.06]'
                      }`}
                    >
                      {theme.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#d5cdc2] mb-2">Hiển thị tọa độ</p>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/[0.07]">
                {COORD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeCoordinateMode(opt.id)}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition cursor-pointer ${
                      coordinateMode === opt.id
                        ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm'
                        : 'text-[#a8a096] hover:text-[#f3efe9]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full py-2.5 rounded-xl bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] text-xs sm:text-sm font-semibold transition cursor-pointer"
        >
          Xong
        </button>
      </div>
    </div>
  );
}
