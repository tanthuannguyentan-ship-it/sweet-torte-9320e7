import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Crosshair,
  Globe2,
  Lock,
  Play,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  WORLD_DAILY_ATTEMPTS,
  WORLD_ISLANDS,
  isWorldIslandUnlocked,
  isWorldStageUnlocked,
  type WorldIslandId,
  type WorldProgress,
  type WorldStageConfig,
} from '../worldMode';
import { AnalysisLabModal } from './AnalysisLabModal';
import { ChessPiece } from './ChessPiece';

interface WorldModalProps {
  isAdmin: boolean;
  progress: WorldProgress;
  onStartStage: (stage: WorldStageConfig) => void;
  onClose: () => void;
}

export function WorldModal({
  isAdmin,
  progress,
  onStartStage,
  onClose,
}: WorldModalProps) {
  const [selectedIslandId, setSelectedIslandId] = useState<WorldIslandId | null>(null);
  const [showAnalysisLab, setShowAnalysisLab] = useState(false);
  const conqueredCount = Object.values(progress.conqueredIslands).filter(Boolean).length;
  const sniperUnlocked = Boolean(progress.unlockedPieces.sniper);
  const hypnotistUnlocked = Boolean(progress.unlockedPieces.hypnotist);
  const attemptsLeft = progress.attemptsLeft;
  const selectedIsland = selectedIslandId
    ? WORLD_ISLANDS.find((i) => i.id === selectedIslandId && !i.comingSoon) ?? null
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="world-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-[#181512] border border-white/[0.12] text-[#f3efe9] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-[#1f1b17]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1cb3a5]/18 border border-[#2ad4c0]/40 flex items-center justify-center text-[#6eece0] shrink-0">
              <Globe2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="world-modal-title"
                  className="font-display text-lg sm:text-xl font-semibold text-[#f6f2eb]"
                >
                  World
                </h2>
                <span className="px-2 py-0.5 rounded bg-[#d4a853]/18 border border-[#d4a853]/40 text-[10px] font-semibold text-[#e8c16d] uppercase tracking-wider">
                  3 đảo
                </span>
                <span className="px-2 py-0.5 rounded bg-[#1cb3a5]/16 border border-[#2ad4c0]/35 text-[10px] font-semibold text-[#7ae6db]">
                  Đang mở
                </span>
              </div>
              <p className="text-xs text-[#a8a096] mt-0.5">
                Phá đảo theo thứ tự: Đảo 1 → Đảo 2 → Đảo 3 · Chinh phục xong mở khóa quân cờ riêng vĩnh viễn.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng World"
            className="w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center text-[#d8d0c5] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Status Bar: Daily Attempts & Conquest Summary */}
        <div className="px-4 sm:px-6 py-3 bg-[#141210] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1c1916] border border-white/[0.1] tabular-nums">
              <Crosshair className="w-3.5 h-3.5 text-[#e8c16d]" aria-hidden="true" />
              <span className="text-[#c7bfb4]">Lượt hôm nay:</span>
              {isAdmin ? (
                <span className="font-mono font-bold text-sm text-[#6eece0]">
                  Không giới hạn (QTV)
                </span>
              ) : (
                <span
                  className={`font-mono font-bold text-sm ${
                    attemptsLeft > 0 ? 'text-[#7db580]' : 'text-[#f08b7d]'
                  }`}
                >
                  {attemptsLeft}/{WORLD_DAILY_ATTEMPTS}
                </span>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 text-[#b7afa4] tabular-nums">
              <Trophy className="w-3.5 h-3.5 text-[#d4a853]" aria-hidden="true" />
              <span>Đã chinh phục: {conqueredCount}/3 đảo</span>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAnalysisLab(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#a855f7]/20 hover:bg-[#a855f7]/32 border border-[#c084fc]/45 text-[11px] font-semibold text-[#e9d5ff] cursor-pointer transition-colors"
              >
                <Cpu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Phòng Ẩn: 14 Bot Solo (Đợt 100 Ván)</span>
              </button>
            )}
            <p className="text-[11px] text-[#8e867c]">
              {isAdmin
                ? 'QTV được miễn trừ lượt chơi, mở khóa sẵn mọi đảo/màn và sở hữu toàn bộ quân đặc biệt.'
                : 'Mỗi ngày reset về đúng 10 lượt (không cộng dồn). Quân cờ thưởng đã nhận sẽ không bị mất khi hết lượt.'}
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 board-scroll">
          {/* Out of attempts notice (regular players only; admins do not lose attempts) */}
          {!isAdmin && attemptsLeft <= 0 && (
            <div className="rounded-xl bg-[#d4a853]/12 border border-[#d4a853]/40 p-3.5 flex items-start gap-2.5 text-xs text-[#f2d084]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-semibold">Bạn đã dùng hết 10/10 lượt chơi hôm nay</div>
                <p className="mt-0.5 text-[#d9bc79]">
                  Thua hết 10 lượt sẽ không nhận thêm phần thưởng mới. Quay lại ngày mai để được reset đúng 10 lượt.
                  {sniperUnlocked
                    ? ' Quân Bắn Tỉa bạn đã chinh phục vẫn được giữ vĩnh viễn!'
                    : ''}
                </p>
              </div>
            </div>
          )}

          {/* 3 Islands Overview (click an island to reveal its 5 stages) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {WORLD_ISLANDS.map((island) => {
              const unlocked = isWorldIslandUnlocked(progress, island.id, isAdmin);
              const conquered = Boolean(progress.conqueredIslands[island.id]);
              const isSelected = selectedIslandId === island.id;
              const isHypnotistIsland = island.id === 'island_2';
              const interactive = !island.comingSoon;

              const cardClasses = island.comingSoon
                ? 'bg-[#141210] border-white/[0.06] opacity-75 cursor-not-allowed'
                : isSelected
                  ? isHypnotistIsland
                    ? 'bg-[#21162b] border-[#c084fc] ring-2 ring-[#c084fc]/35 cursor-pointer'
                    : 'bg-[#221c13] border-[#d4a853] ring-2 ring-[#d4a853]/35 cursor-pointer'
                  : conquered
                    ? 'bg-[#13211d] border-[#2ad4c0]/45 hover:border-[#2ad4c0] cursor-pointer'
                    : isHypnotistIsland
                      ? 'bg-[#1c1916] border-[#c084fc]/35 hover:border-[#c084fc]/75 cursor-pointer'
                      : 'bg-[#1c1916] border-[#d4a853]/40 hover:border-[#d4a853]/80 cursor-pointer';

              const cardInner = (
                <>
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="text-left">
                      <div
                        className={`text-xs font-semibold uppercase tracking-wider ${
                          isHypnotistIsland ? 'text-[#d8b4fe]' : 'text-[#e8c16d]'
                        }`}
                      >
                        Đảo {island.order}/3
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#f6f2eb] mt-0.5">
                        {island.name.replace(/^Đảo \d+:\s*/, '')}
                      </h3>
                    </div>

                    {island.comingSoon ? (
                      <span className="px-2 py-0.5 rounded bg-white/[0.07] border border-white/[0.1] text-[10px] font-semibold text-[#b7afa4] whitespace-nowrap">
                        Chưa ra mắt
                      </span>
                    ) : conquered ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#1cb3a5]/20 border border-[#2ad4c0]/45 text-[10px] font-semibold text-[#7ae6db] whitespace-nowrap">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        Đã phá đảo
                      </span>
                    ) : unlocked ? (
                      <span className="px-2 py-0.5 rounded bg-[#7db580]/18 border border-[#7db580]/40 text-[10px] font-semibold text-[#9ed4a1] whitespace-nowrap">
                        Đang mở
                      </span>
                    ) : (
                      <Lock className="w-4 h-4 text-[#8e867c] shrink-0" aria-hidden="true" />
                    )}
                  </div>

                  <p className="text-[11px] text-[#9c9489] leading-snug text-left">{island.subtitle}</p>

                  {island.rewardPiece ? (
                    <div className="mt-auto pt-2 border-t border-white/[0.06] w-full space-y-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-lg bg-[#25211c] border border-white/[0.1] flex items-center justify-center shrink-0">
                          <ChessPiece type={island.rewardPiece} color="white" />
                        </div>
                        <div className="min-w-0 text-left">
                          <div className="flex items-center gap-1 text-[11px] font-semibold text-[#f3efe9]">
                            <Sparkles className="w-3 h-3 text-[#6eece0] shrink-0" aria-hidden="true" />
                            <span>
                              Thưởng: {island.rewardPiece === 'sniper' ? 'Bắn Tỉa' : 'Thôi Miên'}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#9c9489]">
                            {(island.rewardPiece === 'sniper' ? sniperUnlocked : hypnotistUnlocked)
                              ? 'Đã sở hữu vĩnh viễn (Trắng/Đen)'
                              : isAdmin
                                ? 'Đặc quyền QTV — đã có sẵn'
                                : 'Chưa chinh phục — chỉ người phá đảo nhận được'}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`flex items-center justify-between text-[11px] font-semibold pt-1 ${
                          isSelected
                            ? isHypnotistIsland
                              ? 'text-[#e9d5ff]'
                              : 'text-[#f2d084]'
                            : 'text-[#b7afa4]'
                        }`}
                      >
                        <span>{isSelected ? 'Đang xem 5 màn chơi' : 'Bấm để xem 5 màn chơi'}</span>
                        {isSelected ? (
                          <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-auto pt-2 border-t border-white/[0.06] w-full text-[11px] text-[#7e776e] flex items-center gap-1.5">
                      <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Đang chưa ra mắt · Mở sau Đảo {island.order - 1}</span>
                    </div>
                  )}
                </>
              );

              return interactive ? (
                <button
                  key={island.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    setSelectedIslandId((prev) => (prev === island.id ? null : island.id))
                  }
                  className={`rounded-xl border p-3.5 flex flex-col gap-2 transition-all text-left ${cardClasses}`}
                >
                  {cardInner}
                </button>
              ) : (
                <div
                  key={island.id}
                  className={`rounded-xl border p-3.5 flex flex-col gap-2 transition-colors ${cardClasses}`}
                >
                  {cardInner}
                </div>
              );
            })}
          </div>

          {/* Selected Island Stages (only shown after clicking an island) */}
          {!selectedIsland ? (
            <div className="rounded-xl border border-dashed border-white/[0.14] bg-[#141210]/70 px-4 py-6 text-center">
              <Globe2 className="w-6 h-6 text-[#6eece0]/75 mx-auto mb-2" aria-hidden="true" />
              <div className="text-sm font-semibold text-[#f3efe9]">
                Chọn một đảo để xem 5 màn chơi
              </div>
              <p className="text-xs text-[#9c9489] mt-1">
                Bấm vào <span className="text-[#e8c16d] font-medium">Đảo 1: Kẻ Bắn Tỉa</span> hoặc{' '}
                <span className="text-[#d8b4fe] font-medium">Đảo 2: Kẻ Thôi Miên</span> ở trên để mở danh sách màn.
              </p>
            </div>
          ) : selectedIsland.id === 'sniper_island' ? (
            <section aria-label="Các màn chơi Đảo 1" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-display text-base font-semibold text-[#f6f2eb]">
                  Đảo 1: Kẻ Bắn Tỉa — 5 Màn Chơi
                </h3>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-[11px] text-[#9c9489]">
                    {isAdmin
                      ? 'QTV: Không mất lượt · Mở tất cả các màn'
                      : 'Mỗi lần vào màn trừ 1 lượt hôm nay'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedIslandId(null)}
                    className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[11px] font-medium text-[#d8d0c5] cursor-pointer transition-colors"
                  >
                    Thu gọn
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {selectedIsland.stages.map((stage) => {
                  const cleared = Boolean(progress.clearedStages[stage.id]);
                  const unlocked = isWorldStageUnlocked(progress, stage, isAdmin);
                  const canPlay = isAdmin || (unlocked && attemptsLeft > 0);

                  return (
                    <article
                      key={stage.id}
                      className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        cleared
                          ? 'bg-[#15201c] border-[#2ad4c0]/35'
                          : unlocked
                            ? 'bg-[#1c1916] border-white/[0.12]'
                            : 'bg-[#141210] border-white/[0.06] opacity-65'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono font-bold text-sm shrink-0 border ${
                            cleared
                              ? 'bg-[#1cb3a5]/20 border-[#2ad4c0]/50 text-[#7ae6db]'
                              : unlocked
                                ? 'bg-[#d4a853]/18 border-[#d4a853]/45 text-[#e8c16d]'
                                : 'bg-white/[0.04] border-white/[0.08] text-[#7e776e]'
                          }`}
                        >
                          {stage.stageNumber}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-[#f6f2eb]">
                              Màn {stage.stageNumber}: {stage.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white/[0.07] font-mono text-[10px] font-semibold text-[#e8c16d] tabular-nums">
                              {stage.elo} Elo
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums ${
                                stage.maxBotSnipers === 0
                                  ? 'bg-white/[0.06] text-[#9c9489]'
                                  : 'bg-[#e06c5c]/18 border border-[#e06c5c]/35 text-[#f3a69b]'
                              }`}
                            >
                              {stage.maxBotSnipers === 0
                                ? 'Chưa có Bắn Tỉa'
                                : `Tối đa ${stage.maxBotSnipers} Bắn Tỉa`}
                            </span>
                            {cleared && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#7ae6db]">
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                Đã thắng
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#9c9489] mt-1 leading-relaxed">
                            {stage.description}
                          </p>
                        </div>
                      </div>

                      <div className="sm:shrink-0">
                        <button
                          type="button"
                          disabled={!canPlay}
                          onClick={() => onStartStage(stage)}
                          className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            canPlay
                              ? 'bg-[#d4a853] hover:bg-[#e0b868] text-[#141210] cursor-pointer'
                              : 'bg-white/[0.06] text-[#7e776e] cursor-not-allowed'
                          }`}
                        >
                          {!unlocked ? (
                            <>
                              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Đang khóa</span>
                            </>
                          ) : !isAdmin && attemptsLeft <= 0 ? (
                            <>
                              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Hết lượt</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                              <span>
                                {isAdmin
                                  ? cleared
                                    ? 'Chơi lại (QTV)'
                                    : 'Chơi ngay (QTV)'
                                  : cleared
                                    ? 'Chơi lại'
                                    : 'Chơi ngay'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : (
            <section aria-label="Các màn chơi Đảo 2" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-display text-base font-semibold text-[#f6f2eb]">
                  Đảo 2: Kẻ Thôi Miên — 5 Màn Chơi
                </h3>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-[11px] text-[#9c9489]">
                    {isAdmin
                      ? 'QTV: Không mất lượt · Mở tất cả các màn'
                      : 'Mở sau khi phá Đảo 1 · -1 lượt mỗi ván'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedIslandId(null)}
                    className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[11px] font-medium text-[#d8d0c5] cursor-pointer transition-colors"
                  >
                    Thu gọn
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {selectedIsland.stages.map((stage) => {
                  const cleared = Boolean(progress.clearedStages[stage.id]);
                  const unlocked = isWorldStageUnlocked(progress, stage, isAdmin);
                  const canPlay = isAdmin || (unlocked && attemptsLeft > 0);
                  const maxHyp = stage.maxBotHypnotists ?? 0;

                  return (
                    <article
                      key={stage.id}
                      className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        cleared
                          ? 'bg-[#201628] border-[#c084fc]/40'
                          : unlocked
                            ? 'bg-[#1c1916] border-white/[0.12]'
                            : 'bg-[#141210] border-white/[0.06] opacity-65'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono font-bold text-sm shrink-0 border ${
                            cleared
                              ? 'bg-[#9333ea]/25 border-[#c084fc]/50 text-[#e9d5ff]'
                              : unlocked
                                ? 'bg-[#a855f7]/18 border-[#c084fc]/45 text-[#d8b4fe]'
                                : 'bg-white/[0.04] border-white/[0.08] text-[#7e776e]'
                          }`}
                        >
                          {stage.stageNumber}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-[#f6f2eb]">
                              Màn {stage.stageNumber}: {stage.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white/[0.07] font-mono text-[10px] font-semibold text-[#e8c16d] tabular-nums">
                              {stage.elo} Elo
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums ${
                                maxHyp === 0
                                  ? 'bg-white/[0.06] text-[#9c9489]'
                                  : 'bg-[#9333ea]/22 border border-[#c084fc]/35 text-[#e9d5ff]'
                              }`}
                            >
                              {maxHyp === 0
                                ? 'Chưa có Thôi Miên'
                                : `Tối đa ${maxHyp} Thôi Miên`}
                            </span>
                            {cleared && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#d8b4fe]">
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                Đã thắng
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#9c9489] mt-1 leading-relaxed">
                            {stage.description}
                          </p>
                        </div>
                      </div>

                      <div className="sm:shrink-0">
                        <button
                          type="button"
                          disabled={!canPlay}
                          onClick={() => onStartStage(stage)}
                          className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            canPlay
                              ? 'bg-[#a855f7] hover:bg-[#b86ef8] text-[#141210] cursor-pointer'
                              : 'bg-white/[0.06] text-[#7e776e] cursor-not-allowed'
                          }`}
                        >
                          {!unlocked ? (
                            <>
                              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Đang khóa</span>
                            </>
                          ) : !isAdmin && attemptsLeft <= 0 ? (
                            <>
                              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Hết lượt</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                              <span>
                                {isAdmin
                                  ? cleared
                                    ? 'Chơi lại (QTV)'
                                    : 'Chơi ngay (QTV)'
                                  : cleared
                                    ? 'Chơi lại'
                                    : 'Chơi ngay'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Island 1 & 2 Reward Preview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <section className="rounded-xl bg-[#1c1916] border border-white/[0.08] p-4 flex items-center gap-3.5">
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="w-12 h-12 rounded-xl bg-[#2a241e] border border-white/[0.1] flex items-center justify-center">
                  <ChessPiece type="sniper" color="white" className="w-10 h-10" />
                </div>
                <div className="w-12 h-12 rounded-xl bg-[#d6c9b8] border border-black/20 flex items-center justify-center">
                  <ChessPiece type="sniper" color="black" className="w-10 h-10" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#f6f2eb]">
                  Thưởng Đảo 1: Bắn Tỉa (12 điểm)
                </div>
                <p className="text-[11px] text-[#a8a096] mt-0.5 leading-snug">
                  Áo choàng ngược màu, súng chéo (/). Đi/lùi 1 ô, bắn tầm 5 ô đứng yên (hồi 5s).
                </p>
              </div>
            </section>

            <section className="rounded-xl bg-[#1c1916] border border-[#c084fc]/25 p-4 flex items-center gap-3.5">
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="w-12 h-12 rounded-xl bg-[#2a241e] border border-white/[0.1] flex items-center justify-center">
                  <ChessPiece type="hypnotist" color="white" className="w-10 h-10" />
                </div>
                <div className="w-12 h-12 rounded-xl bg-[#d6c9b8] border border-black/20 flex items-center justify-center">
                  <ChessPiece type="hypnotist" color="black" className="w-10 h-10" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#f6f2eb]">
                  Thưởng Đảo 2: Thôi Miên (15 điểm)
                </div>
                <p className="text-[11px] text-[#a8a096] mt-0.5 leading-snug">
                  Mũ phù thủy ngược màu. Biến đối thủ thành đồng đội 30s, tự đi mỗi 2s không mất lượt!
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>

      {isAdmin && showAnalysisLab && (
        <AnalysisLabModal onClose={() => setShowAnalysisLab(false)} />
      )}
    </div>
  );
}
