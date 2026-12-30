import { memo } from 'react';
import type { PieceColor, PieceSetId, PieceType } from '../boardConfig';
import { usePieceSet } from '../PieceSetContext';
import { ChessComNeoPiece } from './ChessComNeoPieces';

interface ChessPieceProps {
  type: PieceType;
  color: PieceColor;
  className?: string;
  pieceSetOverride?: PieceSetId;
  isAiming?: boolean;
}

/**
 * Renders the currently equipped chess piece set (Classic cburnett/Staunton or
 * Chess.com Neo rounded flat set matching the user's screenshot).
 */
const TOURNAMENT_SPRITE_CODE: Record<PieceType, string> = {
  king: 'k',
  queen: 'q',
  rook: 'r',
  bishop: 'b',
  knight: 'n',
  pawn: 'p',
  worker: 'p',
  sniper: 'p',
  hypnotist: 'p',
};

function TournamentPiece({
  type,
  color,
  className = '',
  isAiming = false,
}: {
  type: PieceType;
  color: PieceColor;
  className?: string;
  isAiming?: boolean;
}) {
  const prefix = color === 'white' ? 'w' : 'b';
  const code = TOURNAMENT_SPRITE_CODE[type];
  const src = `/assets/tournament-pieces/${prefix}_${code}.png`;

  if (type === 'worker') {
    return (
      <span className={`relative inline-flex items-center justify-center w-[96%] h-[96%] pointer-events-none select-none ${className}`}>
        <img
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="w-full h-full object-contain pointer-events-none select-none"
        />
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
        >
          <path
            d="M32 31 C32 17 40 11 50 11 C60 11 68 17 68 31 Z"
            fill="#f5b82e"
            stroke="#242220"
            strokeWidth="3.6"
            strokeLinejoin="round"
          />
          <path
            d="M46 12 C46 9 54 9 54 12 L55 30 L45 30 Z"
            fill="#ffd35c"
            stroke="#242220"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M27 31 Q50 35 73 31 Q76 34 72 36 Q50 40 28 36 Q24 34 27 31 Z"
            fill="#e59a16"
            stroke="#242220"
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  if (type === 'sniper') {
    const isWhite = color === 'white';
    const cloakFill = isWhite ? '#1b1d21' : '#f4f4f2';
    const cloakShade = isWhite ? '#0f1114' : '#d6d6d0';
    const cloakStroke = isWhite ? '#050607' : '#262626';
    const trimStroke = isWhite ? '#525e6c' : '#9ca3af';
    return (
      <span className={`relative inline-flex items-center justify-center w-[96%] h-[96%] pointer-events-none select-none ${className}`}>
        {/* Back layer: diagonal / rifle + flowing outer cape behind the pawn */}
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none select-none z-0"
        >
          <g className={isAiming ? 'sniper-rifle-aim' : 'sniper-rifle-rest'}>
            <line
              x1="16"
              y1="86"
              x2="82"
              y2="12"
              stroke="#1f2328"
              strokeWidth="6.4"
              strokeLinecap="round"
            />
            <line
              x1="18"
              y1="84"
              x2="80"
              y2="14"
              stroke="#68737d"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Stock */}
            <path d="M13 89 L25 76 L29.5 80.5 L17.5 93.5 Z" fill="#3b2c20" stroke="#111" strokeWidth="2.2" strokeLinejoin="round" />
            {/* Scope */}
            <rect x="44" y="30" width="17" height="5.5" rx="2" transform="rotate(-50 52 33)" fill="#182026" stroke="#8be9fd" strokeWidth="1.2" />
            <circle cx="82.5" cy="11.5" r="2.6" fill="#222a32" stroke="#111" strokeWidth="1" />
          </g>
          {/* Wide flowing back cape starting at mouth/neck line behind the pawn */}
          <path
            d="M35 42 Q50 46 65 42 C78 56 87 72 90 91 Q70 96 50 94 Q30 96 10 91 C13 72 22 56 35 42 Z"
            fill={cloakFill}
            stroke={cloakStroke}
            strokeWidth="3.6"
            strokeLinejoin="round"
          />
          <path
            d="M52 44 Q59 44 65 42 C77 56 85 72 88 89 Q70 93 52 92 Z"
            fill={cloakShade}
            opacity="0.65"
          />
        </svg>

        {/* Middle layer: real tournament pawn clearly visible */}
        <img
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="relative z-10 w-full h-full object-contain pointer-events-none select-none"
        />

        {/* Front layer: mouth-line scarf/collar opening into parted side lapels */}
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none select-none z-20"
        >
          {/* Left parted cloak drape framing shoulder & side of pawn */}
          <path
            d="M36.5 41 Q43 44.5 50 45.2 Q41.5 48 36 51.5 C30 62 24.5 74 20.5 89 L12.5 88.5 C15 70 23 54 34 42.5 Z"
            fill={cloakFill}
            stroke={cloakStroke}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Right parted cloak drape framing shoulder & side of pawn */}
          <path
            d="M63.5 41 Q57 44.5 50 45.2 Q58.5 48 64 51.5 C70 62 75.5 74 79.5 89 L87.5 88.5 C85 70 77 54 66 42.5 Z"
            fill={cloakFill}
            stroke={cloakStroke}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M63.5 41 Q57.5 44.5 52.5 45.6 Q59.5 48.2 64.5 51.5 C70 62 75.5 74 79.5 88 L85 87.5 C82.5 70 75.5 54 66 42.5 Z"
            fill={cloakShade}
            opacity="0.55"
          />
          {/* Mouth-line high collar band wrapping lower face */}
          <path
            d="M36 40.5 Q50 45.5 64 40.5 L62.5 46.8 Q50 51 37.5 46.8 Z"
            fill={cloakFill}
            stroke={cloakStroke}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M37 41.4 Q50 46 63 41.4"
            fill="none"
            stroke={trimStroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Cloak clasp at V-split */}
          <circle cx="50" cy="48" r="2.1" fill={isWhite ? '#9ca3af' : '#374151'} stroke={cloakStroke} strokeWidth="1" />
        </svg>
      </span>
    );
  }

  if (type === 'hypnotist') {
    const isWhite = color === 'white';
    const hatFill = isWhite ? '#1b1d21' : '#f4f4f2';
    const hatShade = isWhite ? '#0e1014' : '#d6d6d0';
    const hatStroke = isWhite ? '#050607' : '#262626';
    const bandColor = isWhite ? '#a855f7' : '#7e22ce';
    return (
      <span className={`relative inline-flex items-center justify-center w-[96%] h-[96%] pointer-events-none select-none ${className}`}>
        <img
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="relative z-0 w-full h-full object-contain pointer-events-none select-none"
        />
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none select-none z-10"
        >
          {/* Witch hat curved cone perched above pawn head (head top ≈ y=23) */}
          <path
            d="M32 28 C37 16 44 9 58 4 C54 11 58 18 68 28 Z"
            fill={hatFill}
            stroke={hatStroke}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M52 10 C55 14 58 20 65 27 L50 27 Z"
            fill={hatShade}
            opacity="0.6"
          />
          {/* Violet hat band */}
          <path
            d="M33.5 24.5 Q50 28.5 66.5 24.5 L67.8 28.5 Q50 32.5 32.2 28.5 Z"
            fill={bandColor}
            stroke={hatStroke}
            strokeWidth="1.8"
          />
          {/* Wide witch hat brim */}
          <ellipse
            cx="50"
            cy="28.5"
            rx="27"
            ry="5.8"
            fill={hatFill}
            stroke={hatStroke}
            strokeWidth="3.2"
          />
          <circle cx="50" cy="27.2" r="2.2" fill="#e8c16d" />
        </svg>
      </span>
    );
  }

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`w-[96%] h-[96%] object-contain pointer-events-none select-none ${className}`}
    />
  );
}

