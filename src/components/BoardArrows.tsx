import type { BoardPiecesMap } from '../boardConfig';

export interface BoardArrow {
  from: string;
  to: string;
}

interface BoardArrowsProps {
  arrows: BoardArrow[];
  previewArrow: BoardArrow | null;
  displayFiles: readonly string[];
  displayRanks: readonly number[];
  /** Optional board pieces map so arrows starting from a Knight render as crisp L-shapes. */
  pieces?: BoardPiecesMap;
}

function getSquareGridPos(
  coord: string,
  displayFiles: readonly string[],
  displayRanks: readonly number[]
): { col: number; row: number; x: number; y: number } | null {
  const file = coord[0];
  const rank = Number(coord.slice(1));
  const col = displayFiles.indexOf(file);
  const row = displayRanks.indexOf(rank);
  if (col < 0 || row < 0) return null;
  return { col, row, x: col * 100 + 50, y: row * 100 + 50 };
}

function buildKnightLPath(
  start: { col: number; row: number; x: number; y: number },
  end: { col: number; row: number; x: number; y: number }
): string {
  const dCol = end.col - start.col;
  const dRow = end.row - start.row;
  const absCol = Math.abs(dCol);
  const absRow = Math.abs(dRow);

  // Move 2 squares along the longer axis first, then turn 90° and move 1 square
  const goHorizontalFirst = absCol === 2 && absRow === 1;
  const elbowX = goHorizontalFirst ? end.x : start.x;
  const elbowY = goHorizontalFirst ? start.y : end.y;

  const sdx = elbowX - start.x;
  const sdy = elbowY - start.y;
  const slen = Math.hypot(sdx, sdy) || 1;
  const ux1 = sdx / slen;
  const uy1 = sdy / slen;

  const edx = end.x - elbowX;
  const edy = end.y - elbowY;
  const elen = Math.hypot(edx, edy) || 1;
  const ux2 = edx / elen;
  const uy2 = edy / elen;

  const shaftHalf = 8.5;
  const headHalf = 22;
  const headLen = 36;
  const startOffset = 20;

  const sx = start.x + ux1 * startOffset;
  const sy = start.y + uy1 * startOffset;

  const tipX = end.x - ux2 * 6;
  const tipY = end.y - uy2 * 6;
  const baseX = tipX - ux2 * headLen;
  const baseY = tipY - uy2 * headLen;

  // Perpendicular to a unit vector (ux, uy): both +p1 and +p2 are consistently rotated 90°
  const p1x = -uy1;
  const p1y = ux1;
  const p2x = -uy2;
  const p2y = ux2;

  const startSideA = { x: sx + p1x * shaftHalf, y: sy + p1y * shaftHalf };
  const startSideB = { x: sx - p1x * shaftHalf, y: sy - p1y * shaftHalf };

  // Because u1 ⊥ u2, offset line +p1 always intersects +p2 at elbow + p1*s + p2*s
  const elbowSideA = {
    x: elbowX + p1x * shaftHalf + p2x * shaftHalf,
    y: elbowY + p1y * shaftHalf + p2y * shaftHalf,
  };
  const elbowSideB = {
    x: elbowX - p1x * shaftHalf - p2x * shaftHalf,
    y: elbowY - p1y * shaftHalf - p2y * shaftHalf,
  };

  const baseSideA = { x: baseX + p2x * shaftHalf, y: baseY + p2y * shaftHalf };
  const baseSideB = { x: baseX - p2x * shaftHalf, y: baseY - p2y * shaftHalf };
  const headWingA = { x: baseX + p2x * headHalf, y: baseY + p2y * headHalf };
  const headWingB = { x: baseX - p2x * headHalf, y: baseY - p2y * headHalf };

  return [
    `M ${startSideA.x} ${startSideA.y}`,
    `L ${elbowSideA.x} ${elbowSideA.y}`,
    `L ${baseSideA.x} ${baseSideA.y}`,
    `L ${headWingA.x} ${headWingA.y}`,
    `L ${tipX} ${tipY}`,
    `L ${headWingB.x} ${headWingB.y}`,
    `L ${baseSideB.x} ${baseSideB.y}`,
    `L ${elbowSideB.x} ${elbowSideB.y}`,
    `L ${startSideB.x} ${startSideB.y}`,
    'Z',
  ].join(' ');
}

