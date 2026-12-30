import {
  BOARD_RANKS,
  FILES,
  INITIAL_PIECES,
  PIECE_MATERIAL_VALUES,
  SUMMON_COSTS,
  applyMainBoardMove,
  canSummonAt,
  findMainKingSquare,
  getMainBoardEndState,
  getMainBoardLegalMoves,
  isMainKingInCheck,
  parseSquare,
  type BoardPiecesMap,
  type MainBoardMove,
  type PieceColor,
  type PromotionPieceType,
  type SummonablePieceType,
} from './boardConfig';
import {
  boardSignature,
  chooseBotMove,
  chooseBotSummon,
  type BotDifficultyId,
} from './botEngine';

export type LobbyFocusZone = 'low' | 'mid' | 'high';

export interface LobbySimState {
  board: BoardPiecesMap;
  whitePoints: number;
  blackPoints: number;
  nextTurn: PieceColor;
  /** Alternating camera POV matching the side acting on each turn. */
  viewOrientation: PieceColor;
  /** Zone ('low' = 1-8, 'mid' = 7-14, 'high' = 13-20) the lobby camera tracks. */
  focusZone: LobbyFocusZone;
  /** Exact board rank (1–20) the POV bot smoothly scrolls/drags the camera to. */
  focusRank: number;
  focusNonce: number;
  /** Randomly chosen winner pushed to deliver a real legal checkmate each match. */
  favoredWinner: PieceColor;
  checkmateWinner: PieceColor | null;
  lastMove: { from: string; to: string } | null;
  moveCount: number;
  whiteSummons: number;
  blackSummons: number;
  captureCount: number;
  hadMidgameClash: boolean;
  whiteRecentHashes: Set<string>;
  blackRecentHashes: Set<string>;
  whiteRecentMoves: MainBoardMove[];
  blackRecentMoves: MainBoardMove[];
  gameOverHoldTicks: number;
  stepCount: number;
}

const GAME_OVER_HOLD_TICKS = 4;
const SAFETY_MAX_STEPS = 220;

function pickRandomColor(): PieceColor {
  return Math.random() < 0.5 ? 'white' : 'black';
}

function mirrorCoordVertically(coord: string): string {
  const pos = parseSquare(coord);
  if (!pos) return coord;
  return `${pos.file}${BOARD_RANKS + 1 - pos.rank}`;
}

function mirrorBoardVertically(board: BoardPiecesMap): BoardPiecesMap {
  const mirrored: BoardPiecesMap = {};
  for (const [sq, piece] of Object.entries(board)) {
    mirrored[mirrorCoordVertically(sq)] = {
      type: piece.type,
      color: piece.color === 'white' ? 'black' : 'white',
    };
  }
  return mirrored;
}

function mirrorMoveVertically(move: MainBoardMove): MainBoardMove {
  return {
    from: mirrorCoordVertically(move.from),
    to: mirrorCoordVertically(move.to),
    promotion: move.promotion,
  };
}

function cloneBoard(board: BoardPiecesMap): BoardPiecesMap {
  const copy: BoardPiecesMap = {};
  for (const [sq, piece] of Object.entries(board)) {
    copy[sq] = { ...piece };
  }
  return copy;
}

function rankToZone(rank: number): LobbyFocusZone {
  if (rank <= 6) return 'low';
  if (rank >= 15) return 'high';
  return 'mid';
}

function clampFocusRank(rank: number): number {
  return Math.max(4, Math.min(BOARD_RANKS - 3, Math.round(rank)));
}

