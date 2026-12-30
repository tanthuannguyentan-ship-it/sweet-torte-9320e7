import { useState, useEffect, useCallback } from 'react';
import {
  GraduationCap,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Target,
  Lightbulb,
  MessageSquareText,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  isMainKingInCheck,
  type BoardPiecesMap,
  type PieceColor,
} from '../boardConfig';
import { analyzePositionForCoach } from '../analysisEngine';
import {
  formatActorLabel,
  requestAiCoach,
  summarizeBoardForCoach,
  type CoachFeedback,
} from '../coachService';

interface CoachModalProps {
  pieces: BoardPiecesMap;
  playerColor: PieceColor;
  availablePoints: number;
  lastMove?: { from: string; to: string } | null;
  recentMoves: string[];
  onClose: () => void;
}

const QUICK_QUESTIONS = [
  'Đánh giá thế trận hiện tại của mình',
  'Nước đi vừa rồi có hợp lý không?',
  'Mình nên triệu hồi quân gì tiếp theo?',
];

export function CoachModal({
  pieces,
  playerColor,
  availablePoints,
  lastMove,
  recentMoves,
  onClose,
}: CoachModalProps) {
  const [coachFeedback, setCoachFeedback] = useState<CoachFeedback | null>(null);
  const [engineSummary, setEngineSummary] = useState<{
    evalWhite: number;
    bestMoveLabel: string | null;
    searchDepth: number;
  } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [questionInput, setQuestionInput] = useState<string>('');

  const runLiveCoach = useCallback(
    async (customQuestion?: string) => {
      setLoading(true);
      setErrorMsg('');

      try {
        const localEval = analyzePositionForCoach(pieces, playerColor, 4, 170);
        setEngineSummary({
          evalWhite: localEval.evalWhite,
          bestMoveLabel: localEval.bestMoveLabel,
          searchDepth: localEval.searchDepth,
        });

        const whiteCheck = isMainKingInCheck(pieces, 'white');
        const blackCheck = isMainKingInCheck(pieces, 'black');
        const checkSummary = whiteCheck
          ? 'Vua Trắng đang bị chiếu'
          : blackCheck
            ? 'Vua Đen đang bị chiếu'
            : 'Không có Vua nào bị chiếu';

        const lastMoveText =
          recentMoves.length > 0
            ? recentMoves[0]
            : lastMove
              ? `${lastMove.from} → ${lastMove.to}`
              : 'Chưa có nước đi (khởi đầu ván)';

        const evalSign = localEval.evalWhite > 0.05 ? '+' : '';
        const evalStr =
          localEval.evalWhite >= 500
            ? 'Ưu thế chiếu hết cho Trắng'
            : localEval.evalWhite <= -500
              ? 'Ưu thế chiếu hết cho Đen'
              : `${evalSign}${localEval.evalWhite.toFixed(1)} (tính cho Trắng)`;

        const feedback = await requestAiCoach({
          mode: 'live',
          playerColor: formatActorLabel(playerColor),
          moveLabel: lastMoveText,
          evalAfter: evalStr,
          bestMoveLabel: localEval.bestMoveLabel ?? undefined,
          pvLine: localEval.pvLabels,
          topCandidates: localEval.topCandidates,
          boardSummary: summarizeBoardForCoach(pieces),
          availablePoints,
          inCheckSummary: checkSummary,
          recentMoves: [...recentMoves].reverse().slice(-6),
          question: customQuestion?.trim() || undefined,
        });

        setCoachFeedback(feedback);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Không thể lấy phân tích từ AI Huấn luyện viên.';
        setErrorMsg(message);
      } finally {
        setLoading(false);
      }
    },
    [availablePoints, lastMove, pieces, playerColor, recentMoves]
  );

  useEffect(() => {
    runLiveCoach();
  }, [runLiveCoach]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = questionInput.trim();
    if (!q || loading) return;
    runLiveCoach(q);
    setQuestionInput('');
  };

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="coach-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-panel w-full max-w-[540px] max-h-[88vh] rounded-2xl bg-[#1f1b17] border border-[#2ad4c0]/30 shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#17a89c]/20 border border-[#2ad4c0]/45 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5 text-[#5ce8d7]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="coach-modal-title"
                className="font-display text-base sm:text-lg font-semibold text-[#f6f2eb] truncate"
              >
                AI Huấn Luyện Viên
              </h2>
              <p className="text-[11px] text-[#a8a096] truncate">
                Cầm {playerColor === 'white' ? 'Quân Trắng' : 'Quân Đen'} · {availablePoints}đ triệu hồi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => runLiveCoach()}
              disabled={loading}
              aria-label="Phân tích lại"
              title="Phân tích lại"
              className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-[#b7afa4] hover:text-[#5ce8d7] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-45"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng AI Huấn luyện viên"
              className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-[#b7afa4] hover:text-[#f6f2eb] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs sm:text-[13px]">
          {engineSummary && (
            <div className="rounded-xl bg-[#181512] border border-white/[0.08] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
              <span className="text-[#a8a096]">
                Đánh giá thế trận:{' '}
                <strong className="font-mono text-[#f6f2eb]">
                  {engineSummary.evalWhite >= 500
                    ? 'M+'
                    : engineSummary.evalWhite <= -500
                      ? 'M-'
                      : `${engineSummary.evalWhite > 0.05 ? '+' : ''}${engineSummary.evalWhite.toFixed(1)}`}
                </strong>
                <span className="text-[#7e776e] ml-1.5">(Độ sâu {engineSummary.searchDepth})</span>
              </span>
              {engineSummary.bestMoveLabel && (
                <span className="text-[#6bd17b] font-mono font-semibold">
                  Gợi ý mạnh: {engineSummary.bestMoveLabel}
                </span>
              )}
            </div>
          )}

          {loading ? (
            <div className="rounded-xl bg-white/[0.03] border border-[#2ad4c0]/25 p-6 flex flex-col items-center justify-center gap-2.5 text-center">
              <Loader2 className="w-6 h-6 text-[#5ce8d7] animate-spin" aria-hidden="true" />
              <p className="text-xs font-medium text-[#d8d1c7]">
                AI Huấn luyện viên đang phân tích chiến thuật bàn cờ 8×20...
              </p>
            </div>
          ) : errorMsg ? (
            <div className="rounded-xl bg-[#e06c5c]/12 border border-[#e06c5c]/35 p-3.5 flex items-start gap-2.5 text-xs text-[#f08b7d]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Không thể phân tích lúc này</p>
                <p className="text-[#e6b3ab]">{errorMsg}</p>
              </div>
            </div>
          ) : coachFeedback ? (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-[#17a89c]/14 border border-[#2ad4c0]/35 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5ce8d7]">
                    <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Đánh giá chiến thuật</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#17a89c]/25 border border-[#2ad4c0]/40 text-[11px] font-semibold text-[#b8f7ef]">
                    {coachFeedback.tacticalRating}
                  </span>
                </div>
                <p className="text-[#e6dfd5] leading-relaxed">
                  {coachFeedback.tacticalEvaluation}
                </p>
              </div>

              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e8c16d]">
                  <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Phân tích &amp; giải thích nước đi</span>
                </div>
                <p className="text-[#d8d1c7] leading-relaxed">
                  {coachFeedback.moveExplanation}
                </p>
              </div>

              {coachFeedback.coachingTip && (
                <div className="rounded-xl bg-[#d4a853]/12 border border-[#d4a853]/35 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e8c16d]">
                    <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Lời khuyên từ Huấn luyện viên</span>
                  </div>
                  <p className="text-[#f3efe9] leading-relaxed">
                    {coachFeedback.coachingTip}
                  </p>
                </div>
              )}
            </div>
          ) : null}

          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => runLiveCoach(q)}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-[#17a89c]/20 border border-white/[0.1] hover:border-[#2ad4c0]/40 text-[11px] text-[#d8d1c7] hover:text-[#5ce8d7] transition-colors cursor-pointer disabled:opacity-45"
                >
                  {q}
                </button>
              ))}
            </div>

            <form onSubmit={handleAskSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Hỏi AI Huấn luyện viên về chiến thuật..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#161412] border border-white/[0.12] text-xs text-[#f3efe9] placeholder:text-[#7e776e] focus:outline-none focus:border-[#2ad4c0]"
              />
              <button
                type="submit"
                disabled={loading || !questionInput.trim()}
                className="px-3 py-2 rounded-lg bg-[#17a89c] hover:bg-[#1cb3a5] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hỏi</span>
              </button>
            </form>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-[11px] text-[#8e867c] shrink-0">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#5ce8d7]" aria-hidden="true" />
            <span>Phân tích dựa trên tọa độ thật &amp; engine 8×20</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#f3efe9] text-xs font-medium cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
