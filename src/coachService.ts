import { PIECE_LABELS, type BoardPiecesMap, type PieceColor } from './boardConfig';

export interface CoachFeedback {
  tacticalRating: string;
  tacticalEvaluation: string;
  moveExplanation: string;
  coachingTip: string;
}

export interface CoachRequestPayload {
  mode: 'move' | 'live';
  playerColor?: string;
  actor?: string;
  moveLabel?: string;
  gradeLabel?: string;
  gradeSymbol?: string;
  evalBefore?: string;
  evalAfter?: string;
  engineExplanation?: string;
  bestMoveLabel?: string;
  pvLine?: string[];
  topCandidates?: Array<{ move: string; evalActor: number }>;
  boardSummary: string;
  availablePoints?: number;
  inCheckSummary?: string;
  recentMoves?: string[];
  question?: string;
}

export function summarizeBoardForCoach(board: BoardPiecesMap): string {
  const whitePieces: string[] = [];
  const blackPieces: string[] = [];

  const entries = Object.entries(board).sort(([sqA], [sqB]) => {
    const rankA = Number(sqA.slice(1));
    const rankB = Number(sqB.slice(1));
    if (rankA !== rankB) return rankA - rankB;
    return sqA.localeCompare(sqB);
  });

  for (const [coord, piece] of entries) {
    const label = `${PIECE_LABELS[piece.type]} ${coord}`;
    if (piece.color === 'white') {
      whitePieces.push(label);
    } else {
      blackPieces.push(label);
    }
  }

  return [
    `Quân Trắng (${whitePieces.length} quân): ${whitePieces.join(', ') || 'Không có'}`,
    `Quân Đen (${blackPieces.length} quân): ${blackPieces.join(', ') || 'Không có'}`,
  ].join('\n');
}

export function formatActorLabel(actor: 'white' | 'black' | 'system' | PieceColor): string {
  if (actor === 'white') return 'Quân Trắng';
  if (actor === 'black') return 'Quân Đen';
  return 'Hệ thống';
}

export async function requestAiCoach(
  payload: CoachRequestPayload,
  signal?: AbortSignal
): Promise<CoachFeedback> {
  const response = await fetch('/api/coach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const data = (await response.json().catch(() => ({}))) as {
    coach?: CoachFeedback;
    error?: string;
  };

  if (!response.ok || !data.coach) {
    throw new Error(data.error || 'Không thể kết nối tới AI Huấn luyện viên.');
  }

  return data.coach;
}
