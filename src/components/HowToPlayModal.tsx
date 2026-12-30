import { useEffect } from 'react';
import {
  X,
  HelpCircle,
  Crown,
  Puzzle,
  Sparkles,
  Clock,
  ShieldAlert,
  Sword,
} from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

export function HowToPlayModal({ onClose }: HowToPlayModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="howto-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-panel w-full max-w-[520px] max-h-[88vh] rounded-2xl bg-[#1f1b17] border border-white/[0.14] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#d4a853]/18 border border-[#d4a853]/40 flex items-center justify-center shrink-0">
              <HelpCircle className="w-4 h-4 text-[#e8c16d]" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="howto-modal-title"
                className="font-display text-base sm:text-lg font-semibold text-[#f6f2eb]"
              >
                Hướng dẫn cách chơi Chess Legacy
              </h2>
              <p className="text-[11px] text-[#a8a096]">
                Chiến trường 8×20 kết hợp giải đố &amp; triệu hồi quân
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-[#b7afa4] hover:text-[#f6f2eb] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs sm:text-[13px] text-[#d8d1c7] leading-relaxed">
          {/* 1. Mục tiêu & Bàn cờ */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[#f6f2eb]">
              <Crown className="w-4 h-4 text-[#d4a853] shrink-0" aria-hidden="true" />
              <span>1. Bàn cờ 8×20 &amp; Vùng hoạt động của Vua</span>
            </div>
            <p className="text-[#b7afa4]">
              Mỗi bên khởi đầu với 1 quân Vua duy nhất (Trắng tại <strong className="text-[#f3efe9]">e1</strong>, Đen tại <strong className="text-[#f3efe9]">e20</strong>). Mục tiêu là <strong className="text-[#e8c16d]">chiếu hết Vua đối phương</strong>.
            </p>
            <ul className="list-disc pl-4 space-y-1 text-[#b7afa4]">
              <li>Vua Trắng chỉ di chuyển trong <strong className="text-[#f3efe9]">hàng 1–8</strong>; Vua Đen trong <strong className="text-[#f3efe9]">hàng 13–20</strong>.</li>
              <li>Hai quân Vua ở xa nhau nên bạn cần tích điểm để triệu hồi quân tiến công qua khu vực trung tâm (<strong className="text-[#f3efe9]">hàng 7–14</strong>).</li>
            </ul>
          </div>

          {/* 2. Giải đố kiếm điểm */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[#f6f2eb]">
              <Puzzle className="w-4 h-4 text-[#7db580] shrink-0" aria-hidden="true" />
              <span>2. Giải câu đố 8×8 để tích điểm</span>
            </div>
            <p className="text-[#b7afa4]">
              Giải chính xác các bài cờ thế 8×8 bên cạnh bàn cờ chính (Chiếu hết, Khai cuộc, Phòng thủ) để nhận điểm triệu hồi:
            </p>
            <div className="grid grid-cols-3 gap-2 pt-1 text-center tabular-nums">
              <div className="rounded-lg bg-white/[0.04] border border-white/[0.07] py-1.5 px-2">
                <div className="text-[10px] text-[#9c9489]">Dễ</div>
                <div className="font-mono font-bold text-[#9ec49f]">+1đ</div>
              </div>
              <div className="rounded-lg bg-white/[0.04] border border-white/[0.07] py-1.5 px-2">
                <div className="text-[10px] text-[#9c9489]">Vừa</div>
                <div className="font-mono font-bold text-[#e8c16d]">+2đ</div>
              </div>
              <div className="rounded-lg bg-white/[0.04] border border-white/[0.07] py-1.5 px-2">
                <div className="text-[10px] text-[#9c9489]">Khó / Rất khó</div>
                <div className="font-mono font-bold text-[#f08b7d]">+3đ</div>
              </div>
            </div>
          </div>

          {/* 3. Triệu hồi quân */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[#f6f2eb]">
              <Sparkles className="w-4 h-4 text-[#e8c16d] shrink-0" aria-hidden="true" />
              <span>3. Triệu hồi quân &amp; Tốt Công Nhân</span>
            </div>
            <p className="text-[#b7afa4]">
              Chạm hoặc kéo quân từ bảng Triệu hồi đặt vào ô trống ở vùng sân nhà: Trắng tại <strong className="text-[#f3efe9]">hàng 1–3</strong>, Đen tại <strong className="text-[#f3efe9]">hàng 18–20</strong>.
            </p>
            <div className="grid grid-cols-3 gap-1.5 pt-1 text-[11px] tabular-nums">
              <div className="rounded-md bg-white/[0.04] px-2 py-1 flex justify-between">
                <span>Tốt</span>
                <strong className="font-mono text-[#e8c16d]">3đ</strong>
              </div>
              <div className="rounded-md bg-white/[0.04] px-2 py-1 flex justify-between">
                <span>Mã</span>
                <strong className="font-mono text-[#e8c16d]">7đ</strong>
              </div>
              <div className="rounded-md bg-white/[0.04] px-2 py-1 flex justify-between">
                <span>Tượng</span>
                <strong className="font-mono text-[#e8c16d]">7đ</strong>
              </div>
              <div className="rounded-md bg-white/[0.04] px-2 py-1 flex justify-between">
                <span>Xe</span>
                <strong className="font-mono text-[#e8c16d]">10đ</strong>
              </div>
              <div className="rounded-md bg-white/[0.04] px-2 py-1 flex justify-between">
                <span>Hậu</span>
                <strong className="font-mono text-[#e8c16d]">20đ</strong>
              </div>
              <div className="rounded-md bg-white/[0.04] px-2 py-1 flex justify-between">
                <span>Tốt CN</span>
                <strong className="font-mono text-[#e8c16d]">8đ</strong>
              </div>
            </div>
            <p className="text-[11px] text-[#a8a096] pt-1">
              <strong className="text-[#e8c16d]">Tốt Công Nhân</strong> (tối đa 3 quân, 8 điểm đố): chế độ thường tự giải mỗi 3s (Dễ) / 6s (Vừa) / 10s (Khó), giảm 0.5s mỗi quân thêm. Trong <strong className="text-[#7ae6db]">World</strong>: 1 quân 2.5s / 4.5s / 9.5s · 2 quân 1.5s / 3.5s / 8.5s · 3 quân 1s / 3s / 8s.
            </p>
          </div>

          {/* 4. Luật di chuyển đặc biệt */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[#f6f2eb]">
              <Sword className="w-4 h-4 text-[#1cb3a5] shrink-0" aria-hidden="true" />
              <span>4. Tầm đi &amp; Hồi chiêu thời gian thực</span>
            </div>
            <ul className="space-y-1 text-[#b7afa4]">
              <li className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-[#e8c16d] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-[#f3efe9]">Hậu &amp; Xe đi tối đa 4 ô</strong> mỗi nước để cân bằng bản đồ dài 20 hàng.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-[#e8c16d] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-[#f3efe9]">Hồi chiêu 2 giây:</strong> Hai bên cùng hành động theo thời gian thực, mỗi nước đi có 2 giây chờ trước nước tiếp theo.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldAlert className="w-3.5 h-3.5 text-[#f08b7d] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-[#f3efe9]">Khi Vua bị chiếu:</strong> Bạn buộc phải di chuyển Vua để thoát chiếu (được bỏ qua hồi chiêu) và tạm khóa triệu hồi.
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-white/[0.08] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] transition-colors cursor-pointer"
          >
            Đã hiểu, vào chơi
          </button>
        </div>
      </div>
    </div>
  );
}