function computeFocusRank(
  board: BoardPiecesMap,
  lastMove: { from: string; to: string } | null,
  checkmateWinner: PieceColor | null,
  viewOrientation: PieceColor,
  actingSide: PieceColor,
  stepCount: number,
  wasCapture: boolean,
  fallbackRank: number
): number {
  const homeRank = viewOrientation === 'white' ? 4 : 17;
  const opp: PieceColor = viewOrientation === 'white' ? 'black' : 'white';

  if (checkmateWinner) {
    const loser: PieceColor = checkmateWinner === 'white' ? 'black' : 'white';
    const loserKing = findMainKingSquare(board, loser);
    const pos = loserKing ? parseSquare(loserKing) : null;
    if (pos) return clampFocusRank(pos.rank);
  }

  // Checks always smoothly drag the camera to the checked King
  if (isMainKingInCheck(board, viewOrientation)) {
    const sq = findMainKingSquare(board, viewOrientation);
    const pos = sq ? parseSquare(sq) : null;
    return clampFocusRank(pos ? pos.rank : homeRank);
  }
  if (isMainKingInCheck(board, opp)) {
    const sq = findMainKingSquare(board, opp);
    const pos = sq ? parseSquare(sq) : null;
    return clampFocusRank(pos ? pos.rank : viewOrientation === 'white' ? 17 : 4);
  }

  if (lastMove) {
    const toPos = parseSquare(lastMove.to);
    if (toPos) {
      // Opponent crossing into our own half always grabs the POV camera
      const crossedToUs =
        actingSide === opp &&
        (viewOrientation === 'white' ? toPos.rank <= 9 : toPos.rank >= 12);

      if (stepCount < 32) {
        if (actingSide === viewOrientation || crossedToUs) {
          return clampFocusRank(toPos.rank);
        }
        // Gentle peek toward home/center instead of snapping to the enemy back rank during early buildup
        return clampFocusRank(fallbackRank * 0.7 + homeRank * 0.3);
      }

      if (actingSide === viewOrientation || wasCapture || crossedToUs) {
        return clampFocusRank(toPos.rank);
      }

      // Subtle smooth drift toward opponent's active move in mid/endgame
      return clampFocusRank(fallbackRank * 0.55 + toPos.rank * 0.45);
    }
  }

  return clampFocusRank(fallbackRank);
}

function squareDistance(a: string, b: string): number {
  const pa = parseSquare(a);
  const pb = parseSquare(b);
  if (!pa || !pb) return 20;
  return Math.abs(pa.rank - pb.rank) + Math.abs(fileIndex(pa.file) - fileIndex(pb.file));
}

function fileIndex(file: string): number {
  return FILES.indexOf(file as (typeof FILES)[number]);
}

function getAllLegalMovesForColor(board: BoardPiecesMap, color: PieceColor): MainBoardMove[] {
  const result: MainBoardMove[] = [];
  for (const [sq, piece] of Object.entries(board)) {
    if (piece.color !== color) continue;
    const targets = getMainBoardLegalMoves(board, sq);
    for (const to of targets) {
      const pos = parseSquare(to);
      if (piece.type === 'pawn' && pos && (pos.rank === 1 || pos.rank === BOARD_RANKS)) {
        result.push({ from: sq, to, promotion: 'queen' });
      } else {
        result.push({ from: sq, to });
      }
    }
  }
  return result;
}

/**
 * Checks if `attacker` has a direct legal checkmate-in-1 move.
 */
function findImmediateMateMove(board: BoardPiecesMap, attacker: PieceColor): MainBoardMove | null {
  const opp: PieceColor = attacker === 'white' ? 'black' : 'white';
  const moves = getAllLegalMovesForColor(board, attacker);
  for (const move of moves) {
    const next = applyMainBoardMove(board, move.from, move.to, move.promotion);
    const end = getMainBoardEndState(next, 0, 0);
    if (end && end.winner === attacker) {
      return move;
    }
    // Also double-check when king is trapped after promotion/capture
    if (isMainKingInCheck(next, opp) && getAllLegalMovesForColor(next, opp).length === 0) {
      return move;
    }
  }
  return null;
}

