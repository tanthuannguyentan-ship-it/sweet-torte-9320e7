import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Bot,
  Check,
  Clock,
  Eye,
  Pencil,
  Plus,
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
import {
  getDefaultMemorableTitle,
  type MemorableMatchEntry,
} from '../matchCollections';

interface MemorableMatchesModalProps {
  entries: MemorableMatchEntry[];
  historyRecords: MatchRecord[];
  onSaveMatch: (record: MatchRecord, title: string, note: string) => void;
  onUpdateMeta: (matchId: string, title: string, note: string) => void;
  onDelete: (matchId: string) => void;
  onOpenMatch: (record: MatchRecord, analyze: boolean) => void;
  onClose: () => void;
}

export function MemorableMatchesModal({
  entries,
  historyRecords,
  onSaveMatch,
  onUpdateMeta,
  onDelete,
  onOpenMatch,
  onClose,
}: MemorableMatchesModalProps) {
  const [showPicker, setShowPicker] = useState<boolean>(false);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string>('');
  const [newTitle, setNewTitle] = useState<string>('');
  const [newNote, setNewNote] = useState<string>('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const savedIds = useMemo(() => new Set(entries.map((e) => e.record.id)), [entries]);
  const unsavedHistory = useMemo(
    () => historyRecords.filter((rec) => !savedIds.has(rec.id)),
    [historyRecords, savedIds]
  );

  const selectedRecord = useMemo(
    () => unsavedHistory.find((r) => r.id === selectedHistoryId) ?? unsavedHistory[0] ?? null,
    [unsavedHistory, selectedHistoryId]
  );

  const handleSaveSelected = () => {
    if (!selectedRecord) return;
    onSaveMatch(
      selectedRecord,
      newTitle.trim() || getDefaultMemorableTitle(selectedRecord),
      newNote.trim()
    );
    setNewTitle('');
    setNewNote('');
    setSelectedHistoryId('');
    setShowPicker(false);
  };

  const startEditing = (entry: MemorableMatchEntry) => {
    setEditingId(entry.record.id);
    setEditTitle(entry.title);
    setEditNote(entry.note);
  };

  const commitEditing = (matchId: string) => {
    onUpdateMeta(matchId, editTitle, editNote);
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="memorable-matches-title"
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#1c1916] border border-[#d4a853]/35 shadow-2xl overflow-hidden text-[#f3efe9] flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="px-5 py-4 border-b border-white/[0.08] bg-[#161412] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#d4a853]/18 border border-[#d4a853]/40 flex items-center justify-center text-[#e8c16d] shrink-0">
              <Bookmark className="w-5 h-5" fill="currentColor" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="memorable-matches-title"
                className="font-display text-lg font-semibold text-[#f6f2eb] leading-tight truncate"
              >
                Ván đấu đáng nhớ
              </h2>
              <p className="text-xs text-[#a8a096] tabular-nums">
                Đã lưu {entries.length} ván đấu
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a853]/18 hover:bg-[#d4a853]/28 border border-[#d4a853]/45 text-xs font-semibold text-[#f3d48b] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Lưu ván mới</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng danh sách ván đáng nhớ"
              className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-[#d5cdc2] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="p-5 overflow-y-auto board-scroll flex flex-col gap-4">
          {showPicker && (
            <div className="rounded-xl bg-[#141210] border border-[#d4a853]/35 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e8c16d]">
                  Chọn ván từ lịch sử để lưu
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPicker(false)}
                  className="text-xs text-[#9c9489] hover:text-[#f3efe9] cursor-pointer"
                >
                  Hủy
                </button>
              </div>

              {unsavedHistory.length === 0 ? (
                <p className="text-xs text-[#9c9489]">
                  {historyRecords.length === 0
                    ? 'Chưa có ván đấu nào trong lịch sử để lưu.'
                    : 'Tất cả ván đấu trong lịch sử hiện tại đã được lưu.'}
                </p>
              ) : (
                <>
                  <label className="flex flex-col gap-1 text-xs text-[#d5cdc2]">
                    <span>Ván đấu</span>
                    <select
                      value={selectedRecord?.id ?? ''}
                      onChange={(e) => setSelectedHistoryId(e.target.value)}
                      className="rounded-lg bg-[#1c1916] border border-white/[0.14] px-3 py-2 text-xs text-[#f6f2eb] focus:outline-none focus:border-[#d4a853]"
                    >
                      {unsavedHistory.map((rec) => {
                        const dateStr = new Date(rec.endedAt || rec.startedAt).toLocaleString('vi-VN', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                        const label = `${getDefaultMemorableTitle(rec)} · ${rec.moveCount} nước (${dateStr})`;
                        return (
                          <option key={rec.id} value={rec.id}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs text-[#d5cdc2]">
                    <span>Tên gợi nhớ (tùy chọn)</span>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder={selectedRecord ? getDefaultMemorableTitle(selectedRecord) : 'VD: Cú lội ngược dòng phút chót'}
                      maxLength={80}
                      className="rounded-lg bg-[#1c1916] border border-white/[0.14] px-3 py-2 text-xs text-[#f6f2eb] placeholder:text-[#7e776e] focus:outline-none focus:border-[#d4a853]"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs text-[#d5cdc2]">
                    <span>Ghi chú kỷ niệm (tùy chọn)</span>
                    <textarea
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Ghi lại khoảnh khắc đáng nhớ hoặc đòn chiến thuật yêu thích..."
                      rows={2}
                      maxLength={220}
                      className="rounded-lg bg-[#1c1916] border border-white/[0.14] px-3 py-2 text-xs text-[#f6f2eb] placeholder:text-[#7e776e] focus:outline-none focus:border-[#d4a853] resize-none"
                    />
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveSelected}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Lưu vào đáng nhớ</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {entries.length === 0 ? (
            <div className="rounded-xl bg-[#141210] border border-white/[0.07] py-12 px-5 text-center flex flex-col items-center gap-2.5">
              <Bookmark className="w-8 h-8 text-[#6b6257]" aria-hidden="true" />
              <p className="text-sm font-medium text-[#d5cdc2]">
                Bạn chưa lưu ván đấu đáng nhớ nào.
              </p>
              <p className="text-xs text-[#8e867c] max-w-sm leading-relaxed">
                Nhấn <strong>Lưu ván mới</strong> ở trên, hoặc nhấn biểu tượng lưu ngay trong Lịch sử ván đấu / màn hình kết thúc ván để giữ lại những trận hay nhất (không bị mất khi xóa lịch sử).
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {entries.map((entry) => {
                const { record } = entry;
                const resMeta = formatMatchResult(record.result);
                const isEditing = editingId === record.id;
                const dateStr = new Date(record.endedAt || entry.savedAt).toLocaleString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <article
                    key={record.id}
                    className="rounded-xl border border-[#d4a853]/30 bg-[#1a1612] p-4 flex flex-col gap-3"
                  >
                    {isEditing ? (
                      <div className="flex flex-col gap-2.5">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          maxLength={80}
                          className="rounded-lg bg-[#141210] border border-[#d4a853]/50 px-3 py-1.5 text-sm font-semibold text-[#f6f2eb] focus:outline-none focus:border-[#d4a853]"
                        />
                        <textarea
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="Thêm ghi chú cho ván đấu..."
                          rows={2}
                          maxLength={220}
                          className="rounded-lg bg-[#141210] border border-white/[0.14] px-3 py-1.5 text-xs text-[#d5cdc2] placeholder:text-[#7e776e] focus:outline-none focus:border-[#d4a853] resize-none"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/[0.1] text-[#b7afa4] hover:text-[#f3efe9] cursor-pointer"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => commitEditing(record.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Lưu</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-semibold text-[#f6e0a8] break-words">
                              {entry.title}
                            </h3>
                            <div className="mt-1 flex items-center gap-2 flex-wrap text-xs">
                              {record.mode === 'bot' ? (
                                <span className="inline-flex items-center gap-1 text-[#d5cdc2]">
                                  <Bot className="w-3.5 h-3.5 text-[#f08b7d]" aria-hidden="true" />
                                  Bot {record.botElo ?? ''} Elo
                                </span>
                              ) : record.mode === 'online' ? (
                                <span className="inline-flex items-center gap-1 text-[#d5cdc2]">
                                  <Users className="w-3.5 h-3.5 text-[#7ae6db]" aria-hidden="true" />
                                  Trực tuyến
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[#d5cdc2]">
                                  <User className="w-3.5 h-3.5 text-[#d4a853]" aria-hidden="true" />
                                  Tự chơi
                                </span>
                              )}
                              <span aria-hidden="true" className="text-[#5e5850]">
                                ·
                              </span>
                              <span className={`font-semibold ${resMeta.className}`}>
                                {resMeta.label}
                              </span>
                              <span aria-hidden="true" className="text-[#5e5850]">
                                ·
                              </span>
                              <span className="text-[11px] text-[#8e867c] tabular-nums">
                                {dateStr}
                              </span>
                            </div>
                          </div>
                          <span className="text-[11px] text-[#9c9489] tabular-nums inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {formatDuration(Math.max(0, record.endedAt - record.startedAt))}
                          </span>
                        </div>

                        {entry.note && (
                          <p className="text-xs text-[#c8c0b4] leading-relaxed rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                            {entry.note}
                          </p>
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
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#17a89c]/18 hover:bg-[#17a89c]/30 border border-[#2ad4c0]/40 text-[#5ce8d7] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Phân tích</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditing(entry)}
                              aria-label="Sửa tên và ghi chú"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#b7afa4] hover:text-[#e8c16d] hover:bg-white/[0.06] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(record.id)}
                              aria-label="Xóa khỏi ván đáng nhớ"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7e776e] hover:text-[#f08b7d] hover:bg-white/[0.06] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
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
