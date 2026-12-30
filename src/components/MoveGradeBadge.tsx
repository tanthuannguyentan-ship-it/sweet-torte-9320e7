import type { MoveGrade } from '../analysisEngine';

interface MoveGradeBadgeProps {
  grade: MoveGrade;
}

/**
 * Crisp vector circular badges matching the attached Chess.com classification chart:
 *  - brilliant (!!), great (!), best (★), excellent (thumbs up), good (✓),
 *  - book (open book), inaccuracy (?!), mistake (?), miss (✗), blunder (??)
 */
export function MoveGradeBadge({ grade }: MoveGradeBadgeProps) {
  switch (grade) {
    case 'brilliant':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#0d7a72" />
          <circle cx="32" cy="31.5" r="29" fill="#1cb3a5" />
          <g fill="#ffffff">
            <polygon points="18.5,14 28.5,14 27,36 20,36" />
            <rect x="20" y="40.5" width="7" height="8" rx="1" />
            <polygon points="35.5,14 45.5,14 44,36 37,36" />
            <rect x="37" y="40.5" width="7" height="8" rx="1" />
          </g>
        </svg>
      );
    case 'great':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#1d4d9c" />
          <circle cx="32" cy="31.5" r="29" fill="#3275e0" />
          <g fill="#ffffff">
            <polygon points="26,13 38,13 36,36 28,36" />
            <rect x="27.5" y="41" width="9" height="8.5" rx="1.5" />
          </g>
        </svg>
      );
    case 'best':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#217030" />
          <circle cx="32" cy="31.5" r="29" fill="#349e48" />
          <polygon
            points="32,12.5 37.8,24.4 51,26.3 41.5,35.6 43.7,48.8 32,42.5 20.3,48.8 22.5,35.6 13,26.3 26.2,24.4"
            fill="#ffffff"
          />
        </svg>
      );
    case 'excellent':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#4f7c21" />
          <circle cx="32" cy="31.5" r="29" fill="#7ab338" />
          {/* Clean thumbs-up icon */}
          <rect x="16" y="29" width="7.5" height="17.5" rx="2" fill="#ffffff" />
          <path
            d="M26.5 29 L31.5 16.5 C32.5 14 36.2 14.5 36.2 17.5 L35.5 26 L44.5 26 C47.5 26 49 28.6 48.2 31.4 L45.3 42.2 C44.6 44.8 42.5 46.5 39.8 46.5 L26.5 46.5 Z"
            fill="#ffffff"
          />
        </svg>
      );
    case 'good':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#224715" />
          <circle cx="32" cy="31.5" r="29" fill="#3b6e28" />
          <path
            d="M17.5 33 L27 42.5 L46.5 22"
            fill="none"
            stroke="#ffffff"
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#633c18" />
          <circle cx="32" cy="31.5" r="29" fill="#9c632c" />
          {/* Open book icon */}
          <path
            d="M14 21 C20 19 26 20 31 23 L31 44 C26 41 20 40 14 42 Z M50 21 C44 19 38 20 33 23 L33 44 C38 41 44 40 50 42 Z"
            fill="#ffffff"
          />
        </svg>
      );
    case 'inaccuracy':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#b38010" />
          <circle cx="32" cy="31.5" r="29" fill="#f0b429" />
          <text
            x="32"
            y="41.5"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize="31"
          >
            ?!
          </text>
        </svg>
      );
    case 'mistake':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#b3530e" />
          <circle cx="32" cy="31.5" r="29" fill="#f07c24" />
          <text
            x="32"
            y="42"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize="34"
          >
            ?
          </text>
        </svg>
      );
    case 'miss':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#b83733" />
          <circle cx="32" cy="31.5" r="29" fill="#f0625d" />
          <path
            d="M21 20.5 L43 42.5 M43 20.5 L21 42.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="9"
            strokeLinecap="square"
          />
        </svg>
      );
    case 'blunder':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
          <circle cx="32" cy="33.5" r="29" fill="#6e0c0c" />
          <circle cx="32" cy="31.5" r="29" fill="#b71c1c" />
          <text
            x="32"
            y="41.5"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize="29"
          >
            ??
          </text>
        </svg>
      );
  }
}
