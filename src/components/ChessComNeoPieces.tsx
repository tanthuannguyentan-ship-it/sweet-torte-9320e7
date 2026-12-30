import type { PieceColor, PieceType } from '../boardConfig';

/**
 * Chess.com "Neo" vector piece set matching the user's reference screenshot:
 * crisp dark charcoal outlines, rounded flat geometric silhouettes, subtle
 * right-side shading, crisp off-white pieces for White and readable slate-charcoal
 * pieces for Black.
 */
export function ChessComNeoPiece({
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
  switch (type) {
    case 'king':
      return <NeoKing color={color} className={className} />;
    case 'queen':
      return <NeoQueen color={color} className={className} />;
    case 'rook':
      return <NeoRook color={color} className={className} />;
    case 'bishop':
      return <NeoBishop color={color} className={className} />;
    case 'knight':
      return <NeoKnight color={color} className={className} />;
    case 'pawn':
      return <NeoPawn color={color} className={className} />;
    case 'worker':
      return <NeoWorkerPawn color={color} className={className} />;
    case 'sniper':
      return <NeoSniper color={color} className={className} isAiming={isAiming} />;
    case 'hypnotist':
      return <NeoHypnotist color={color} className={className} />;
  }
}

function getPalette(color: PieceColor) {
  if (color === 'white') {
    return {
      fill: '#f7f7f7',
      shade: '#d6d7d5',
      highlight: '#ffffff',
      stroke: '#2c2926',
      eye: '#2c2926',
      detail: '#2c2926',
    };
  }
  return {
    fill: '#5c5a57',
    shade: '#42403d',
    highlight: '#777470',
    stroke: '#242220',
    eye: '#1c1a18',
    detail: '#242220',
  };
}

function NeoKing({ color, className }: { color: PieceColor; className: string }) {
  const p = getPalette(color);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {/* Top cross */}
      <path
        d="M44 10h12v10h10v11H56v8H44v-8H34V20h10V10z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      {/* Cross subtle right shade */}
      <path d="M51 12h3v9h10v8H54v8h-3V12z" fill={p.shade} opacity="0.55" />
      {/* Crown side lobes */}
      <path
        d="M27 72c-10-9-16-22-11-31 4-8 16-9 24-3 5 4 8 10 10 15 2-5 5-11 10-15 8-6 20-5 24 3 5 9-1 22-11 31H27z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Left lobe soft highlight */}
      <path
        d="M21 44c2-4 7-5 12-3"
        fill="none"
        stroke={p.highlight}
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Right lobe soft shade */}
      <path
        d="M52 53c3-6 7-11 12-14 6-4 15-3 17 4 3 7-2 18-11 26H52V53z"
        fill={p.shade}
        opacity="0.7"
      />
      {/* Center seam line inside crown */}
      <path
        d="M50 51v19"
        stroke={p.stroke}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      {/* Base band */}
      <path
        d="M25 72h50c3.5 0 5.5 2.5 5.5 5.5S78.5 83 75 83H25c-3.5 0-5.5-2.5-5.5-5.5S21.5 72 25 72z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      {/* Bottom foot */}
      <path
        d="M23 82h54c3.5 0 5.5 2 5.5 5s-2 5-5.5 5H23c-3.5 0-5.5-2-5.5-5s2-5 5.5-5z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      <path d="M56 74.5h18c1.5 0 3 1.2 3 3s-1.5 3-3 3H56v-6z" fill={p.shade} opacity="0.65" />
      <path d="M56 84.5h20c1.5 0 3 1 3 2.5s-1.5 2.5-3 2.5H56v-5z" fill={p.shade} opacity="0.65" />
    </svg>
  );
}

