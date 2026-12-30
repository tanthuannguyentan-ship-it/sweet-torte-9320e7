import { memo, useState, useEffect } from 'react';
import {
  BOARD_THEMES,
  FILES,
  isLightSquare,
  type BoardPiecesMap,
  type BoardThemeId,
  type Orientation,
  type PieceColor,
} from '../boardConfig';
import { ChessPiece } from './ChessPiece';

interface LiveMiniBoardProps {
  pieces: BoardPiecesMap;
  lastMove?: { from: string; to: string } | null;
  themeId?: BoardThemeId;
  orientation?: Orientation;
  playerColor?: PieceColor;
}

export const LiveMiniBoard = memo(function LiveMiniBoard({
  pieces,
  lastMove = null,
  themeId = 'walnut',
  orientation = 'white',
  playerColor,
}: LiveMiniBoardProps) {
  const theme = BOARD_THEMES[themeId] ?? BOARD_THEMES.walnut;
  const [viewTab, setViewTab] = useState<'castle' | 'center'>('castle');
  const [viewOrientation, setViewOrientation] = useState<Orientation>(orientation);

  useEffect(() => {
    setViewOrientation(orientation);
  }, [orientation]);

  const opponentColor: PieceColor = playerColor
    ? playerColor === 'white'
      ? 'black'
      : 'white'
    : orientation === 'black'
      ? 'white'
      : 'black';

  const watchingWhiteCastle = opponentColor === 'white';

  const castleRanks = watchingWhiteCastle
    ? viewOrientation === 'black'
      ? [1, 2, 3, 4, 5, 6, 7, 8]
      : [8, 7, 6, 5, 4, 3, 2, 1]
    : viewOrientation === 'black'
      ? [13, 14, 15, 16, 17, 18, 19, 20]
      : [20, 19, 18, 17, 16, 15, 14, 13];

  const centerRanks =
    viewOrientation === 'black'
      ? [7, 8, 9, 10, 11, 12, 13, 14]
      : [14, 13, 12, 11, 10, 9, 8, 7];

  const activeRanks = viewTab === 'castle' ? castleRanks : centerRanks;
  const displayFiles = viewOrientation === 'white' ? [...FILES] : [...FILES].reverse();

  const castleTabLabel = watchingWhiteCastle ? 'Thành Trắng' : 'Thành Đen';
  const castleRangeLabel = watchingWhiteCastle
    ? 'Hàng 1–8 (Thành Trắng)'
    : 'Hàng 13–20 (Thành Đen)';
  const centerRangeLabel = 'Hàng 7–14 (Trung tâm)';

  return (
    <div className="w-full rounded-xl bg-[#1c1916] border border-white/[0.08] overflow-hidden flex flex-col">
      <div className="px-3 py-2 bg-white/[0.03] border-b border-white/[0.07] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#d4a853] animate-pulse" />
          <span className="text-[11px] font-semibold text-[#f3efe9]">
            Quan sát đối thủ
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewTab('castle')}
            className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors cursor-pointer ${
              viewTab === 'castle'
                ? 'bg-[#d4a853] text-[#161412]'
                : 'bg-white/[0.05] text-[#a8a096] hover:text-[#f3efe9]'
            }`}
          >
            {castleTabLabel}
          </button>
          <button
            type="button"
            onClick={() => setViewTab('center')}
            className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors cursor-pointer ${
              viewTab === 'center'
                ? 'bg-[#d4a853] text-[#161412]'
                : 'bg-white/[0.05] text-[#a8a096] hover:text-[#f3efe9]'
            }`}
          >
            Trung tâm
          </button>
        </div>
      </div>

      <div className="p-2 flex items-center justify-center bg-[#151311]">
        <div
          data-board-theme={themeId}
          className={`board-frame relative w-full max-w-[220px] aspect-[1/1] rounded-md border p-0.5 shadow-inner select-none ${theme.frameClass}`}
        >
          <div className="board-inlay relative w-full h-full rounded-[3px] overflow-hidden border grid grid-cols-8 grid-rows-8">
            {activeRanks.map((rank) =>
              displayFiles.map((file, fileIdx) => {
                const coord = `${file}${rank}`;
                const fileIndexGlobal = FILES.indexOf(file as (typeof FILES)[number]);
                const isLight = isLightSquare(fileIndexGlobal, rank);
                const piece = pieces[coord];
                const isLast =
                  lastMove && (lastMove.from === coord || lastMove.to === coord);

                return (
                  <div
                    key={coord}
                    className={`relative flex items-center justify-center ${
                      isLight ? 'board-sq-light' : 'board-sq-dark'
                    } ${theme.surfaceClass} ${isLast ? 'ring-1 ring-inset ring-[#e8c16d]' : ''}`}
                  >
                    {fileIdx === 0 && (
                      <span
                        className={`absolute top-[1px] left-[2px] text-[7px] font-mono pointer-events-none tabular-nums ${
                          isLight ? 'board-coord-on-light' : 'board-coord-on-dark'
                        }`}
                      >
                        {rank}
                      </span>
                    )}

                    {piece && (
                      <div className="w-[85%] h-[85%] flex items-center justify-center">
                        <ChessPiece type={piece.type} color={piece.color} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="px-3 py-1 bg-white/[0.02] border-t border-white/[0.06] flex items-center justify-between text-[10px] text-[#8e867c]">
        <span>{viewTab === 'castle' ? castleRangeLabel : centerRangeLabel}</span>
        <span>{lastMove ? `${lastMove.from}→${lastMove.to}` : 'Sẵn sàng'}</span>
      </div>
    </div>
  );
});