function chooseOffensiveSummon(
  board: BoardPiecesMap,
  color: PieceColor,
  points: number,
  stepCount: number
): { type: SummonablePieceType; square: string } | null {
  const opp: PieceColor = color === 'white' ? 'black' : 'white';
  const oppKingSq = findMainKingSquare(board, opp);

  let myQueens = 0;
  let myRooks = 0;
  let myHeavies = 0;
  for (const p of Object.values(board)) {
    if (p.color !== color) continue;
    if (p.type === 'queen') {
      myQueens++;
      myHeavies++;
    } else if (p.type === 'rook') {
      myRooks++;
      myHeavies++;
    } else if (p.type === 'knight' || p.type === 'bishop') {
      myHeavies++;
    }
  }

  // Keep the army focused and fast (never flood the board with 6+ Rooks)
  if (myQueens >= 2 && myHeavies >= 4) return null;

  let affordable: SummonablePieceType | null = null;
  if (myQueens < 2) {
    if (points >= SUMMON_COSTS.queen) {
      affordable = 'queen';
    } else if (myRooks < 2 && stepCount < 88 && points >= SUMMON_COSTS.rook) {
      affordable = 'rook';
    } else {
      // Save points up to 20 so the attacker gets decisive Queens cleanly
      return null;
    }
  } else if (myRooks < 2 && points >= SUMMON_COSTS.rook) {
    affordable = 'rook';
  } else if (myHeavies < 4 && points >= SUMMON_COSTS.knight) {
    affordable = 'knight';
  }
  if (!affordable) return null;

  const minR = color === 'white' ? 1 : 18;
  const maxR = color === 'white' ? 3 : 20;
  let bestSq: string | null = null;
  let bestScore = -Infinity;

  for (let rank = minR; rank <= maxR; rank++) {
    for (const file of FILES) {
      const sq = `${file}${rank}`;
      if (!canSummonAt(board, sq, color, affordable)) continue;
      // Prefer open files with no friendly blocker immediately ahead so Queens/Rooks never get trapped on ranks 1-3
      const dir = color === 'white' ? 1 : -1;
      const ahead1 = `${file}${rank + dir}`;
      const ahead2 = `${file}${rank + dir * 2}`;
      const blockedPenalty =
        (board[ahead1]?.color === color ? 20 : 0) +
        (board[ahead2]?.color === color ? 8 : 0);
      const forwardScore = color === 'white' ? rank * 4 : (BOARD_RANKS + 1 - rank) * 4;
      const distPenalty = oppKingSq
        ? Math.abs(fileIndex(file) - fileIndex(oppKingSq[0])) * 1.4
        : 0;
      const noise = Math.random() * 1.2;
      const score = forwardScore - distPenalty - blockedPenalty + noise;
      if (score > bestScore) {
        bestScore = score;
        bestSq = sq;
      }
    }
  }

  return bestSq ? { type: affordable, square: bestSq } : null;
}

function isSquareAttackedBy(board: BoardPiecesMap, targetSq: string, attacker: PieceColor): boolean {
  for (const [sq, piece] of Object.entries(board)) {
    if (piece.color !== attacker) continue;
    const moves = getMainBoardLegalMoves(board, sq);
    if (moves.includes(targetSq)) return true;
  }
  return false;
}

function isDefendedBy(board: BoardPiecesMap, sq: string, color: PieceColor): boolean {
  const piece = board[sq];
  if (!piece || piece.color !== color) return false;
  // Temporarily flip piece color to see if any friendly piece can legally recapture that square
  const testBoard: BoardPiecesMap = {
    ...board,
    [sq]: { type: piece.type, color: color === 'white' ? 'black' : 'white' },
  };
  for (const [fromSq, p] of Object.entries(testBoard)) {
    if (p.color !== color || fromSq === sq) continue;
    if (getMainBoardLegalMoves(testBoard, fromSq).includes(sq)) return true;
  }
  return false;
}

