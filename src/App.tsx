import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  ChevronDown,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  Campaign,
  EntitlementResult,
  Episode,
  Profile,
  SafeAccount,
  Title,
} from '../shared/types';
import {
  api,
  ApiError,
  setApiProfileId,
  setApiToken,
  type HomeCatalogResponse,
} from './services/api';
import { avatarPalette } from './lib/utils';
import { StreamOneLogo } from './components/brand/StreamOneLogo';
import { HeroCarousel } from './components/viewer/HeroCarousel';
import { ContentRail } from './components/viewer/ContentRail';
import { TitleDetailModal } from './components/viewer/TitleDetailModal';
import { EntitlementModal } from './components/viewer/EntitlementModal';
import { VideoPlayer } from './components/viewer/VideoPlayer';
import { SearchOverlay } from './components/viewer/SearchOverlay';
import { ProfileSelector } from './components/viewer/ProfileSelector';
import { PricingView } from './components/viewer/PricingView';
import { MyListView } from './components/viewer/MyListView';
import { AccountSettingsModal } from './components/viewer/AccountSettingsModal';
import { MoodFinderView } from './components/viewer/MoodFinderView';
import { WatchPartyView } from './components/viewer/WatchPartyView';
import { UpcomingView } from './components/viewer/UpcomingView';
import { InsightsView } from './components/viewer/InsightsView';
import { ParentalControlsView } from './components/viewer/ParentalControlsView';
import { ViewerDashboardView } from './components/viewer/ViewerDashboardView';
import { MyProfileView } from './components/viewer/MyProfileView';
import { MyAccountView } from './components/viewer/MyAccountView';
import { AuthModal } from './components/auth/AuthModal';
import { AdminCmsView } from './components/admin/AdminCmsView';
import { MarketingDashboardView } from './components/marketing/MarketingDashboardView';
import { SupportConsoleView } from './components/support/SupportConsoleView';
import { Button, Input, Label, Modal, ToastBanner } from './components/ui/primitives';

