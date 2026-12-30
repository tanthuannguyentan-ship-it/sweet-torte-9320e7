import { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  X,
  ArrowRight,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Coins,
  Shield,
  Zap
} from 'lucide-react';
import {
  BOARD_RANKS,
  applyMainBoardMove,
  parseSquare,
  type BoardThemeId,
  type BoardPiecesMap,
  type Orientation,
  INITIAL_PIECES,
} from '../boardConfig';
import { ChessBoard } from './ChessBoard';
import { MoveGradeBadge } from './MoveGradeBadge';
import { playWoodTap } from '../sound';
import type { BoardArrow } from './BoardArrows';

interface StudyModalProps {
  isOpen: boolean;
  themeId: BoardThemeId;
  soundEnabled: boolean;
  onClose: () => void;
  onStartOpeningGame: (openingId: string) => void;
}

export interface DemoFrame {
  stepNumber: number;
  phaseTitle: string;
  badgeLabel: string;
  pointsAccumulated: number;
  highlightedStepIdx: number;
  board: BoardPiecesMap;
  lastMove: { from: string; to: string } | null;
  markedSquares: string[];
  arrows: BoardArrow[];
  explanation: string;
  /** Optional board rank (1–20) to smoothly scroll into view during this step. */
  focusRank?: number;
}

interface OpeningLesson {
  id: string;
  stage: 'opening' | 'middlegame';
  name: string;
  category: string;
  difficulty: string;
  description: string;
  steps: string[];
  whiteDemoFrames: DemoFrame[];
  blackDemoFrames: DemoFrame[];
  textbookMoveText: string;
}

