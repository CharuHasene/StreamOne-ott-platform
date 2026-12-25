import { useEffect, useState } from 'react';
import {
  Bell,
  Bookmark,
  CalendarClock,
  CreditCard,
  History,
  Settings,
  Shield,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import type { SafeAccount, Title, ViewerDashboardData } from '../../../shared/types';
import { api } from '../../services/api';
import { avatarPalette, formatDateShort } from '../../lib/utils';
import { ContentRail } from './ContentRail';
import { Button } from '../ui/primitives';

export function ViewerDashboardView({
  account,
  activeProfileId,
  onRequireAuth,
  onSelectTitle,
  onNavigate,
}: {
  account: SafeAccount | null;
  activeProfileId?: string;
  onRequireAuth: () => void;
  onSelectTitle: (title: Title) => void;
  onNavigate: (route: 'profiles' | 'myprofile' | 'myaccount' | 'pricing' | 'privacy' | 'upcoming' | 'mylist' | 'insights') => void;
}) {
  const [data, setData] = useState<ViewerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!account) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api
      .getViewerDashboard()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [account?.id, activeProfileId, account?.personalizationConsent]);

  if (!account) {
    return (
      <div className="max-w-xl mx-auto px-6 py-28 text-center space-y-4">
        <User className="w-8 h-8 text-[#D4A95A] mx-auto" />
        <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Subscriber Dashboard</h1>
        <p className="text-sm text-[#A4A4B2]">Sign in to view your personalized dashboard, Continue Watching, watchlist, notifications, and subscription details.</p>
        <Button onClick={onRequireAuth}>Sign In</Button>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 lg:px-12 py-12 space-y-6">
        <div className="h-32 rounded-lg bg-white/[0.04]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 rounded-lg bg-white/[0.04]" />)}
        </div>
      </div>
    );
  }

  const palette = avatarPalette(data.profile.avatarKey);

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 lg:px-12 py-10 space-y-10 pb-20">
      {/* Welcome Banner */}
      <section className="rounded-xl border border-white/[0.08] bg-[#141418] p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-lg flex items-center justify-center font-display text-2xl font-bold shrink-0"
            style={{ backgroundColor: palette.bg, color: palette.fg }}
          >
            {data.profile.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-xs font-mono text-[#D4A95A] uppercase tracking-wider">
              {data.plan.name} Plan · {data.account.subscription.status}
              {data.profile.type === 'KIDS' ? ' · Kids Profile' : ''}
            </p>
            <h1 className="font-display text-2xl md:text-3xl font-semibold text-[#F5F5F7] mt-0.5">
              Welcome back, {data.profile.name}
            </h1>
            <p className="text-xs text-[#A4A4B2] mt-1">
              {data.account.subscription.planId === 'FREE'
                ? 'Free membership · Standard 720p · 1 stream'
                : `Renews / expires ${formatDateShort(data.account.subscription.currentPeriodEnd)} · ${data.plan.quality} · ${data.plan.maxStreams} streams`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => onNavigate('profiles')}>
            <Users className="w-3.5 h-3.5" /> Manage Profiles
          </Button>
          <Button variant="outline" size="sm" onClick={() => onNavigate('myprofile')}>
            <User className="w-3.5 h-3.5" /> My Profile
          </Button>
          <Button variant="outline" size="sm" onClick={() => onNavigate('myaccount')}>
            <Settings className="w-3.5 h-3.5" /> My Account
          </Button>
          <Button variant="outline" size="sm" onClick={() => onNavigate('privacy')}>
            <Shield className="w-3.5 h-3.5" /> Privacy &amp; Security
          </Button>
          <Button size="sm" onClick={() => onNavigate('pricing')}>
            <CreditCard className="w-3.5 h-3.5" /> My Subscription
          </Button>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-4">
          <p className="text-xs text-[#71717E]">Total Watch Time</p>
          <p className="font-display text-2xl font-semibold text-[#F5F5F7] mt-1 tabular-nums">{data.stats.totalWatchHours} hrs</p>
        </div>
        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-4">
          <p className="text-xs text-[#71717E]">Movies &amp; Episodes</p>
          <p className="font-display text-2xl font-semibold text-[#F5F5F7] mt-1 tabular-nums">
            {data.stats.moviesWatched} / {data.stats.episodesWatched}
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-4">
          <p className="text-xs text-[#71717E]">Favourite Genres</p>
          <p className="text-sm font-medium text-[#D4A95A] mt-2 truncate">
            {data.stats.favouriteGenres.length > 0 ? data.stats.favouriteGenres.join(', ') : 'Start watching to personalize'}
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-4">
          <p className="text-xs text-[#71717E]">Preferred Languages</p>
          <p className="text-sm font-medium text-[#F5F5F7] mt-2 truncate">
            {data.stats.preferredLanguages.join(', ')}
          </p>
        </div>
      </section>

      {/* Notifications */}
      {data.notifications.length > 0 && (
        <section className="rounded-lg border border-[#D4A95A]/30 bg-[#D4A95A]/10 p-4 space-y-2">
          <p className="text-xs font-medium text-[#D4A95A] flex items-center gap-2">
            <Bell className="w-3.5 h-3.5" /> New Release Notifications
          </p>
          <div className="flex flex-wrap gap-3">
            {data.notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectTitle(n.title)}
                className="text-xs text-[#F5F5F7] underline underline-offset-4 hover:text-[#D4A95A] cursor-pointer"
              >
                {n.title.title} is now available to stream
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Continue Watching */}
      {data.continueWatching.length > 0 && (
        <div className="-mx-5 md:-mx-10 lg:-mx-12">
          <ContentRail
            heading="Continue Watching"
            description="Pick up exactly where you paused."
            layout="landscape"
            items={data.continueWatching.map((cw) => ({
              title: cw.title,
              progressPercent: cw.progress.percentComplete,
              resumeSeconds: cw.progress.positionSeconds,
            }))}
            onSelectTitle={onSelectTitle}
          />
        </div>
      )}

      {/* Watchlist & Recently Watched */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F5F5F7] flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[#E13C40]" /> My Watchlist ({data.watchlist.length})
            </h2>
            <button type="button" onClick={() => onNavigate('mylist')} className="text-xs text-[#D4A95A] hover:underline cursor-pointer">
              View All
            </button>
          </div>
          {data.watchlist.length === 0 ? (
            <p className="text-xs text-[#71717E]">Your watchlist is empty. Save movies and series to watch later.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {data.watchlist.slice(0, 4).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => w.title && onSelectTitle(w.title)}
                  className="w-full py-2.5 flex items-center justify-between text-left hover:bg-white/[0.02] cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F5F5F7] truncate">{w.title?.title || w.titleId}</p>
                    <p className="text-xs text-[#71717E]">{w.title?.language} · {w.title?.requiredTier}</p>
                  </div>
                  <span className={`text-[11px] font-mono ${w.unavailable ? 'text-[#F59A9D]' : 'text-[#6FCF97]'}`}>
                    {w.unavailable ? 'Unavailable' : 'Ready'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F5F5F7] flex items-center gap-2">
              <History className="w-4 h-4 text-[#D4A95A]" /> Recently Watched
            </h2>
            <button type="button" onClick={() => onNavigate('insights')} className="text-xs text-[#D4A95A] hover:underline cursor-pointer">
              Full Insights
            </button>
          </div>
          {data.recentlyWatched.length === 0 ? (
            <p className="text-xs text-[#71717E]">No viewing history yet for {data.profile.name}.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {data.recentlyWatched.slice(0, 4).map((item) => (
                <button
                  key={item.title.id + item.updatedAt}
                  type="button"
                  onClick={() => onSelectTitle(item.title)}
                  className="w-full py-2.5 flex items-center justify-between text-left hover:bg-white/[0.02] cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F5F5F7] truncate">{item.title.title}</p>
                    <p className="text-xs text-[#71717E]">{formatDateShort(item.updatedAt)}</p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#D4A95A]">{item.percentComplete}%</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recommendations */}
      <div className="-mx-5 md:-mx-10 lg:-mx-12 space-y-10">
        {data.becauseYouWatched && (
          <ContentRail
            heading={`Because You Watched ${data.becauseYouWatched.anchorTitle.title}`}
            description="Selected from matching genres and viewing activity."
            items={data.becauseYouWatched.titles.map((t) => ({ title: t }))}
            onSelectTitle={onSelectTitle}
          />
        )}

        <ContentRail
          heading={data.personalizationEnabled ? `Picked for ${data.profile.name}` : 'Top Rated (Personalization Off)'}
          description={
            data.personalizationEnabled
              ? 'Tailored to your language preferences and watch history.'
              : 'Personalization consent is disabled in Privacy & Security.'
          }
          items={data.recommendations.map((t) => ({ title: t }))}
          onSelectTitle={onSelectTitle}
        />

        <ContentRail
          heading="Trending on StreamOne"
          description="Most streamed across the catalog right now."
          items={data.trending.map((t) => ({ title: t }))}
          onSelectTitle={onSelectTitle}
        />
      </div>

      {/* Upcoming Releases */}
      {data.upcoming.length > 0 && (
        <section className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F5F5F7] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#D4A95A]" /> Upcoming Releases
            </h2>
            <button type="button" onClick={() => onNavigate('upcoming')} className="text-xs text-[#D4A95A] hover:underline cursor-pointer">
              See All Countdowns
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {data.upcoming.map(({ title, reminded }) => (
              <div key={title.id} className="rounded border border-white/[0.06] bg-[#111115] p-3 space-y-1">
                <p className="text-sm font-medium text-[#F5F5F7] truncate">{title.title}</p>
                <p className="text-xs text-[#71717E]">{title.language} · {formatDateShort(title.rights.publishAt)}</p>
                <p className="text-[11px] font-mono text-[#D4A95A] flex items-center gap-1 pt-1">
                  <Sparkles className="w-3 h-3" /> {reminded ? 'Reminder Set' : 'Coming Soon'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