type ActiveRoute =
  | 'home'
  | 'movies'
  | 'series'
  | 'regional'
  | 'mylist'
  | 'pricing'
  | 'mood'
  | 'watchparty'
  | 'upcoming'
  | 'insights'
  | 'parental'
  | 'dashboard'
  | 'myprofile'
  | 'myaccount'
  | 'privacy'
  | 'profiles'
  | 'admin'
  | 'content_ops'
  | 'marketing'
  | 'support';

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>('home');
  const [account, setAccount] = useState<SafeAccount | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [catalog, setCatalog] = useState<HomeCatalogResponse | null>(null);
  const [activeCampaigns, setActiveCampaigns] = useState<Campaign[]>([]);
  const [dismissedCampaignId, setDismissedCampaignId] = useState<string | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Overlays & modals
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInitType, setSearchInitType] = useState('ALL');
  const [searchInitLang, setSearchInitLang] = useState('ALL');
  const [selectedTitleId, setSelectedTitleId] = useState<string | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [watchPartyInitialTitleId, setWatchPartyInitialTitleId] = useState<string | undefined>(undefined);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Parental PIN gate for Kids profile trying to open account/billing settings
  const [settingsPinTarget, setSettingsPinTarget] = useState<ActiveRoute | 'settings' | null>(null);
  const [settingsPin, setSettingsPin] = useState('');
  const [settingsPinErr, setSettingsPinErr] = useState<string | null>(null);

  // Entitlement & Playback state
  const [entitlementModal, setEntitlementModal] = useState<{
    title: Title;
    episode?: Episode;
    result: EntitlementResult;
  } | null>(null);

  const [playerState, setPlayerState] = useState<{
    title: Title;
    episode?: Episode;
    sessionId: string;
    resumeSeconds: number;
  } | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [profileMenuOpen]);

  const refreshCatalog = async () => {
    setLoadingCatalog(true);
    try {
      const [data, campRes] = await Promise.all([
        api.getHomeCatalog(),
        api.getActiveCampaigns().catch(() => ({ campaigns: [] as Campaign[] })),
      ]);
      setCatalog(data);
      setActiveCampaigns(campRes.campaigns || []);
    } catch {
      showToast('Could not load catalog.', 'error');
    } finally {
      setLoadingCatalog(false);
    }
  };

  useEffect(() => {
    refreshCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id, profile?.id, route]);

  const handleAuthenticated = (token: string, acc: SafeAccount, isNewUser: boolean) => {
    setApiToken(token);
    setAccount(acc);
    setAuthOpen(false);
    setProfileMenuOpen(false);

    if (acc.role === 'ADMIN') {
      setProfile(acc.profiles[0] || null);
      setApiProfileId(acc.profiles[0]?.id || null);
      setRoute('admin');
      showToast(`Signed in as ${acc.fullName} (Admin Dashboard).`);
      return;
    }
    if (acc.role === 'CONTENT_OPS') {
      setProfile(acc.profiles[0] || null);
      setApiProfileId(acc.profiles[0]?.id || null);
      setRoute('content_ops');
      showToast(`Signed in as ${acc.fullName} (Content Operations).`);
      return;
    }
    if (acc.role === 'MARKETING') {
      setProfile(acc.profiles[0] || null);
      setApiProfileId(acc.profiles[0]?.id || null);
      setRoute('marketing');
      showToast(`Signed in as ${acc.fullName} (Marketing Dashboard).`);
      return;
    }
    if (acc.role === 'SUPPORT') {
      setProfile(acc.profiles[0] || null);
      setApiProfileId(acc.profiles[0]?.id || null);
      setRoute('support');
      showToast(`Signed in as ${acc.fullName} (Support Console).`);
      return;
    }

    if (isNewUser && acc.profiles.length === 1) {
      setProfile(acc.profiles[0]);
      setApiProfileId(acc.profiles[0].id);
      setRoute('home');
      showToast(`Welcome to StreamOne, ${acc.profiles[0].name}.`);
    } else {
      setRoute('profiles');
      showToast(`Welcome back, ${acc.fullName}.`);
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setApiToken(null);
    setApiProfileId(null);
    setAccount(null);
    setProfile(null);
    setProfileMenuOpen(false);
    setRoute('home');
    showToast('Signed out of StreamOne.');
  };

  const handleSelectProfile = (p: Profile) => {
    setProfile(p);
    setApiProfileId(p.id);
    setRoute('home');
    showToast(`Switched to ${p.name}${p.type === 'KIDS' ? ' (Kids profile)' : ''}.`);
  };

  const handleAccountUpdated = (updated: SafeAccount) => {
    setAccount(updated);
    if (profile) {
      const refreshed = updated.profiles.find((p) => p.id === profile.id);
      if (refreshed) setProfile(refreshed);
    }
  };

  const navigateWithKidsGate = (target: ActiveRoute) => {
    setProfileMenuOpen(false);
    setMobileNavOpen(false);
    if (
      (target === 'pricing' || target === 'parental' || target === 'myaccount' || target === 'privacy') &&
      profile?.type === 'KIDS' &&
      account?.hasParentalPin
    ) {
      setSettingsPinTarget(target);
      setSettingsPin('');
      setSettingsPinErr(null);
      return;
    }
    if (
      (target === 'mylist' ||
        target === 'insights' ||
        target === 'parental' ||
        target === 'dashboard' ||
        target === 'myprofile' ||
        target === 'myaccount' ||
        target === 'privacy') &&
      !account
    ) {
      setAuthInitialMode('login');
      setAuthOpen(true);
      return;
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAccountSettings = () => {
    setProfileMenuOpen(false);
    setMobileNavOpen(false);
    if (profile?.type === 'KIDS' && account?.hasParentalPin) {
      setSettingsPinTarget('settings');
      setSettingsPin('');
      setSettingsPinErr(null);
      return;
    }
    setAccountSettingsOpen(true);
  };

  const handleVerifySettingsPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsPinErr(null);
    try {
      await api.verifyPin(settingsPin);
      if (settingsPinTarget === 'settings') {
        setAccountSettingsOpen(true);
      } else if (settingsPinTarget) {
        setRoute(settingsPinTarget);
      }
      setSettingsPinTarget(null);
    } catch (err) {
      setSettingsPinErr(err instanceof Error ? err.message : 'Incorrect PIN.');
    }
  };

  const handleAttemptWatch = async (title: Title, episode?: Episode, pinVerified = false) => {
    if (!account) {
      try {
        const res = await api.checkEntitlement(title.id, false);
        setEntitlementModal({ title, episode, result: res.entitlement });
      } catch {
        setAuthInitialMode('login');
        setAuthOpen(true);
      }
      return;
    }

    try {
      const start = await api.startPlayback({
        titleId: title.id,
        episodeId: episode?.id,
        deviceName: 'Web Browser · Desktop',
        pinVerified,
      });
      setEntitlementModal(null);
      setSelectedTitleId(null);
      setPlayerState({
        title,
        episode,
        sessionId: start.session.id,
        resumeSeconds: start.resumeSeconds,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        const data = err.data as { entitlement?: EntitlementResult };
        if (data?.entitlement) {
          setEntitlementModal({ title, episode, result: data.entitlement });
          return;
        }
      }
      showToast(err instanceof Error ? err.message : 'Unable to start playback.', 'error');
    }
  };

  const findNextEpisode = (title: Title, current?: Episode): Episode | undefined => {
    if (!current || !title.seasons) return undefined;
    const flat = title.seasons.flatMap((s) => s.episodes);
    const idx = flat.findIndex((e) => e.id === current.id);
    if (idx === -1 || idx + 1 >= flat.length) return undefined;
    return flat[idx + 1];
  };

  // Dedicated workspace views
  if (route === 'admin') {
    if (account?.role !== 'ADMIN') {
      return (
        <div className="min-h-screen bg-[#0B0B0D] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-lg border border-white/[0.1] bg-[#141418] p-8 text-center space-y-4">
            <Shield className="w-8 h-8 text-[#E13C40] mx-auto" />
            <h1 className="font-display text-xl font-semibold text-white">Admin access required</h1>
            <p className="text-sm text-[#A4A4B2]">Sign in with an administrator account to open the Content Management System.</p>
            <div className="flex justify-center gap-3 pt-2">
              <Button variant="ghost" onClick={() => setRoute('home')}>Back</Button>
              <Button onClick={() => { setAuthInitialMode('login'); setAuthOpen(true); }}>Sign In</Button>
            </div>
          </div>
          <AuthModal open={authOpen} initialMode={authInitialMode} onClose={() => setAuthOpen(false)} onAuthenticated={handleAuthenticated} />
        </div>
      );
    }
    return (
      <>
        <AdminCmsView mode="admin" onExit={() => setRoute('home')} onToast={showToast} />
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  if (route === 'content_ops') {
    if (account?.role !== 'CONTENT_OPS' && account?.role !== 'ADMIN') {
      return (
        <div className="min-h-screen bg-[#0B0B0D] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-lg border border-white/[0.1] bg-[#141418] p-8 text-center space-y-4">
            <Layers className="w-8 h-8 text-[#E13C40] mx-auto" />
            <h1 className="font-display text-xl font-semibold text-white">Content Operations access required</h1>
            <p className="text-sm text-[#A4A4B2]">Sign in with a Content Operations or administrator account to manage catalog titles, rights, and homepage rails.</p>
            <div className="flex justify-center gap-3 pt-2">
              <Button variant="ghost" onClick={() => setRoute('home')}>Back</Button>
              <Button onClick={() => { setAuthInitialMode('login'); setAuthOpen(true); }}>Sign In</Button>
            </div>
          </div>
          <AuthModal open={authOpen} initialMode={authInitialMode} onClose={() => setAuthOpen(false)} onAuthenticated={handleAuthenticated} />
        </div>
      );
    }
    return (
      <>
        <AdminCmsView mode="content_ops" onExit={() => setRoute('home')} onToast={showToast} />
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  if (route === 'marketing') {
    if (account?.role !== 'MARKETING' && account?.role !== 'ADMIN') {
      return (
        <div className="min-h-screen bg-[#0B0B0D] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-lg border border-white/[0.1] bg-[#141418] p-8 text-center space-y-4">
            <Megaphone className="w-8 h-8 text-[#D4A95A] mx-auto" />
            <h1 className="font-display text-xl font-semibold text-white">Marketing access required</h1>
            <p className="text-sm text-[#A4A4B2]">Sign in with a Marketing or administrator account to manage campaigns, offer codes, and featured titles.</p>
            <div className="flex justify-center gap-3 pt-2">
              <Button variant="ghost" onClick={() => setRoute('home')}>Back</Button>
              <Button onClick={() => { setAuthInitialMode('login'); setAuthOpen(true); }}>Sign In</Button>
            </div>
          </div>
          <AuthModal open={authOpen} initialMode={authInitialMode} onClose={() => setAuthOpen(false)} onAuthenticated={handleAuthenticated} />
        </div>
      );
    }
    return (
      <>
        <MarketingDashboardView onExit={() => setRoute('home')} onToast={showToast} />
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  if (route === 'support') {
    if (account?.role !== 'SUPPORT' && account?.role !== 'ADMIN') {
      return (
        <div className="min-h-screen bg-[#0B0B0D] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-lg border border-white/[0.1] bg-[#141418] p-8 text-center space-y-4">
            <UserCheck className="w-8 h-8 text-[#E13C40] mx-auto" />
            <h1 className="font-display text-xl font-semibold text-white">Support agent access required</h1>
            <p className="text-sm text-[#A4A4B2]">Sign in with a support or administrator account to access customer accounts.</p>
            <div className="flex justify-center gap-3 pt-2">
              <Button variant="ghost" onClick={() => setRoute('home')}>Back</Button>
              <Button onClick={() => { setAuthInitialMode('login'); setAuthOpen(true); }}>Sign In</Button>
            </div>
          </div>
          <AuthModal open={authOpen} initialMode={authInitialMode} onClose={() => setAuthOpen(false)} onAuthenticated={handleAuthenticated} />
        </div>
      );
    }
    return (
      <>
        <SupportConsoleView onExit={() => setRoute('home')} onToast={showToast} />
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  if (route === 'profiles' && account) {
    return (
      <>
        <ProfileSelector
          account={account}
          currentProfile={profile}
          onSelect={handleSelectProfile}
          onAccountUpdated={setAccount}
          onToast={showToast}
        />
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  // Filter rails for Movies / Series / Regional top-bar tabs
  const visibleRails = (catalog?.rails || []).map((rail) => {
    if (route === 'movies') {
      return { ...rail, titles: rail.titles.filter((t) => t.type === 'MOVIE') };
    }
    if (route === 'series') {
      return { ...rail, titles: rail.titles.filter((t) => t.type === 'SERIES') };
    }
    if (route === 'regional') {
      return { ...rail, titles: rail.titles.filter((t) => t.language !== 'English') };
    }
    return rail;
  }).filter((r) => r.titles.length > 0);

  const hero = catalog?.hero;

  const navLinks: { id: ActiveRoute; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'movies', label: 'Movies' },
    { id: 'series', label: 'Series' },
    { id: 'regional', label: 'Regional' },
    { id: 'mylist', label: 'My List' },
    { id: 'pricing', label: 'Plans' },
  ];

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F5F5F7] flex flex-col">
      {/* Top Bar — Strict 3-zone contract */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-200 ${
          scrolled || route !== 'home'
            ? 'bg-[#0B0B0D]/95 border-b border-white/[0.08]'
            : 'bg-gradient-to-b from-black/85 via-black/45 to-transparent'
        }`}
      >
        <div className="max-w-[1440px] mx-auto h-16 px-5 md:px-10 lg:px-12 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => navigateWithKidsGate('home')}
            className="cursor-pointer whitespace-nowrap shrink-0"
          >
            <StreamOneLogo size="md" />
          </button>

          {/* Zone 2: 5 clean single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium" aria-label="Primary">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => navigateWithKidsGate(link.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  route === link.id ? 'text-[#F5F5F7]' : 'text-[#A4A4B2] hover:text-[#F5F5F7]'
                }`}
              >
                {link.label}
                {route === link.id && (
                  <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#E13C40]" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Search + Account / CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSearchInitType(route === 'movies' ? 'MOVIE' : route === 'series' ? 'SERIES' : 'ALL');
                setSearchInitLang('ALL');
                setSearchOpen(true);
              }}
              aria-label="Search catalog"
              className="p-2 rounded-md text-[#D1D1DA] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            {account && profile ? (
              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((o) => !o)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span
                    className="w-7 h-7 rounded flex items-center justify-center text-xs font-display font-bold"
                    style={{
                      backgroundColor: avatarPalette(profile.avatarKey).bg,
                      color: avatarPalette(profile.avatarKey).fg,
                    }}
                  >
                    {profile.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline text-sm text-[#F5F5F7]">{profile.name}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#A4A4B2]" />
                </button>

                {profileMenuOpen && (
                  <div role="menu" className="absolute right-0 mt-2 w-60 rounded-lg border border-white/[0.1] bg-[#141418] py-1.5 shadow-xl z-50">
                    <div className="px-3.5 py-2 border-b border-white/[0.08]">
                      <p className="text-xs font-medium text-[#F5F5F7] truncate">{account.fullName}</p>
                      <p className="text-[11px] text-[#71717E] truncate">
                        {account.subscription.planId} plan · {account.territory}
                        {profile.type === 'KIDS' ? ' · Kids mode' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('dashboard')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 cursor-pointer"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      <span>My Dashboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('myprofile')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>My Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('myaccount')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Settings className="w-3.5 h-3.5" />
                        <span>My Account</span>
                      </span>
                      {profile.type === 'KIDS' && account.hasParentalPin && (
                        <Lock className="w-3 h-3 text-[#D4A95A]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('privacy')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Shield className="w-3.5 h-3.5" />
                        <span>Privacy & Security</span>
                      </span>
                      {profile.type === 'KIDS' && account.hasParentalPin && (
                        <Lock className="w-3 h-3 text-[#D4A95A]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setRoute('profiles');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white cursor-pointer"
                    >
                      Switch Profile
                    </button>
                    <button
                      type="button"
                      onClick={openAccountSettings}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5" />
                        Quick PIN & Territory
                      </span>
                      {profile.type === 'KIDS' && account.hasParentalPin && (
                        <Lock className="w-3 h-3 text-[#D4A95A]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('mood')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Find Your Mood</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('watchparty')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Watch Party</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('upcoming')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      <span>Upcoming Releases</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('insights')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 cursor-pointer"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>Viewing Insights</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('parental')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Parental Controls
                      </span>
                      {profile.type === 'KIDS' && account.hasParentalPin && (
                        <Lock className="w-3 h-3 text-[#D4A95A]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateWithKidsGate('pricing')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#D1D1DA] hover:bg-white/[0.06] hover:text-white flex items-center justify-between cursor-pointer"
                    >
                      <span>Plans & Billing</span>
                      {profile.type === 'KIDS' && account.hasParentalPin && (
                        <Lock className="w-3 h-3 text-[#D4A95A]" />
                      )}
                    </button>
                    {account.role === 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setRoute('admin');
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-[#D4A95A] hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Admin CMS & Analytics</span>
                      </button>
                    )}
                    {(account.role === 'CONTENT_OPS' || account.role === 'ADMIN') && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setRoute('content_ops');
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-[#D4A95A] hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Content Operations</span>
                      </button>
                    )}
                    {(account.role === 'MARKETING' || account.role === 'ADMIN') && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setRoute('marketing');
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-[#D4A95A] hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <Megaphone className="w-3.5 h-3.5" />
                        <span>Marketing Dashboard</span>
                      </button>
                    )}
                    {(account.role === 'SUPPORT' || account.role === 'ADMIN') && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setRoute('support');
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-[#D4A95A] hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Support Console</span>
                      </button>
                    )}
                    <div className="mt-1 pt-1 border-t border-white/[0.08]">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left px-3.5 py-2 text-xs text-[#F59A9D] hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setAuthInitialMode('login');
                    setAuthOpen(true);
                  }}
                  className="hidden sm:inline-flex text-sm font-medium text-[#D1D1DA] hover:text-white px-2.5 py-1.5 whitespace-nowrap cursor-pointer"
                >
                  Sign In
                </button>
                <Button
                  size="sm"
                  onClick={() => {
                    setAuthInitialMode('register');
                    setAuthOpen(true);
                  }}
                >
                  Join Now
                </Button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileNavOpen((o) => !o)}
              aria-label="Toggle menu"
              className="md:hidden p-2 text-[#D1D1DA] hover:text-white cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation sheet */}
        {mobileNavOpen && (
          <nav className="md:hidden bg-[#111115] border-b border-white/[0.08] px-5 py-3 space-y-1">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => navigateWithKidsGate(link.id)}
                className={`block w-full text-left py-2.5 text-sm font-medium ${
                  route === link.id ? 'text-[#E13C40]' : 'text-[#D1D1DA]'
                }`}
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateWithKidsGate('pricing')}
              className="block w-full text-left py-2.5 text-sm font-medium text-[#D1D1DA]"
            >
              Plans & Pricing
            </button>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {route === 'pricing' ? (
          <div className="pt-16">
            <PricingView
              account={account}
              onRequireAuth={() => {
                setAuthInitialMode('login');
                setAuthOpen(true);
              }}
              onAccountUpdated={handleAccountUpdated}
              onToast={showToast}
            />
          </div>
        ) : route === 'mood' ? (
          <div className="pt-16">
            <MoodFinderView
              preferredLanguage={profile?.preferredLanguages?.[0]}
              isKidsProfile={Boolean(catalog?.isKidsProfile)}
              onSelectTitle={(t) => setSelectedTitleId(t.id)}
            />
          </div>
        ) : route === 'watchparty' ? (
          <div className="pt-16">
            <WatchPartyView
              account={account}
              activeProfileId={profile?.id}
              initialTitleId={watchPartyInitialTitleId}
              onRequireAuth={() => {
                setAuthInitialMode('login');
                setAuthOpen(true);
              }}
              onToast={showToast}
            />
          </div>
        ) : route === 'upcoming' ? (
          <div className="pt-16">
            <UpcomingView
              account={account}
              onRequireAuth={() => {
                setAuthInitialMode('login');
                setAuthOpen(true);
              }}
              onSelectTitle={(t) => setSelectedTitleId(t.id)}
              onToast={showToast}
            />
          </div>
        ) : route === 'insights' ? (
          <div className="pt-16">
            <InsightsView
              account={account}
              activeProfileId={profile?.id}
              onRequireAuth={() => {
                setAuthInitialMode('login');
                setAuthOpen(true);
              }}
              onSelectTitle={(t) => setSelectedTitleId(t.id)}
            />
          </div>
        ) : route === 'parental' ? (
          <div className="pt-16">
            <ParentalControlsView
              account={account}
              onRequireAuth={() => {
                setAuthInitialMode('login');
                setAuthOpen(true);
              }}
              onAccountUpdated={handleAccountUpdated}
              onToast={showToast}
            />
          </div>
        ) : route === 'dashboard' ? (
          <div className="pt-16">
            <ViewerDashboardView
              account={account}
              activeProfileId={profile?.id}
              onRequireAuth={() => {
                setAuthInitialMode('login');
                setAuthOpen(true);
              }}
              onSelectTitle={(t) => setSelectedTitleId(t.id)}
              onNavigate={(target) => navigateWithKidsGate(target)}
            />
          </div>
        ) : route === 'myprofile' ? (
          <div className="pt-16">
            <MyProfileView
              account={account}
              profile={profile}
              onRequireAuth={() => {
                setAuthInitialMode('login');
                setAuthOpen(true);
              }}
              onAccountUpdated={handleAccountUpdated}
              onToast={showToast}
            />
          </div>
        ) : route === 'myaccount' || route === 'privacy' ? (
          <div className="pt-16">
            <MyAccountView
              account={account}
              initialTab={route === 'privacy' ? 'privacy' : 'info'}
              onRequireAuth={() => {
                setAuthInitialMode('login');
                setAuthOpen(true);
              }}
              onAccountUpdated={(updated) => {
                handleAccountUpdated(updated);
                refreshCatalog();
              }}
              onOpenPricing={() => navigateWithKidsGate('pricing')}
              onOpenParental={() => navigateWithKidsGate('parental')}
              onToast={showToast}
            />
          </div>
        ) : route === 'mylist' && account && profile ? (
          <div className="pt-16">
            <MyListView
              profile={profile}
              onSelectTitle={(t) => setSelectedTitleId(t.id)}
              onToast={showToast}
            />
          </div>
        ) : (
          <div className="space-y-12 pb-20">
            {/* Hero Spotlight Carousel */}
            {route === 'home' && hero ? (
              <HeroCarousel
                slides={catalog?.heroSlides?.length ? catalog.heroSlides : [hero]}
                isKidsProfile={Boolean(catalog?.isKidsProfile)}
                onWatch={(t) => handleAttemptWatch(t)}
                onMoreInfo={(t) => setSelectedTitleId(t.id)}
              />
            ) : (
              <section className="max-w-[1440px] mx-auto px-5 md:px-10 lg:px-12 pt-28 pb-2">
                <h1 className="font-display text-3xl md:text-4xl font-semibold text-white tracking-tight">
                  {route === 'movies'
                    ? 'Movies'
                    : route === 'series'
                    ? 'Web Series'
                    : 'Regional Entertainment'}
                </h1>
                <p className="text-sm text-[#A4A4B2] mt-1">
                  {route === 'regional'
                    ? 'Critically acclaimed stories in Tamil, Telugu, and Hindi.'
                    : catalog?.isKidsProfile
                    ? 'Filtered automatically for your active Kids profile.'
                    : `Licensed titles available in ${catalog?.territory || 'IN'} right now.`}
                </p>
              </section>
            )}

            <div className="max-w-[1440px] mx-auto space-y-14">
              {loadingCatalog ? (
                <div className="px-5 md:px-10 lg:px-12 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="aspect-[2/3] rounded-md bg-white/[0.04]" />
                  ))}
                </div>
              ) : (
                <>
                  {/* Continue Watching (Landscape widescreen cards like commercial OTTs) */}
                  {route === 'home' && catalog && catalog.continueWatching.length > 0 && (
                    <ContentRail
                      heading="Continue Watching"
                      description="Resume right where you left off. Clears automatically at 90% completion."
                      layout="landscape"
                      items={catalog.continueWatching.map((cw) => ({
                        title: cw.title,
                        progressPercent: cw.progress.percentComplete,
                        resumeSeconds: cw.progress.positionSeconds,
                      }))}
                      onSelectTitle={(t) => setSelectedTitleId(t.id)}
                    />
                  )}

                  {/* Active Marketing Campaign Banner */}
                  {route === 'home' &&
                    activeCampaigns.length > 0 &&
                    activeCampaigns[0].id !== dismissedCampaignId && (
                      <section className="px-5 md:px-10 lg:px-12">
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#D4A95A]/30 bg-gradient-to-r from-[#1A1612] via-[#141418] to-[#1A1214] px-5 py-4">
                          <div className="flex items-start gap-3 min-w-0">
                            <Megaphone className="w-4 h-4 text-[#D4A95A] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#F5F5F7]">
                                {activeCampaigns[0].title}
                                {activeCampaigns[0].offerCode && (
                                  <span className="ml-2 font-mono text-xs font-medium text-[#D4A95A]">
                                    Code: {activeCampaigns[0].offerCode}
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#A4A4B2] mt-0.5">{activeCampaigns[0].description}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button size="sm" onClick={() => navigateWithKidsGate('pricing')}>
                              Explore Plans
                            </Button>
                            <button
                              type="button"
                              aria-label="Dismiss campaign banner"
                              onClick={() => setDismissedCampaignId(activeCampaigns[0].id)}
                              className="p-1.5 text-[#71717E] hover:text-white cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </section>
                    )}

                  {/* Explore Features Discovery Strip */}
                  {route === 'home' && (
                    <section className="px-5 md:px-10 lg:px-12">
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {[
                          { id: 'mood' as ActiveRoute, label: 'Find Your Mood', sub: 'Personalized picks', Icon: Sparkles },
                          { id: 'watchparty' as ActiveRoute, label: 'Watch Party', sub: 'Sync with friends', Icon: Users },
                          { id: 'upcoming' as ActiveRoute, label: 'Upcoming Releases', sub: 'Live countdowns', Icon: CalendarClock },
                          { id: 'insights' as ActiveRoute, label: 'Viewing Insights', sub: 'Stats & trends', Icon: BarChart3 },
                          { id: 'parental' as ActiveRoute, label: 'Parental Controls', sub: 'Kids safety & limits', Icon: ShieldCheck },
                        ].map(({ id, label, sub, Icon }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => navigateWithKidsGate(id)}
                            className="flex items-start gap-3 text-left rounded-md border border-white/[0.08] bg-[#141418] hover:bg-[#1C1C22] hover:border-white/25 px-4 py-3.5 transition-colors cursor-pointer"
                          >
                            <Icon className="w-4 h-4 text-[#D4A95A] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#F5F5F7] truncate">{label}</p>
                              <p className="text-[11px] text-[#71717E] truncate">{sub}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Browse by Language quick row */}
                  {route === 'home' && (
                    <section className="px-5 md:px-10 lg:px-12 space-y-3">
                      <h2 className="font-display text-lg font-semibold text-[#F5F5F7] tracking-tight">
                        Explore by Language
                      </h2>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                        {[
                          { lang: 'Tamil', sub: 'Kollywood & Originals', accent: '#E13C40' },
                          { lang: 'Telugu', sub: 'Tollywood & Drama', accent: '#D4A95A' },
                          { lang: 'Hindi', sub: 'Thrillers & Series', accent: '#E88A5A' },
                          { lang: 'English', sub: 'Global Premieres', accent: '#8FA4C4' },
                        ].map((item) => (
                          <button
                            key={item.lang}
                            type="button"
                            onClick={() => {
                              setSearchInitType('ALL');
                              setSearchInitLang(item.lang);
                              setSearchOpen(true);
                            }}
                            className="group text-left rounded-md border border-white/[0.08] bg-[#141418] hover:bg-[#1C1C22] hover:border-white/25 px-5 py-4 transition-colors cursor-pointer"
                          >
                            <div
                              className="w-6 h-0.5 mb-3 transition-all duration-200 group-hover:w-10"
                              style={{ backgroundColor: item.accent }}
                            />
                            <p className="font-display text-lg font-semibold text-[#F5F5F7]">{item.lang}</p>
                            <p className="text-xs text-[#8E8E9B] mt-0.5">{item.sub}</p>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Personalized Recommendations */}
                  {route === 'home' && catalog && catalog.recommendations.length > 0 && (
                    <ContentRail
                      heading={profile ? `Recommended for ${profile.name}` : 'Recommended Picks'}
                      description={
                        profile?.type === 'KIDS'
                          ? 'Age-appropriate favorites curated for Kids profiles.'
                          : 'Selected from your preferred languages and genres.'
                      }
                      items={catalog.recommendations.map((t) => ({ title: t }))}
                      onSelectTitle={(t) => setSelectedTitleId(t.id)}
                    />
                  )}

                  {/* Dynamic catalog rails (Trending Now uses Top-7 editorial ranking) */}
                  {visibleRails.map((rail) => (
                    <ContentRail
                      key={rail.id}
                      heading={rail.name}
                      description={rail.description}
                      showRanks={route === 'home' && rail.slug === 'trending-now'}
                      items={rail.titles.map((t) => ({ title: t }))}
                      onSelectTitle={(t) => setSelectedTitleId(t.id)}
                    />
                  ))}
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#09090B]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 lg:px-12 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <StreamOneLogo size="md" />
            <p className="text-xs text-[#71717E] leading-relaxed max-w-xs">
              One Platform. Endless Entertainment. Movies, web series, and regional originals across Free, Basic, and Premium plans.
            </p>
          </div>
          <div className="space-y-2.5 text-xs">
            <p className="font-medium text-[#F5F5F7]">Browse</p>
            <div className="flex flex-col items-start gap-2 text-[#A4A4B2]">
              <button type="button" onClick={() => navigateWithKidsGate('home')} className="hover:text-white cursor-pointer">Home</button>
              <button type="button" onClick={() => navigateWithKidsGate('movies')} className="hover:text-white cursor-pointer">Movies</button>
              <button type="button" onClick={() => navigateWithKidsGate('series')} className="hover:text-white cursor-pointer">Web Series</button>
              <button type="button" onClick={() => navigateWithKidsGate('regional')} className="hover:text-white cursor-pointer">Regional</button>
            </div>
          </div>
          <div className="space-y-2.5 text-xs">
            <p className="font-medium text-[#F5F5F7]">Membership</p>
            <div className="flex flex-col items-start gap-2 text-[#A4A4B2]">
              <button type="button" onClick={() => navigateWithKidsGate('pricing')} className="hover:text-white cursor-pointer">Subscription Plans</button>
              <button type="button" onClick={() => navigateWithKidsGate('mylist')} className="hover:text-white cursor-pointer">My List & Devices</button>
              <button
                type="button"
                onClick={() => {
                  if (account) setRoute('profiles');
                  else {
                    setAuthInitialMode('login');
                    setAuthOpen(true);
                  }
                }}
                className="hover:text-white cursor-pointer"
              >
                Profiles & Parental PIN
              </button>
            </div>
          </div>
          <div className="space-y-2.5 text-xs">
            <p className="font-medium text-[#F5F5F7]">Operations Consoles</p>
            <div className="flex flex-col items-start gap-2 text-[#A4A4B2]">
              <button type="button" onClick={() => setRoute('admin')} className="hover:text-white cursor-pointer">Administrator Dashboard</button>
              <button type="button" onClick={() => setRoute('content_ops')} className="hover:text-white cursor-pointer">Content Operations</button>
              <button type="button" onClick={() => setRoute('marketing')} className="hover:text-white cursor-pointer">Marketing Dashboard</button>
              <button type="button" onClick={() => setRoute('support')} className="hover:text-white cursor-pointer">Customer Support Console</button>
              <button
                type="button"
                onClick={() => {
                  setSearchInitType('ALL');
                  setSearchInitLang('ALL');
                  setSearchOpen(true);
                }}
                className="hover:text-white cursor-pointer"
              >
                Search Catalog
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-white/[0.06]">
          <div className="max-w-[1440px] mx-auto px-5 md:px-10 lg:px-12 py-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#71717E]">
            <span>© 2026 StreamOne Entertainment</span>
            <span>Prototype uses simulated payments and sample analytics data</span>
          </div>
        </div>
      </footer>

      {/* Modals & Overlays */}
      <AuthModal
        open={authOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <SearchOverlay
        open={searchOpen}
        initialType={searchInitType}
        initialLanguage={searchInitLang}
        isKidsProfile={Boolean(catalog?.isKidsProfile)}
        onClose={() => setSearchOpen(false)}
        onSelectTitle={(t) => setSelectedTitleId(t.id)}
      />

      <TitleDetailModal
        titleId={selectedTitleId}
        isAuthenticated={Boolean(account)}
        onClose={() => setSelectedTitleId(null)}
        onWatch={(t, ep) => handleAttemptWatch(t, ep)}
        onSelectTitle={(t) => setSelectedTitleId(t.id)}
        onStartWatchParty={(t) => {
          setSelectedTitleId(null);
          setWatchPartyInitialTitleId(t.id);
          navigateWithKidsGate('watchparty');
        }}
        onRequireAuth={() => {
          setSelectedTitleId(null);
          setAuthInitialMode('login');
          setAuthOpen(true);
        }}
        onToast={showToast}
      />

      <EntitlementModal
        open={Boolean(entitlementModal)}
        entitlement={entitlementModal?.result || null}
        titleName={entitlementModal?.title.title || ''}
        onClose={() => setEntitlementModal(null)}
        onOpenAuth={() => {
          setEntitlementModal(null);
          setAuthInitialMode('login');
          setAuthOpen(true);
        }}
        onOpenPricing={() => {
          setEntitlementModal(null);
          setSelectedTitleId(null);
          navigateWithKidsGate('pricing');
        }}
        onOpenParental={() => {
          setEntitlementModal(null);
          setSelectedTitleId(null);
          navigateWithKidsGate('parental');
        }}
        onRetryPlayback={(pinVerified) => {
          if (entitlementModal) {
            handleAttemptWatch(entitlementModal.title, entitlementModal.episode, pinVerified);
          }
        }}
      />

      <Modal
        open={Boolean(settingsPinTarget)}
        onClose={() => setSettingsPinTarget(null)}
        title="Parental PIN required"
        subtitle="Account and billing settings are locked while using a Kids profile."
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleVerifySettingsPin} className="space-y-4">
          <div>
            <Label htmlFor="settings-pin">4-digit PIN (demo: 1234)</Label>
            <Input
              id="settings-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={settingsPin}
              onChange={(e) => setSettingsPin(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          {settingsPinErr && <p className="text-xs text-[#F59A9D]">{settingsPinErr}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSettingsPinTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={settingsPin.length !== 4}>Continue</Button>
          </div>
        </form>
      </Modal>

      {account && (
        <AccountSettingsModal
          open={accountSettingsOpen}
          account={account}
          onClose={() => setAccountSettingsOpen(false)}
          onAccountUpdated={(updated) => {
            setAccount(updated);
            refreshCatalog();
          }}
          onToast={showToast}
        />
      )}

      {playerState && (
        <VideoPlayer
          title={playerState.title}
          episode={playerState.episode}
          nextEpisode={findNextEpisode(playerState.title, playerState.episode)}
          sessionId={playerState.sessionId}
          initialPositionSeconds={playerState.resumeSeconds}
          onClose={() => {
            setPlayerState(null);
            refreshCatalog();
          }}
          onSelectEpisode={(nextEp) => {
            setPlayerState((prev) =>
              prev ? { ...prev, episode: nextEp, resumeSeconds: 0 } : null
            );
          }}
          onProgressSaved={(removed, pct) => {
            if (removed) {
              showToast(`Reached ${pct}% — removed from Continue Watching.`);
            }
          }}
        />
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
