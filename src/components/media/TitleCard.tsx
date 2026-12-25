import { Play, Star } from 'lucide-react';
import type { Title } from '../../../shared/types';
import { cn, formatTime, tierLabel } from '../../lib/utils';
import { PosterArt } from './PosterArt';

export function TitleCard({
  title,
  onSelect,
  progressPercent,
  resumeSeconds,
  subtitleNote,
  rank,
  layout = 'poster',
  preferredLanguage,
  category,
  className,
}: {
  title: Title;
  onSelect: (title: Title) => void;
  progressPercent?: number;
  resumeSeconds?: number;
  subtitleNote?: string;
  rank?: number;
  layout?: 'poster' | 'landscape';
  preferredLanguage?: string;
  category?: string;
  className?: string;
}) {
  const isLandscape = layout === 'landscape';

  const cardBody = (
    <button
      type="button"
      onClick={() => onSelect(title)}
      className={cn(
        'group text-left flex flex-col w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E13C40] rounded-md cursor-pointer',
        className
      )}
    >
      <div
        className={cn(
          'relative w-full rounded-md overflow-hidden border border-white/[0.08] bg-[#141418] transition-all duration-200 group-hover:border-white/30',
          isLandscape ? 'aspect-video' : 'aspect-[2/3]'
        )}
      >
        <PosterArt
          title={title}
          variant={isLandscape ? 'backdrop' : 'poster'}
          preferredLanguage={preferredLanguage}
          category={category}
          className="w-full h-full"
        />

        {/* Hover overlay with play affordance and subtle rating */}
        <div className="absolute inset-0 flex flex-col justify-between p-3 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="flex justify-end">
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#F5F5F7] bg-black/65 px-2 py-0.5 rounded tabular-nums">
              <Star className="w-3 h-3 fill-[#D4A95A] text-[#D4A95A]" />
              {title.ratingScore.toFixed(1)}
            </span>
          </div>
          <div className="flex items-center justify-center my-auto">
            <div className="w-11 h-11 rounded-full bg-[#E13C40] text-white flex items-center justify-center scale-90 group-hover:scale-100 transition-transform duration-200">
              <Play className="w-4 h-4 fill-white ml-0.5" />
            </div>
          </div>
          <div className="text-[11px] text-white/90 truncate">
            {title.genres.slice(0, 2).join(' · ')}
          </div>
        </div>

        {/* Always-visible subtle play indicator on Continue Watching landscape cards */}
        {isLandscape && (
          <div className="pointer-events-none absolute top-3 left-3 w-7 h-7 rounded-full bg-black/65 border border-white/20 flex items-center justify-center group-hover:opacity-0 transition-opacity">
            <Play className="w-3 h-3 fill-white text-white ml-0.5" />
          </div>
        )}

        {/* Continue Watching progress track */}
        {typeof progressPercent === 'number' && progressPercent > 0 && (
          <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20 z-10">
            <div
              className="h-full bg-[#E13C40]"
              style={{ width: `${Math.min(100, Math.max(2, progressPercent))}%` }}
            />
          </div>
        )}
      </div>

      {/* Unboxed clean typography below poster (Zero-Pill discipline) */}
      <div className="mt-2.5 px-0.5 min-w-0">
        <h3 className="text-sm font-medium text-[#F5F5F7] truncate group-hover:text-white transition-colors">
          {title.title}
        </h3>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#A4A4B2] truncate tabular-nums">
          {subtitleNote ? (
            <span className="truncate">{subtitleNote}</span>
          ) : typeof resumeSeconds === 'number' && resumeSeconds > 0 ? (
            <>
              <span className="text-[#E13C40] font-medium">Resume {formatTime(resumeSeconds)}</span>
              <span aria-hidden="true">·</span>
              <span>{progressPercent}%</span>
            </>
          ) : (
            <>
              <span>{title.releaseYear}</span>
              <span aria-hidden="true">·</span>
              <span>{title.language}</span>
              <span aria-hidden="true">·</span>
              <span className={title.requiredTier === 'PREMIUM' ? 'text-[#D4A95A]' : ''}>
                {tierLabel(title.requiredTier)}
              </span>
            </>
          )}
        </div>
      </div>
    </button>
  );

  if (typeof rank === 'number') {
    return (
      <div className="flex items-end gap-0 group">
        <span
          aria-hidden="true"
          className="font-display font-bold text-[74px] sm:text-[86px] leading-[0.82] tracking-[-0.06em] text-transparent select-none tabular-nums -mr-2 pb-12 shrink-0"
          style={{
            WebkitTextStroke: '1.5px rgba(245, 245, 247, 0.28)',
          }}
        >
          {rank}
        </span>
        <div className="flex-1 min-w-0">{cardBody}</div>
      </div>
    );
  }

  return cardBody;
}
