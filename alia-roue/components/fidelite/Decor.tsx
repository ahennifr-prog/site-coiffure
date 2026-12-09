/** Mèches de cheveux soyeuses et paquet cadeau, dessinés en SVG pour rester légers et nets. */

const MECHES = Array.from({ length: 16 }, (_, i) => {
  const o = i * 9;
  return `M ${420 - o * 0.2} ${-10 + o * 0.6} C ${330 - o} ${40 + o * 0.8}, ${300 - o * 0.6} ${150 + o * 0.5}, ${200 - o * 1.1} ${210 + o * 0.9} S ${40 - o} ${300 + o}, ${-20} ${330 + o * 1.4}`;
});

export function Meches({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 420 420" fill="none" className={className}>
      <defs>
        <linearGradient id="meche" x1="420" y1="0" x2="0" y2="420" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#c9cdd3" stopOpacity="0.55" />
          <stop offset="0.7" stopColor="#f29dbd" stopOpacity="0.25" />
          <stop offset="1" stopColor="#f29dbd" stopOpacity="0" />
        </linearGradient>
      </defs>
      {MECHES.map((d, i) => (
        <path key={i} d={d} stroke="url(#meche)" strokeWidth={i % 3 === 0 ? 2.2 : 1.1} strokeLinecap="round" opacity={0.35 + (i % 4) * 0.12} />
      ))}
    </svg>
  );
}

export function PaquetCadeau({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 160 150" className={className}>
      <defs>
        <radialGradient id="halo" cx="0.5" cy="0.45" r="0.55">
          <stop offset="0" stopColor="#f29dbd" stopOpacity="0.85" />
          <stop offset="0.6" stopColor="#d65a8c" stopOpacity="0.18" />
          <stop offset="1" stopColor="#d65a8c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="boite" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a3a40" />
          <stop offset="0.5" stopColor="#141416" />
          <stop offset="1" stopColor="#050506" />
        </linearGradient>
        <linearGradient id="couvercle" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2a2a30" />
          <stop offset="0.45" stopColor="#4a4a52" />
          <stop offset="1" stopColor="#151517" />
        </linearGradient>
        <linearGradient id="satin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a5a64" />
          <stop offset="0.4" stopColor="#0d0d0f" />
          <stop offset="0.7" stopColor="#3b3b43" />
          <stop offset="1" stopColor="#0d0d0f" />
        </linearGradient>
      </defs>
      <ellipse cx="80" cy="70" rx="78" ry="68" fill="url(#halo)" />
      <ellipse cx="80" cy="140" rx="58" ry="7" fill="#f29dbd" opacity="0.25" />
      {/* Boîte */}
      <rect x="32" y="70" width="96" height="68" rx="3" fill="url(#boite)" />
      <rect x="26" y="58" width="108" height="18" rx="3" fill="url(#couvercle)" />
      <rect x="72" y="58" width="16" height="80" fill="url(#satin)" />
      <path d="M 26 59 H 134" stroke="#f6b8cc" strokeOpacity="0.45" strokeWidth="1" />
      {/* Nœud */}
      <path d="M80 58 C 60 30, 30 30, 38 50 C 44 62, 66 60, 80 58 Z" fill="url(#satin)" stroke="#6a6a74" strokeOpacity="0.5" strokeWidth="0.8" />
      <path d="M80 58 C 100 30, 130 30, 122 50 C 116 62, 94 60, 80 58 Z" fill="url(#satin)" stroke="#6a6a74" strokeOpacity="0.5" strokeWidth="0.8" />
      <path d="M78 60 C 70 72, 62 84, 56 92 L 64 92 L 80 64 Z" fill="#141416" />
      <path d="M82 60 C 90 72, 98 84, 104 92 L 96 92 L 80 64 Z" fill="#1c1c20" />
      <ellipse cx="80" cy="58" rx="8" ry="6" fill="url(#satin)" stroke="#8a8a94" strokeOpacity="0.5" strokeWidth="0.8" />
    </svg>
  );
}