function NeoQueen({ color, className }: { color: PieceColor; className: string }) {
  const p = getPalette(color);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {/* Crown fan */}
      <path
        d="M24 72L13 33l18 22 4-32 15 30 15-30 4 32 18-22-11 39H24z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Right side shading inside crown */}
      <path
        d="M52 53l12-23 3 28 16-19-9 31H52V53z"
        fill={p.shade}
        opacity="0.72"
      />
      {/* Five rounded crown pearls */}
      {[
        [13, 29],
        [34, 19],
        [50, 14],
        [66, 19],
        [87, 29],
      ].map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r="5.6"
          fill={idx >= 3 ? p.shade : p.fill}
          stroke={p.stroke}
          strokeWidth="4.4"
        />
      ))}
      {/* Inner crown waist arch */}
      <path
        d="M24 72h52c3.5 0 5.5 2.5 5.5 5.5S79.5 83 76 83H24c-3.5 0-5.5-2.5-5.5-5.5S20.5 72 24 72z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      {/* Bottom foot */}
      <path
        d="M22 82h56c3.5 0 5.5 2 5.5 5s-2 5-5.5 5H22c-3.5 0-5.5-2-5.5-5s2-5 5.5-5z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      <path d="M56 74.5h19c1.5 0 3 1.2 3 3s-1.5 3-3 3H56v-6z" fill={p.shade} opacity="0.65" />
      <path d="M56 84.5h21c1.5 0 3 1 3 2.5s-1.5 2.5-3 2.5H56v-5z" fill={p.shade} opacity="0.65" />
    </svg>
  );
}

function NeoRook({ color, className }: { color: PieceColor; className: string }) {
  const p = getPalette(color);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {/* Main chunky tower body */}
      <path
        d="M27 36h46l4 39H23l4-39z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      {/* Right shading on tower */}
      <path d="M58 38.5h12.5l3.5 34.5H58V38.5z" fill={p.shade} opacity="0.72" />
      {/* Battlement top (3 chunky merlons) */}
      <path
        d="M20 17h14v9h9v-9h14v9h9v-9h14v15l-8 7H28l-8-7V17z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      <path d="M60 19.5h17.5v11.5l-6.5 5.5H60v-17z" fill={p.shade} opacity="0.68" />
      {/* Neck divider */}
      <line x1="25" y1="39" x2="75" y2="39" stroke={p.stroke} strokeWidth="4.2" strokeLinecap="round" />
      {/* Stepped upper base */}
      <path
        d="M21 74h58c3.2 0 5.5 2.3 5.5 5.5v1.5H15.5v-1.5c0-3.2 2.3-5.5 5.5-5.5z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      {/* Bottom foot */}
      <rect
        x="15"
        y="81"
        width="70"
        height="11"
        rx="4"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
      />
      <path d="M60 83.2h21.5c.8 0 1.2.8 1.2 3.3s-.4 3.3-1.2 3.3H60v-6.6z" fill={p.shade} opacity="0.68" />
    </svg>
  );
}

function NeoBishop({ color, className }: { color: PieceColor; className: string }) {
  const p = getPalette(color);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {/* Bottom arched wings / ribbon feet */}
      <path
        d="M17 89c8-8 21-10 33-5 12-5 25-3 33 5-1 3.5-5 4.5-9.5 3.5-8-1.8-16-4.5-23.5-1.5-7.5-3-15.5-.3-23.5 1.5-4.5 1-8.5 0-9.5-3.5z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      {/* Teardrop mitre body */}
      <path
        d="M50 22C34 32 27 49 32 64c2 6 6 9 6 10h24c0-1 4-4 6-10 5-15-2-32-18-42z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      {/* Right shading on mitre */}
      <path
        d="M50 25c12 9 18 24 14 37-1.6 5-5 8.5-6 9.5h-8V25z"
        fill={p.shade}
        opacity="0.72"
      />
      {/* Classic Neo diagonal mitre cut */}
      <line
        x1="50"
        y1="38"
        x2="66"
        y2="29"
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      {/* Center cross inside mitre */}
      <path
        d="M50 47v13M43.5 53.5h13"
        stroke={p.stroke}
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      {/* Collar ring */}
      <rect
        x="33"
        y="70"
        width="34"
        height="9"
        rx="4.5"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
      />
      <path d="M51 72.2h13c1.5 0 2 1 2 2.3s-.5 2.3-2 2.3H51v-4.6z" fill={p.shade} opacity="0.65" />
      {/* Top finial sphere */}
      <circle cx="50" cy="17" r="6.2" fill={p.fill} stroke={p.stroke} strokeWidth="4.6" />
    </svg>
  );
}

