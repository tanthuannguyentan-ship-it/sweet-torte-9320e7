import { useEffect } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Lock,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENTS_LIST,
  BRILLIANT_DARK_FRAME_THRESHOLD,
  BRILLIANT_MASTER_FRAME_THRESHOLD,
  countUnlockedAchievements,
  type AchievementId,
  type AchievementProgressMap,
} from '../achievements';

interface AchievementsModalProps {
  achievements: AchievementProgressMap;
  brilliantMoveCount?: number;
  isAdmin?: boolean;
  onClose: () => void;
}

function AchievementIcon({
  id,
  unlocked,
}: {
  id: AchievementId;
  unlocked: boolean;
}) {
  const iconClass = unlocked ? 'w-5 h-5 text-[#141210]' : 'w-5 h-5 text-[#8e867c]';
  switch (id) {
    case 'checkmate_opponent':
      return <Crown className={iconClass} aria-hidden="true" />;
    case 'play_three_pawn_defense':
      return <Shield className={iconClass} aria-hidden="true" />;
    case 'first_win':
      return <Trophy className={iconClass} aria-hidden="true" />;
    case 'first_brilliant':
      return <Sparkles className={iconClass} aria-hidden="true" />;
  }
}

export function AchievementsModal({
  achievements,
  brilliantMoveCount = 0,
  isAdmin = false,
  onClose,
}: AchievementsModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalCount = ACHIEVEMENTS_LIST.length;
  const unlockedCount = countUnlockedAchievements(achievements);
  const progressPct = Math.round((unlockedCount / totalCount) * 100);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievements-modal-title"
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#1c1916] border border-white/[0.1] shadow-2xl overflow-hidden text-[#f3efe9] flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="px-5 py-4 border-b border-white/[0.08] bg-[#161412] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#d4a853]/18 border border-[#d4a853]/40 flex items-center justify-center text-[#e8c16d] shrink-0">
              <Award className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="achievements-modal-title"
                className="font-display text-lg font-semibold text-[#f6f2eb] leading-tight"
              >
                Thành tựu
              </h2>
              <p className="text-xs text-[#a8a096] tabular-nums">
                Đã đạt {unlockedCount}/{totalCount} thành tựu ({progressPct}%)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng thành tựu"
            className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-[#d5cdc2] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        <div className="p-5 overflow-y-auto board-scroll flex flex-col gap-4">
          {/* Progress Bar */}
          <div className="rounded-xl bg-[#141210] border border-white/[0.07] p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#e6dfd5]">Tiến độ chung</span>
              <span className="font-mono text-[#e8c16d] tabular-nums">
                {unlockedCount} / {totalCount}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-[#d4a853] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Rule notice */}
          <div className="rounded-xl bg-[#d4a853]/10 border border-[#d4a853]/30 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#f0dca9]">
            <Users className="w-4 h-4 text-[#e8c16d] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 leading-relaxed">
              <p>
                Thành tựu 1–3 <strong>chỉ tính khi đấu với người chơi trực tuyến</strong>. Riêng thành tựu <strong>Thiên tài đầu tiên</strong> tính khi máy phân tích công nhận nước đi thiên tài (!!) trong ván đấu với Bot hoặc người chơi.
              </p>
              {isAdmin && (
                <p className="text-[#7ae6db]">
                  Quyền <strong>Quản trị viên</strong> cho phép dùng trước toàn bộ chủ đề bàn cờ, nhưng thành tựu vẫn chỉ hoàn thành khi bạn tự đạt được trong ván đấu.
                </p>
              )}
            </div>
          </div>

          {/* Achievements List */}
          <div className="flex flex-col gap-3">
            {ACHIEVEMENTS_LIST.map((item) => {
              const record = achievements[item.id];
              const unlocked = Boolean(record);
              const unlockedDate = record
                ? new Date(record.unlockedAt).toLocaleDateString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })
                : null;

              return (
                <article
                  key={item.id}
                  className={`rounded-xl border p-4 flex items-start gap-3.5 transition-colors ${
                    unlocked
                      ? 'bg-[#2a241a] border-[#d4a853]/50'
                      : 'bg-[#141210] border-white/[0.07]'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                      unlocked
                        ? 'bg-[#d4a853] border-[#e8c16d]'
                        : 'bg-white/[0.04] border-white/[0.08]'
                    }`}
                  >
                    <AchievementIcon id={item.id} unlocked={unlocked} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#9c9489]">
                          Thành tựu {item.order}
                        </span>
                        <h3
                          className={`text-sm font-semibold mt-0.5 ${
                            unlocked ? 'text-[#f6e0a8]' : 'text-[#f3efe9]'
                          }`}
                        >
                          {item.title}
                        </h3>
                      </div>

                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#349e48]/25 border border-[#4ade80]/40 text-[11px] font-semibold text-[#8bf09e] shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Đã đạt</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[11px] font-medium text-[#9c9489] shrink-0">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          <span>Chưa đạt</span>
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#b7afa4] mt-1.5 leading-relaxed">
                      {item.description}
                    </p>

                    {item.reward && (
                      <p className="text-[11px] text-[#7ae6db] mt-1.5 leading-relaxed">
                        Phần thưởng: {item.reward}
                      </p>
                    )}

                    {item.id === 'first_brilliant' && (
                      <div className="mt-2.5 flex flex-col gap-2">
                        <div className="rounded-lg bg-[#0d1f1d]/70 border border-[#1cb3a5]/30 px-3 py-2 flex flex-col gap-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#c5f3ee] font-medium">
                              Tiến độ mở nút + (khung xanh đậm)
                            </span>
                            <span className="font-mono text-[#2ad4c0] tabular-nums">
                              {Math.min(brilliantMoveCount, BRILLIANT_DARK_FRAME_THRESHOLD)} / {BRILLIANT_DARK_FRAME_THRESHOLD}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                            <div
                              className="h-full bg-[#1cb3a5] transition-all duration-300"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round((brilliantMoveCount / BRILLIANT_DARK_FRAME_THRESHOLD) * 100)
                                )}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="rounded-lg bg-[#061c1f]/85 border border-[#20c4b2]/45 px-3 py-2 flex flex-col gap-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#d7fbf7] font-medium">
                              Bàn cờ Đặc biệt (khung icon !! &amp; nền xanh ngọc)
                            </span>
                            <span className="font-mono text-[#52e6d5] tabular-nums">
                              {Math.min(brilliantMoveCount, BRILLIANT_MASTER_FRAME_THRESHOLD)} / {BRILLIANT_MASTER_FRAME_THRESHOLD}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                            <div
                              className="h-full bg-[#20c4b2] transition-all duration-300"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round((brilliantMoveCount / BRILLIANT_MASTER_FRAME_THRESHOLD) * 100)
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#8e867c]">
                      <span>
                        {unlocked
                          ? `Đạt được ngày ${unlockedDate}`
                          : item.id === 'first_brilliant'
                            ? 'Phân tích ván đấu để máy công nhận nước thiên tài (!!)'
                            : 'Đấu với người chơi để mở khóa'}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <footer className="px-5 py-3 border-t border-white/[0.08] bg-[#161412] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-[#f3efe9] transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </footer>
      </div>
    </div>
  );
}