function ArrowShape({
  from,
  to,
  displayFiles,
  displayRanks,
  pieces,
  isPreview,
}: {
  from: string;
  to: string;
  displayFiles: readonly string[];
  displayRanks: readonly number[];
  pieces?: BoardPiecesMap;
  isPreview: boolean;
}) {
  if (from === to) return null;
  const start = getSquareGridPos(from, displayFiles, displayRanks);
  const end = getSquareGridPos(to, displayFiles, displayRanks);
  if (!start || !end) return null;

  const absCol = Math.abs(end.col - start.col);
  const absRow = Math.abs(end.row - start.row);
  const isKnightMove = (absCol === 1 && absRow === 2) || (absCol === 2 && absRow === 1);
  const isKnightOrigin = pieces?.[from]?.type === 'knight';

  let d: string;

  if (isKnightOrigin && isKnightMove) {
    d = buildKnightLPath(start, end);
  } else {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy);
    if (len < 12) return null;

    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;

    const startOffset = Math.min(20, len * 0.22);
    const sx = start.x + ux * startOffset;
    const sy = start.y + uy * startOffset;

    const headLen = Math.min(44, Math.max(30, len * 0.36));
    const headHalfWidth = 22;
    const shaftHalfWidth = 8.5;

    const tipX = end.x - ux * 6;
    const tipY = end.y - uy * 6;
    const baseX = tipX - ux * headLen;
    const baseY = tipY - uy * headLen;

    d = [
      `M ${sx + px * shaftHalfWidth} ${sy + py * shaftHalfWidth}`,
      `L ${baseX + px * shaftHalfWidth} ${baseY + py * shaftHalfWidth}`,
      `L ${baseX + px * headHalfWidth} ${baseY + py * headHalfWidth}`,
      `L ${tipX} ${tipY}`,
      `L ${baseX - px * headHalfWidth} ${baseY - py * headHalfWidth}`,
      `L ${baseX - px * shaftHalfWidth} ${baseY - py * shaftHalfWidth}`,
      `L ${sx - px * shaftHalfWidth} ${sy - py * shaftHalfWidth}`,
      'Z',
    ].join(' ');
  }

  return (
    <path
      d={d}
      fill={isPreview ? 'rgba(245, 185, 66, 0.68)' : 'rgba(245, 185, 66, 0.86)'}
      stroke="rgba(22, 20, 18, 0.32)"
      strokeWidth={isPreview ? 1.5 : 2}
      strokeLinejoin="round"
    />
  );
}

/**
 * Crisp scalable SVG arrow overlay compatible with both the 8×20 main board
 * and the 8×8 puzzle board. Arrows starting from a Knight automatically bend in an L-shape.
 */
export function BoardArrows({
  arrows,
  previewArrow,
  displayFiles,
  displayRanks,
  pieces,
}: BoardArrowsProps) {
  if (arrows.length === 0 && !previewArrow) return null;

  const cols = displayFiles.length;
  const rows = displayRanks.length;

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${cols * 100} ${rows * 100}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full z-20 drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]"
    >
      {arrows.map((arrow) => (
        <ArrowShape
          key={`${arrow.from}-${arrow.to}`}
          from={arrow.from}
          to={arrow.to}
          displayFiles={displayFiles}
          displayRanks={displayRanks}
          pieces={pieces}
          isPreview={false}
        />
      ))}
      {previewArrow && (
        <ArrowShape
          from={previewArrow.from}
          to={previewArrow.to}
          displayFiles={displayFiles}
          displayRanks={displayRanks}
          pieces={pieces}
          isPreview
        />
      )}
    </svg>
  );
}
