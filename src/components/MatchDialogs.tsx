import { AlertTriangle, Bookmark, Skull, Sparkles, Trophy } from 'lucide-react';
import type { MatchAnalysisReport } from '../analysisEngine';
import {
  PIECE_LABELS,
  PROMOTION_OPTIONS,
  type PieceColor,
  type PromotionPieceType,
} from '../boardConfig';
import { getBotConfig, type BotDifficultyId } from '../botEngine';
import type { MatchMode, MatchRecord, ReplayFrame } from '../matchHistory';
import { ChessPiece } from './ChessPiece';
import { QuickMatchAnalysis } from './QuickMatchAnalysis';
import { WinningPositionCompareCard } from './WinningPositionCompareCard';

export interface PendingPromotionState {
  from: string;
  to: string;
  color: PieceColor;
}

export interface GameOverDialogState {
  winner: PieceColor;
  reason: string;
  isDraw?: boolean;
}

interface PromotionDialogProps {
  pendingPromotion: PendingPromotionState;
  onPromote: (from: string, to: string, opt: PromotionPieceType) => void;
  onCancel: () => void;
}

export function PromotionDialog({
  pendingPromotion,
  onPromote,
  onCancel,
}: PromotionDialogProps) {
  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Chọn quân phong cấp"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-panel rounded-2xl bg-[#1f1b17] border border-[#d4a853]/45 p-4 shadow-2xl max-w-[320px] w-full"
      >
        <h3 className="text-sm font-semibold text-[#f6f2eb] text-center">
          Chọn quân phong cấp ({pendingPromotion.to})
        </h3>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {PROMOTION_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onPromote(pendingPromotion.from, pendingPromotion.to, opt)}
              className="flex flex-col items-center gap-1 p-2 rounded-xl bg-white/[0.05] hover:bg-[#d4a853]/22 border border-white/[0.12] hover:border-[#d4a853]/65 transition-all cursor-pointer"
            >
              <div className="w-10 h-10 flex items-center justify-center">
                <ChessPiece type={opt} color={pendingPromotion.color} />
              </div>
              <span className="text-[11px] font-medium text-[#f3efe9]">
                {PIECE_LABELS[opt]}
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="mt-3 w-full py-1.5 text-xs text-[#9c9489] hover:text-[#f3efe9] rounded-lg bg-white/[0.04] hover:bg-white/[0.08] cursor-pointer"
        >
          Hủy
        </button>
      </div>
    </div>
  );
}

interface MatchDialogsProps {
  pendingPromotion: PendingPromotionState | null;
  onPromote: (from: string, to: string, opt: PromotionPieceType) => void;
  onCancelPromotion: () => void;
  showResignConfirm: boolean;
  onCancelResign: () => void;
  onConfirmResign: () => void;
  showDrawConfirm: boolean;
  onCancelDraw: () => void;
  onConfirmDraw: () => void;
  opponentDrawOffered: boolean;
  onDeclineOpponentDraw: () => void;
  onAcceptOpponentDraw: () => void;
  gameOverState: GameOverDialogState | null;
  matchMode: MatchMode;
  playerOnlineColor: PieceColor;
  botDifficulty: BotDifficultyId;
  worldBotElo?: number;
  solvedCount: number;
  moveCount: number;
  whiteSummons: number;
  blackSummons: number;
  matchId: string | null;
  matchStartedAt: number | null;
  frames: ReplayFrame[];
  historyRecords: MatchRecord[];
  memorableIds: Set<string>;
  onOpenHistory: (initialId: string | null, autoAnalyze: boolean) => void;
  onQuickAnalysisComplete: (record: MatchRecord, report: MatchAnalysisReport) => void;
  onReplayOrNewMatch: () => void;
  onToggleMemorable: (rec: MatchRecord) => void;
  onRequestExit: () => void;
  showExitConfirm: boolean;
  onCancelExit: () => void;
  onConfirmExit: () => void;
}