function NeoKnight({ color, className }: { color: PieceColor; className: string }) {
  const p = getPalette(color);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {/* Iconic Chess.com Neo horse head & arched neck */}
      <path
        d="M25 83c1-13 5-20 13-25 4-2.5 5-6 2-9-5 4-11 9-16 10-5 1-10-2-10-8 0-6 4-11 8-15l7-10c1-2 1-5-1-8 5-1 10 2 12 6 3-3 6-6 9-6 1 3 1 6 0 9 13 3 25 14 27 33 1 11 1 21 0 30H25z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Mane / back neck soft shade */}
      <path
        d="M57 22c11 4 20 14 22 30 1 10 1 20 0 28h-12c1-12 0-28-5-40-2-6-4-12-5-18z"
        fill={p.shade}
        opacity="0.72"
      />
      {/* Ear inner highlight */}
      <path
        d="M36 22l4 5"
        stroke={p.highlight}
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.65"
      />
      {/* Eye */}
      <ellipse cx="32" cy="34" rx="2.6" ry="3.2" fill={p.eye} />
      {/* Nostril */}
      <circle cx="20.5" cy="50" r="2.2" fill={p.eye} />
      {/* Jaw / throat curve */}
      <path
        d="M42 47c4 4 3 11-2 14"
        fill="none"
        stroke={p.stroke}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      {/* Base */}
      <rect
        x="18"
        y="80"
        width="64"
        height="12"
        rx="4.5"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
      />
      <path d="M56 82.5h22c1.2 0 1.8 1.2 1.8 3.5s-.6 3.5-1.8 3.5H56v-7z" fill={p.shade} opacity="0.68" />
    </svg>
  );
}

function NeoPawn({ color, className }: { color: PieceColor; className: string }) {
  const p = getPalette(color);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {/* Tapered cone body */}
      <path
        d="M36 49c0 12-10 21-15 34-.7 1.8-.8 3.6-.8 5.2 0 2.5 2 4.3 4.8 4.3h50c2.8 0 4.8-1.8 4.8-4.3 0-1.6-.1-3.4-.8-5.2-5-13-15-22-15-34H36z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      {/* Right shading on body */}
      <path
        d="M52 51.5h9.5c1 11 9.5 19.5 14 31.5.5 1.6.7 3 .7 4.2 0 1.6-1 2.5-2.6 2.5H52v-38.2z"
        fill={p.shade}
        opacity="0.72"
      />
      {/* Rounded collar ring */}
      <rect
        x="30"
        y="42"
        width="40"
        height="10.5"
        rx="5.2"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
      />
      <path d="M52 44.3h13.5c1.5 0 2.3 1.2 2.3 2.9s-.8 2.9-2.3 2.9H52v-5.8z" fill={p.shade} opacity="0.68" />
      {/* Sphere head */}
      <circle cx="50" cy="27" r="16.2" fill={p.fill} stroke={p.stroke} strokeWidth="4.6" />
      {/* Subtle head shading arc */}
      <path
        d="M54 13.5a13.5 13.5 0 0 1 8.5 18.5 13 13 0 0 1-14 7.5c6-2 10-8 9.5-15.5-.3-4-1.8-7.6-4-10.5z"
        fill={p.shade}
        opacity="0.72"
      />
      {/* Soft top-left highlight */}
      <circle cx="43.5" cy="21" r="3.4" fill={p.highlight} opacity="0.75" />
    </svg>
  );
}

