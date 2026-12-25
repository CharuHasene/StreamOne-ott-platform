import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Maximize,
  Minimize,
  Pause,
  Play,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Episode, Title } from '../../../shared/types';
import { api } from '../../services/api';
import { formatTime } from '../../lib/utils';
import { PosterArt } from '../media/PosterArt';

const SAMPLE_CAPTIONS = [
  { start: 0, end: 8, text: '[Low harbor foghorn echoes across the pier]' },
  { start: 8, end: 18, text: '“You brought the manifest from Berth Four?”' },
  { start: 18, end: 28, text: '“Keep your voice down. The tide turns at midnight.”' },
  { start: 28, end: 40, text: '[Rain intensifies against the corrugated dock roof]' },
  { start: 40, end: 52, text: '“If this ledger reaches the commissioner, nothing stays quiet.”' },
];

export function VideoPlayer({
  title,
  episode,
  nextEpisode,
  sessionId,
  initialPositionSeconds = 0,
  onClose,
  onSelectEpisode,
  onProgressSaved,
}: {
  title: Title;
  episode?: Episode;
  nextEpisode?: Episode;
  sessionId: string;
  initialPositionSeconds?: number;
  onClose: () => void;
  onSelectEpisode?: (ep: Episode) => void;
  onProgressSaved?: (removedFromContinue: boolean, percent: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const logicalDuration = Math.max(60, (episode?.durationMinutes || title.durationMinutes) * 60);
  const [currentTime, setCurrentTime] = useState(initialPositionSeconds);
  const [isPlaying, setIsPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [subtitlesOn, setSubtitlesOn] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [useFallbackStage, setUseFallbackStage] = useState(false);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [autoPlayNext, setAutoPlayNext] = useState(true);
  const [showRecap, setShowRecap] = useState(true);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);

  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;

  const videoUrl = episode?.videoUrl || title.videoUrl;
  const introStart = episode?.introStartSeconds ?? title.introStartSeconds;
  const introEnd = episode?.introEndSeconds ?? title.introEndSeconds;
  const recapSummary = episode?.recapSummary || title.recapSummary;
  const canSkipIntro =
    typeof introStart === 'number' &&
    typeof introEnd === 'number' &&
    introEnd > introStart &&
    currentTime >= introStart &&
    currentTime < introEnd;

  const persistProgress = async (pos: number, silent = false) => {
    try {
      const res = await api.saveProgress({
        titleId: title.id,
        episodeId: episode?.id,
        positionSeconds: Math.round(pos),
        durationSeconds: logicalDuration,
      });
      if (!silent) {
        setSaveNote(
          res.removedFromContinueWatching
            ? 'Marked completed (removed from Continue Watching)'
            : `Saved at ${formatTime(pos)}`
        );
        window.setTimeout(() => setSaveNote(null), 2600);
      }
      onProgressSaved?.(res.removedFromContinueWatching, res.progress.percentComplete);
    } catch {
      // Non-fatal during unmount
    }
  };

  // Auto-save watch progress & refresh stream session heartbeat every 30 seconds
  useEffect(() => {
    const interval = window.setInterval(() => {
      persistProgress(currentTimeRef.current, false);
      api.heartbeatPlayback(sessionId).catch(() => {});
    }, 30_000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title.id, episode?.id, logicalDuration, sessionId]);

  // Fallback logical playback timer when external video stream cannot load inside sandbox
  useEffect(() => {
    if (!useFallbackStage || !isPlaying) return;
    const t = window.setInterval(() => {
      setCurrentTime((prev) => {
        if (prev >= logicalDuration) {
          setIsPlaying(false);
          return logicalDuration;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [useFallbackStage, isPlaying, logicalDuration]);

  // Sync HTML5 video element
  useEffect(() => {
    const v = videoRef.current;
    if (!v || useFallbackStage) return;
    v.muted = muted;
    v.volume = volume;
  }, [muted, volume, useFallbackStage]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || useFallbackStage) return;
    if (isPlaying) {
      v.play().catch(() => setUseFallbackStage(true));
    } else {
      v.pause();
    }
  }, [isPlaying, useFallbackStage]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'Escape' && !document.fullscreenElement) {
        handleExit();
      } else if (e.key === 'm' || e.key === 'M') {
        setMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSeek = (val: number) => {
    setCurrentTime(val);
    const v = videoRef.current;
    if (v && !useFallbackStage && Number.isFinite(v.duration) && v.duration > 0) {
      v.currentTime = (val / logicalDuration) * v.duration;
    }
  };

  const handleToggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    } else {
      await containerRef.current.requestFullscreen().catch(() => {});
    }
  };

  const handleExit = async () => {
    await persistProgress(currentTimeRef.current, true);
    await api.stopPlayback(sessionId).catch(() => {});
    onClose();
  };

  const handleJumpCompleteDemo = async () => {
    const pos = Math.round(logicalDuration * 0.92);
    handleSeek(pos);
    await persistProgress(pos, false);
  };

  // Auto-play Next Episode countdown when reaching end of video
  useEffect(() => {
    if (!nextEpisode || !onSelectEpisode || !autoPlayNext) {
      setNextCountdown(null);
      return;
    }
    if (currentTime >= logicalDuration - 2 && nextCountdown === null) {
      setNextCountdown(5);
    }
  }, [currentTime, logicalDuration, nextEpisode, onSelectEpisode, autoPlayNext, nextCountdown]);

  useEffect(() => {
    if (nextCountdown === null) return;
    if (nextCountdown <= 0 && nextEpisode && onSelectEpisode) {
      setNextCountdown(null);
      persistProgress(currentTimeRef.current, true).finally(() => onSelectEpisode(nextEpisode));
      return;
    }
    const timer = window.setTimeout(() => setNextCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextCountdown]);

  const activeCaption = SAMPLE_CAPTIONS.find((c) => {
    const mod = currentTime % 52;
    return mod >= c.start && mod < c.end;
  });

  const progressPct = Math.min(100, (currentTime / logicalDuration) * 100);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[70] bg-black flex flex-col justify-between select-none"
      role="region"
      aria-label={`Playing ${title.title}`}
    >
      {/* Top bar */}
      <div className="relative z-20 flex items-center justify-between gap-4 px-5 py-4 bg-gradient-to-b from-black/85 via-black/45 to-transparent">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleExit}
            aria-label="Back to catalog"
            className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-[#F5F5F7] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-white text-base md:text-lg truncate">
              {title.title}
            </h2>
            <p className="text-xs text-[#A4A4B2] truncate">
              {episode ? `Episode ${episode.number}: ${episode.title}` : `${title.releaseYear} · ${title.language}`}
              {initialPositionSeconds > 0 ? ` · Resumed from ${formatTime(initialPositionSeconds)}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {saveNote && (
            <span className="text-xs font-mono text-[#D4A95A] hidden sm:inline">
              {saveNote}
            </span>
          )}
          <button
            type="button"
            onClick={handleJumpCompleteDemo}
            className="text-xs text-[#A4A4B2] hover:text-white border border-white/15 rounded-md px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            Skip to 92%
          </button>
        </div>
      </div>

      {/* Video canvas */}
      <div
        className="absolute inset-0 flex items-center justify-center bg-[#070709] cursor-pointer"
        onClick={() => setIsPlaying((p) => !p)}
      >
        {!useFallbackStage ? (
          <video
            ref={videoRef}
            src={videoUrl}
            playsInline
            onError={() => setUseFallbackStage(true)}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (Number.isFinite(v.duration) && v.duration > 0) {
                const mapped = (v.currentTime / v.duration) * logicalDuration;
                setCurrentTime(mapped);
              }
            }}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (initialPositionSeconds > 0 && Number.isFinite(v.duration) && v.duration > 0) {
                v.currentTime = Math.min(v.duration - 2, (initialPositionSeconds / logicalDuration) * v.duration);
              }
            }}
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="relative w-full h-full overflow-hidden">
            <PosterArt title={title} variant="backdrop" className="w-full h-full opacity-55" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/75 flex flex-col items-center justify-center text-center px-6">
              {!isPlaying && (
                <div className="w-16 h-16 rounded-full bg-[#E13C40] text-white flex items-center justify-center mb-4">
                  <Play className="w-7 h-7 fill-white ml-1" />
                </div>
              )}
              <p className="text-xs font-mono text-[#A4A4B2] tracking-wide mb-2">
                HTML5 Sample Preview Stage
              </p>
              <p className="font-display text-2xl md:text-3xl font-semibold text-white">
                {title.title}
              </p>
              <p className="text-sm text-[#A4A4B2] mt-2 max-w-md">
                External MP4 CDN stream is unavailable in this environment, so timeline playback and 30-second progress persistence are running locally.
              </p>
            </div>
          </div>
        )}

        {/* Subtitles overlay */}
        {subtitlesOn && activeCaption && (
          <div className="pointer-events-none absolute bottom-28 inset-x-0 flex justify-center px-6 z-10">
            <span className="bg-black/75 text-[#F5F5F7] text-sm md:text-base px-4 py-1.5 rounded text-center max-w-2xl">
              {activeCaption.text}
            </span>
          </div>
        )}

        {/* Smart Recap card — strictly shown when recapSummary is configured */}
        {recapSummary && showRecap && currentTime < 45 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-20 left-5 z-20 max-w-md rounded-md border border-white/15 bg-black/82 p-4 space-y-2"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#D4A95A]">
                Previously On
              </span>
              <button
                type="button"
                onClick={() => setShowRecap(false)}
                className="text-[11px] text-[#A4A4B2] hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <p className="text-xs text-[#E2E2E8] leading-relaxed">{recapSummary}</p>
          </div>
        )}

        {/* Skip Intro button — strictly shown inside configured [introStart, introEnd] */}
        {canSkipIntro && typeof introEnd === 'number' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSeek(introEnd);
            }}
            className="absolute bottom-28 right-6 z-20 inline-flex items-center gap-2 rounded-md border border-white/30 bg-black/80 hover:bg-[#E13C40] hover:border-[#E13C40] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Skip Intro</span>
          </button>
        )}

        {/* Auto-play Next Episode countdown */}
        {nextCountdown !== null && nextEpisode && onSelectEpisode && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-28 right-6 z-20 rounded-md border border-white/20 bg-black/90 p-4 space-y-2.5 max-w-xs"
          >
            <p className="text-xs text-[#A4A4B2]">
              Next episode starting in <strong className="text-white tabular-nums">{nextCountdown}s</strong>
            </p>
            <p className="text-sm font-medium text-white truncate">
              Ep {nextEpisode.number}: {nextEpisode.title}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setNextCountdown(null);
                  await persistProgress(currentTimeRef.current, true);
                  onSelectEpisode(nextEpisode);
                }}
                className="px-3 py-1.5 rounded bg-[#E13C40] text-xs font-medium text-white cursor-pointer"
              >
                Play Now
              </button>
              <button
                type="button"
                onClick={() => setNextCountdown(null)}
                className="px-3 py-1.5 rounded border border-white/15 text-xs text-[#D1D1DA] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div className="relative z-20 px-5 pb-5 pt-10 bg-gradient-to-t from-black/95 via-black/65 to-transparent space-y-3">
        {/* Seek bar */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono tabular-nums text-[#F5F5F7] w-14 text-right shrink-0">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={logicalDuration}
            value={Math.min(logicalDuration, currentTime)}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="Seek timeline"
            className="player-range flex-1 h-2"
            style={{
              background: `linear-gradient(to right, #E13C40 ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
              borderRadius: '9999px',
            }}
          />
          <span className="text-xs font-mono tabular-nums text-[#A4A4B2] w-14 shrink-0">
            {formatTime(logicalDuration)}
          </span>
        </div>

        {/* Action controls */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="p-2 rounded-md text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-white" />}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="p-2 rounded-md text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {muted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVolume(val);
                  setMuted(val === 0);
                }}
                aria-label="Volume"
                className="hidden sm:block w-20 player-range h-1.5"
                style={{
                  background: `linear-gradient(to right, #F5F5F7 ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.25) ${(muted ? 0 : volume) * 100}%)`,
                  borderRadius: '9999px',
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => persistProgress(currentTimeRef.current, false)}
              className="text-xs text-[#A4A4B2] hover:text-white px-2.5 py-1.5 rounded-md hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              Save progress
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSubtitlesOn((s) => !s)}
              aria-label="Toggle subtitles"
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                subtitlesOn ? 'bg-white/15 text-white' : 'text-[#A4A4B2] hover:text-white hover:bg-white/10'
              }`}
            >
              <Subtitles className="w-4 h-4" />
              <span className="hidden sm:inline">Subtitles {subtitlesOn ? 'On' : 'Off'}</span>
            </button>

            {nextEpisode && onSelectEpisode && (
              <>
                <button
                  type="button"
                  onClick={() => setAutoPlayNext((v) => !v)}
                  className={`hidden sm:inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    autoPlayNext ? 'bg-white/15 text-white' : 'text-[#A4A4B2] hover:text-white'
                  }`}
                >
                  Auto-play {autoPlayNext ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await persistProgress(currentTimeRef.current, true);
                    onSelectEpisode(nextEpisode);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium bg-[#E13C40] text-white px-3 py-1.5 rounded-md hover:bg-[#CC3135] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Next Episode</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label="Toggle fullscreen"
              className="p-2 rounded-md text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
