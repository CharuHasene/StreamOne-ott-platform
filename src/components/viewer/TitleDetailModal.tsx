import { useEffect, useState } from 'react';
import { Bell, Check, ExternalLink, Lock, Play, Plus, Star, Users, X } from 'lucide-react';
import type { Episode, Title } from '../../../shared/types';
import { api, type TitleDetailResponse } from '../../services/api';
import { formatDurationMinutes, formatTime, tierLabel } from '../../lib/utils';
import { PosterArt } from '../media/PosterArt';
import { TitleCard } from '../media/TitleCard';
import { Button } from '../ui/primitives';

export function TitleDetailModal({
  titleId,
  isAuthenticated,
  onClose,
  onWatch,
  onSelectTitle,
  onRequireAuth,
  onStartWatchParty,
  onToast,
}: {
  titleId: string | null;
  isAuthenticated: boolean;
  onClose: () => void;
  onWatch: (title: Title, episode?: Episode) => void;
  onSelectTitle: (title: Title) => void;
  onRequireAuth: () => void;
  onStartWatchParty?: (title: Title, episode?: Episode) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [detail, setDetail] = useState<TitleDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedSeasonNum, setSelectedSeasonNum] = useState(1);

  useEffect(() => {
    if (!titleId) return;
    let active = true;
    setLoading(true);
    api
      .getTitleDetail(titleId)
      .then((res) => {
        if (active) {
          setDetail(res);
          setSelectedSeasonNum(res.title.seasons?.[0]?.number || 1);
        }
      })
      .catch((err) => {
        if (active) onToast(err instanceof Error ? err.message : 'Unable to load title details.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titleId, isAuthenticated]);

  if (!titleId) return null;

  const title = detail?.title;
  const activeSeason = title?.seasons?.find((s) => s.number === selectedSeasonNum) || title?.seasons?.[0];
  const savedPos = detail?.savedProgress && detail.savedProgress.percentComplete < 90
    ? detail.savedProgress.positionSeconds
    : 0;

  const handleToggleWatchlist = async () => {
    if (!title) return;
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    try {
      if (detail?.inWatchlist) {
        await api.removeFromWatchlist(title.id);
        setDetail((d) => (d ? { ...d, inWatchlist: false } : d));
        onToast(`Removed "${title.title}" from My List.`);
      } else {
        await api.addToWatchlist(title.id);
        setDetail((d) => (d ? { ...d, inWatchlist: true } : d));
        onToast(`Added "${title.title}" to My List.`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update My List.', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 overflow-y-auto flex justify-center p-4 md:py-10"
      role="dialog"
      aria-modal="true"
      aria-label={title?.title || 'Title details'}
    >
      <div className="relative w-full max-w-4xl bg-[#111115] border border-white/[0.1] rounded-lg overflow-hidden my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/70 text-white hover:bg-black transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {loading || !title ? (
          <div className="p-12 space-y-4">
            <div className="h-64 rounded-md bg-white/[0.04]" />
            <div className="h-6 w-1/3 rounded bg-white/[0.06]" />
            <div className="h-4 w-2/3 rounded bg-white/[0.04]" />
          </div>
        ) : (
          <>
            {/* Backdrop hero */}
            <div className="relative h-64 md:h-80 w-full overflow-hidden">
              <PosterArt title={title} variant="backdrop" className="w-full h-full" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111115] via-[#111115]/45 to-transparent" />
              <div className="absolute bottom-6 inset-x-6 flex items-end gap-5">
                <div className="hidden sm:block w-28 md:w-32 aspect-[2/3] rounded-md overflow-hidden border border-white/15 shrink-0">
                  <PosterArt title={title} className="w-full h-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl md:text-4xl font-bold text-white tracking-tight text-balance">
                    {title.title}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs md:text-sm text-[#D1D1DA] tabular-nums">
                    <span>{title.releaseYear}</span>
                    <span aria-hidden="true">·</span>
                    <span>{title.type === 'SERIES' ? `${title.seasons?.length || 1} Season${(title.seasons?.length || 1) > 1 ? 's' : ''}` : formatDurationMinutes(title.durationMinutes)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{title.language}</span>
                    <span aria-hidden="true">·</span>
                    <span>{title.ageRating}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#D4A95A]">
                      <Star className="w-3.5 h-3.5 fill-[#D4A95A]" />
                      {title.ratingScore.toFixed(1)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={title.requiredTier === 'PREMIUM' ? 'text-[#D4A95A] font-medium' : 'font-medium'}>
                      {tierLabel(title.requiredTier)} plan
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 pb-8 pt-2 space-y-8">
              {/* Primary action row */}
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  onClick={() => onWatch(title, activeSeason?.episodes?.[0])}
                >
                  {detail?.entitlement && !detail.entitlement.allowed && detail.entitlement.code === 'PLAN_UPGRADE_REQUIRED' ? (
                    <Lock className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 fill-white" />
                  )}
                  <span>
                    {savedPos > 0
                      ? `Resume from ${formatTime(savedPos)}`
                      : title.availabilityState === 'EXPIRED'
                      ? 'Unavailable'
                      : 'Watch Now'}
                  </span>
                </Button>

                <Button variant="outline" size="lg" onClick={handleToggleWatchlist}>
                  {detail?.inWatchlist ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{detail?.inWatchlist ? 'In My List' : 'Add to My List'}</span>
                </Button>

                {onStartWatchParty && title.availabilityState !== 'EXPIRED' && title.availabilityState !== 'SCHEDULED' && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => onStartWatchParty(title, activeSeason?.episodes?.[0])}
                  >
                    <Users className="w-4 h-4" />
                    <span>Watch Party</span>
                  </Button>
                )}

                {title.availabilityState === 'SCHEDULED' && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={async () => {
                      if (!isAuthenticated) {
                        onRequireAuth();
                        return;
                      }
                      try {
                        await api.addReminder(title.id);
                        onToast(`Reminder set for "${title.title}".`);
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Could not set reminder.', 'error');
                      }
                    }}
                  >
                    <Bell className="w-4 h-4" />
                    <span>Remind Me</span>
                  </Button>
                )}

                {title.trailerUrl && (
                  <a
                    href={title.trailerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-xs text-[#D1D1DA] hover:text-white underline underline-offset-4 px-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Trailer</span>
                  </a>
                )}

                {detail?.entitlement && !detail.entitlement.allowed && isAuthenticated && (
                  <span className="text-xs text-[#D4A95A] ml-1">
                    {detail.entitlement.headline}
                  </span>
                )}
              </div>

              {title.recapSummary && (
                <div className="rounded-md border border-white/[0.08] bg-[#141418] px-4 py-3 text-xs text-[#D1D1DA] leading-relaxed">
                  <span className="font-mono uppercase tracking-wider text-[#D4A95A] mr-2">Recap:</span>
                  {title.recapSummary}
                </div>
              )}

              {/* Synopsis & credits */}
              <div className="grid md:grid-cols-3 gap-6 pb-6 border-b border-white/[0.08]">
                <div className="md:col-span-2">
                  <p className="text-sm md:text-[15px] text-[#E2E2E8] leading-relaxed">
                    {title.description}
                  </p>
                </div>
                <div className="space-y-2.5 text-xs">
                  <div>
                    <span className="text-[#71717E]">Genres: </span>
                    <span className="text-[#F5F5F7]">{title.genres.join(', ')}</span>
                  </div>
                  <div>
                    <span className="text-[#71717E]">Director: </span>
                    <span className="text-[#F5F5F7]">{title.director}</span>
                  </div>
                  <div>
                    <span className="text-[#71717E]">Cast: </span>
                    <span className="text-[#D1D1DA]">{title.cast.join(', ')}</span>
                  </div>
                  <div>
                    <span className="text-[#71717E]">Territories: </span>
                    <span className="text-[#D1D1DA] font-mono">{title.rights.territories.join(', ')}</span>
                  </div>
                </div>
              </div>

              {/* Seasons & Episodes */}
              {title.type === 'SERIES' && title.seasons && title.seasons.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-display font-semibold text-lg text-[#F5F5F7]">Episodes</h3>
                    {title.seasons.length > 1 && (
                      <div className="flex items-center gap-1 bg-[#1A1A20] p-1 rounded-md">
                        {title.seasons.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSelectedSeasonNum(s.number)}
                            className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                              selectedSeasonNum === s.number
                                ? 'bg-[#E13C40] text-white'
                                : 'text-[#A4A4B2] hover:text-white'
                            }`}
                          >
                            Season {s.number}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="divide-y divide-white/[0.08] border border-white/[0.08] rounded-md overflow-hidden">
                    {activeSeason?.episodes.map((ep) => (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => onWatch(title, ep)}
                        className="w-full text-left flex items-center justify-between gap-4 px-4 py-3.5 bg-[#141418] hover:bg-[#1C1C22] transition-colors cursor-pointer group"
                      >
                        <div className="flex items-start gap-4 min-w-0">
                          <span className="font-mono text-sm text-[#71717E] w-6 shrink-0 pt-0.5 tabular-nums">
                            {String(ep.number).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#F5F5F7] group-hover:text-white">
                              {ep.title}
                            </p>
                            <p className="text-xs text-[#A4A4B2] mt-0.5 line-clamp-2">{ep.synopsis}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-mono text-[#71717E] tabular-nums">{ep.durationMinutes}m</span>
                          <Play className="w-4 h-4 text-[#A4A4B2] group-hover:text-[#E13C40]" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Similar titles */}
              {detail?.similar && detail.similar.length > 0 && (
                <div className="space-y-4">
                  <h3 className="font-display font-semibold text-lg text-[#F5F5F7]">More Like This</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                    {detail.similar.map((sim) => (
                      <TitleCard key={sim.id} title={sim} onSelect={onSelectTitle} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
