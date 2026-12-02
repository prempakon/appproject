import React from 'react';

export const WARM_PAGE_BG =
  'min-h-screen bg-[radial-gradient(ellipse_at_top_left,_#FFF2E6_0%,_#FBDCC8_44%,_#F7CBB4_78%,_#FCE4D4_100%)] text-zinc-950';

export const WARM_CARD_SURFACE =
  'border border-[#EBC7B2]/80 bg-white/80 shadow-[0_10px_28px_rgba(124,45,18,0.05)] backdrop-blur-md';

/** Decorative warm coral-magenta-amber ribbon SVG matching the platform palette. */
export function WarmRibbonAccent({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 220" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="ribbon-warm-a" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6B1D5E" />
          <stop offset="38%" stopColor="#D91B5C" />
          <stop offset="72%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient id="ribbon-warm-b" x1="0%" y1="90%" x2="95%" y2="10%">
          <stop offset="0%" stopColor="#4C1D95" />
          <stop offset="45%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#FB923C" />
        </linearGradient>
      </defs>
      <path d="M-20 230 C 40 120, 110 70, 175 110 C 245 152, 290 215, 390 225" stroke="url(#ribbon-warm-b)" strokeWidth="26" strokeLinecap="round" opacity="0.88" />
      <path d="M-10 235 C 55 100, 130 48, 200 95 C 270 142, 315 212, 405 220" stroke="url(#ribbon-warm-a)" strokeWidth="18" strokeLinecap="round" opacity="0.92" />
      <path d="M10 238 C 72 88, 152 36, 224 88 C 292 138, 340 205, 420 218" stroke="#FDBA74" strokeWidth="7" strokeLinecap="round" opacity="0.7" />
      <path d="M-30 222 C 25 142, 92 98, 150 132 C 215 170, 260 220, 350 228" stroke="#831843" strokeWidth="14" strokeLinecap="round" opacity="0.75" />
    </svg>
  );
}
