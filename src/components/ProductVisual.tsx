import { useState } from 'react';
import type { SvgMotif } from '../shared/types.ts';

interface ProductVisualProps {
  imageUrl: string | null;
  svgMotif: SvgMotif;
  name: string;
  className?: string;
}

function ArchitecturalIllustration({ motif, name }: { motif: SvgMotif; name: string }) {
  return (
    <div
      className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-[#F4F1EA] via-[#EDE9DF] to-[#E3DDD1] p-6"
      role="img"
      aria-label={name}
    >
      <svg
        viewBox="0 0 240 180"
        className="h-full w-full max-h-48 max-w-[220px] text-[#2A2825]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle studio plinth base common across objects */}
        <path
          d="M36 144 H204 L194 156 H46 Z"
          fill="#DCD5C7"
          stroke="#B5ACA0"
          strokeWidth="1"
        />
        {motif === 'sconce' && (
          <g>
            <rect x="64" y="42" width="12" height="84" rx="2" fill="#8C7355" />
            <path d="M76 62 H132" stroke="#8C7355" strokeWidth="4" strokeLinecap="round" />
            <path
              d="M108 62 C108 42 156 42 156 62 H108 Z"
              fill="#FAF9F6"
              stroke="#57524B"
              strokeWidth="1.5"
            />
            <ellipse cx="132" cy="84" rx="34" ry="8" fill="#E6D8BE" opacity="0.55" />
          </g>
        )}
        {motif === 'carafe' && (
          <g>
            <path
              d="M94 52 H146 L140 66 C158 84 162 118 148 144 H92 C78 118 82 84 100 66 Z"
              fill="#D4CBB8"
              stroke="#47433D"
              strokeWidth="1.5"
            />
            <rect x="92" y="76" width="56" height="12" rx="2" fill="#6F5841" />
            <path d="M102 44 H138" stroke="#47433D" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {motif === 'turntable' && (
          <g>
            <rect x="70" y="132" width="100" height="12" rx="2" fill="#9E978B" />
            <circle cx="120" cy="126" r="46" fill="#2A2825" opacity="0.12" />
            <path
              d="M94 94 H146 L142 132 H98 Z"
              fill="#7A7C80"
              stroke="#2A2825"
              strokeWidth="1.5"
            />
            <rect x="108" y="80" width="24" height="14" rx="2" fill="#A6A8AC" stroke="#2A2825" strokeWidth="1.2" />
            <line x1="108" y1="87" x2="132" y2="87" stroke="#2A2825" strokeWidth="1" strokeDasharray="2 2" />
          </g>
        )}
        {motif === 'incense' && (
          <g>
            <ellipse cx="120" cy="134" rx="46" ry="10" fill="#7D6248" stroke="#3F3327" strokeWidth="1.4" />
            <path d="M78 128 C78 144 162 144 162 128 L156 116 H84 Z" fill="#8C7355" stroke="#3F3327" strokeWidth="1.4" />
            <path d="M114 116 L120 96 L126 116 Z" fill="#3B352E" />
            <path
              d="M120 92 C114 78 128 70 120 54 C116 44 124 38 120 28"
              stroke="#9D968B"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeDasharray="3 3"
            />
          </g>
        )}
        {motif === 'tray' && (
          <g>
            <rect
              x="54"
              y="108"
              width="132"
              height="36"
              rx="4"
              fill="#E8E1D3"
              stroke="#8B8376"
              strokeWidth="1.5"
            />
            <rect
              x="66"
              y="116"
              width="108"
              height="20"
              rx="2"
              fill="#D8CFC0"
              stroke="#A39B8E"
              strokeWidth="1"
            />
            <circle cx="96" cy="126" r="6" fill="#8C7355" />
            <rect x="128" y="121" width="32" height="10" rx="1" fill="#3F3C37" />
          </g>
        )}
        {motif === 'monolith' && (
          <g>
            <rect
              x="92"
              y="42"
              width="56"
              height="102"
              rx="3"
              fill="#EFECE4"
              stroke="#57524B"
              strokeWidth="1.5"
            />
            <rect x="92" y="106" width="56" height="38" fill="#8C7355" />
            <circle cx="120" cy="76" r="14" stroke="#57524B" strokeWidth="1.2" />
            <line x1="120" y1="76" x2="128" y2="68" stroke="#57524B" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </div>
  );
}

export function ProductVisual({ imageUrl, svgMotif, name, className = '' }: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  if (!imageUrl || failed) {
    return (
      <div className={`overflow-hidden ${className}`}>
        <ArchitecturalIllustration motif={svgMotif} name={name} />
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#F2EFE9] ${className}`}>
      <img
        src={imageUrl}
        alt={name}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
