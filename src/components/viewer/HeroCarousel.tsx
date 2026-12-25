import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, Play, Star } from 'lucide-react';
import type { Title } from '../../../shared/types';
import { formatDurationMinutes, tierLabel } from '../../lib/utils';
import { PosterArt } from '../media/PosterArt';
import { Button } from '../ui/primitives';

export function HeroCarousel({
  slides,
  isKidsProfile,
  onWatch,
  onMoreInfo,
}: {
  slides: Title[];
  isKidsProfile: boolean;
  onWatch: (title: Title) => void;
  onMoreInfo: (title: Title) => void;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeSlides = slides.length > 0 ? slides : [];
  const activeIndex = safeSlides.length > 0 ? index % safeSlides.length : 0;
  const hero = safeSlides[activeIndex];

  useEffect(() => {
    setIndex(0);
  }, [isKidsProfile, safeSlides.length]);

  useEffect(() => {
    if (paused || safeSlides.length <= 1) return;
    const t = window.setInterval(() => {
      setIndex((i) => (i + 1) % safeSlides.length);
    }, 7500);
    return () => window.clearInterval(t);
  }, [paused, safeSlides.length]);

  if (!hero) return null;

  const goPrev = () => setIndex((i) => (i - 1 + safeSlides.length) % safeSlides.length);
  const goNext = () => setIndex((i) => (i + 1) % safeSlides.length);

  return (
    <section
      className="relative w-full min-h-[78vh] md:min-h-[84vh] flex items-end overflow-hidden bg-[#0B0B0D] group"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Featured titles carousel"
    >
      {/* Crossfading theatrical backdrops */}
      {safeSlides.map((slide, idx) => (
        <div
          key={slide.id}
          className={`absolute inset-0 transition-opacity duration-700 ease-out ${
            idx === activeIndex ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none'
          }`}
        >
          <PosterArt
            title={slide}
            variant="backdrop"
            className="w-full h-full object-cover"
          />
        </div>
      ))}

      {/* Measured contrast scrims */}
      <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-[#0B0B0D] via-[#0B0B0D]/70 to-transparent" />
      <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/15 to-[#0B0B0D]/45" />

      {/* Prev / Next arrows on desktop */}
      {safeSlides.length > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous featured title"
            className="hidden md:flex absolute left-4 lg:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 border border-white/10 text-white/80 hover:text-white hover:bg-black/80 items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next featured title"
            className="hidden md:flex absolute right-4 lg:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 border border-white/10 text-white/80 hover:text-white hover:bg-black/80 items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Hero foreground copy */}
      <div className="relative z-10 max-w-[1440px] w-full mx-auto px-5 md:px-10 lg:px-12 pb-14 md:pb-20 pt-32 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="max-w-xl space-y-4 md:space-y-5">
          <div className="flex items-center gap-2 text-xs font-medium tracking-wide">
            <span className="text-[#D4A95A]">
              {isKidsProfile ? 'Featured for Kids' : hero.type === 'SERIES' ? 'Featured Series' : 'Featured Premiere'}
            </span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="text-[#D1D1DA]">{hero.language}</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className={hero.requiredTier === 'PREMIUM' ? 'text-[#D4A95A]' : 'text-[#D1D1DA]'}>
              {tierLabel(hero.requiredTier)}
            </span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[62px] font-bold text-white leading-[1.03] tracking-[-0.03em] text-balance">
            {hero.title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-[#D1D1DA] tabular-nums">
            <span>{hero.releaseYear}</span>
            <span aria-hidden="true">·</span>
            <span>{hero.genres.join(', ')}</span>
            <span aria-hidden="true">·</span>
            <span>
              {hero.type === 'SERIES'
                ? `${hero.seasons?.length || 1} Season${(hero.seasons?.length || 1) > 1 ? 's' : ''}`
                : formatDurationMinutes(hero.durationMinutes)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{hero.ageRating}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#D4A95A]">
              <Star className="w-3.5 h-3.5 fill-[#D4A95A]" />
              {hero.ratingScore.toFixed(1)}
            </span>
          </div>

          <p className="text-sm sm:text-base text-[#D6D6DF] leading-relaxed max-w-lg line-clamp-3">
            {hero.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button size="lg" onClick={() => onWatch(hero)}>
              <Play className="w-4 h-4 fill-white" />
              <span>Watch Now</span>
            </Button>
            <Button variant="outline" size="lg" onClick={() => onMoreInfo(hero)}>
              <Info className="w-4 h-4" />
              <span>More Info</span>
            </Button>
          </div>
        </div>

        {/* Slide selector bars */}
        {safeSlides.length > 1 && (
          <div className="flex items-center gap-2 shrink-0" role="tablist" aria-label="Choose featured title">
            {safeSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                aria-label={`View featured title ${s.title}`}
                onClick={() => setIndex(idx)}
                className="group/bar py-2 cursor-pointer"
              >
                <span
                  className={`block h-1 rounded-full transition-all duration-300 ${
                    idx === activeIndex
                      ? 'w-10 bg-[#E13C40]'
                      : 'w-5 bg-white/30 group-hover/bar:bg-white/60'
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
