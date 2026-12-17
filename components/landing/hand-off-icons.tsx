import { useId } from 'react';

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-p`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#B79BFF" />
        <stop offset="0.45" stopColor="#7C3AED" />
        <stop offset="1" stopColor="#3B0F8C" />
      </linearGradient>
      <linearGradient id={`${id}-pd`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5B21B6" />
        <stop offset="1" stopColor="#2E0A6E" />
      </linearGradient>
      <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFF0B0" />
        <stop offset="0.4" stopColor="#FBBF24" />
        <stop offset="1" stopColor="#C77C05" />
      </linearGradient>
      <linearGradient id={`${id}-gd`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#D58A08" />
        <stop offset="1" stopColor="#9A5A02" />
      </linearGradient>
      <radialGradient id={`${id}-glass`} cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
        <stop offset="0.5" stopColor="#E9E1FF" stopOpacity="0.7" />
        <stop offset="1" stopColor="#B7A2F5" stopOpacity="0.75" />
      </radialGradient>
      <linearGradient id={`${id}-hl`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
        <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

export function MagnifierIcon() {
  const id = useId();
  return (
    <svg viewBox="0 0 240 240" className="h-full w-full overflow-visible" aria-hidden="true">
      <Defs id={id} />
      <g transform="rotate(-8 120 120)">
        <rect x="146" y="150" width="34" height="86" rx="17" transform="rotate(-45 163 193)" fill={`url(#${id}-gd)`} />
        <rect x="140" y="144" width="34" height="86" rx="17" transform="rotate(-45 157 187)" fill={`url(#${id}-g)`} />
        <circle cx="104" cy="100" r="78" fill={`url(#${id}-pd)`} />
        <circle cx="98" cy="94" r="78" fill={`url(#${id}-p)`} />
        <circle cx="98" cy="94" r="58" fill={`url(#${id}-glass)`} />
        <rect x="66" y="104" width="16" height="30" rx="4" fill="#A78BFA" />
        <rect x="90" y="82" width="16" height="52" rx="4" fill="#7C3AED" />
        <rect x="114" y="66" width="16" height="68" rx="4" fill={`url(#${id}-g)`} />
        <path d="M52 64 A 58 58 0 0 1 108 37" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="8" strokeLinecap="round" fill="none" />
        <ellipse cx="74" cy="56" rx="26" ry="10" transform="rotate(-30 74 56)" fill={`url(#${id}-hl)`} />
      </g>
    </svg>
  );
}

export function KeyIcon() {
  const id = useId();
  return (
    <svg viewBox="0 0 240 240" className="h-full w-full overflow-visible" aria-hidden="true">
      <Defs id={id} />
      <g transform="rotate(-38 120 120)">
        <path d="M108 112 h112 v24 h-18 v20 h-20 v-20 h-14 v26 h-22 v-26 h-38 z" fill={`url(#${id}-gd)`} transform="translate(4 8)" />
        <path d="M108 112 h112 v24 h-18 v20 h-20 v-20 h-14 v26 h-22 v-26 h-38 z" fill={`url(#${id}-g)`} />
        <circle cx="76" cy="132" r="58" fill={`url(#${id}-gd)`} />
        <circle cx="72" cy="124" r="58" fill={`url(#${id}-g)`} />
        <circle cx="72" cy="124" r="22" fill="#F3EEFF" />
        <circle cx="72" cy="124" r="22" fill="none" stroke="#B9790A" strokeWidth="5" />
        <path d="M30 104 A 46 46 0 0 1 76 72" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="8" strokeLinecap="round" fill="none" />
        <rect x="116" y="115" width="96" height="6" rx="3" fill="#FFFFFF" opacity="0.55" />
      </g>
    </svg>
  );
}

export function MegaphoneIcon() {
  const id = useId();
  return (
    <svg viewBox="0 0 240 240" className="h-full w-full overflow-visible" aria-hidden="true">
      <Defs id={id} />
      <g transform="rotate(-12 120 120)">
        <path d="M66 150 l26 -6 l14 56 a12 12 0 0 1 -9 14 l-8 2 a12 12 0 0 1 -14 -9 z" fill={`url(#${id}-pd)`} />
        <path d="M40 96 L150 46 L150 186 L40 146 Z" fill={`url(#${id}-pd)`} transform="translate(4 6)" />
        <path d="M40 96 L150 46 L150 186 L40 146 Z" fill={`url(#${id}-p)`} />
        <rect x="22" y="92" width="36" height="58" rx="12" fill={`url(#${id}-g)`} />
        <ellipse cx="156" cy="116" rx="22" ry="72" fill={`url(#${id}-gd)`} />
        <ellipse cx="152" cy="116" rx="20" ry="70" fill={`url(#${id}-g)`} />
        <ellipse cx="154" cy="116" rx="9" ry="44" fill="#6D28D9" />
        <path d="M56 98 L140 60" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="7" strokeLinecap="round" />
        <path d="M186 80 l22 -14 M192 116 h26 M186 152 l22 14" stroke={`url(#${id}-g)`} strokeWidth="9" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function ShieldIcon() {
  const id = useId();
  const shield = 'M120 22 C150 40 180 44 196 44 Q204 44 204 54 C202 132 176 182 136 208 Q120 222 104 208 C64 182 38 132 36 54 Q36 44 44 44 C60 44 90 40 120 22 Z';
  return (
    <svg viewBox="0 0 240 240" className="h-full w-full overflow-visible" aria-hidden="true">
      <Defs id={id} />
      <path d={shield} fill={`url(#${id}-pd)`} transform="translate(5 7)" />
      <path d={shield} fill={`url(#${id}-p)`} />
      <path d="M120 40 C 144 54 168 58 186 60 C 184 130 160 172 120 198 C 80 172 56 130 54 60 C 72 58 96 54 120 40 Z" fill="none" stroke="#C4B5FD" strokeOpacity="0.55" strokeWidth="4" />
      <path d="M80 118 l28 28 l54 -60" fill="none" stroke={`url(#${id}-gd)`} strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" transform="translate(3 5)" />
      <path d="M80 118 l28 28 l54 -60" fill="none" stroke={`url(#${id}-g)`} strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M60 58 C 84 54 104 46 120 36" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="7" strokeLinecap="round" fill="none" />
    </svg>
  );
}
