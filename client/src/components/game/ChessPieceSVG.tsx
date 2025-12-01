import React from 'react';

interface SVGPieceProps {
  color: 'white' | 'black';
  size?: number;
}

// King SVG
export const KingSVG: React.FC<SVGPieceProps> = ({ color, size = 48 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="kingGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor={color === 'white' ? '#fbbf24' : '#475569'} />
        <stop offset="100%" stopColor={color === 'white' ? '#f59e0b' : '#1e293b'} />
      </linearGradient>
    </defs>
    {/* Crown points */}
    <path d="M 30 25 L 35 15 L 40 20 L 50 10 L 60 20 L 65 15 L 70 25" fill="url(#kingGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Crown base */}
    <path d="M 25 30 Q 25 25 30 25 L 70 25 Q 75 25 75 30 L 75 40 Q 75 45 70 45 L 30 45 Q 25 45 25 40 Z" fill="url(#kingGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Body */}
    <rect x="35" y="45" width="30" height="35" fill="url(#kingGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Base */}
    <rect x="28" y="78" width="44" height="8" fill="url(#kingGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
  </svg>
);

// Queen SVG
export const QueenSVG: React.FC<SVGPieceProps> = ({ color, size = 48 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="queenGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor={color === 'white' ? '#fbbf24' : '#475569'} />
        <stop offset="100%" stopColor={color === 'white' ? '#f59e0b' : '#1e293b'} />
      </linearGradient>
    </defs>
    {/* Crown with multiple points */}
    <circle cx="25" cy="15" r="4" fill="url(#queenGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="1"/>
    <circle cx="50" cy="8" r="5" fill="url(#queenGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="1"/>
    <circle cx="75" cy="15" r="4" fill="url(#queenGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="1"/>
    <circle cx="37" cy="20" r="3" fill="url(#queenGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="1"/>
    <circle cx="63" cy="20" r="3" fill="url(#queenGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="1"/>
    {/* Crown band */}
    <path d="M 20 28 Q 20 22 25 22 Q 30 22 35 25 Q 40 22 50 22 Q 60 22 65 25 Q 70 22 75 22 Q 80 22 80 28 L 78 38 Q 78 42 75 42 L 25 42 Q 22 42 22 38 Z" fill="url(#queenGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Body */}
    <rect x="32" y="42" width="36" height="36" fill="url(#queenGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Base */}
    <rect x="28" y="76" width="44" height="8" fill="url(#queenGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
  </svg>
);

// Rook SVG
export const RookSVG: React.FC<SVGPieceProps> = ({ color, size = 48 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="rookGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor={color === 'white' ? '#fbbf24' : '#475569'} />
        <stop offset="100%" stopColor={color === 'white' ? '#f59e0b' : '#1e293b'} />
      </linearGradient>
    </defs>
    {/* Battlements */}
    <rect x="20" y="15" width="12" height="20" fill="url(#rookGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    <rect x="40" y="10" width="12" height="25" fill="url(#rookGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    <rect x="68" y="15" width="12" height="20" fill="url(#rookGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Castle body */}
    <rect x="18" y="33" width="64" height="40" fill="url(#rookGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Base */}
    <rect x="28" y="71" width="44" height="9" fill="url(#rookGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
  </svg>
);

// Bishop SVG
export const BishopSVG: React.FC<SVGPieceProps> = ({ color, size = 48 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bishopGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor={color === 'white' ? '#fbbf24' : '#475569'} />
        <stop offset="100%" stopColor={color === 'white' ? '#f59e0b' : '#1e293b'} />
      </linearGradient>
    </defs>
    {/* Mitre top */}
    <path d="M 50 8 L 58 20 L 42 20 Z" fill="url(#bishopGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Mitre */}
    <circle cx="50" cy="28" r="8" fill="url(#bishopGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Upper body (narrower) */}
    <path d="M 40 35 L 48 50 L 52 50 L 60 35 Z" fill="url(#bishopGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Lower body */}
    <rect x="38" y="50" width="24" height="26" fill="url(#bishopGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Base */}
    <rect x="30" y="74" width="40" height="8" fill="url(#bishopGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
  </svg>
);

// Knight SVG
export const KnightSVG: React.FC<SVGPieceProps> = ({ color, size = 48 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="knightGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor={color === 'white' ? '#fbbf24' : '#475569'} />
        <stop offset="100%" stopColor={color === 'white' ? '#f59e0b' : '#1e293b'} />
      </linearGradient>
    </defs>
    {/* Horse head profile */}
    <path d="M 35 25 Q 35 15 45 12 Q 55 15 60 20 Q 65 28 62 35 L 58 38 Q 50 42 42 40 Z" fill="url(#knightGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Mane */}
    <path d="M 45 15 Q 48 18 50 25" fill="none" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Neck */}
    <path d="M 42 40 L 42 55" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="3" fill="url(#knightGrad)"/>
    {/* Body */}
    <rect x="35" y="55" width="25" height="20" fill="url(#knightGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Base */}
    <rect x="28" y="73" width="44" height="8" fill="url(#knightGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
  </svg>
);

// Pawn SVG
export const PawnSVG: React.FC<SVGPieceProps> = ({ color, size = 48 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="pawnGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor={color === 'white' ? '#fbbf24' : '#475569'} />
        <stop offset="100%" stopColor={color === 'white' ? '#f59e0b' : '#1e293b'} />
      </linearGradient>
    </defs>
    {/* Head */}
    <circle cx="50" cy="20" r="8" fill="url(#pawnGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Neck */}
    <rect x="46" y="28" width="8" height="12" fill="url(#pawnGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Body (wider) */}
    <path d="M 40 40 L 35 60 L 65 60 L 60 40 Z" fill="url(#pawnGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
    {/* Base */}
    <rect x="32" y="58" width="36" height="10" fill="url(#pawnGrad)" stroke={color === 'white' ? '#ffffff' : '#ffffff'} strokeWidth="2"/>
  </svg>
);