function chooseAttackingMoveForFavored(
  board: BoardPiecesMap,
  attacker: PieceColor,
  recentMoves: MainBoardMove[],
  stepCount: number
): MainBoardMove | null {
  const opp: PieceColor = attacker === 'white' ? 'black' : 'white';
  const mateMove = findImmediateMateMove(board, attacker);
  if (mateMove) return mateMove;

  const oppKingSq = findMainKingSquare(board, opp);
  const oppKingPos = oppKingSq ? parseSquare(oppKingSq) : null;
  const moves = getAllLegalMovesForColor(board, attacker);
  if (moves.length === 0) return null;

  const prevOppKingEscapes = oppKingSq ? getMainBoardLegalMoves(board, oppKingSq).length : 8;
  // Identify if a friendly Queen or Rook is still far away and should join the mating net instead of perpetual checks
  const hasDistantHeavy =
    oppKingSq !== null &&
    Object.entries(board).some(
      ([sq, p]) =>
        p.color === attacker &&
        (p.type === 'queen' || p.type === 'rook') &&
        squareDistance(sq, oppKingSq) > 6
    );

  const lastTwo = recentMoves.slice(-6);
  const scoredCandidates: { move: MainBoardMove; next: BoardPiecesMap; score: number }[] = [];

  for (const move of moves) {
    const piece = board[move.from];
    if (!piece) continue;
    const captured = board[move.to];
    const next = applyMainBoardMove(board, move.from, move.to, move.promotion);

    // Check immediate checkmate directly
    const givesCheck = isMainKingInCheck(next, opp);
    const nextOppKingEscapes = oppKingSq ? getMainBoardLegalMoves(next, oppKingSq).length : 0;
    const oppAllMovesCount =
      givesCheck || nextOppKingEscapes === 0 ? getAllLegalMovesForColor(next, opp).length : 1;

    if (givesCheck && oppAllMovesCount === 0) {
      return move;
    }

    // Avoid accidental stalemate so every match ends in a genuine checkmate
    if (!givesCheck && oppAllMovesCount === 0) {
      continue;
    }

    let score = 0;
    const isAttacked = isSquareAttackedBy(next, move.to, opp);
    const isDefended = isDefendedBy(next, move.to, attacker);
    const pieceVal = PIECE_MATERIAL_VALUES[piece.type];

    if (captured) {
      score += PIECE_MATERIAL_VALUES[captured.type] * 14;
      if (oppKingSq && squareDistance(move.to, oppKingSq) <= 4) {
        score += 40;
      }
    }

    // Strongly protect heavy mating pieces from getting taken for free (especially by the King!)
    if (isAttacked) {
      if (!isDefended) {
        score -= pieceVal * 26;
      } else if (piece.type === 'queen' || piece.type === 'rook') {
        const capVal = captured ? PIECE_MATERIAL_VALUES[captured.type] : 0;
        if (capVal < pieceVal) {
          score -= (pieceVal - capVal) * 2.5;
        }
      }
    }

    if (givesCheck) {
      if (!isAttacked || isDefended) {
        // Avoid perpetual non-mate checks when another Queen/Rook still needs to walk down and close the net
        if (hasDistantHeavy && stepCount >= 86) {
          score += 20;
        } else {
          score += 95;
          score += Math.max(0, 8 - nextOppKingEscapes) * 20;
        }
      } else {
        score -= pieceVal * 12;
      }
    } else if (oppKingSq && (piece.type === 'queen' || piece.type === 'rook' || piece.type === 'bishop' || piece.type === 'knight')) {
      const afterDist = squareDistance(move.to, oppKingSq);
      if (afterDist <= 6 && (!isAttacked || isDefended)) {
        score += (prevOppKingEscapes - nextOppKingEscapes) * 28;
        if (nextOppKingEscapes <= 2) {
          score += (3 - nextOppKingEscapes) * 30;
        }
        const toPos = parseSquare(move.to);
        if (toPos && oppKingPos) {
          const rankDiff = Math.abs(toPos.rank - oppKingPos.rank);
          const fileDiff = Math.abs(fileIndex(toPos.file) - fileIndex(oppKingPos.file));
          if ((piece.type === 'queen' || piece.type === 'rook') && (rankDiff === 1 || fileDiff === 1) && afterDist <= 4) {
            score += 44;
          }
          if (piece.type === 'queen' && isDefended && afterDist <= 2) {
            score += 95;
          }
          if (piece.type === 'queen' && isDefended && (rankDiff === 0 || fileDiff === 0) && afterDist <= 4) {
            score += 65;
          }
        }
      }
    }

    if (move.promotion) {
      score += 130;
    }

    // Converge heavy pieces strongly toward the enemy King's castle (especially distant Queens/Rooks!)
    if (oppKingSq && oppKingPos && piece.type !== 'king') {
      const beforeDist = squareDistance(move.from, oppKingSq);
      const afterDist = squareDistance(move.to, oppKingSq);
      const weight =
        piece.type === 'queen'
          ? 14
          : piece.type === 'rook'
          ? 11
          : piece.type === 'knight' || piece.type === 'bishop'
          ? 5.0
          : 2.2;
      const urgency = stepCount >= 82 ? 1.8 : 1.0;
      score += (beforeDist - afterDist) * weight * urgency;

      // Extra massive pull to march distant Queens/Rooks straight into the mating zone
      if ((piece.type === 'queen' || piece.type === 'rook') && beforeDist > 6 && afterDist < beforeDist) {
        score += hasDistantHeavy && stepCount >= 86 ? 140 : 60;
      }

      if ((piece.type === 'queen' || piece.type === 'rook') && afterDist <= 4 && (!isAttacked || isDefended)) {
        score += (5 - afterDist) * 14;
      }
    }

    // Discourage mindless back-and-forth repetition
    if (lastTwo.some((m) => m.from === move.to && m.to === move.from)) {
      score -= 80;
    }
    if (lastTwo.some((m) => m.from === move.from && m.to === move.to)) {
      score -= 40;
    }

    score += Math.random() * 1.4;
    scoredCandidates.push({ move, next, score });
  }

  if (scoredCandidates.length === 0) return moves[0];
  scoredCandidates.sort((a, b) => b.score - a.score);

  // Fast check: among top 6 candidates in the closing phase, prefer one that sets up immediate mate-in-1 next turn!
  if (stepCount >= 74 && oppKingSq && prevOppKingEscapes <= 4) {
    const checkCount = Math.min(6, scoredCandidates.length);
    for (let i = 0; i < checkCount; i++) {
      const c = scoredCandidates[i];
      if (findImmediateMateMove(c.next, attacker)) {
        c.score += 500;
      }
    }
    scoredCandidates.sort((a, b) => b.score - a.score);
  }

  return scoredCandidates[0].move;
}

