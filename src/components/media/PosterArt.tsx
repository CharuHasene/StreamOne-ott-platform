import { useState } from 'react';
import type { Title } from '../../../shared/types';
import { cn } from '../../lib/utils';

/**
 * Renders high-resolution generated theatrical stills when present,
 * and falls back gracefully to bespoke editorial typographic poster art
 * for secondary catalog slots (never blank boxes or broken images).
 */
export function PosterArt({
  title,
  variant = 'poster',
  preferredLanguage,
  category,
  className,
}: {
  title: Title;
  variant?: 'poster' | 'backdrop';
  preferredLanguage?: string;
  category?: string;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const pickDynamicPoster = (): string | undefined => {
    if (variant === 'backdrop') return title.backdropUrl || title.posterUrl;
    if (title.alternatePosters && title.alternatePosters.length > 0) {
      if (preferredLanguage) {
        const langMatch = title.alternatePosters.find(
          (p) => p.language?.toLowerCase() === preferredLanguage.toLowerCase()
        );
        if (langMatch?.url) return langMatch.url;
      }
      if (category) {
        const catMatch = title.alternatePosters.find(
          (p) => p.category?.toLowerCase() === category.toLowerCase()
        );
        if (catMatch?.url) return catMatch.url;
      }
    }
    return title.posterUrl;
  };

  const src = pickDynamicPoster();

  if (src && !imgFailed) {
    return (
      <div className={cn('relative overflow-hidden bg-[#141418]', className)}>
        <img
          src={src}
          alt={title.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        {variant === 'poster' && (
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/10" />
        )}
      </div>
    );
  }

  // Bespoke editorial poster visual (SVG geometric composition + studio typography)
  const { baseColor, secondaryColor, accentColor, motif, tagline } = title.posterTheme;

  return (
    <div
      className={cn('relative overflow-hidden flex flex-col justify-between p-4 select-none', className)}
      style={{
        background: `linear-gradient(155deg, ${secondaryColor} 0%, ${baseColor} 68%, #0B0B0D 100%)`,
      }}
      role="img"
      aria-label={`${title.title} poster artwork`}
    >
      {/* Subtle geometric theatrical motif */}
      <svg
        viewBox="0 0 240 320"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full opacity-45 pointer-events-none"
        aria-hidden="true"
      >
        {motif === 'horizon' && (
          <>
            <line x1="0" y1="190" x2="240" y2="190" stroke={accentColor} strokeWidth="1.2" opacity="0.6" />
            <circle cx="120" cy="190" r="64" fill="none" stroke={accentColor} strokeWidth="1" opacity="0.35" />
            <circle cx="120" cy="190" r="32" fill={accentColor} opacity="0.16" />
          </>
        )}
        {motif === 'eclipse' && (
          <>
            <circle cx="120" cy="128" r="68" fill="none" stroke={accentColor} strokeWidth="1.5" opacity="0.45" />
            <circle cx="120" cy="128" r="46" fill="#0B0B0D" opacity="0.85" />
            <circle cx="136" cy="116" r="44" fill={accentColor} opacity="0.18" />
          </>
        )}
        {motif === 'wave' && (
          <>
            <path d="M-10 185 Q 60 140 120 185 T 250 185" fill="none" stroke={accentColor} strokeWidth="1.4" opacity="0.5" />
            <path d="M-10 212 Q 60 168 120 212 T 250 212" fill="none" stroke={accentColor} strokeWidth="1" opacity="0.35" />
            <path d="M-10 240 Q 60 198 120 240 T 250 240" fill="none" stroke={accentColor} strokeWidth="0.8" opacity="0.22" />
          </>
        )}
        {motif === 'geometric' && (
          <>
            <rect x="44" y="54" width="152" height="152" transform="rotate(14 120 130)" fill="none" stroke={accentColor} strokeWidth="1.2" opacity="0.35" />
            <rect x="68" y="78" width="104" height="104" transform="rotate(14 120 130)" fill={accentColor} opacity="0.12" />
          </>
        )}
        {motif === 'grid' && (
          <>
            <path d="M40 0 V320 M95 0 V320 M150 0 V320 M205 0 V320" stroke={accentColor} strokeWidth="0.7" opacity="0.22" />
            <path d="M0 90 H240 M0 155 H240 M0 220 H240" stroke={accentColor} strokeWidth="0.7" opacity="0.22" />
            <rect x="95" y="155" width="55" height="65" fill={accentColor} opacity="0.25" />
          </>
        )}
        {motif === 'prism' && (
          <>
            <polygon points="120,42 204,206 36,206" fill="none" stroke={accentColor} strokeWidth="1.2" opacity="0.45" />
            <polygon points="120,76 174,186 66,186" fill={accentColor} opacity="0.12" />
          </>
        )}
        {motif === 'flame' && (
          <>
            <path d="M120 40 C175 110 190 165 120 230 C50 165 65 110 120 40Z" fill={accentColor} opacity="0.18" />
            <path d="M120 75 C152 125 160 160 120 205 C80 160 88 125 120 75Z" fill="none" stroke={accentColor} strokeWidth="1.2" opacity="0.45" />
          </>
        )}
        {(motif === 'noir' || motif === 'arch' || motif === 'crest') && (
          <>
            <path d="M56 260 V135 A64 64 0 0 1 184 135 V260" fill="none" stroke={accentColor} strokeWidth="1.3" opacity="0.42" />
            <line x1="120" y1="20" x2="120" y2="260" stroke={accentColor} strokeWidth="0.7" opacity="0.2" />
          </>
        )}
      </svg>

      {/* Hairline frame inside poster */}
      <div className="relative z-10 flex items-center justify-between text-[10px] font-mono tracking-wider text-white/60 uppercase">
        <span>{title.language}</span>
        <span>{title.releaseYear}</span>
      </div>

      <div className="relative z-10 pt-8">
        <div
          className="h-0.5 w-8 mb-3"
          style={{ backgroundColor: accentColor }}
        />
        <p className="font-display font-bold text-white leading-[1.08] tracking-tight text-lg md:text-xl">
          {title.title}
        </p>
        {tagline && variant === 'poster' && (
          <p className="text-[11px] text-white/65 mt-1.5 leading-snug line-clamp-2">
            {tagline}
          </p>
        )}
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
    </div>
  );
}
