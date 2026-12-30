import { useEffect } from 'react';
import {
  Bookmark,
  Bot,
  Clock,
  Eye,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  formatDuration,
  formatMatchResult,
  type MatchRecord,
} from '../matchHistory';
import type { BrilliantMatchEntry } from '../matchCollections';
import { MoveGradeBadge } from './MoveGradeBadge';

interface BrilliantMatchesModalProps {
  entries: BrilliantMatchEntry[];
  memorableIds: Set<string>;
  onOpenMatch: (record: MatchRecord, analyze: boolean) => void;
  onToggleMemorable: (record: MatchRecord) => void;
  onDelete: (matchId: string) => void;
  onClose: () => void;
}

export function BrilliantMatchesModal({
  entries,
  memorableIds,
  onOpenMatch,
  onToggleMemorable,
  onDelete,
  onClose,
}: BrilliantMatchesModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalBrilliant = entries.reduce((sum, e) => sum + e.brilliantCount, 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="brilliant-matches-title"
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#1c1916] border border-[#1cb3a5]/35 shadow-2xl overflow-hidden text-[#f3efe9] flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="px-5 py-4 border-b border-white/[0.08] bg-[#131d1c] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1cb3a5]/20 border border-[#2ad4c0]/45 flex items-center justify-center shrink-0 p-1.5">
              <MoveGradeBadge grade="brilliant" />
            </div>
            <div className="min-w-0">
              <h2
                id="brilliant-matches-title"
                className="font-display text-lg font-semibold text-[#f6f2eb] leading-tight truncate"
              >
                Ván đi thiên tài
              </h2>
              <p className="text-xs text-[#9edbd5] tabular-nums">
                {entries.length} ván · {totalBrilliant} nước thiên tài (!!)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách ván đi thiên tài"
            className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-[#d5cdc2] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        <div className="p-5 overflow-y-auto board-scroll flex flex-col gap-3">
          {entries.length === 0 ? (
            <div className="rounded-xl bg-[#141210] border border-white/[0.07] py-12 px-5 text-center flex flex-col items-center gap-2.5">
              <div className="w-11 h-11 opacity-55">
                <MoveGradeBadge grade="brilliant" />
              </div>
              <p className="text-sm font-medium text-[#d5cdc2]">
                Chưa có ván nào được ghi nhận nước đi thiên tài (!!).
              </p>
              <p className="text-xs text-[#8e867c] max-w-sm leading-relaxed">
                Sau khi hoàn thành ván đấu với Bot hoặc người chơi, máy phân tích nhanh (hoặc nút Phân tích ván đấu) sẽ tự động lưu lại các ván có nước thiên tài tại đây.
              </p>
            </div>
          ) : (
            entries.map((entry) => {
              const { record, brilliantCount, brilliantMoves } = entry;
              const resMeta = formatMatchResult(record.result);
              const isSaved = memorableIds.has(record.id);
              const dateStr = new Date(record.endedAt || entry.recordedAt).toLocaleString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <article
                  key={record.id}
                  className="rounded-xl border border-[#1cb3a5]/30 bg-[#141b1a] p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {record.mode === 'bot' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f3efe9]">
                            <Bot className="w-3.5 h-3.5 text-[#f08b7d]" aria-hidden="true" />
                            Bot {record.botElo ?? ''} Elo
                          </span>
                        ) : record.mode === 'online' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f3efe9]">
                            <Users className="w-3.5 h-3.5 text-[#7ae6db]" aria-hidden="true" />
                            Trực tuyến
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f3efe9]">
                            <User className="w-3.5 h-3.5 text-[#d4a853]" aria-hidden="true" />
                            Tự chơi
                          </span>
                        )}
                        <span aria-hidden="true" className="text-[#5e5850]">
                          ·
                        </span>
                        <span className={`text-xs font-semibold ${resMeta.className}`}>
                          {resMeta.label}
                        </span>
                        <span aria-hidden="true" className="text-[#5e5850]">
                          ·
                        </span>
                        <span className="text-[11px] text-[#8e867c] tabular-nums">{dateStr}</span>
                      </div>

                      <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[11px] text-[#a8a096] tabular-nums">
                        <span>{record.moveCount} nước</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {formatDuration(Math.max(0, record.endedAt - record.startedAt))}
                        </span>
                      </div>
                    </div>

                    <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1cb3a5]/20 border border-[#2ad4c0]/45 text-xs font-semibold text-[#6eece0] tabular-nums">
                      <span>!!</span>
                      <span>{brilliantCount} nước thiên tài</span>
                    </span>
                  </div>

                  {brilliantMoves.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {brilliantMoves.map((moveLabel, idx) => (
                        <span
                          key={`${record.id}-bm-${idx}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1cb3a5]/12 border border-[#1cb3a5]/30 text-[11px] font-medium text-[#d7f5f1]"
                        >
                          <Sparkles className="w-3 h-3 text-[#2ad4c0] shrink-0" aria-hidden="true" />
                          <span>{moveLabel}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onOpenMatch(record, false)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[#f3efe9] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Xem lại</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenMatch(record, true)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#17a89c]/20 hover:bg-[#17a89c]/32 border border-[#2ad4c0]/45 text-[#5ce8d7] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Phân tích</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleMemorable(record)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                          isSaved
                            ? 'bg-[#d4a853]/20 border-[#d4a853]/50 text-[#f3d48b]'
                            : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.1] text-[#b7afa4]'
                        }`}
                      >
                        <Bookmark
                          className="w-3.5 h-3.5 shrink-0"
                          fill={isSaved ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                        <span>{isSaved ? 'Đã lưu' : 'Đáng nhớ'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(record.id)}
                        aria-label="Xóa khỏi danh sách ván thiên tài"
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7e776e] hover:text-[#f08b7d] hover:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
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