function chooseSoftDefenderMove(
  board: BoardPiecesMap,
  defender: PieceColor,
  attacker: PieceColor
): MainBoardMove | null {
  const moves = getAllLegalMovesForColor(board, defender);
  if (moves.length === 0) return null;

  const myKingSq = findMainKingSquare(board, defender);
  const attackerKingSq = findMainKingSquare(board, attacker);
  const inCheck = isMainKingInCheck(board, defender);

  // If in check, pick a legal escape (preferring king moves toward the back rank/corner)
  if (inCheck) {
    let best = moves[0];
    let bestScore = -Infinity;
    for (const move of moves) {
      const piece = board[move.from];
      const pos = parseSquare(move.to);
      let s = 0;
      if (piece?.type === 'king' && pos) {
        s += defender === 'white' ? (9 - pos.rank) * 5 : pos.rank * 5;
        s += Math.abs(fileIndex(pos.file) - 3.5) * 3;
      } else {
        s -= 8;
      }
      s += Math.random() * 1.5;
      if (s > bestScore) {
        bestScore = s;
        best = move;
      }
    }
    return best;
  }

  // Otherwise drift calmly toward edge/corner and avoid snapping up mating heavy pieces
  let best = moves[0];
  let bestScore = -Infinity;
  for (const move of moves) {
    const piece = board[move.from];
    if (!piece) continue;
    let s = 0;
    const captured = board[move.to];
    if (captured) {
      s -= PIECE_MATERIAL_VALUES[captured.type] * 8;
    }
    if (myKingSq && piece.type !== 'king') {
      const before = squareDistance(move.from, myKingSq);
      const after = squareDistance(move.to, myKingSq);
      s += (after - before) * 5;
    }
    if (piece.type === 'pawn') {
      s += 12;
    }
    if (piece.type === 'king' && attackerKingSq) {
      const pos = parseSquare(move.to);
      if (pos) {
        s += defender === 'white' ? (5 - pos.rank) * 4 : (pos.rank - 16) * 4;
        s += Math.abs(fileIndex(pos.file) - 3.5) * 4;
      }
    }
    s += Math.random() * 2;
    if (s > bestScore) {
      bestScore = s;
      best = move;
    }
  }
  return best;
}