export const ChessPiece = memo(function ChessPiece({
  type,
  color,
  className = '',
  pieceSetOverride,
  isAiming = false,
}: ChessPieceProps) {
  const activePieceSet = usePieceSet();
  const pieceSet = pieceSetOverride ?? activePieceSet;
  const baseClass = `w-[86%] h-[86%] pointer-events-none select-none drop-shadow-[0_1.5px_1.5px_rgba(0,0,0,0.28)] ${className}`;

  if (pieceSet === 'tournament') {
    return <TournamentPiece type={type} color={color} className={className} isAiming={isAiming} />;
  }

  if (pieceSet === 'chesscom') {
    return <ChessComNeoPiece type={type} color={color} className={baseClass} isAiming={isAiming} />;
  }

  switch (type) {
    case 'king':
      return <KingSvg color={color} className={baseClass} />;
    case 'queen':
      return <QueenSvg color={color} className={baseClass} />;
    case 'rook':
      return <RookSvg color={color} className={baseClass} />;
    case 'bishop':
      return <BishopSvg color={color} className={baseClass} />;
    case 'knight':
      return <KnightSvg color={color} className={baseClass} />;
    case 'pawn':
      return <PawnSvg color={color} className={baseClass} />;
    case 'worker':
      return <WorkerPawnSvg color={color} className={baseClass} />;
    case 'sniper':
      return <SniperSvg color={color} className={baseClass} isAiming={isAiming} />;
    case 'hypnotist':
      return <HypnotistSvg color={color} className={baseClass} />;
  }
});

