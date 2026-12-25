import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Title } from '../../../shared/types';
import { TitleCard } from '../media/TitleCard';

export interface RailItemData {
  title: Title;
  progressPercent?: number;
  resumeSeconds?: number;
  subtitleNote?: string;
}

export function ContentRail({
  heading,
  description,
  items,
  onSelectTitle,
  showRanks = false,
  layout = 'poster',
}: {
  heading: string;
  description?: string;
  items: RailItemData[];
  onSelectTitle: (title: Title) => void;
  showRanks?: boolean;
  layout?: 'poster' | 'landscape';
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scroll = (dir: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const offset = Math.max(320, el.clientWidth * 0.72);
    el.scrollBy({ left: dir === 'right' ? offset : -offset, behavior: 'smooth' });
  };

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4 px-5 md:px-10 lg:px-12">
        <div>
          <h2 className="font-display text-lg md:text-[22px] font-semibold text-[#F5F5F7] tracking-tight">
            {heading}
          </h2>
          {description && (
            <p className="text-xs text-[#8E8E9B] mt-0.5">{description}</p>
          )}
        </div>
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scroll('left')}
            aria-label={`Scroll ${heading} left`}
            className="p-2 rounded-md border border-white/[0.08] text-[#A4A4B2] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll('right')}
            aria-label={`Scroll ${heading} right`}
            className="p-2 rounded-md border border-white/[0.08] text-[#A4A4B2] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="rail-scroll flex gap-4 md:gap-5 overflow-x-auto px-5 md:px-10 lg:px-12 pb-2 scroll-smooth snap-x"
      >
        {items.map((item, idx) => (
          <div
            key={`${heading}-${item.title.id}`}
            className={
              layout === 'landscape'
                ? 'w-[260px] sm:w-[300px] md:w-[330px] shrink-0 snap-start'
                : showRanks
                ? 'w-[200px] sm:w-[230px] md:w-[250px] shrink-0 snap-start'
                : 'w-[156px] sm:w-[180px] md:w-[198px] lg:w-[214px] shrink-0 snap-start'
            }
          >
            <TitleCard
              title={item.title}
              layout={layout}
              rank={showRanks ? idx + 1 : undefined}
              progressPercent={item.progressPercent}
              resumeSeconds={item.resumeSeconds}
              subtitleNote={item.subtitleNote}
              onSelect={onSelectTitle}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
