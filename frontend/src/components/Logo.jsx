// Club logo: navy shield with two crossed swords, a ⚜ and a gold "SPORTS CLUB" ribbon.
// Drawn in SVG, so it stays sharp at every size.
// Use: <Logo />  or bigger: <Logo className="h-24 w-24" />

const NAVY = '#0b1020';
const GOLD = '#c8a45c';
const DARK_GOLD = '#8a6a2c';
const STEEL = '#dfe5ee';

// One sword pointing up. rotate = angle in degrees.
function Sword({ rotate }) {
  return (
    <g transform={`translate(0,6) rotate(${rotate}) scale(0.85)`}>
      <polygon points="-4.5,30 4.5,30 4.5,-66 0,-80 -4.5,-66" fill={STEEL} />
      <line x1="0" y1="26" x2="0" y2="-60" stroke="#9aa6b8" strokeWidth="1.4" />
      <rect x="-25" y="29" width="50" height="7" rx="3.5" fill={GOLD} />
      <rect x="-3.8" y="36" width="7.6" height="29" rx="2" fill={GOLD} opacity="0.85" />
      <circle cy="71" r="7.5" fill={GOLD} />
    </g>
  );
}

export function Logo({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="-120 -120 240 240" className={`flex-none ${className}`} role="img" aria-label="Sports club logo">
      {/* Shield with swords */}
      <g transform="translate(0,-14) scale(0.86)">
        <path d="M-72,-84 H72 V-12 C72,46 32,78 0,96 C-32,78 -72,46 -72,-12 Z" fill={NAVY} stroke={GOLD} strokeWidth="5" />
        <path d="M-62,-74 H62 V-12 C62,40 27,68 0,84 C-27,68 -62,40 -62,-12 Z" fill="none" stroke={GOLD} strokeWidth="1.2" opacity="0.7" />
        <Sword rotate={35} />
        <Sword rotate={-35} />
        <text x="0" y="-48" textAnchor="middle" fill={GOLD} fontSize="26">⚜</text>
      </g>

      {/* Ribbon with the club name */}
      <path d="M-104,62 Q0,92 104,62 L96,80 L110,96 Q0,126 -110,96 L-96,80 Z" fill={GOLD} />
      <path d="M-96,80 L-104,62 L-88,70 Z M96,80 L104,62 L88,70 Z" fill={DARK_GOLD} />
      <path id="sc-logo-ribbon" d="M-96,84 Q0,112 96,84" fill="none" />
      <text fill={NAVY} fontFamily="Lora, serif" fontSize="15" fontWeight="700" letterSpacing="3">
        <textPath href="#sc-logo-ribbon" startOffset="50%" textAnchor="middle">SPORTS CLUB</textPath>
      </text>
    </svg>
  );
}

export default Logo;