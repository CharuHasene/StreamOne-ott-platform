import { useEffect, useState } from 'react';
import { Bell, BellRing, CalendarClock } from 'lucide-react';
import type { SafeAccount, Title, ViewingReminder } from '../../../shared/types';
import { api } from '../../services/api';
import { PosterArt } from '../media/PosterArt';
import { Button } from '../ui/primitives';

function formatCountdown(targetIso: string, nowMs: number) {
  const diff = Math.max(0, Date.parse(targetIso) - nowMs);
  if (diff <= 0) return { days: 0, hours: 0, mins: 0, secs: 0, live: true };
  const days = Math.floor(diff / 86400_000);
  const hours = Math.floor((diff % 86400_000) / 3600_000);
  const mins = Math.floor((diff % 3600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return { days, hours, mins, secs, live: false };
}

export function UpcomingView({
  account,
  onRequireAuth,
  onSelectTitle,
  onToast,
}: {
  account: SafeAccount | null;
  onRequireAuth: () => void;
  onSelectTitle: (title: Title) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [items, setItems] = useState<{ title: Title; reminded: boolean }[]>([]);
  const [notifications, setNotifications] = useState<(ViewingReminder & { title: Title })[]>([]);
  const [nowMs, setNowMs] = useState(Date.now());
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getUpcoming();
      setItems(res.items);
      setNotifications(res.notifications);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [account?.id]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const toggleReminder = async (titleId: string, currentlyReminded: boolean) => {
    if (!account) {
      onRequireAuth();
      return;
    }
    try {
      if (currentlyReminded) {
        await api.removeReminder(titleId);
        onToast('Reminder removed.');
      } else {
        await api.addReminder(titleId);
        onToast('We will notify you when this release goes live.');
      }
      setItems((prev) =>
        prev.map((it) => (it.title.id === titleId ? { ...it, reminded: !currentlyReminded } : it))
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update reminder.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-10 py-12 space-y-10">
      <div className="max-w-2xl space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D4A95A]">
          <CalendarClock className="w-3.5 h-3.5" />
          <span>Scheduled Premieres</span>
        </div>
        <h1 className="font-display text-3xl md:text-5xl font-semibold text-[#F5F5F7] tracking-tight">
          Upcoming Releases
        </h1>
        <p className="text-sm text-[#A4A4B2]">
          Live countdown timers linked directly to each title&apos;s CMS publish timestamp. Set a reminder to receive an in-app alert as soon as it goes live.
        </p>
      </div>

      {notifications.length > 0 && (
        <div className="border border-[#6FCF97]/30 bg-[#6FCF97]/10 rounded-lg p-4 space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[#6FCF97]">Now Streaming — From Your Reminders</p>
          <div className="flex flex-wrap gap-3">
            {notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectTitle(n.title)}
                className="text-sm font-medium text-[#F5F5F7] underline underline-offset-4 hover:text-[#6FCF97] cursor-pointer"
              >
                {n.title.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="h-56 rounded-lg bg-white/[0.04]" />
          <div className="h-56 rounded-lg bg-white/[0.04]" />
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center border border-white/[0.08] rounded-lg bg-[#141418] space-y-2">
          <p className="text-base font-medium text-[#F5F5F7]">No upcoming scheduled releases right now</p>
          <p className="text-sm text-[#A4A4B2]">
            Admins can schedule future premieres from the CMS console using the Scheduled status and publish date.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {items.map(({ title, reminded }) => {
            const cd = formatCountdown(title.rights.publishAt, nowMs);
            return (
              <div
                key={title.id}
                className="flex flex-col sm:flex-row gap-4 border border-white/[0.08] bg-[#141418] rounded-lg overflow-hidden p-4"
              >
                <div className="sm:w-32 shrink-0 aspect-[2/3] rounded overflow-hidden">
                  <PosterArt title={title} className="w-full h-full" />
                </div>
                <div className="flex-1 flex flex-col justify-between gap-4 min-w-0">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#A4A4B2]">
                      {title.language} · {title.type === 'SERIES' ? 'Series' : 'Movie'} · {title.ageRating}
                    </p>
                    <h2 className="font-display text-xl font-semibold text-[#F5F5F7] truncate">
                      {title.title}
                    </h2>
                    <p className="text-xs text-[#A4A4B2] line-clamp-2">{title.description}</p>
                  </div>

                  {/* Live Countdown */}
                  <div className="space-y-3">
                    {cd.live ? (
                      <p className="text-xs font-mono text-[#6FCF97] uppercase tracking-wider">Now Live</p>
                    ) : (
                      <div className="grid grid-cols-4 gap-2 text-center font-mono tabular-nums">
                        {[
                          { label: 'Days', val: cd.days },
                          { label: 'Hrs', val: cd.hours },
                          { label: 'Min', val: cd.mins },
                          { label: 'Sec', val: cd.secs },
                        ].map((u) => (
                          <div key={u.label} className="rounded bg-[#111115] border border-white/[0.06] py-1.5">
                            <p className="text-base font-semibold text-[#F5F5F7]">{String(u.val).padStart(2, '0')}</p>
                            <p className="text-[10px] text-[#71717E] uppercase">{u.label}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant={reminded ? 'outline' : 'primary'}
                        onClick={() => toggleReminder(title.id, reminded)}
                      >
                        {reminded ? <BellRing className="w-3.5 h-3.5 text-[#D4A95A]" /> : <Bell className="w-3.5 h-3.5" />}
                        <span>{reminded ? 'Reminder Set' : 'Remind Me'}</span>
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => onSelectTitle(title)}>
                        Details
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