/** Neo-styled Worker Pawn: matches Chess.com Neo outline & shading with a crisp hard hat */
function NeoWorkerPawn({ color, className }: { color: PieceColor; className: string }) {
  const p = getPalette(color);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {/* Tapered cone body */}
      <path
        d="M36 52c0 11-10 19-15 31-.7 1.8-.8 3.6-.8 5.2 0 2.5 2 4.3 4.8 4.3h50c2.8 0 4.8-1.8 4.8-4.3 0-1.6-.1-3.4-.8-5.2-5-12-15-20-15-31H36z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      <path
        d="M52 54.5h9.5c1 10 9.5 18 14 29 .5 1.6.7 3 .7 4.2 0 1.6-1 2.5-2.6 2.5H52V54.5z"
        fill={p.shade}
        opacity="0.72"
      />
      {/* Collar */}
      <rect
        x="30"
        y="44"
        width="40"
        height="10.5"
        rx="5.2"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.6"
      />
      {/* Pawn head */}
      <circle cx="50" cy="30" r="14.5" fill={p.fill} stroke={p.stroke} strokeWidth="4.6" />
      {/* Yellow Neo construction hard hat */}
      <path
        d="M33 27c0-11 7.6-18 17-18s17 7 17 18H33z"
        fill="#f5b82e"
        stroke={p.stroke}
        strokeWidth="4.4"
        strokeLinejoin="round"
      />
      <path
        d="M45 9.5c1.5-2 8.5-2 10 0l1.5 17h-13l1.5-17z"
        fill="#ffd666"
        stroke={p.stroke}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      <path
        d="M28 27q22 5 45.5 0c2 1.8 1.5 4.8-1 5.8q-22.5 4.5-43.5 0c-2.5-1-3-4-1-5.8z"
        fill="#e59a16"
        stroke={p.stroke}
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Neo-styled Sniper: pawn with inverted-color mouth-down cloak + diagonal / sniper rifle on back */
function NeoSniper({
  color,
  className,
  isAiming = false,
}: {
  color: PieceColor;
  className: string;
  isAiming?: boolean;
}) {
  const p = getPalette(color);
  const isWhite = color === 'white';
  const cloakFill = isWhite ? '#1e2024' : '#f4f4f2';
  const cloakShade = isWhite ? '#101216' : '#d6d6d0';
  const cloakStroke = isWhite ? '#07080a' : '#262422';

  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {/* Diagonal sniper rifle slung across the back like / */}
      <g className={isAiming ? 'sniper-rifle-aim' : 'sniper-rifle-rest'}>
        <line
          x1="21"
          y1="82"
          x2="79"
          y2="14"
          stroke="#14181c"
          strokeWidth="7.5"
          strokeLinecap="round"
        />
        <line
          x1="23"
          y1="80"
          x2="77"
          y2="16"
          stroke="#6b7785"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M16 86 L28 73 L33 78 L21 91 Z"
          fill="#4f3928"
          stroke="#141414"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <rect
          x="43"
          y="33"
          width="18"
          height="6.2"
          rx="2.2"
          transform="rotate(-49 52 36)"
          fill="#1b242e"
          stroke="#6eece0"
          strokeWidth="1.4"
        />
      </g>

      {/* Flowing back cloak extending beyond both sides of the pawn */}
      <path
        d="M32 34 Q50 39 68 34 C79 50 87 69 89 90 Q70 96 50 94 Q30 96 11 90 C13 69 21 50 32 34 Z"
        fill={cloakFill}
        stroke={cloakStroke}
        strokeWidth="4.2"
        strokeLinejoin="round"
      />
      <path
        d="M52 36 Q60 36 68 34 C78 50 85 68 87 88 Q70 92 52 91 Z"
        fill={cloakShade}
        opacity="0.65"
      />

      {/* Full Neo pawn silhouette — clearly visible in the center */}
      <path
        d="M36 49c0 12-10 21-15 34-.7 1.8-.8 3.6-.8 5.2 0 2.5 2 4.3 4.8 4.3h50c2.8 0 4.8-1.8 4.8-4.3 0-1.6-.1-3.4-.8-5.2-5-13-15-22-15-34H36z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.4"
        strokeLinejoin="round"
      />
      <path
        d="M52 51.5h9.5c1 11 9.5 19.5 14 31.5.5 1.6.7 3 .7 4.2 0 1.6-1 2.5-2.6 2.5H52v-38.2z"
        fill={p.shade}
        opacity="0.72"
      />
      <rect
        x="30"
        y="42"
        width="40"
        height="10.5"
        rx="5.2"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.4"
      />
      <path d="M52 44.3h13.5c1.5 0 2.3 1.2 2.3 2.9s-.8 2.9-2.3 2.9H52v-5.8z" fill={p.shade} opacity="0.68" />
      <circle cx="50" cy="27" r="16" fill={p.fill} stroke={p.stroke} strokeWidth="4.4" />
      <path
        d="M54 13.5a13.5 13.5 0 0 1 8.5 18.5 13 13 0 0 1-14 7.5c6-2 10-8 9.5-15.5-.3-4-1.8-7.6-4-10.5z"
        fill={p.shade}
        opacity="0.72"
      />
      <circle cx="43.5" cy="21" r="3.2" fill={p.highlight} opacity="0.75" />

      {/* Eyes above mouth-line scarf */}
      <circle cx="44" cy="26.5" r="2.1" fill={isWhite ? '#1e2024' : '#f4f4f2'} />
      <circle cx="56" cy="26.5" r="2.1" fill={isWhite ? '#1e2024' : '#f4f4f2'} />

      {/* Parted open-front cloak lapels framing shoulders & waist */}
      <path
        d="M34 32.5 Q42 36.2 50 37 Q41 40.5 34.5 44 C29.5 56 24.5 70 21 89 L12.5 88.2 C14.5 68 21.5 49 32 34 Z"
        fill={cloakFill}
        stroke={cloakStroke}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M66 32.5 Q58 36.2 50 37 Q59 40.5 65.5 44 C70.5 56 75.5 70 79 89 L87.5 88.2 C85.5 68 78.5 49 68 34 Z"
        fill={cloakFill}
        stroke={cloakStroke}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M66 32.5 Q59 36.5 53 37.5 Q60.5 40.5 66 44 C71 56 75.5 70 79 87.8 L84.8 87 C83 68 76.5 50 68 34 Z"
        fill={cloakShade}
        opacity="0.55"
      />

      {/* Mouth-line high collar scarf wrapping lower face */}
      <path
        d="M33.5 32 Q50 38.2 66.5 32 L64.8 39.2 Q50 44.2 35.2 39.2 Z"
        fill={cloakFill}
        stroke={cloakStroke}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M34.5 33 Q50 38.8 65.5 33"
        fill="none"
        stroke={isWhite ? '#586575' : '#9ca3af'}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Cloak clasp at front split */}
      <circle cx="50" cy="40.5" r="2.4" fill={isWhite ? '#9ca3af' : '#374151'} stroke={cloakStroke} strokeWidth="1.2" />
    </svg>
  );
}