export function MatchDialogs({
  pendingPromotion,
  onPromote,
  onCancelPromotion,
  showResignConfirm,
  onCancelResign,
  onConfirmResign,
  showDrawConfirm,
  onCancelDraw,
  onConfirmDraw,
  opponentDrawOffered,
  onDeclineOpponentDraw,
  onAcceptOpponentDraw,
  gameOverState,
  matchMode,
  playerOnlineColor,
  botDifficulty,
  worldBotElo,
  solvedCount,
  moveCount,
  whiteSummons,
  blackSummons,
  matchId,
  matchStartedAt,
  frames,
  historyRecords,
  memorableIds,
  onOpenHistory,
  onQuickAnalysisComplete,
  onReplayOrNewMatch,
  onToggleMemorable,
  onRequestExit,
  showExitConfirm,
  onCancelExit,
  onConfirmExit,
}: MatchDialogsProps) {
  return (
    <>
      {pendingPromotion && (
        <PromotionDialog
          pendingPromotion={pendingPromotion}
          onPromote={onPromote}
          onCancel={onCancelPromotion}
        />
      )}

      {/* Resignation Confirmation Modal */}
      {showResignConfirm && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={onCancelResign}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-panel w-full max-w-[380px] rounded-2xl bg-[#1f1b17] border border-white/[0.12] p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#e06c5c]/15 border border-[#e06c5c]/35 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#f08b7d]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-[#f6f2eb] leading-snug">
                  Bạn có chắc chắn muốn đầu hàng?
                </h2>
                <p className="mt-2 text-sm text-[#b7afa4] leading-relaxed">
                  Ván đấu sẽ được tính là thua và kết quả sẽ được ghi vào lịch sử.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancelResign}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] hover:bg-white/[0.1] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Tiếp tục chơi
              </button>
              <button
                type="button"
                autoFocus
                onClick={onConfirmResign}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#d95f50] hover:bg-[#e56e5f] text-[#fff8f6] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Xác nhận đầu hàng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Draw Agreement Confirmation Modal */}
      {showDrawConfirm && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={onCancelDraw}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-panel w-full max-w-[380px] rounded-2xl bg-[#1f1b17] border border-white/[0.12] p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#d4a853]/15 border border-[#d4a853]/35 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-[#e8c16d]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-[#f6f2eb] leading-snug">
                  Bạn có chắc chắn muốn xin hòa cờ?
                </h2>
                <p className="mt-2 text-sm text-[#b7afa4] leading-relaxed">
                  Ván đấu sẽ kết thúc với kết quả hòa và được ghi nhận vào lịch sử.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancelDraw}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] hover:bg-white/[0.1] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Tiếp tục chơi
              </button>
              <button
                type="button"
                autoFocus
                onClick={onConfirmDraw}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Xác nhận hòa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Opponent Draw Offer Received Modal */}
      {opponentDrawOffered && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={onDeclineOpponentDraw}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-panel w-full max-w-[380px] rounded-2xl bg-[#1f1b17] border border-white/[0.12] p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#d4a853]/15 border border-[#d4a853]/35 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-[#e8c16d]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-[#f6f2eb] leading-snug">
                  Đối thủ xin hòa cờ
                </h2>
                <p className="mt-2 text-sm text-[#b7afa4] leading-relaxed">
                  Đối thủ trực tuyến vừa gửi lời đề nghị hòa ván cờ. Bạn có đồng ý kết thúc hòa không?
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onDeclineOpponentDraw}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] hover:bg-white/[0.1] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Từ chối
              </button>
              <button
                type="button"
                autoFocus
                onClick={onAcceptOpponentDraw}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Đồng ý hòa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Overlay (checkmate / win / loss) */}
      {gameOverState && (() => {
        const myColor: PieceColor = matchMode === 'online' ? playerOnlineColor : 'white';
        const isWin = !gameOverState.isDraw && gameOverState.winner === myColor;
        const summonCountDisplay = myColor === 'black' ? blackSummons : whiteSummons;
        const currentMatchId = matchId || 'latest-match';

        return (
          <div className="animate-modal-backdrop fixed inset-0 z-50 bg-black/72 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="gameover-title"
              className="animate-modal-panel w-full max-w-[420px] max-h-[92vh] overflow-y-auto board-scroll rounded-2xl bg-[#1f1b17] border border-white/[0.14] p-6 shadow-2xl text-center"
            >
              <div
                className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-4 border ${
                  gameOverState.isDraw
                    ? 'bg-[#d4a853]/18 border-[#d4a853]/45 text-[#e8c16d]'
                    : isWin
                      ? 'bg-[#d4a853]/18 border-[#d4a853]/45 text-[#e8c16d]'
                      : 'bg-[#e06c5c]/18 border-[#e06c5c]/45 text-[#f08b7d]'
                }`}
              >
                {gameOverState.isDraw ? (
                  <Sparkles className="w-7 h-7" aria-hidden="true" />
                ) : isWin ? (
                  <Trophy className="w-7 h-7" aria-hidden="true" />
                ) : (
                  <Skull className="w-7 h-7" aria-hidden="true" />
                )}
              </div>

              <h2
                id="gameover-title"
                className="font-display text-2xl font-semibold text-[#f6f2eb]"
              >
                {gameOverState.isDraw ? 'Hòa cờ!' : isWin ? 'Chiến thắng!' : 'Thất bại!'}
              </h2>
              <p className="text-sm text-[#b7afa4] mt-1.5">{gameOverState.reason}</p>

              <div className="mt-4 grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div className="rounded-lg bg-white/[0.04] border border-white/[0.07] py-2 px-1">
                  <div className="text-[10px] text-[#8e867c]">Câu đố</div>
                  <div className="font-mono font-semibold text-[#e8c16d] mt-0.5">
                    {solvedCount}
                  </div>
                </div>
                <div className="rounded-lg bg-white/[0.04] border border-white/[0.07] py-2 px-1">
                  <div className="text-[10px] text-[#8e867c]">Nước đi</div>
                  <div className="font-mono font-semibold text-[#f3efe9] mt-0.5">
                    {moveCount}
                  </div>
                </div>
                <div className="rounded-lg bg-white/[0.04] border border-white/[0.07] py-2 px-1">
                  <div className="text-[10px] text-[#8e867c]">Triệu hồi</div>
                  <div className="font-mono font-semibold text-[#f3efe9] mt-0.5">
                    {summonCountDisplay}
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-[#8e867c] mt-3">
                Ván đấu đã được lưu vào lịch sử để xem lại.
              </p>

              <QuickMatchAnalysis
                matchId={currentMatchId}
                frames={frames}
                playerColor={myColor}
                onAnalysisComplete={(report) => {
                  const id = matchId || `match-${Date.now()}`;
                  onQuickAnalysisComplete(
                    {
                      id,
                      mode: matchMode,
                      playerColor: myColor,
                      result: gameOverState.isDraw ? 'draw' : isWin ? 'win' : 'loss',
                      startedAt: matchStartedAt || Date.now(),
                      endedAt: Date.now(),
                      totalSolved: solvedCount,
                      whiteSummons,
                      blackSummons,
                      moveCount,
                      endReason: gameOverState.reason,
                      frames,
                    },
                    report
                  );
                }}
              />

              {isWin && (
                <WinningPositionCompareCard
                  matchId={currentMatchId}
                  frames={frames}
                  historyRecords={historyRecords}
                />
              )}

              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onOpenHistory(matchId || null, true)}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#17a89c] hover:bg-[#1cb3a5] text-[#ffffff] transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Phân tích ván đấu</span>
                </button>
                <button
                  type="button"
                  onClick={onReplayOrNewMatch}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] transition-colors cursor-pointer"
                >
                  {matchMode === 'online' ? 'Tìm trận mới' : 'Đấu lại'}
                </button>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenHistory(matchId || null, false)}
                    className="py-2 px-1 text-xs font-medium rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] hover:bg-white/[0.1] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Xem lại ván
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const currentId = matchId || `match-${Date.now()}`;
                      const existingRecord =
                        historyRecords.find((r) => r.id === currentId) ?? {
                          id: currentId,
                          mode: matchMode,
                          playerColor: myColor,
                          botDifficulty: matchMode === 'bot' ? botDifficulty : undefined,
                          botElo: matchMode === 'bot' ? worldBotElo ?? getBotConfig(botDifficulty).elo : undefined,
                          result: gameOverState.isDraw ? 'draw' : isWin ? 'win' : 'loss',
                          startedAt: matchStartedAt || Date.now(),
                          endedAt: Date.now(),
                          totalSolved: solvedCount,
                          whiteSummons,
                          blackSummons,
                          moveCount,
                          endReason: gameOverState.reason,
                          frames,
                        };
                      onToggleMemorable(existingRecord);
                    }}
                    className={`py-2 px-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                      memorableIds.has(matchId || '')
                        ? 'bg-[#d4a853]/22 border-[#d4a853]/55 text-[#f3d48b]'
                        : 'border-white/[0.12] bg-white/[0.05] text-[#f3efe9] hover:bg-white/[0.1]'
                    }`}
                  >
                    <Bookmark
                      className="w-3.5 h-3.5 shrink-0"
                      fill={memorableIds.has(matchId || '') ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                    <span>{memorableIds.has(matchId || '') ? 'Đã lưu' : 'Đáng nhớ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRequestExit}
                    className="py-2 px-1 text-xs font-medium rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] hover:bg-white/[0.1] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Về sảnh
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Exit confirmation dialog */}
      {showExitConfirm && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={onCancelExit}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-dialog-title"
            aria-describedby="exit-dialog-desc"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-panel w-full max-w-[380px] rounded-2xl bg-[#1f1b17] border border-white/[0.12] p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#e06c5c]/15 border border-[#e06c5c]/35 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#f08b7d]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="exit-dialog-title"
                  className="font-display text-lg font-semibold text-[#f6f2eb] leading-snug"
                >
                  Bạn có chắc chắn muốn thoát?
                </h2>
                <p
                  id="exit-dialog-desc"
                  className="mt-2 text-sm text-[#b7afa4] leading-relaxed"
                >
                  {solvedCount > 0 ? (
                    <>
                      Nếu thoát ra sảnh, toàn bộ{' '}
                      <span className="font-mono font-semibold text-[#e8c16d] tabular-nums">
                        {solvedCount}
                      </span>{' '}
                      câu đố bạn đã tích lũy sẽ bị mất và đặt lại về{' '}
                      <span className="font-mono font-semibold text-[#f3efe9] tabular-nums">
                        0
                      </span>{' '}
                      khi vào lại.
                    </>
                  ) : (
                    'Nếu thoát ra sảnh, tiến trình phiên đấu hiện tại sẽ được đặt lại từ đầu khi vào lại.'
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                autoFocus
                onClick={onCancelExit}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] hover:bg-white/[0.1] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Ở lại
              </button>
              <button
                type="button"
                onClick={onConfirmExit}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#d95f50] hover:bg-[#e56e5f] text-[#fff8f6] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Thoát &amp; đặt lại
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