function KingSvg({ color, className }: { color: PieceColor; className: string }) {
  const isWhite = color === 'white';
  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" className={className}>
      <g
        fill="none"
        fillRule="evenodd"
        stroke="#111111"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22.5 11.63V6" strokeLinejoin="miter" />
        <path d="M20 8h5" strokeLinejoin="miter" />
        <path
          d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
          fill={isWhite ? '#ffffff' : '#181818'}
          strokeLinecap="butt"
          strokeLinejoin="miter"
        />
        <path
          d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"
          fill={isWhite ? '#ffffff' : '#181818'}
        />
        {isWhite && (
          <path
            d="M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5v2.1c2.5-6.5 11.5-10 14.5-5 2.4 4.1-5 8-5 8z"
            fill="#e8e5df"
            stroke="none"
          />
        )}
        {!isWhite && (
          <path
            d="M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5v2.1-2.1C20 18 10.85 14 6.97 19.85 4.5 25.5 13 29.5 13 29.5"
            stroke="#f0ede6"
            strokeWidth="1.25"
            fill="none"
          />
        )}
        <path
          d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"
          stroke={isWhite ? '#111111' : '#f0ede6'}
          strokeWidth={isWhite ? '1.5' : '1.25'}
          fill="none"
        />
        {!isWhite && (
          <path
            d="M22.5 23.5s3.5-5.8 2.4-8.2c0 0-.8-2-2.4-2s-2.4 2-2.4 2c-1.1 2.4 2.4 8.2 2.4 8.2"
            stroke="rgba(240, 237, 230, 0.35)"
            strokeWidth="0.9"
            fill="none"
          />
        )}
      </g>
    </svg>
  );
}

function QueenSvg({ color, className }: { color: PieceColor; className: string }) {
  const isWhite = color === 'white';
  const fill = isWhite ? '#ffffff' : '#181818';
  const innerStroke = isWhite ? '#111111' : '#f0ede6';

  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" className={className}>
      <g
        fill={fill}
        fillRule="evenodd"
        stroke="#111111"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0z" />
        <path d="M16 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z" />
        <path d="M24.5 7.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0z" />
        <path d="M33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z" />
        <path d="M41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0z" />
        <path
          d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"
          strokeLinecap="butt"
        />
        <path
          d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"
          strokeLinecap="butt"
        />
        <path
          d="M11 38.5a35 35 1 0 0 23 0"
          fill="none"
          strokeLinecap="butt"
        />
        <path
          d="M11 29a35 35 1 0 1 23 0M12.5 31.5h20M11.5 34.5a35 35 1 0 0 22 0M10.5 37.5a35 35 1 0 0 24 0"
          fill="none"
          stroke={innerStroke}
          strokeWidth={isWhite ? '1.3' : '1.2'}
        />
      </g>
    </svg>
  );
}

