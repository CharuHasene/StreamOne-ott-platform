import { useEffect, useState } from 'react';
import { Monitor, Trash2 } from 'lucide-react';
import type { Profile, StreamSession, Title, WatchProgress, WatchlistEntry } from '../../../shared/types';
import { api } from '../../services/api';
import { formatDateShort, formatTime } from '../../lib/utils';
import { PosterArt } from '../media/PosterArt';
import { Button } from '../ui/primitives';

export function MyListView({
  profile,
  onSelectTitle,
  onToast,
}: {
  profile: Profile;
  onSelectTitle: (title: Title) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<'list' | 'history' | 'devices'>('list');
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>([]);
  const [history, setHistory] = useState<{ progress: WatchProgress; title: Title }[]>([]);
  const [sessions, setSessions] = useState<StreamSession[]>([]);
  const [maxStreams, setMaxStreams] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [wl, hist, sess] = await Promise.all([
        api.getWatchlist(),
        api.getHistory(),
        api.getSessions(),
      ]);
      setWatchlist(wl.items);
      setHistory(hist.items);
      setSessions(sess.sessions);
      setMaxStreams(sess.maxStreams);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load profile library.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id]);

  const handleRemove = async (titleId: string, name: string) => {
    try {
      await api.removeFromWatchlist(titleId);
      setWatchlist((prev) => prev.filter((item) => item.titleId !== titleId));
      onToast(`Removed "${name}" from My List.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not remove item.', 'error');
    }
  };

  const handleDisconnect = async (sessionId: string) => {
    try {
      await api.disconnectSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      onToast('Device disconnected.');
    } catch {
      onToast('Could not disconnect device.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-10 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-2xl md:text-4xl font-semibold text-[#F5F5F7] tracking-tight">
            {profile.name}’s Library
          </h1>
          <p className="text-sm text-[#A4A4B2] mt-1">
            Watchlist, playback history, and active devices tied to this profile.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#141418] p-1 rounded-md">
          {[
            { id: 'list', label: `My List (${watchlist.length})` },
            { id: 'history', label: 'Watch History' },
            { id: 'devices', label: `Active Streams (${sessions.length}/${maxStreams})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'list' | 'history' | 'devices')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id ? 'bg-[#E13C40] text-white' : 'text-[#A4A4B2] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-md bg-white/[0.04]" />
          ))}
        </div>
      ) : tab === 'list' ? (
        watchlist.length === 0 ? (
          <div className="py-16 text-center border border-white/[0.08] rounded-lg bg-[#141418]">
            <p className="text-base font-medium text-[#F5F5F7]">Your list is empty</p>
            <p className="text-sm text-[#A4A4B2] mt-1">Add movies or series from the catalog to save them here.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
            {watchlist.map((entry) => (
              <div key={entry.id} className="flex flex-col space-y-2.5">
                <button
                  type="button"
                  disabled={entry.unavailable || !entry.title}
                  onClick={() => entry.title && !entry.unavailable && onSelectTitle(entry.title)}
                  className={`group relative aspect-[2/3] w-full rounded-md overflow-hidden border border-white/[0.08] bg-[#141418] text-left ${
                    entry.unavailable ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer hover:border-white/25'
                  }`}
                >
                  {entry.title ? (
                    <PosterArt title={entry.title} className="w-full h-full" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-4 text-xs text-[#71717E]">
                      Title removed
                    </div>
                  )}
                  {entry.unavailable && (
                    <div className="absolute inset-0 bg-black/70 flex items-center justify-center p-3 text-center">
                      <span className="text-xs font-medium text-[#F5F5F7]">No longer available</span>
                    </div>
                  )}
                </button>

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F5F5F7] truncate">
                      {entry.title?.title || entry.titleId}
                    </p>
                    <p className="text-xs text-[#71717E]">
                      {entry.unavailable ? 'No longer available' : `Added ${formatDateShort(entry.addedAt)}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(entry.titleId, entry.title?.title || 'item')}
                    aria-label="Remove from My List"
                    className="p-1.5 text-[#71717E] hover:text-[#E13C40] transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'history' ? (
        history.length === 0 ? (
          <div className="py-16 text-center border border-white/[0.08] rounded-lg bg-[#141418]">
            <p className="text-base font-medium text-[#F5F5F7]">No watch history yet</p>
            <p className="text-sm text-[#A4A4B2] mt-1">Start watching a movie or episode to track progress here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                <tr>
                  <th className="py-3 px-4 font-medium">Title</th>
                  <th className="py-3 px-4 font-medium">Progress</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                {history.map(({ progress, title }) => (
                  <tr key={progress.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectTitle(title)}
                        className="text-sm font-medium text-[#F5F5F7] hover:text-[#E13C40] cursor-pointer"
                      >
                        {title.title}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#A4A4B2]">
                      {formatTime(progress.positionSeconds)} / {formatTime(progress.durationSeconds)} ({progress.percentComplete}%)
                    </td>
                    <td className="py-3 px-4 text-xs text-[#D1D1DA]">
                      {progress.percentComplete >= 90 ? 'Completed' : 'In progress'}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#71717E] text-right tabular-nums">
                      {formatDateShort(progress.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-[#A4A4B2]">
            Your plan supports up to {maxStreams} concurrent stream{maxStreams > 1 ? 's' : ''}. Disconnect any device to free up a screen immediately.
          </p>
          {sessions.length === 0 ? (
            <div className="py-12 text-center border border-white/[0.08] rounded-lg bg-[#141418] text-sm text-[#A4A4B2]">
              No active playback sessions right now.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.08] border border-white/[0.08] rounded-lg overflow-hidden">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-4 px-5 py-4 bg-[#141418]">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Monitor className="w-5 h-5 text-[#A4A4B2] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F5F5F7] truncate">{s.deviceName}</p>
                      <p className="text-xs text-[#71717E] truncate">
                        Streaming {s.titleName} · Started {formatDateShort(s.startedAt)}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleDisconnect(s.id)}>
                    Disconnect
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