/** Neo-styled Hypnotist: full Neo pawn silhouette wearing an inverted-color witch hat */
function NeoHypnotist({ color, className }: { color: PieceColor; className: string }) {
  const p = getPalette(color);
  const isWhite = color === 'white';
  const hatFill = isWhite ? '#1e2024' : '#f4f4f2';
  const hatShade = isWhite ? '#101216' : '#d6d6d0';
  const hatStroke = isWhite ? '#07080a' : '#262422';
  const bandColor = isWhite ? '#a855f7' : '#7e22ce';

  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {/* Full Neo pawn body clearly visible */}
      <path
        d="M36 53c0 11-10 19-15 31-.7 1.8-.8 3.6-.8 5.2 0 2.5 2 4.3 4.8 4.3h50c2.8 0 4.8-1.8 4.8-4.3 0-1.6-.1-3.4-.8-5.2-5-12-15-20-15-31H36z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.4"
        strokeLinejoin="round"
      />
      <path
        d="M52 55.5h9.5c1 10 9.5 18 14 28.5.5 1.6.7 3 .7 4.2 0 1.6-1 2.5-2.6 2.5H52V55.5z"
        fill={p.shade}
        opacity="0.72"
      />
      <rect
        x="30"
        y="45"
        width="40"
        height="10.5"
        rx="5.2"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="4.4"
      />
      <circle cx="50" cy="34" r="14.5" fill={p.fill} stroke={p.stroke} strokeWidth="4.4" />
      <circle cx="44.5" cy="34.5" r="2.3" fill={isWhite ? '#9333ea' : '#d8b4fe'} />
      <circle cx="55.5" cy="34.5" r="2.3" fill={isWhite ? '#9333ea' : '#d8b4fe'} />
      {/* Pointed witch hat perched on head */}
      <path
        d="M30 27 C36 14 44 7 61 2 C56 10 61 17 70 27 Z"
        fill={hatFill}
        stroke={hatStroke}
        strokeWidth="4.2"
        strokeLinejoin="round"
      />
      <path
        d="M52 8 C56 13 60 19 67 26 L50 26 Z"
        fill={hatShade}
        opacity="0.62"
      />
      <path
        d="M32 23 Q50 28 68 23 L70 27.5 Q50 32.5 30 27.5 Z"
        fill={bandColor}
        stroke={hatStroke}
        strokeWidth="2.4"
      />
      <ellipse
        cx="50"
        cy="27.5"
        rx="28"
        ry="6.2"
        fill={hatFill}
        stroke={hatStroke}
        strokeWidth="4.2"
      />
      <circle cx="50" cy="26.2" r="2.8" fill="#e8c16d" />
    </svg>
  );
}