function RookSvg({ color, className }: { color: PieceColor; className: string }) {
  const isWhite = color === 'white';
  const fill = isWhite ? '#ffffff' : '#181818';
  const innerStroke = isWhite ? '#111111' : '#f0ede6';

  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" className={className}>
      <g
        fill={fill}
        fillRule="evenodd"
        stroke="#111111"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" strokeLinecap="butt" />
        <path d="M34 14l-3 3H14l-3-3" />
        <path d="M31 17v12.5H14V17" strokeLinecap="butt" strokeLinejoin="miter" />
        <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
        <path d="M11 14h23" fill="none" strokeLinejoin="miter" />
        {!isWhite && (
          <path
            d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.1"
            strokeLinejoin="miter"
          />
        )}
      </g>
    </svg>
  );
}

function BishopSvg({ color, className }: { color: PieceColor; className: string }) {
  const isWhite = color === 'white';
  const fill = isWhite ? '#ffffff' : '#181818';
  const innerStroke = isWhite ? '#111111' : '#f0ede6';

  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" className={className}>
      <g
        fill="none"
        fillRule="evenodd"
        stroke="#111111"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g fill={fill} strokeLinecap="butt">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z" />
        </g>
        <path
          d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"
          stroke={innerStroke}
          strokeLinejoin="miter"
        />
      </g>
    </svg>
  );
}

function KnightSvg({ color, className }: { color: PieceColor; className: string }) {
  const isWhite = color === 'white';
  const fill = isWhite ? '#ffffff' : '#181818';
  const detail = isWhite ? '#111111' : '#f0ede6';

  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" className={className}>
      <g
        fill="none"
        fillRule="evenodd"
        stroke="#111111"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill={fill} />
        <path
          d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"
          fill={fill}
        />
        <path
          d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z"
          fill={detail}
          stroke={detail}
        />
        <path
          d="M14.933 15.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z"
          fill={detail}
          stroke={detail}
        />
        {!isWhite && (
          <path
            d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z"
            fill="#f0ede6"
            stroke="none"
          />
        )}
      </g>
    </svg>
  );
}

function PawnSvg({ color, className }: { color: PieceColor; className: string }) {
  const isWhite = color === 'white';
  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" className={className}>
      <path
        d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
        fill={isWhite ? '#ffffff' : '#181818'}
        stroke="#111111"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Worker Pawn: classic pawn wearing a bright yellow construction hard-hat */
function WorkerPawnSvg({ color, className }: { color: PieceColor; className: string }) {
  const isWhite = color === 'white';
  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" className={className}>
      {/* Pawn body */}
      <path
        d="M22.5 10.5c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 18 16 19.9 16 22.1c0 1.9.94 3.6 2.41 4.75-3 1.06-7.41 5.3-7.41 12.65h23c0-7.35-4.41-11.59-7.41-12.65 1.47-1.15 2.41-2.85 2.41-4.75 0-2.2-1.33-4.1-3.28-5.22.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
        fill={isWhite ? '#ffffff' : '#181818'}
        stroke="#111111"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Yellow construction hard-hat dome */}
      <path
        d="M15.2 12.8 C15.2 7.5 18.4 4.8 22.5 4.8 C26.6 4.8 29.8 7.5 29.8 12.8 Z"
        fill="#f5b82e"
        stroke="#111111"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Hard-hat center ridge */}
      <path
        d="M20.8 5.1 C20.8 4.1 24.2 4.1 24.2 5.1 L24.5 12.5 L20.5 12.5 Z"
        fill="#ffd35c"
        stroke="#111111"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Hard-hat visor / brim */}
      <path
        d="M13 12.8 Q22.5 14.4 32.8 12.8 Q33.8 13.7 32.5 14.6 Q22.5 16 12.8 14.4 Q11.8 13.5 13 12.8 Z"
        fill="#e59a16"
        stroke="#111111"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Sniper: pawn wearing an inverted-color cloak from mouth down + diagonal / sniper rifle on back */
