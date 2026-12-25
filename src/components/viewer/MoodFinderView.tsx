import { useEffect, useState } from 'react';
import {
  CloudRain,
  Coffee,
  Compass,
  Flame,
  Heart,
  ShieldAlert,
  Smile,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { MoodRecommendationItem, Title } from '../../../shared/types';
import { api } from '../../services/api';
import { TitleCard } from '../media/TitleCard';

const MOODS = [
  { key: 'Happy', desc: 'Feel-good warmth & laughs', Icon: Smile },
  { key: 'Sad', desc: 'Emotional, reflective stories', Icon: CloudRain },
  { key: 'Romantic', desc: 'Chemistry & quiet longing', Icon: Heart },
  { key: 'Excited', desc: 'High-stakes adrenaline', Icon: Flame },
  { key: 'Bored', desc: 'Sharp twists & binge hooks', Icon: Compass },
  { key: 'Thriller', desc: 'Edge-of-seat suspense', Icon: ShieldAlert },
  { key: 'Relaxed', desc: 'Calm pace & easy watching', Icon: Coffee },
  { key: 'Motivated', desc: 'Grit & inspiring journeys', Icon: Trophy },
];

export function MoodFinderView({
  preferredLanguage,
  isKidsProfile,
  onSelectTitle,
}: {
  preferredLanguage?: string;
  isKidsProfile: boolean;
  onSelectTitle: (title: Title) => void;
}) {
  const [selectedMood, setSelectedMood] = useState<string>('Happy');
  const [items, setItems] = useState<MoodRecommendationItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getMoodRecommendations(selectedMood)
      .then((res) => {
        if (active) setItems(res.items);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedMood, isKidsProfile]);

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-10 py-12 space-y-10">
      <div className="max-w-2xl space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D4A95A]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Metadata Recommendation Engine</span>
        </div>
        <h1 className="font-display text-3xl md:text-5xl font-semibold text-[#F5F5F7] tracking-tight">
          Find Your Mood
        </h1>
        <p className="text-sm md:text-base text-[#A4A4B2] leading-relaxed">
          Pick how you feel right now. StreamOne ranks titles using mood tags, genres, preferred language, viewing history, and profile safety rules.
          {isKidsProfile ? ' Kids profile safety filters are active.' : ''}
        </p>
      </div>

      {/* 8-Mood Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {MOODS.map(({ key, desc, Icon }) => {
          const active = selectedMood === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedMood(key)}
              className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#E13C40]/12 border-[#E13C40] text-[#F5F5F7]'
                  : 'bg-[#141418] border-white/[0.08] text-[#D1D1DA] hover:border-white/25'
              }`}
            >
              <Icon className={`w-5 h-5 mb-2.5 ${active ? 'text-[#E13C40]' : 'text-[#A4A4B2]'}`} />
              <p className="font-display font-semibold text-sm text-[#F5F5F7]">{key}</p>
              <p className="text-xs text-[#71717E] mt-0.5">{desc}</p>
            </button>
          );
        })}
      </div>

      {/* Personalized Results */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <h2 className="font-display text-xl font-semibold text-[#F5F5F7]">
            Picked for a <span className="text-[#E13C40]">{selectedMood}</span> mood
          </h2>
          <span className="text-xs text-[#71717E] tabular-nums">
            {loading ? 'Ranking...' : `${items.length} matches`}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-md bg-white/[0.04]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center border border-white/[0.08] rounded-lg bg-[#141418] text-sm text-[#A4A4B2]">
            No titles available for this mood under your current region or profile settings.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
            {items.map((item) => (
              <div key={item.title.id} className="space-y-2">
                <TitleCard
                  title={item.title}
                  preferredLanguage={preferredLanguage}
                  onSelect={onSelectTitle}
                />
                <p className="text-xs text-[#A4A4B2] leading-snug px-0.5 border-t border-white/[0.06] pt-2">
                  {item.reason}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
