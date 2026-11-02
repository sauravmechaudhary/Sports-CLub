// A simple drawn map with a pin at the club. No map service or API key needed.
// The link opens the real address in OpenStreetMap.
import { CLUB } from '../../data/clubInfo.js';

export default function ClubMap() {
  const query = encodeURIComponent(`${CLUB.street}, ${CLUB.city}`);
  return (
    <a
      href={`https://www.openstreetmap.org/search?query=${query}`}
      target="_blank"
      rel="noreferrer"
      className="block h-56 overflow-hidden rounded-2xl border border-line"
      aria-label={`${CLUB.street}, ${CLUB.city}`}
    >
      <svg viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <rect width="600" height="300" fill="#eef1f6" />
        <path d="M-10 210 L620 150" stroke="#fff" strokeWidth="18" fill="none" />
        <path d="M180 -10 L250 310" stroke="#fff" strokeWidth="10" fill="none" />
        <path d="M420 -10 L380 310" stroke="#fff" strokeWidth="10" fill="none" />
        <path d="M-10 60 L620 90" stroke="#fff" strokeWidth="10" fill="none" />
        <rect x="40" y="200" width="110" height="80" rx="6" fill="#e3ecdf" />
        <rect x="470" y="10" width="110" height="60" rx="6" fill="#e3ecdf" />
        <g transform="translate(318 140)">
          <circle r="26" fill="#1f3a6b" opacity=".15" />
          <path d="M0 12 C-14 -4 -12 -20 0 -20 C12 -20 14 -4 0 12z" fill="#1f3a6b" />
          <circle cy="-11" r="4.5" fill="#fff" />
        </g>
        <text x="340" y="190" fontSize="15" fontWeight="600" fill="#141a2b">{CLUB.street}</text>
      </svg>
    </a>
  );
}