function SniperSvg({
  color,
  className,
  isAiming = false,
}: {
  color: PieceColor;
  className: string;
  isAiming?: boolean;
}) {
  const isWhite = color === 'white';
  const cloakFill = isWhite ? '#1b1d21' : '#f4f4f2';
  const cloakShade = isWhite ? '#0f1114' : '#d6d6d0';
  const cloakStroke = isWhite ? '#050607' : '#262626';
  const trimStroke = isWhite ? '#525e6c' : '#9ca3af';

  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" className={className}>
      {/* Diagonal sniper rifle slung across the back like / */}
      <g className={isAiming ? 'sniper-rifle-aim' : 'sniper-rifle-rest'}>
        {/* Main barrel / body */}
        <line
          x1="9.5"
          y1="36.5"
          x2="35.5"
          y2="7.5"
          stroke="#111519"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <line
          x1="10.5"
          y1="35.5"
          x2="34.5"
          y2="8.5"
          stroke="#6d7b88"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Rifle buttstock */}
        <path
          d="M7.5 38 L12.5 32.5 L14.8 34.6 L9.8 40 Z"
          fill="#4a3525"
          stroke="#111111"
          strokeWidth="1.05"
          strokeLinejoin="round"
        />
        {/* Tactical scope */}
        <rect
          x="19.5"
          y="15.2"
          width="8"
          height="2.8"
          rx="1"
          transform="rotate(-48 23.5 16.6)"
          fill="#1b242d"
          stroke="#6eece0"
          strokeWidth="0.65"
        />
        {/* Muzzle tip */}
        <circle cx="35.8" cy="7.2" r="1.4" fill="#222a32" stroke="#111" strokeWidth="0.6" />
      </g>

      {/* Flowing outer back cloak flanking both sides behind the pawn */}
      <path
        d="M14.8 15.8 Q22.5 18.2 30.2 15.8 C34.8 22.6 38.2 31.2 38.8 39.8 Q30.6 42.2 22.5 41.2 Q14.4 42.2 6.2 39.8 C6.8 31.2 10.2 22.6 14.8 15.8 Z"
        fill={cloakFill}
        stroke={cloakStroke}
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 16.8 Q27 16.7 30.2 15.8 C34.4 22.6 37.6 31.0 38.1 39.2 Q30.8 41.1 23.5 40.6 Z"
        fill={cloakShade}
        opacity="0.65"
      />

      {/* Base pawn head, collar, torso & base — fully visible in center */}
      <path
        d="M22.5 8.8c-2.9 0-5.2 2.3-5.2 5.2 0 1.4.55 2.7 1.45 3.65-2.1 1.6-3.25 4-3.25 6.8 0 1.85.85 3.55 2.2 4.65-3.1 1.1-6.9 4.8-6.9 10.9h23.4c0-6.1-3.8-9.8-6.9-10.9 1.35-1.1 2.2-2.8 2.2-4.65 0-2.8-1.15-5.2-3.25-6.8.9-.95 1.45-2.25 1.45-3.65 0-2.9-2.3-5.2-5.2-5.2z"
        fill={isWhite ? '#ffffff' : '#181818'}
        stroke="#111111"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Eyes above mouth-line cloak */}
      <circle cx="20.4" cy="13.0" r="0.8" fill={isWhite ? '#181818' : '#f4f4f2'} />
      <circle cx="24.6" cy="13.0" r="0.8" fill={isWhite ? '#181818' : '#f4f4f2'} />

      {/* Parted open-front cloak lapels framing the pawn without hiding it */}
      <path
        d="M15.8 15.8 Q19.2 17.5 22.5 17.8 Q18.4 19.2 15.8 20.6 C13.5 26.2 11.4 32.4 10.1 39.2 L6.8 39.0 C7.5 30.8 10.8 22.6 14.8 15.8 Z"
        fill={cloakFill}
        stroke={cloakStroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M29.2 15.8 Q25.8 17.5 22.5 17.8 Q26.6 19.2 29.2 20.6 C31.5 26.2 33.6 32.4 34.9 39.2 L38.2 39.0 C37.5 30.8 34.2 22.6 30.2 15.8 Z"
        fill={cloakFill}
        stroke={cloakStroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M29.2 15.8 Q26.1 17.5 23.2 17.9 Q26.8 19.3 29.2 20.6 C31.5 26.2 33.6 32.4 34.9 38.8 L37.3 38.6 C36.6 30.8 33.5 22.8 30.2 15.8 Z"
        fill={cloakShade}
        opacity="0.55"
      />

      {/* Cloak collar pulled across the pawn's mouth line */}
      <path
        d="M15.4 15.6 Q22.5 18.2 29.6 15.6 L28.9 18.4 Q22.5 20.6 16.1 18.4 Z"
        fill={cloakFill}
        stroke={cloakStroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M15.9 16.0 Q22.5 18.5 29.1 16.0"
        fill="none"
        stroke={trimStroke}
        strokeWidth="0.95"
        strokeLinecap="round"
      />
      {/* Subtle cape fold lines on outer wings */}
      <path
        d="M12.2 23.5 C10.8 28.4 9.5 33.4 8.7 38.2 M32.8 23.5 C34.2 28.4 35.5 33.4 36.3 38.2"
        fill="none"
        stroke={isWhite ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)'}
        strokeWidth="0.85"
        strokeLinecap="round"
      />
      {/* Cloak clasp at V-split */}
      <circle cx="22.5" cy="19.1" r="1.0" fill={isWhite ? '#9ca3af' : '#374151'} stroke={cloakStroke} strokeWidth="0.5" />
    </svg>
  );
}

/** Hypnotist: classic pawn clearly visible wearing an inverted-color witch hat */
function HypnotistSvg({ color, className }: { color: PieceColor; className: string }) {
  const isWhite = color === 'white';
  const hatFill = isWhite ? '#1b1d21' : '#f4f4f2';
  const hatShade = isWhite ? '#0e1014' : '#d6d6d0';
  const hatStroke = isWhite ? '#050607' : '#262626';
  const bandColor = isWhite ? '#a855f7' : '#7e22ce';

  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" className={className}>
      {/* Full classic pawn silhouette clearly visible */}
      <path
        d="M22.5 11.2c-2.7 0-4.9 2.2-4.9 4.9 0 1.3.52 2.55 1.38 3.45-1.95 1.5-3.08 3.75-3.08 6.4 0 1.75.8 3.35 2.08 4.4-2.92 1.04-6.48 4.5-6.48 10.15h22c0-5.65-3.56-9.11-6.48-10.15 1.28-1.05 2.08-2.65 2.08-4.4 0-2.65-1.13-4.9-3.08-6.4.86-.9 1.38-2.15 1.38-3.45 0-2.7-2.2-4.9-4.9-4.9z"
        fill={isWhite ? '#ffffff' : '#181818'}
        stroke="#111111"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Eyes */}
      <circle cx="20.6" cy="16.4" r="0.85" fill={isWhite ? '#a855f7' : '#d8b4fe'} />
      <circle cx="24.4" cy="16.4" r="0.85" fill={isWhite ? '#a855f7' : '#d8b4fe'} />
      {/* Pointed witch hat perched on head */}
      <path
        d="M14.2 13.0 C16.6 7.5 20.0 3.8 27.2 1.8 C25.0 5.4 26.8 8.8 30.8 13.0 Z"
        fill={hatFill}
        stroke={hatStroke}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M23.6 4.4 C25.0 6.5 26.5 9.2 29.4 12.6 L22.5 12.6 Z"
        fill={hatShade}
        opacity="0.65"
      />
      {/* Violet band */}
      <path
        d="M15.0 11.4 Q22.5 13.4 30.0 11.4 L30.7 13.3 Q22.5 15.2 14.3 13.3 Z"
        fill={bandColor}
        stroke={hatStroke}
        strokeWidth="0.9"
      />
      {/* Wide curved brim */}
      <ellipse
        cx="22.5"
        cy="13.4"
        rx="12.2"
        ry="2.6"
        fill={hatFill}
        stroke={hatStroke}
        strokeWidth="1.4"
      />
      <circle cx="22.5" cy="12.8" r="1.05" fill="#e8c16d" />
    </svg>
  );
}