export function createInitialLobbySimState(
  prevNonce = 0,
  viewOrientation: PieceColor = 'white'
): LobbySimState {
  const board = cloneBoard(INITIAL_PIECES);
  const favoredWinner = pickRandomColor();
  return {
    board,
    whitePoints: 2,
    blackPoints: 2,
    nextTurn: 'white',
    viewOrientation,
    focusZone: viewOrientation === 'white' ? 'low' : 'high',
    focusRank: viewOrientation === 'white' ? 4 : 17,
    focusNonce: prevNonce + 1,
    favoredWinner,
    checkmateWinner: null,
    lastMove: null,
    moveCount: 0,
    whiteSummons: 0,
    blackSummons: 0,
    captureCount: 0,
    hadMidgameClash: false,
    whiteRecentHashes: new Set<string>(),
    blackRecentHashes: new Set<string>(),
    whiteRecentMoves: [],
    blackRecentMoves: [],
    gameOverHoldTicks: 0,
    stepCount: 0,
  };
}

/**
 * Advances the silent lobby Bot-vs-Bot simulation by one turn:
 * - Keeps ONE side's POV (`viewOrientation`) for the entire match, alternating White/Black each new game.
 * - That POV side drives camera focus ('low' | 'mid' | 'high') naturally across buildup, clash, checks, and checkmate.
 * - Plays a measured opening and center staging phase before ramping up to a guaranteed real legal checkmate.
 */
