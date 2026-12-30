import { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  MAX_EQUIPPED_SPECIAL_PIECES,
  SPECIAL_WORLD_PIECES,
  getEffectiveEquippedSpecialPieces,
  type SpecialWorldPieceId,
  type WorldProgress,
} from '../worldMode';
import { ChessPiece } from './ChessPiece';

interface EquipModalProps {
  isAdmin: boolean;
  progress: WorldProgress;
  onToggleEquip: (pieceId: SpecialWorldPieceId) => 'equipped' | 'unequipped' | 'locked' | 'full';
  onClose: () => void;
}

const UPCOMING_PLACEHOLDER_SLOTS = [
  {
    id: 'upcoming_3',
    name: 'Quân đặc biệt Đảo 3',
    sourceLabel: 'Đảo 3 (Chưa ra mắt)',
    description: 'Đang trong quá trình thiết kế và cân bằng sức mạnh.',
  },
];

export function EquipModal({
  isAdmin,
  progress,
  onToggleEquip,
  onClose,
}: EquipModalProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const equipped = getEffectiveEquippedSpecialPieces(progress, isAdmin);

  const handleToggle = (pieceId: SpecialWorldPieceId) => {
    const result = onToggleEquip(pieceId);
    if (result === 'full') {
      setNotice(
        `Bạn đã trang bị đủ ${MAX_EQUIPPED_SPECIAL_PIECES}/${MAX_EQUIPPED_SPECIAL_PIECES} quân đặc biệt. Hãy bỏ trang bị 1 quân trước khi lắp quân mới.`
      );
    } else if (result === 'locked') {
      setNotice('Bạn chưa mở khóa quân cờ đặc biệt này.');
    } else if (result === 'equipped') {
      setNotice('Đã trang bị quân đặc biệt vào trận đấu!');
    } else {
      setNotice('Đã bỏ trang bị quân đặc biệt.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="equip-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-[#181512] border border-white/[0.12] text-[#f3efe9] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-[#1f1b17]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#d4a853]/18 border border-[#d4a853]/45 flex items-center justify-center text-[#e8c16d] shrink-0">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="equip-modal-title"
                  className="font-display text-lg sm:text-xl font-semibold text-[#f6f2eb]"
                >
                  Trang bị
                </h2>
                <span className="px-2 py-0.5 rounded bg-[#d4a853]/18 border border-[#d4a853]/40 text-[10px] font-semibold text-[#e8c16d] uppercase tracking-wider tabular-nums">
                  {equipped.length}/{MAX_EQUIPPED_SPECIAL_PIECES} ô
                </span>
                <span className="px-2 py-0.5 rounded bg-[#1cb3a5]/16 border border-[#2ad4c0]/35 text-[10px] font-semibold text-[#7ae6db]">
                  Đang mở
                </span>
              </div>
              <p className="text-xs text-[#a8a096] mt-0.5">
                Chọn tối đa 3 quân đặc biệt từ World để mang vào trận đấu. Muốn đổi quân mới khi đầy phải bỏ trang bị trước.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng Trang bị"
            className="w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center text-[#d8d0c5] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 board-scroll">
          {notice && (
            <div
              role="status"
              className="rounded-xl bg-[#1cb3a5]/14 border border-[#2ad4c0]/35 px-3.5 py-2.5 text-xs text-[#8cf0e4] flex items-center justify-between gap-2"
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-[11px] font-semibold text-[#6eece0] hover:underline cursor-pointer shrink-0"
              >
                Ẩn
              </button>
            </div>
          )}

          {/* 3 Equip Loadout Slots */}
          <section aria-label="3 ô trang bị quân đặc biệt" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#f6f2eb]">
                Ô trang bị ra trận ({equipped.length}/{MAX_EQUIPPED_SPECIAL_PIECES})
              </h3>
              <span className="text-[11px] text-[#9c9489]">
                Tối đa 3 quân đặc biệt mỗi ván
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {Array.from({ length: MAX_EQUIPPED_SPECIAL_PIECES }).map((_, idx) => {
                const slotId = equipped[idx];
                const pieceCfg = slotId
                  ? SPECIAL_WORLD_PIECES.find((p) => p.id === slotId)
                  : null;

                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3 flex flex-col items-center text-center gap-2 min-h-[128px] justify-between ${
                      pieceCfg
                        ? 'bg-[#1c1916] border-[#d4a853]/50'
                        : 'bg-[#141210] border-dashed border-white/[0.12]'
                    }`}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9c9489]">
                      Ô {idx + 1}/3
                    </div>

                    {pieceCfg ? (
                      <>
                        <div className="w-12 h-12 rounded-xl bg-[#2a241e] border border-white/[0.12] flex items-center justify-center">
                          <ChessPiece type={pieceCfg.id} color="white" className="w-10 h-10" />
                        </div>
                        <div className="text-xs font-semibold text-[#f6f2eb]">
                          {pieceCfg.name}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggle(pieceCfg.id)}
                          className="w-full py-1.5 rounded-lg bg-white/[0.06] hover:bg-[#e06c5c]/20 border border-white/[0.1] hover:border-[#e06c5c]/45 text-[11px] font-medium text-[#e6dfd5] hover:text-[#f8c4bd] transition-colors cursor-pointer"
                        >
                          Bỏ trang bị
                        </button>
                      </>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center gap-1 py-2">
                        <div className="w-9 h-9 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center justify-center text-[#5f5952]">
                          <Lock className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="text-[11px] text-[#7e776e]">Ô trống</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Special Pieces Catalog */}
          <section aria-label="Danh sách quân đặc biệt từ World" className="space-y-2.5">
            <h3 className="font-display text-sm font-semibold text-[#f6f2eb]">
              Quân đặc biệt từ World
            </h3>

            <div className="space-y-2">
              {SPECIAL_WORLD_PIECES.map((piece) => {
                const owned = isAdmin || Boolean(progress.unlockedPieces[piece.id]);
                const isEquipped = equipped.includes(piece.id);
                const isFull = !isEquipped && equipped.length >= MAX_EQUIPPED_SPECIAL_PIECES;

                return (
                  <article
                    key={piece.id}
                    className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isEquipped
                        ? 'bg-[#1f1b14] border-[#d4a853]/50'
                        : owned
                          ? 'bg-[#1c1916] border-white/[0.12]'
                          : 'bg-[#141210] border-white/[0.06] opacity-75'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="w-12 h-12 rounded-xl bg-[#2a241e] border border-white/[0.1] flex items-center justify-center">
                          <ChessPiece type={piece.id} color="white" className="w-10 h-10" />
                        </div>
                        <div className="w-12 h-12 rounded-xl bg-[#d6c9b8] border border-black/20 flex items-center justify-center">
                          <ChessPiece type={piece.id} color="black" className="w-10 h-10" />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[#f6f2eb]">
                            {piece.name}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.07] font-mono text-[10px] font-semibold text-[#e8c16d] tabular-nums">
                            {piece.cost} điểm đố
                          </span>
                          {isEquipped ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#d4a853]/20 border border-[#d4a853]/40 text-[10px] font-semibold text-[#e8c16d]">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              Đang trang bị
                            </span>
                          ) : owned ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1cb3a5]/18 border border-[#2ad4c0]/35 text-[10px] font-semibold text-[#7ae6db]">
                              <Sparkles className="w-3 h-3" aria-hidden="true" />
                              {progress.unlockedPieces[piece.id]
                                ? 'Đã chinh phục'
                                : 'Đặc quyền QTV'}
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-[#f08b7d]">
                              Cần phá {piece.sourceLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#9c9489] mt-1 leading-relaxed">
                          {piece.description}
                        </p>
                      </div>
                    </div>

                    <div className="sm:shrink-0">
                      <button
                        type="button"
                        disabled={(!owned && !isEquipped) || isFull}
                        onClick={() => handleToggle(piece.id)}
                        className={`w-full sm:w-auto px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          isEquipped
                            ? 'bg-white/[0.08] hover:bg-[#e06c5c]/22 border border-white/[0.12] hover:border-[#e06c5c]/45 text-[#f3efe9] hover:text-[#f8c4bd] cursor-pointer'
                            : owned && !isFull
                              ? 'bg-[#d4a853] hover:bg-[#e0b868] text-[#141210] cursor-pointer'
                              : 'bg-white/[0.06] text-[#7e776e] cursor-not-allowed'
                        }`}
                      >
                        {isEquipped
                          ? 'Bỏ trang bị'
                          : !owned
                            ? 'Chưa mở khóa'
                            : isFull
                              ? 'Đầy 3/3 ô'
                              : 'Trang bị'}
                      </button>
                    </div>
                  </article>
                );
              })}

              {/* Upcoming World pieces (not yet created — inactive placeholders) */}
              {UPCOMING_PLACEHOLDER_SLOTS.map((slot) => (
                <article
                  key={slot.id}
                  className="rounded-xl border border-white/[0.06] bg-[#141210] p-3.5 flex items-center justify-between gap-3 opacity-60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-dashed border-white/[0.12] flex items-center justify-center text-[#7e776e] shrink-0">
                      <Lock className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[#b7afa4]">
                          {slot.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[10px] font-semibold text-[#9c9489]">
                          Đang tạo
                        </span>
                      </div>
                      <p className="text-xs text-[#7e776e] mt-0.5">
                        {slot.sourceLabel} · {slot.description}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
