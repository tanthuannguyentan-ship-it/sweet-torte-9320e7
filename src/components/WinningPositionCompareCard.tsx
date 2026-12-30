import { useEffect, useRef, useState } from 'react';
import { GitCompareArrows, Loader2 } from 'lucide-react';
import type { MatchRecord, ReplayFrame } from '../matchHistory';
import {
  crossCheckWinningGamePositions,
  type PositionCrossCheckReport,
} from '../positionArchive';

interface WinningPositionCompareCardProps {
  matchId: string;
  frames: ReplayFrame[];
  historyRecords: MatchRecord[];
}

export function WinningPositionCompareCard({
  matchId,
  frames,
  historyRecords,
}: WinningPositionCompareCardProps) {
  const [report, setReport] = useState<PositionCrossCheckReport | null>(null);
  const [checking, setChecking] = useState<boolean>(true);
  const framesRef = useRef<ReplayFrame[]>(frames);
  const historyRef = useRef<MatchRecord[]>(historyRecords);

  useEffect(() => {
    framesRef.current = frames;
  }, [frames]);

  useEffect(() => {
    historyRef.current = historyRecords;
  }, [historyRecords]);

  useEffect(() => {
    let cancelled = false;
    setChecking(true);
    crossCheckWinningGamePositions(matchId, framesRef.current, historyRef.current)
      .then((res) => {
        if (!cancelled) {
          setReport(res);
          setChecking(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReport(null);
          setChecking(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [matchId]);

  if (checking) {
    return (
      <div className="mt-3 rounded-xl bg-[#141210] border border-[#c084fc]/30 px-3 py-2.5 text-left flex items-center gap-2 text-xs text-[#e9d5ff]">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#c084fc] shrink-0" aria-hidden="true" />
        <span>Đang đối chiếu tất cả thế cờ với kho ván đã lưu...</span>
      </div>
    );
  }

  if (!report) return null;

  return (
    <div className="mt-3 rounded-xl bg-[#181421] border border-[#c084fc]/35 p-3 text-left space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#e9d5ff]">
          <GitCompareArrows className="w-3.5 h-3.5 text-[#c084fc] shrink-0" aria-hidden="true" />
          <span>Đối chiếu kho thế cờ</span>
        </span>
        <span className="font-mono text-[10px] text-[#b8aec4] tabular-nums">
          {report.archiveTotalGames.toLocaleString('vi-VN')} ván lưu
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] tabular-nums">
        <div className="rounded-lg bg-[#141210] border border-white/[0.07] py-1.5 px-1">
          <div className="text-[10px] text-[#9c9489]">Đã đối chiếu</div>
          <div className="font-mono font-semibold text-[#f6f2eb]">{report.checkedPositions} thế</div>
        </div>
        <div className="rounded-lg bg-[#141210] border border-[#2ad4c0]/25 py-1.5 px-1">
          <div className="text-[10px] text-[#9c9489]">Trùng khớp</div>
          <div className="font-mono font-semibold text-[#7ae6db]">{report.matchedPositions} thế</div>
        </div>
        <div className="rounded-lg bg-[#141210] border border-[#c084fc]/25 py-1.5 px-1">
          <div className="text-[10px] text-[#9c9489]">Ván trùng</div>
          <div className="font-mono font-semibold text-[#d8b4fe]">{report.matchedGameCount} ván</div>
        </div>
      </div>

      {report.matchedPositions === 0 ? (
        <p className="text-[11px] text-[#b8aec4] leading-snug">
          Không trùng thế cờ nào với{' '}
          {Math.max(0, report.archiveTotalGames - 1).toLocaleString('vi-VN')} ván trước đó (
          {report.archivePlayerGames.toLocaleString('vi-VN')} ván người chơi ·{' '}
          {report.archiveBossLabGames.toLocaleString('vi-VN')} ván Boss Lab). Toàn bộ{' '}
          {report.checkedPositions} thế cờ của chiến thắng này đã được lưu vào kho để đối chiếu lần sau.
        </p>
      ) : (
        <div className="space-y-1 max-h-32 overflow-y-auto board-scroll pr-0.5">
          {report.matches.slice(0, 5).map((m) => (
            <div
              key={m.hash}
              className="rounded-lg bg-[#141210] border border-white/[0.06] px-2 py-1.5 text-[10px] space-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#f3efe9] truncate">
                  Nước #{m.winFrameIndex}: {m.winMoveLabel}
                </span>
                <span className="font-mono text-[#7ae6db] shrink-0 tabular-nums">
                  {m.previousOccurrences} ván trước
                </span>
              </div>
              <div className="text-[#9c9489] truncate">
                {m.matchedGames
                  .slice(0, 2)
                  .map(
                    (g) =>
                      `${g.source === 'boss_lab' ? 'Boss Lab' : g.gameLabel}${
                        g.outcome ? ` (${g.outcome})` : ''
                      }`
                  )
                  .join(' · ')}
              </div>
            </div>
          ))}
          {report.matches.length > 5 && (
            <div className="text-[10px] text-[#9c9489] text-center">
              + {report.matches.length - 5} thế cờ trùng khác trong kho
            </div>
          )}
        </div>
      )}
    </div>
  );
}