export function advanceLobbySimulation(
  state: LobbySimState,
  difficulty: BotDifficultyId = 'easy'
): LobbySimState {
  if (state.gameOverHoldTicks > 0) {
    const remaining = state.gameOverHoldTicks - 1;
    if (remaining <= 0) {
      const nextPov: PieceColor = state.viewOrientation === 'white' ? 'black' : 'white';
      return createInitialLobbySimState(state.focusNonce, nextPov);
    }
    return {
      ...state,
      gameOverHoldTicks: remaining,
    };
  }

  const side: PieceColor = state.nextTurn;
  const opp: PieceColor = side === 'white' ? 'black' : 'white';
  const isFavored = side === state.favoredWinner;
  const nextStep = state.stepCount + 1;
  const openingPhase = nextStep < 44;
  const attackPhase = nextStep >= 66;
  const defenderSoftPhase = nextStep >= 76;

  let board = cloneBoard(state.board);
  let whitePoints = state.whitePoints;
  let blackPoints = state.blackPoints;
  let whiteSummons = state.whiteSummons;
  let blackSummons = state.blackSummons;
  let moveCount = state.moveCount;
  let captureCount = state.captureCount;
  let hadMidgameClash = state.hadMidgameClash;
  let lastMove = state.lastMove;
  let wasCapture = false;
  const whiteRecentHashes = new Set(state.whiteRecentHashes);
  const blackRecentHashes = new Set(state.blackRecentHashes);
  let whiteRecentMoves = state.whiteRecentMoves;
  let blackRecentMoves = state.blackRecentMoves;

  // Measured puzzle point income in the opening so armies don't explode too early
  const earned =
    attackPhase && isFavored
      ? 5 + (Math.random() < 0.5 ? 0 : 1)
      : openingPhase
      ? Math.random() < 0.65
        ? 1
        : 2
      : Math.random() < 0.55
      ? 2
      : 3;

  if (side === 'white') {
    whitePoints = Math.min(30, whitePoints + earned);
  } else {
    blackPoints = Math.min(30, blackPoints + earned);
  }

  const ctx = {
    totalMoves: moveCount,
    totalSummons: whiteSummons + blackSummons,
    captureCount,
    hadMidgameClash,
  };

  // 1. Summon step
  let didSummon = false;
  const canDefenderSummon = isFavored || !defenderSoftPhase;
  const sidePoints = side === 'white' ? whitePoints : blackPoints;
  const totalMat = countTotalMaterial(board);

  if (canDefenderSummon && (totalMat < 72 || (attackPhase && isFavored))) {
    if (attackPhase && isFavored) {
      const off = chooseOffensiveSummon(board, side, sidePoints, nextStep);
      if (off && sidePoints >= SUMMON_COSTS[off.type]) {
        if (side === 'white') {
          whitePoints -= SUMMON_COSTS[off.type];
          whiteSummons += 1;
        } else {
          blackPoints -= SUMMON_COSTS[off.type];
          blackSummons += 1;
        }
        board = {
          ...board,
          [off.square]: { type: off.type, color: side },
        };
        lastMove = { from: off.square, to: off.square };
        didSummon = true;
      }
    } else if (side === 'black') {
      const decision = chooseBotSummon(board, blackPoints, difficulty, ctx);
      if (decision && blackPoints >= SUMMON_COSTS[decision.type]) {
        blackPoints -= SUMMON_COSTS[decision.type];
        board = {
          ...board,
          [decision.square]: { type: decision.type, color: 'black' },
        };
        blackSummons += 1;
        lastMove = { from: decision.square, to: decision.square };
        blackRecentHashes.add(boardSignature(board));
        didSummon = true;
      }
    } else {
      const mirrored = mirrorBoardVertically(board);
      const decision = chooseBotSummon(mirrored, whitePoints, difficulty, ctx);
      if (decision && whitePoints >= SUMMON_COSTS[decision.type]) {
        const realSq = mirrorCoordVertically(decision.square);
        whitePoints -= SUMMON_COSTS[decision.type];
        board = {
          ...board,
          [realSq]: { type: decision.type, color: 'white' },
        };
        whiteSummons += 1;
        lastMove = { from: realSq, to: realSq };
        whiteRecentHashes.add(boardSignature(mirrorBoardVertically(board)));
        didSummon = true;
      }
    }
  }

  // Check if summon itself delivered checkmate
  const summonEnd = getMainBoardEndState(board, whitePoints, blackPoints);
  if (summonEnd) {
    const focusRank = computeFocusRank(
      board,
      lastMove,
      summonEnd.winner,
      state.viewOrientation,
      side,
      nextStep,
      false,
      state.focusRank
    );
    const focusZone = rankToZone(focusRank);
    return {
      board,
      whitePoints,
      blackPoints,
      nextTurn: opp,
      viewOrientation: state.viewOrientation,
      focusZone,
      focusRank,
      focusNonce: focusRank !== state.focusRank ? state.focusNonce + 1 : state.focusNonce,
      favoredWinner: state.favoredWinner,
      checkmateWinner: summonEnd.winner,
      lastMove,
      moveCount,
      whiteSummons,
      blackSummons,
      captureCount,
      hadMidgameClash,
      whiteRecentHashes,
      blackRecentHashes,
      whiteRecentMoves,
      blackRecentMoves,
      gameOverHoldTicks: GAME_OVER_HOLD_TICKS,
      stepCount: nextStep,
    };
  }

  // 2. Move step
  if (!didSummon || attackPhase || Math.random() < 0.78) {
    let chosenMove: MainBoardMove | null = null;

    if (attackPhase && isFavored) {
      chosenMove = chooseAttackingMoveForFavored(
        board,
        side,
        side === 'white' ? whiteRecentMoves : blackRecentMoves,
        nextStep
      );
    } else if (!isFavored && nextStep >= 84) {
      chosenMove = chooseSoftDefenderMove(board, side, opp);
    } else if (side === 'black') {
      chosenMove = chooseBotMove(board, difficulty, {
        recentBoardHashes: blackRecentHashes,
        recentMoves: blackRecentMoves,
        ...ctx,
      });
    } else {
      const mirrored = mirrorBoardVertically(board);
      const mirroredMoves = whiteRecentMoves.map(mirrorMoveVertically);
      const raw = chooseBotMove(mirrored, difficulty, {
        recentBoardHashes: whiteRecentHashes,
        recentMoves: mirroredMoves,
        ...ctx,
      });
      if (raw) {
        chosenMove = mirrorMoveVertically(raw);
      }
    }

    if (chosenMove && board[chosenMove.from]?.color === side) {
      wasCapture = Boolean(board[chosenMove.to]);
      const promo: PromotionPieceType | undefined = chosenMove.promotion;
      const nextBoard = applyMainBoardMove(board, chosenMove.from, chosenMove.to, promo);
      board = nextBoard;
      lastMove = { from: chosenMove.from, to: chosenMove.to };
      moveCount += 1;
      if (wasCapture) {
        captureCount += 1;
        if (captureCount >= 2) hadMidgameClash = true;
      }

      if (side === 'black') {
        blackRecentMoves = [...blackRecentMoves.slice(-12), chosenMove];
        blackRecentHashes.add(boardSignature(nextBoard));
      } else {
        whiteRecentMoves = [...whiteRecentMoves.slice(-12), chosenMove];
        whiteRecentHashes.add(boardSignature(mirrorBoardVertically(nextBoard)));
      }
    }
  }

  const endState = getMainBoardEndState(board, whitePoints, blackPoints);
  const checkmateWinner = endState ? endState.winner : null;
  const hitSafetyCap = !endState && nextStep >= SAFETY_MAX_STEPS;

  const focusRank = computeFocusRank(
    board,
    lastMove,
    checkmateWinner,
    state.viewOrientation,
    side,
    nextStep,
    wasCapture,
    state.focusRank
  );
  const focusZone = rankToZone(focusRank);

  return {
    board,
    whitePoints,
    blackPoints,
    nextTurn: opp,
    viewOrientation: state.viewOrientation,
    focusZone,
    focusRank,
    focusNonce: focusRank !== state.focusRank ? state.focusNonce + 1 : state.focusNonce,
    favoredWinner: state.favoredWinner,
    checkmateWinner,
    lastMove,
    moveCount,
    whiteSummons,
    blackSummons,
    captureCount,
    hadMidgameClash,
    whiteRecentHashes,
    blackRecentHashes,
    whiteRecentMoves,
    blackRecentMoves,
    gameOverHoldTicks: checkmateWinner ? GAME_OVER_HOLD_TICKS : hitSafetyCap ? 1 : 0,
    stepCount: nextStep,
  };
}

function countTotalMaterial(board: BoardPiecesMap): number {
  let total = 0;
  for (const p of Object.values(board)) {
    if (p.type !== 'king') {
      total += PIECE_MATERIAL_VALUES[p.type];
    }
  }
  return total;
}