const WHITE_DEMO_FRAMES: DemoFrame[] = [
  {
    stepNumber: 0,
    phaseTitle: 'Bàn cờ ban đầu',
    badgeLabel: 'Khởi đầu',
    pointsAccumulated: 0,
    highlightedStepIdx: 0,
    board: {
      e1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
    },
    lastMove: null,
    markedSquares: ['e1'],
    arrows: [],
    explanation:
      'Ván cờ bắt đầu trên bàn cờ 8×20. Vua Trắng ở e1, Vua Đen ở e20. Ban đầu sân nhà hoàn toàn trống trải, cần giải câu đố để chuẩn bị triển khai phòng thủ.',
  },
  {
    stepNumber: 1,
    phaseTitle: 'Bước 1: Tích trữ 9 điểm câu đố',
    badgeLabel: 'Tích lũy 9đ',
    pointsAccumulated: 9,
    highlightedStepIdx: 0,
    board: {
      e1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
    },
    lastMove: null,
    markedSquares: ['e1', 'f1'],
    arrows: [{ from: 'e1', to: 'f1' }],
    explanation:
      'Giải các thế cờ giải đố nhanh bên cạnh để tích lũy đủ 9 điểm triệu hồi (mỗi quân Tốt tiêu tốn 3 điểm, cần 3 quân = 9 điểm).',
  },
  {
    stepNumber: 2,
    phaseTitle: 'Bước 2.1: Di chuyển Vua sang F1',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 9,
    highlightedStepIdx: 1,
    board: {
      f1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
    },
    lastMove: { from: 'e1', to: 'f1' },
    markedSquares: ['f1', 'g1'],
    arrows: [{ from: 'f1', to: 'g1' }],
    explanation:
      'Nước đi sách giáo khoa: Vua đi 1 bước từ e1 sang f1 theo đúng luật di chuyển của Vua, chuẩn bị tiến tiếp vào góc g1 an toàn.',
  },
  {
    stepNumber: 3,
    phaseTitle: 'Bước 2.2: Di chuyển Vua tiếp vào G1',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 9,
    highlightedStepIdx: 1,
    board: {
      g1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
    },
    lastMove: { from: 'f1', to: 'g1' },
    markedSquares: ['g1', 'f2', 'g2', 'h2'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa: Vua tiếp tục đi 1 bước từ f1 vào góc g1, chính thức nhập góc ẩn nấp an toàn tránh xa trung tâm và dọn đường triệu hồi 3 tốt.',
  },
  {
    stepNumber: 4,
    phaseTitle: 'Bước 3.1: Triệu hồi Tốt f2',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 6,
    highlightedStepIdx: 2,
    board: {
      g1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
      f2: { type: 'pawn', color: 'white' },
    },
    lastMove: null,
    markedSquares: ['f2', 'g1'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa: Triệu hồi quân Tốt đầu tiên vào ô f2 (hàng ngang số 2), khóa chặt hành lang cột F và bảo vệ sườn bên cho Vua G1.',
  },
  {
    stepNumber: 5,
    phaseTitle: 'Bước 3.2: Triệu hồi Tốt g2',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 3,
    highlightedStepIdx: 2,
    board: {
      g1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
      f2: { type: 'pawn', color: 'white' },
      g2: { type: 'pawn', color: 'white' },
    },
    lastMove: null,
    markedSquares: ['g2', 'g1'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa: Triệu hồi quân Tốt thứ hai vào ô g2 (hàng ngang số 2), tạo lá chắn chốt thép trực diện trước mặt Vua G1.',
  },
  {
    stepNumber: 6,
    phaseTitle: 'Bước 3.3: Triệu hồi Tốt h2 — Hoàn tất chiến lũy!',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 0,
    highlightedStepIdx: 2,
    board: {
      g1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
      f2: { type: 'pawn', color: 'white' },
      g2: { type: 'pawn', color: 'white' },
      h2: { type: 'pawn', color: 'white' },
    },
    lastMove: null,
    markedSquares: ['f2', 'g2', 'h2', 'g1'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa: Triệu hồi quân Tốt thứ ba vào ô h2. Hoàn thiện chiến lũy tam giác 3 tốt F2-G2-H2 che chở toàn diện cho Vua G1, bất khả xâm phạm!',
  },
];

const BLACK_DEMO_FRAMES: DemoFrame[] = [
  {
    stepNumber: 0,
    phaseTitle: 'Bàn cờ ban đầu',
    badgeLabel: 'Khởi đầu',
    pointsAccumulated: 0,
    highlightedStepIdx: 0,
    board: {
      e1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
    },
    lastMove: null,
    markedSquares: ['e20'],
    arrows: [],
    explanation:
      'Ván cờ bắt đầu trên bàn cờ 8×20. Vua Đen xuất phát tại ô e20. Tích lũy 9 điểm câu đố từ giải đố mini để bắt đầu dựng thế trận.',
  },
  {
    stepNumber: 1,
    phaseTitle: 'Bước 1: Tích trữ 9 điểm câu đố',
    badgeLabel: 'Tích lũy 9đ',
    pointsAccumulated: 9,
    highlightedStepIdx: 0,
    board: {
      e1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
    },
    lastMove: null,
    markedSquares: ['e20', 'f20'],
    arrows: [{ from: 'e20', to: 'f20' }],
    explanation:
      'Giải đố nhanh kiếm 9 điểm triệu hồi chuẩn bị cho đợt triển khai 3 quân Tốt phòng thủ vững chắc.',
  },
  {
    stepNumber: 2,
    phaseTitle: 'Bước 2.1: Di chuyển Vua sang F20',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 9,
    highlightedStepIdx: 1,
    board: {
      e1: { type: 'king', color: 'white' },
      f20: { type: 'king', color: 'black' },
    },
    lastMove: { from: 'e20', to: 'f20' },
    markedSquares: ['f20', 'g20'],
    arrows: [{ from: 'f20', to: 'g20' }],
    explanation:
      'Nước đi sách giáo khoa: Vua Đen di chuyển 1 ô từ e20 sang f20 theo đúng luật cờ, chuẩn bị tiến tiếp vào góc g20 an toàn.',
  },
  {
    stepNumber: 3,
    phaseTitle: 'Bước 2.2: Di chuyển Vua tiếp vào G20',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 9,
    highlightedStepIdx: 1,
    board: {
      e1: { type: 'king', color: 'white' },
      g20: { type: 'king', color: 'black' },
    },
    lastMove: { from: 'f20', to: 'g20' },
    markedSquares: ['g20', 'f19', 'g19', 'h19'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa: Vua Đen tiếp tục tiến 1 ô từ f20 vào góc g20, chính thức ẩn náu an toàn tại góc sân nhà và dọn đường triệu hồi 3 tốt.',
  },
  {
    stepNumber: 4,
    phaseTitle: 'Bước 3.1: Triệu hồi Tốt f19',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 6,
    highlightedStepIdx: 2,
    board: {
      e1: { type: 'king', color: 'white' },
      g20: { type: 'king', color: 'black' },
      f19: { type: 'pawn', color: 'black' },
    },
    lastMove: null,
    markedSquares: ['f19', 'g20'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa: Triệu hồi quân Tốt đầu tiên vào ô f19 (hàng ngang số 19), bảo vệ sườn bên cho Vua G20.',
  },
  {
    stepNumber: 5,
    phaseTitle: 'Bước 3.2: Triệu hồi Tốt g19',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 3,
    highlightedStepIdx: 2,
    board: {
      e1: { type: 'king', color: 'white' },
      g20: { type: 'king', color: 'black' },
      f19: { type: 'pawn', color: 'black' },
      g19: { type: 'pawn', color: 'black' },
    },
    lastMove: null,
    markedSquares: ['g19', 'g20'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa: Triệu hồi quân Tốt thứ hai vào ô g19 (hàng ngang số 19), chốt chặt mặt tiền của Vua G20.',
  },
  {
    stepNumber: 6,
    phaseTitle: 'Bước 3.3: Triệu hồi Tốt h19 — Hoàn tất chiến lũy!',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 0,
    highlightedStepIdx: 2,
    board: {
      e1: { type: 'king', color: 'white' },
      g20: { type: 'king', color: 'black' },
      f19: { type: 'pawn', color: 'black' },
      g19: { type: 'pawn', color: 'black' },
      h19: { type: 'pawn', color: 'black' },
    },
    lastMove: null,
    markedSquares: ['f19', 'g19', 'h19', 'g20'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa: Triệu hồi quân Tốt thứ ba vào ô h19. Hoàn thành trọn vẹn chiến lũy phòng thủ 3 tốt F19-G19-H19 cho Đen!',
  },
];

// Variant demo frames for pushing one of the 3 pawns (e.g. F pawn f2 -> f3) to prevent back-rank checkmate threats
const WHITE_VARIANT_DEMO_FRAMES: DemoFrame[] = [
  {
    stepNumber: 0,
    phaseTitle: 'Đã hoàn tất phòng thủ 3 tốt',
    badgeLabel: 'Khởi đầu biến thể',
    pointsAccumulated: 0,
    highlightedStepIdx: 0,
    board: {
      g1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
      f2: { type: 'pawn', color: 'white' },
      g2: { type: 'pawn', color: 'white' },
      h2: { type: 'pawn', color: 'white' },
    },
    lastMove: null,
    markedSquares: ['f2', 'g1'],
    arrows: [{ from: 'f2', to: 'f3' }],
    explanation:
      'Khi đối thủ đe dọa chiếu hết đáy bàn cờ (back-rank mate), ta triển khai biến thể đẩy tốt phòng thủ bằng cách đẩy 1 trong 3 tốt lên 1 ô.',
  },
  {
    stepNumber: 1,
    phaseTitle: 'Biến thể: Đẩy tốt F lên 1 nước (f2 → f3)',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 0,
    highlightedStepIdx: 1,
    board: {
      g1: { type: 'king', color: 'white' },
      e20: { type: 'king', color: 'black' },
      f3: { type: 'pawn', color: 'white' },
      g2: { type: 'pawn', color: 'white' },
      h2: { type: 'pawn', color: 'white' },
    },
    lastMove: { from: 'f2', to: 'f3' },
    markedSquares: ['f3', 'g1'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa chống chiếu hết: Đẩy tốt F từ f2 lên f3 (hoặc g2 lên g3 / h2 lên h3) tạo lối thoát ô hở cho Vua G1 hoặc ngăn chặn đường tấn công của Hậu/Xe đối phương.',
  },
];

const BLACK_VARIANT_DEMO_FRAMES: DemoFrame[] = [
  {
    stepNumber: 0,
    phaseTitle: 'Đã hoàn tất phòng thủ 3 tốt (Đen)',
    badgeLabel: 'Khởi đầu biến thể',
    pointsAccumulated: 0,
    highlightedStepIdx: 0,
    board: {
      e1: { type: 'king', color: 'white' },
      g20: { type: 'king', color: 'black' },
      f19: { type: 'pawn', color: 'black' },
      g19: { type: 'pawn', color: 'black' },
      h19: { type: 'pawn', color: 'black' },
    },
    lastMove: null,
    markedSquares: ['f19', 'g20'],
    arrows: [{ from: 'f19', to: 'f18' }],
    explanation:
      'Đối với quân Đen, khi gặp đe dọa chiếu hết đáy bàn cờ, ta áp dụng biến thể đẩy một trong ba tốt F, G, H lên 1 ô.',
  },
  {
    stepNumber: 1,
    phaseTitle: 'Biến thể: Đẩy tốt F lên 1 nước (f19 → f18)',
    badgeLabel: 'Nước đi sách giáo khoa',
    pointsAccumulated: 0,
    highlightedStepIdx: 1,
    board: {
      e1: { type: 'king', color: 'white' },
      g20: { type: 'king', color: 'black' },
      f18: { type: 'pawn', color: 'black' },
      g19: { type: 'pawn', color: 'black' },
      h19: { type: 'pawn', color: 'black' },
    },
    lastMove: { from: 'f19', to: 'f18' },
    markedSquares: ['f18', 'g20'],
    arrows: [],
    explanation:
      'Nước đi sách giáo khoa chống chiếu hết: Đẩy tốt f19 lên f18 (hoặc g19 lên g18 / h19 lên h18) tạo khoảng không thoát hiểm cho Vua G20 và bẻ gãy đòn chiếu hết.',
  },
];

function mirrorCoordVertically(coord: string): string {
  const parsed = parseSquare(coord);
  if (!parsed) return coord;
  return `${parsed.file}${BOARD_RANKS + 1 - parsed.rank}`;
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

function cloneBoardMap(board: BoardPiecesMap): BoardPiecesMap {
  const copy: BoardPiecesMap = {};
  for (const [sq, piece] of Object.entries(board)) {
    copy[sq] = { ...piece };
  }
  return copy;
}

interface BreachStepSpec {
  from: string;
  to: string;
  phaseTitle: string;
  badgeLabel: string;
  highlightedStepIdx: number;
  explanation: string;
  focusRank: number;
  markedSquares?: string[];
  arrows?: BoardArrow[];
}

function buildCastleBreachDemoFrames(side: Orientation): DemoFrame[] {
  const mapSq = (sq: string) => (side === 'white' ? sq : mirrorCoordVertically(sq));
  const mapRank = (rank: number) => (side === 'white' ? rank : BOARD_RANKS + 1 - rank);
  const attackerLabel = side === 'white' ? 'Trắng' : 'Đen';
  const defenderLabel = side === 'white' ? 'Đen' : 'Trắng';

  const baseInitial: BoardPiecesMap = {
    e1: { type: 'king', color: 'white' },
    f4: { type: 'queen', color: 'white' },
    f3: { type: 'rook', color: 'white' },
    e4: { type: 'bishop', color: 'white' },
    a16: { type: 'knight', color: 'white' },
    g20: { type: 'king', color: 'black' },
    h20: { type: 'bishop', color: 'black' },
    f19: { type: 'pawn', color: 'black' },
    h19: { type: 'pawn', color: 'black' },
    e18: { type: 'pawn', color: 'black' },
    g18: { type: 'pawn', color: 'black' },
    d17: { type: 'pawn', color: 'black' },
    h17: { type: 'pawn', color: 'black' },
    c16: { type: 'pawn', color: 'black' },
  };

  let currentBoard = side === 'white' ? cloneBoardMap(baseInitial) : mirrorBoardVertically(baseInitial);

  const frames: DemoFrame[] = [
    {
      stepNumber: 0,
      phaseTitle: 'Vòng Tốt bảo vệ dâng cao & lực lượng công phá',
      badgeLabel: 'Khởi đầu',
      pointsAccumulated: 9,
      highlightedStepIdx: 0,
      board: cloneBoardMap(currentBoard),
      lastMove: null,
      markedSquares: [mapSq('f4'), mapSq('f3'), mapSq('e4'), mapSq('a16')],
      arrows: [
        { from: mapSq('f4'), to: mapSq('f8') },
        { from: mapSq('f3'), to: mapSq('f7') },
      ],
      explanation: `${attackerLabel} tập hợp quân nặng (Hậu ${mapSq('f4')}, Xe ${mapSq('f3')}), Tượng ${mapSq('e4')} tại sân nhà và Mã ${mapSq('a16')} cánh biên. Thành ${defenderLabel} không chỉ là 3 Tốt ngang mà là vòng bảo vệ liên kết dâng cao (${mapSq('f19')}→${mapSq('e18')}→${mapSq('d17')}→${mapSq('c16')}, ${mapSq('f19')}/${mapSq('h19')}→${mapSq('g18')}→${mapSq('h17')}).`,
      focusRank: mapRank(4),
    },
  ];

  const moveSpecs: BreachStepSpec[] = [
    {
      from: 'f4',
      to: 'f8',
      phaseTitle: 'Bước 1.1: Hậu tiến lên trung tâm',
      badgeLabel: 'Lên trung tâm',
      highlightedStepIdx: 0,
      focusRank: 8,
      explanation: `Hậu ${attackerLabel} xuất kích từ sân nhà (${mapSq('f4')}) lên ${mapSq('f8')}, mở đầu mũi tấn công dọc cột F.`,
    },
    {
      from: 'f3',
      to: 'f7',
      phaseTitle: 'Bước 1.2: Xe bám sát Hậu lên trung tâm',
      badgeLabel: 'Lên trung tâm',
      highlightedStepIdx: 0,
      focusRank: 8,
      explanation: `Xe ${attackerLabel} từ ${mapSq('f3')} tiến lên ${mapSq('f7')} chồng quân ngay sau Hậu trên cột F.`,
    },
    {
      from: 'f8',
      to: 'f12',
      phaseTitle: 'Bước 1.3: Hậu đóng vững trung tâm',
      badgeLabel: 'Chiếm trung tâm',
      highlightedStepIdx: 0,
      focusRank: 12,
      markedSquares: ['f12', 'f11'],
      explanation: `Hậu giữ vững cứ điểm ${mapSq('f12')} ở trung tâm bàn cờ, chuẩn bị phối hợp cùng Tượng và Mã.`,
    },
    {
      from: 'f7',
      to: 'f11',
      phaseTitle: 'Bước 1.4: Xe hội quân cùng Hậu ở trung tâm',
      badgeLabel: 'Chiếm trung tâm',
      highlightedStepIdx: 0,
      focusRank: 12,
      markedSquares: ['f11', 'f12'],
      arrows: [{ from: 'e4', to: 'a8' }],
      explanation: `Cặp quân nặng Hậu-Xe đã sẵn sàng tại trung tâm (${mapSq('f12')}-${mapSq('f11')}) trên cột F trước khi điều động quân nhẹ.`,
    },
    {
      from: 'e4',
      to: 'a8',
      phaseTitle: 'Bước 2.1: Tượng cơ động qua cánh trái',
      badgeLabel: 'Điều quân nhẹ',
      highlightedStepIdx: 1,
      focusRank: 10,
      arrows: [{ from: 'a8', to: 'h15' }],
      explanation: `Tượng ${attackerLabel} lướt từ ${mapSq('e4')} ra ${mapSq('a8')} để mở đường chéo dài xuyên thẳng lên vùng thành ${defenderLabel}.`,
    },
    {
      from: 'a8',
      to: 'h15',
      phaseTitle: 'Bước 2.2: Quan sát vòng Tốt & khóa mắt xích',
      badgeLabel: 'Khóa mắt xích',
      highlightedStepIdx: 1,
      focusRank: 17,
      markedSquares: ['h15', 'f19', 'e18', 'd17', 'c16', 'g18', 'h19', 'h17'],
      arrows: [
        { from: 'f19', to: 'e18' },
        { from: 'e18', to: 'd17' },
        { from: 'h15', to: 'e18' },
      ],
      explanation: `Vòng Tốt ${defenderLabel} liên kết từng tầng che chở Vua ${mapSq('g20')}: ${mapSq('f19')} bảo vệ ${mapSq('e18')}, ${mapSq('e18')} bảo vệ ${mapSq('d17')}, ${mapSq('d17')} bảo vệ ${mapSq('c16')}; cánh kia ${mapSq('f19')}/${mapSq('h19')} bảo vệ ${mapSq('g18')}→${mapSq('h17')}. Tượng tại ${mapSq('h15')} khóa thẳng vào mắt xích ${mapSq('e18')}.`,
    },
    {
      from: 'f12',
      to: 'f16',
      phaseTitle: 'Bước 2.3: Hậu áp sát cột F chờ chớp thời cơ',
      badgeLabel: 'Xếp đội hình',
      highlightedStepIdx: 1,
      focusRank: 17,
      markedSquares: ['f16', 'f19', 'f20'],
      arrows: [{ from: 'f16', to: 'f20' }],
      explanation: `Hậu tiến lên ${mapSq('f16')} hoàn toàn an toàn, nhắm thẳng xuyên qua ${mapSq('f19')} xuống tận hàng đáy ${mapSq('f20')} phía sau Vua ${defenderLabel}.`,
    },
    {
      from: 'f11',
      to: 'f15',
      phaseTitle: 'Bước 2.4: Xe khóa chặt phía sau Hậu',
      badgeLabel: 'Xếp đội hình',
      highlightedStepIdx: 1,
      focusRank: 17,
      markedSquares: ['f15', 'f16'],
      arrows: [{ from: 'a16', to: 'b18' }],
      explanation: `Xe tiến lên ${mapSq('f15')} lập bệ phóng Hậu-Xe nối đuôi dọc cột F.`,
    },
    {
      from: 'a16',
      to: 'b18',
      phaseTitle: 'Bước 2.5: Mã luồn cánh biên áp sát hàng đáy',
      badgeLabel: 'Điều quân nhẹ',
      highlightedStepIdx: 1,
      focusRank: 18,
      arrows: [{ from: 'b18', to: 'd19' }],
      explanation: `Mã cơ động an toàn lên ${mapSq('b18')}, chuẩn bị nhảy vào ${mapSq('d19')} kiểm soát ô kết liễu ${mapSq('f20')}.`,
    },
    {
      from: 'b18',
      to: 'd19',
      phaseTitle: 'Bước 2.6: Mã khóa ô đột nhập hàng đáy',
      badgeLabel: 'Khóa hàng đáy',
      highlightedStepIdx: 1,
      focusRank: 18,
      markedSquares: ['d19', 'f20'],
      arrows: [
        { from: 'd19', to: 'f20' },
        { from: 'h15', to: 'e18' },
      ],
      explanation: `Mã đứng vững tại ${mapSq('d19')} bảo vệ sẵn ô ${mapSq('f20')}. Đội hình công phá đã hoàn tất — giờ là đòn thí Tượng phá vòng Tốt!`,
    },
    {
      from: 'h15',
      to: 'e18',
      phaseTitle: 'Bước 3.1: THÍ TƯỢNG vào mắt xích bảo vệ!',
      badgeLabel: 'Thí quân nhẹ',
      highlightedStepIdx: 2,
      focusRank: 18,
      markedSquares: ['e18', 'f19'],
      arrows: [{ from: 'f19', to: 'e18' }],
      explanation: `Tượng từ ${mapSq('h15')} đập thẳng vào mắt xích ${mapSq('e18')}. Cả vòng Tốt ${defenderLabel} chỉ có đúng con Tốt phía dưới ${mapSq('f19')} ăn lại được.`,
    },
    {
      from: 'f19',
      to: 'e18',
      phaseTitle: 'Bước 3.2: Tốt dưới ăn lên — lộ hành lang xuống hàng đáy!',
      badgeLabel: 'Hở hàng đáy',
      highlightedStepIdx: 2,
      focusRank: 18,
      markedSquares: ['f19', 'f20', 'e18'],
      arrows: [{ from: 'f16', to: 'f20' }],
      explanation: `Tốt ${mapSq('f19')} buộc phải dời chỗ để ăn lên ${mapSq('e18')}. Ô ${mapSq('f19')} vừa bỏ trống khiến cả cột F xuyên thẳng xuống tận ${mapSq('f20')} phía sau Vua ${defenderLabel} mở toang!`,
    },
    {
      from: 'f16',
      to: 'f20',
      phaseTitle: 'Bước 4: Lao thẳng xuống hàng đáy — CHIẾU HẾT!',
      badgeLabel: 'Chiếu hết!',
      highlightedStepIdx: 3,
      focusRank: 18,
      markedSquares: ['f20', 'f19', 'g20', 'd19'],
      explanation: `Hậu KHÔNG dừng lại ở ô ${mapSq('f19')} mà lao thẳng xuyên qua xuống tận hàng đáy ${mapSq('f20')} (có Mã ${mapSq('d19')} bảo kê và Xe ${mapSq('f15')} khóa dọc cột F — hoàn toàn không phải thí Hậu!). Vua ${defenderLabel} hết đường thoát — CHIẾU HẾT!`,
    },
  ];

  moveSpecs.forEach((spec, idx) => {
    const from = mapSq(spec.from);
    const to = mapSq(spec.to);
    currentBoard = applyMainBoardMove(currentBoard, from, to);
    frames.push({
      stepNumber: idx + 1,
      phaseTitle: spec.phaseTitle,
      badgeLabel: spec.badgeLabel,
      pointsAccumulated: 9,
      highlightedStepIdx: spec.highlightedStepIdx,
      board: cloneBoardMap(currentBoard),
      lastMove: { from, to },
      markedSquares: spec.markedSquares ? spec.markedSquares.map(mapSq) : [to],
      arrows: spec.arrows
        ? spec.arrows.map((a) => ({ from: mapSq(a.from), to: mapSq(a.to) }))
        : [],
      explanation: spec.explanation,
      focusRank: mapRank(spec.focusRank),
    });
  });

  return frames;
}

const WHITE_BREACH_DEMO_FRAMES: DemoFrame[] = buildCastleBreachDemoFrames('white');
const BLACK_BREACH_DEMO_FRAMES: DemoFrame[] = buildCastleBreachDemoFrames('black');

const OPENINGS_DATA: OpeningLesson[] = [
  {
    id: 'three_pawn_defense',
    stage: 'opening',
    name: 'Phòng thủ 3 tốt (3-Pawn Defense)',
    category: 'Khai cuộc chiến thuật 8×20',
    difficulty: 'Cơ bản',
    description:
      'Chiến thuật phòng thủ kinh điển: tích trữ 9 điểm câu đố, di chuyển Vua từng bước từ E1 sang F1 rồi lên G1 (Trắng) hoặc E20 sang F20 rồi lên G20 (Đen), sau đó triệu hồi 3 tốt hàng 2 (hoặc 19) lần lượt vào các ô F, G, H để thiết lập bức tường thành kiên cố.',
    steps: [
      'Bước 1: Tích trữ 9 điểm từ giải câu đố.',
      'Bước 2: Di chuyển Vua từng bước: từ E1 sang F1, rồi tiến tiếp vào góc G1 (Trắng) hoặc E20 sang F20 rồi vào G20 (Đen).',
      'Bước 3: Triệu hồi 3 quân tốt từ hàng 2 (Trắng) hoặc hàng 19 (Đen) vào các ô F, G và H để hoàn tất chiến lũy phòng thủ.',
    ],
    whiteDemoFrames: WHITE_DEMO_FRAMES,
    blackDemoFrames: BLACK_DEMO_FRAMES,
    textbookMoveText:
      'Nước đi sách giáo khoa: Vua đi 1 ô lên F1/F20 rồi tiếp tục lên G1/G20 nhập góc an toàn, kết hợp tam giác tốt F-G-H bảo vệ vững chắc.',
  },
  {
    id: 'three_pawn_anti_mate_variant',
    stage: 'opening',
    name: 'Biến thể: Chống chiếu hết phòng thủ 3 tốt',
    category: 'Khai cuộc chiến thuật 8×20',
    difficulty: 'Nâng cao',
    description:
      'Biến thể phòng thủ khi đối phương dồn ép tấn công đáy bàn cờ: sau khi đã dựng xong hàng 3 tốt F, G, H, ta chủ động đẩy 1 trong 3 tốt lên 1 ô (tốt F, G hoặc H) để tạo ô thoát cho Vua hoặc bịt kín đường tấn công của đối thủ.',
    steps: [
      'Bước 1: Hoàn tất chiến lũy phòng thủ 3 tốt F, G, H che chở cho Vua G1 / G20.',
      'Bước 2: Quan sát hướng tấn công của đối thủ (đặc biệt là đe dọa chiếu hết hàng đáy).',
      'Bước 3: Đẩy một trong ba tốt lên 1 ô (ví dụ Tốt F lên 1 nước) để giải tỏa sức ép và tạo lối thoát hiểm cho Vua.',
    ],
    whiteDemoFrames: WHITE_VARIANT_DEMO_FRAMES,
    blackDemoFrames: BLACK_VARIANT_DEMO_FRAMES,
    textbookMoveText:
      'Nước đi sách giáo khoa chống chiếu hết: Đẩy 1 trong 3 tốt hàng phòng thủ lên 1 ô (f2→f3, g2→g3 hoặc h2→h3) vừa bịt đường chiếu vừa mở ô thoát hiểm cho Vua.',
  },
  {
    id: 'castle_breach_attack',
    stage: 'middlegame',
    name: 'Cách công phá thành vua',
    category: 'Trung cuộc chiến thuật 8×20',
    difficulty: 'Chiến thuật',
    description:
      'Đưa các quân nặng lên trung tâm, sau đó tìm góc có sơ hở để tấn công (vd: cấu trúc tốt bảo vệ khúc đó yếu thì hi sinh tốt hoặc các quân nhẹ tấn công, sau đó đưa quân nặng ra xâm nhập thành vua).',
    steps: [
      'Bước 1: Đưa các quân nặng (Hậu, Xe) từ thành mình lên đóng vững tại trung tâm.',
      'Bước 2: Nhận diện vòng Tốt bảo vệ dâng cao của đối phương (con dưới bảo vệ con trên) và xếp sẵn Tượng, Hậu-Xe, Mã khóa chặt mắt xích cùng hàng đáy.',
      'Bước 3: Thí Tượng (hoặc Tốt) đập thẳng vào mắt xích bảo vệ, buộc Tốt phía dưới ăn lên và bỏ trống hành lang xuyên thẳng xuống hàng đáy.',
      'Bước 4: Quân nặng không dừng ở ô Tốt vừa bỏ mà lao thẳng xuyên qua xuống tận hàng đáy (có Mã và Xe yểm trợ) để chiếu hết Vua.',
    ],
    whiteDemoFrames: WHITE_BREACH_DEMO_FRAMES,
    blackDemoFrames: BLACK_BREACH_DEMO_FRAMES,
    textbookMoveText:
      'Quy tắc phá vòng Tốt liên kết: Thí Tượng (hoặc Tốt) vào mắt xích trước để kéo Tốt phía dưới rời vị trí; ngay khi hành lang mở ra, đưa Hậu/Xe lao thẳng xuyên qua ô vừa bỏ xuống tận hàng đáy để kết liễu Vua.',
  },
];

export function StudyModal({
  isOpen,
  themeId,
  soundEnabled,
  onClose,
  onStartOpeningGame,
}: StudyModalProps) {
  const [activeLesson, setActiveLesson] = useState<OpeningLesson | null>(null);
  const [demoSide, setDemoSide] = useState<Orientation>('white');
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlayingDemo, setIsPlayingDemo] = useState<boolean>(false);
  const [demoSpeed, setDemoSpeed] = useState<'normal' | 'fast'>('normal');

  const demoFrames = useMemo(() => {
    if (!activeLesson) return WHITE_DEMO_FRAMES;
    return demoSide === 'white' ? activeLesson.whiteDemoFrames : activeLesson.blackDemoFrames;
  }, [activeLesson, demoSide]);

  const maxSteps = demoFrames.length - 1;
  const currentFrame = demoFrames[Math.min(currentStepIdx, maxSteps)] || demoFrames[0];

  // Auto-play demo ticker
  useEffect(() => {
    if (!isPlayingDemo) return;

    const intervalMs = demoSpeed === 'fast' ? 1200 : 1800;
    const timer = setInterval(() => {
      setCurrentStepIdx((prev) => {
        if (prev >= maxSteps) {
          setIsPlayingDemo(false);
          if (soundEnabled) playWoodTap('win');
          return maxSteps;
        }
        const next = prev + 1;
        if (soundEnabled) playWoodTap('select');
        return next;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isPlayingDemo, maxSteps, demoSpeed, soundEnabled]);

  // Reset demo step when changing lesson or side
  const handleSelectSide = (side: Orientation) => {
    setDemoSide(side);
    setCurrentStepIdx(0);
    setIsPlayingDemo(false);
    if (soundEnabled) playWoodTap('flip');
  };

  const handleSelectLesson = (lesson: OpeningLesson) => {
    setActiveLesson(lesson);
    setCurrentStepIdx(0);
    setIsPlayingDemo(false);
    if (soundEnabled) playWoodTap('select');
  };

  const handleTogglePlay = () => {
    if (isPlayingDemo) {
      setIsPlayingDemo(false);
    } else {
      if (currentStepIdx >= maxSteps) {
        setCurrentStepIdx(0);
      }
      setIsPlayingDemo(true);
      if (soundEnabled) playWoodTap('select');
    }
  };

  const handlePrevStep = () => {
    setIsPlayingDemo(false);
    setCurrentStepIdx((prev) => Math.max(0, prev - 1));
    if (soundEnabled) playWoodTap('select');
  };

  const handleNextStep = () => {
    setIsPlayingDemo(false);
    setCurrentStepIdx((prev) => Math.min(maxSteps, prev + 1));
    if (soundEnabled) playWoodTap('select');
  };

  const handleReset = () => {
    setIsPlayingDemo(false);
    setCurrentStepIdx(0);
    if (soundEnabled) playWoodTap('select');
  };

  const jumpToStep = (idx: number) => {
    setIsPlayingDemo(false);
    setCurrentStepIdx(Math.max(0, Math.min(maxSteps, idx)));
    if (soundEnabled) playWoodTap('select');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0d0b0a]/90 backdrop-blur-md flex flex-col overflow-hidden text-[#f3efe9]">
      {/* Top Header */}
      <header className="w-full h-16 border-b border-white/[0.08] bg-[#141210] px-4 sm:px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#d4a853]/15 border border-[#d4a853]/30 flex items-center justify-center text-[#e8c16d] shrink-0">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#f6f2eb] truncate">
              Học viện cờ 8×20
            </h2>
            <p className="text-xs text-[#a8a096] truncate">
              {activeLesson ? activeLesson.name : 'Chọn khai cuộc để xem chi tiết, chạy làm mẫu và luyện tập cùng Bot'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-[#e6dfd5] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Đóng</span>
        </button>
      </header>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto w-full board-scroll">
        {!activeLesson ? (
          <div className="space-y-8">
            <section className="rounded-2xl bg-[#161310] border border-white/[0.08] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <h3 className="text-sm font-semibold text-[#f6f2eb] uppercase tracking-wider">
                  Khai cuộc
                </h3>
                <span className="text-xs text-[#a8a096]">
                  {OPENINGS_DATA.filter((l) => l.stage === 'opening').length} bài học
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {OPENINGS_DATA.filter((lesson) => lesson.stage === 'opening').map((lesson) => (
                  <div
                    key={lesson.id}
                    onClick={() => handleSelectLesson(lesson)}
                    className="rounded-2xl bg-[#1c1916] border border-white/[0.08] p-5 flex flex-col gap-4 hover:border-[#d4a853]/50 transition-all cursor-pointer group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] uppercase font-semibold tracking-wider text-[#e8c16d] bg-[#d4a853]/15 px-2.5 py-0.5 rounded-md">
                          {lesson.category}
                        </span>
                        <h4 className="font-display text-base font-semibold text-[#f6f2eb] mt-2 group-hover:text-[#e8c16d] transition-colors">
                          {lesson.name}
                        </h4>
                      </div>
                      <span className="text-xs font-mono text-[#a8a096] shrink-0 bg-white/[0.04] px-2.5 py-1 rounded-lg">
                        {lesson.difficulty}
                      </span>
                    </div>

                    <p className="text-xs text-[#b7afa4] line-clamp-3 leading-relaxed">
                      {lesson.description}
                    </p>

                    <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-medium text-[#e8c16d]">
                      <span>Vào học & xem làm mẫu tự động</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl bg-[#161310] border border-white/[0.08] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <h3 className="text-sm font-semibold text-[#f6f2eb] uppercase tracking-wider">
                  Trung cuộc
                </h3>
                <span className="text-xs text-[#a8a096]">
                  {OPENINGS_DATA.filter((l) => l.stage === 'middlegame').length} bài học
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {OPENINGS_DATA.filter((lesson) => lesson.stage === 'middlegame').map((lesson) => (
                  <div
                    key={lesson.id}
                    onClick={() => handleSelectLesson(lesson)}
                    className="rounded-2xl bg-[#1c1916] border border-white/[0.08] p-5 flex flex-col gap-4 hover:border-[#d4a853]/50 transition-all cursor-pointer group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] uppercase font-semibold tracking-wider text-[#e8c16d] bg-[#d4a853]/15 px-2.5 py-0.5 rounded-md">
                          {lesson.category}
                        </span>
                        <h4 className="font-display text-base font-semibold text-[#f6f2eb] mt-2 group-hover:text-[#e8c16d] transition-colors">
                          {lesson.name}
                        </h4>
                      </div>
                      <span className="text-xs font-mono text-[#a8a096] shrink-0 bg-white/[0.04] px-2.5 py-1 rounded-lg">
                        {lesson.difficulty}
                      </span>
                    </div>

                    <p className="text-xs text-[#b7afa4] line-clamp-3 leading-relaxed">
                      {lesson.description}
                    </p>

                    <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-medium text-[#e8c16d]">
                      <span>Vào học & xem làm mẫu tự động</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[440px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
            {/* Left Column: Lesson Details, Steps & Auto Demo Action */}
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => {
                  setActiveLesson(null);
                  setIsPlayingDemo(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-[#a8a096] hover:text-[#f3efe9] cursor-pointer transition-colors"
              >
                <ArrowRight className="w-4 h-4 rotate-180" aria-hidden="true" />
                <span>Quay lại danh sách khai cuộc</span>
              </button>

              <div className="rounded-2xl bg-[#1c1916] border border-white/[0.08] p-5 sm:p-6 space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-semibold tracking-wider text-[#e8c16d] bg-[#d4a853]/15 px-2.5 py-1 rounded-md">
                      {activeLesson.category}
                    </span>
                    <span className="text-xs font-mono text-[#a8a096] bg-white/[0.04] px-2.5 py-0.5 rounded-md">
                      {activeLesson.difficulty}
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-semibold text-[#f6f2eb] mt-2.5">
                    {activeLesson.name}
                  </h3>
                  <p className="text-xs text-[#b7afa4] mt-2 leading-relaxed">
                    {activeLesson.description}
                  </p>
                </div>

                {/* Primary Action: Làm mẫu Button */}
                <div className="p-3 rounded-xl bg-[#231f1a] border border-[#d4a853]/30 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#f6f2eb] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#e8c16d]" aria-hidden="true" />
                      <span>Tính năng tự động:</span>
                    </span>
                    <span className="text-[11px] font-mono text-[#d4a853]">
                      Bước {currentStepIdx}/{maxSteps}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className={`inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md ${
                        isPlayingDemo
                          ? 'bg-[#f07c24] hover:bg-[#f59247] text-white shadow-[#f07c24]/20'
                          : 'bg-[#d4a853] hover:bg-[#e0b868] text-[#141210] shadow-[#d4a853]/20'
                      }`}
                    >
                      {isPlayingDemo ? (
                        <>
                          <Pause className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                          <span>Tạm dừng làm mẫu</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                          <span>{currentStepIdx >= maxSteps ? 'Làm mẫu lại từ đầu' : 'Làm mẫu'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-[#e6dfd5] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Đặt lại ban đầu</span>
                    </button>
                  </div>
                </div>

                {/* Interactive Steps List */}
                <div className="space-y-3 pt-2 border-t border-white/[0.06]">
                  <h4 className="text-xs font-semibold text-[#f6f2eb] uppercase tracking-wider flex items-center justify-between">
                    <span>Các bước thực hiện chuẩn:</span>
                    <span className="text-[11px] font-normal text-[#a8a096]">Bấm vào bước để xem</span>
                  </h4>
                  <div className="space-y-2">
                    {activeLesson.steps.map((step, idx) => {
                      const isActiveStep = currentFrame.highlightedStepIdx === idx;
                      return (
                        <div
                          key={idx}
                          onClick={() => jumpToStep(idx)}
                          className={`p-3 rounded-xl border text-xs transition-all cursor-pointer flex items-start gap-2.5 ${
                            isActiveStep
                              ? 'bg-[#d4a853]/15 border-[#d4a853]/55 text-[#f6f2eb] shadow-sm'
                              : 'bg-white/[0.02] border-white/[0.06] text-[#b7afa4] hover:bg-white/[0.05]'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isActiveStep ? 'text-[#e8c16d]' : 'text-[#7e776e]'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="leading-relaxed">{step}</span>
                              {isActiveStep && (
                                <span className="shrink-0 px-2 py-0.5 rounded bg-[#d4a853]/30 text-[10px] font-mono font-bold text-[#f5d996] animate-pulse">
                                  Đang xem
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Textbook Analysis Box */}
                <div className="rounded-xl bg-[#2a2520] border border-[#d4a853]/30 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e8c16d]">
                    <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Quy tắc sách giáo khoa</span>
                  </div>
                  <p className="text-xs text-[#e6dfd5] leading-relaxed">
                    {activeLesson.textbookMoveText}
                  </p>
                </div>

                {/* Start Game CTA */}
                <button
                  type="button"
                  onClick={() => {
                    onStartOpeningGame(activeLesson.id);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.15] text-[#f6f2eb] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current shrink-0 text-[#e8c16d]" aria-hidden="true" />
                  <span>Bắt đầu đấu luyện cùng Bot (thực hành khai cuộc)</span>
                </button>
              </div>
            </div>

            {/* Right Column: Interactive Demonstration Board with Visual Auto-play */}
            <div className="rounded-2xl bg-[#1c1916] border border-white/[0.08] p-4 sm:p-6 flex flex-col items-center">
              <div className="w-full max-w-[560px] flex flex-col gap-4">
                {/* Header Controls: Side Selector & Speed */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141210] border border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => handleSelectSide('white')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        demoSide === 'white'
                          ? 'bg-[#d4a853] text-[#141210]'
                          : 'text-[#a8a096] hover:text-[#f3efe9]'
                      }`}
                    >
                      ⚪ Trắng
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectSide('black')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        demoSide === 'black'
                          ? 'bg-[#d4a853] text-[#141210]'
                          : 'text-[#a8a096] hover:text-[#f3efe9]'
                      }`}
                    >
                      ⚫ Đen
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#8e867c] hidden sm:inline">Tốc độ:</span>
                    <button
                      type="button"
                      onClick={() => setDemoSpeed((s) => (s === 'normal' ? 'fast' : 'normal'))}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-mono text-[#e8c16d] cursor-pointer"
                    >
                      {demoSpeed === 'normal' ? '1.0x (1.8s)' : '1.5x (1.2s)'}
                    </button>
                  </div>
                </div>

                {/* Tactical Step Explanation Banner */}
                <div className="rounded-xl bg-[#221e1a] border border-[#d4a853]/35 p-3.5 flex items-start gap-3 shadow-md">
                  <div className="w-7 h-7 shrink-0 mt-0.5">
                    <MoveGradeBadge grade="book" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#e8c16d]">
                        {currentFrame.phaseTitle}
                      </span>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#a8a096]">
                        <Coins className="w-3.5 h-3.5 text-[#e8c16d]" aria-hidden="true" />
                        <span>Tích lũy: {currentFrame.pointsAccumulated}/9đ</span>
                      </div>
                    </div>
                    <p className="text-xs text-[#e6dfd5] mt-1 leading-relaxed">
                      {currentFrame.explanation}
                    </p>
                  </div>
                </div>

                {/* Demonstration Chess Board */}
                <div className="relative">
                  <ChessBoard
                    themeId={themeId}
                    orientation={demoSide}
                    coordinateMode="outer"
                    pieces={currentFrame.board}
                    selectedSquare={null}
                    markedSquares={new Set(currentFrame.markedSquares)}
                    arrows={currentFrame.arrows}
                    showCenterGuide={true}
                    showLineGuides={true}
                    soundEnabled={soundEnabled}
                    lastMove={currentFrame.lastMove}
                    scrollTarget={
                      currentFrame.focusRank
                        ? { zone: 'mid', rank: currentFrame.focusRank, nonce: currentStepIdx + 1 }
                        : null
                    }
                    onVisibleRangeChange={() => {}}
                    onSelectSquare={() => {}}
                    onMovePiece={() => {}}
                    onClearAnnotations={() => {}}
                    onToggleMarkSquare={() => {}}
                    onToggleArrow={() => {}}
                    onHoverSquare={() => {}}
                  />
                </div>

                {/* Step Navigation & Playback Controls */}
                <div className="rounded-xl bg-[#141210] border border-white/[0.08] p-3 flex flex-col gap-2.5">
                  {/* Step progress pills */}
                  <div
                    className="grid gap-1"
                    style={{ gridTemplateColumns: `repeat(${demoFrames.length}, minmax(0, 1fr))` }}
                  >
                    {demoFrames.map((f, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => jumpToStep(idx)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          idx === currentStepIdx
                            ? 'bg-[#d4a853] ring-2 ring-[#d4a853]/40'
                            : idx < currentStepIdx
                              ? 'bg-[#8ab580]'
                              : 'bg-white/[0.1] hover:bg-white/[0.2]'
                        }`}
                        title={f.phaseTitle}
                      />
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handlePrevStep}
                        disabled={currentStepIdx === 0}
                        className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed text-[#e6dfd5] transition-colors cursor-pointer"
                        title="Nước trước"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          isPlayingDemo
                            ? 'bg-[#f07c24] hover:bg-[#f59247] text-white'
                            : 'bg-[#d4a853] hover:bg-[#e0b868] text-[#141210]'
                        }`}
                      >
                        {isPlayingDemo ? (
                          <>
                            <Pause className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                            <span>Tạm dừng</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                            <span>Làm mẫu</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleNextStep}
                        disabled={currentStepIdx >= maxSteps}
                        className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed text-[#e6dfd5] transition-colors cursor-pointer"
                        title="Nước sau"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#a8a096] tabular-nums">
                        {currentStepIdx}/{maxSteps}
                      </span>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[#a8a096] hover:text-[#e6dfd5] transition-colors cursor-pointer"
                        title="Bắt đầu lại"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bottom Tip */}
                <p className="text-center text-xs text-[#8e867c]">
                  {currentStepIdx >= maxSteps ? (
                    <span className="text-[#6bd17b] font-medium inline-flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Đã hoàn thành làm mẫu khai cuộc! Bấm &quot;Bắt đầu đấu luyện&quot; để thực hành cùng Bot.</span>
                    </span>
                  ) : (
                    <span>
                      Bấm nút &quot;Làm mẫu&quot; để hệ thống tự động chạy mô phỏng từng nước cờ theo sách giáo khoa.
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
