import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Eye,
  EyeOff,
  Film,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Plus,
  ScrollText,
  Trash2,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AcceptanceTestResult,
  AgeRating,
  AuditLog,
  Language,
  Plan,
  PlanTier,
  PublicationStatus,
  Rail,
  Role,
  SafeAccount,
  SystemMonitoring,
  TerritoryCode,
  Title,
  TitleType,
} from '../../../shared/types';
import { api } from '../../services/api';
import { formatDateShort } from '../../lib/utils';
import { StreamOneLogo } from '../brand/StreamOneLogo';
import { Button, ConfirmDialog, Input, Label, Modal, Select, Textarea } from '../ui/primitives';
import { AnalyticsView } from './AnalyticsView';

type AdminTab = 'overview' | 'catalog' | 'rights' | 'rails' | 'plans' | 'users' | 'analytics' | 'monitoring' | 'audit' | 'tests';

const ALL_TERRITORIES: TerritoryCode[] = ['IN', 'US', 'GB', 'SG'];

export function AdminCmsView({
  mode = 'admin',
  onExit,
  onToast,
}: {
  mode?: 'admin' | 'content_ops';
  onExit: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const isOps = mode === 'content_ops';
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState({
    totalTitles: 0,
    published: 0,
    scheduled: 0,
    unpublished: 0,
    expired: 0,
    activeSubscribers: 0,
    movies: 0,
    series: 0,
    featured: 0,
  });
  const [activity, setActivity] = useState<AuditLog[]>([]);
  const [titles, setTitles] = useState<Title[]>([]);
  const [rails, setRails] = useState<Rail[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [users, setUsers] = useState<(SafeAccount & { activeStreams: number })[]>([]);
  const [monitoring, setMonitoring] = useState<SystemMonitoring | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditFilter, setAuditFilter] = useState('ALL');
  const [auditQuery, setAuditQuery] = useState('');
  const [acResults, setAcResults] = useState<{ executedAt: string; passedCount: number; totalCount: number; results: AcceptanceTestResult[] } | null>(null);
  const [runningTests, setRunningTests] = useState(false);
  const [planDrafts, setPlanDrafts] = useState<Record<string, { monthlyPriceInr: number; quality: string; maxStreams: number }>>({});
  const [loading, setLoading] = useState(true);

  // Add/Edit Title modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState<Title | null>(null);
  const [form, setForm] = useState({
    title: '',
    type: 'MOVIE' as TitleType,
    description: '',
    language: 'English' as Language,
    genres: 'Drama, Thriller',
    cast: '',
    director: '',
    releaseYear: 2026,
    durationMinutes: 118,
    ageRating: 'U/A 13+' as AgeRating,
    requiredTier: 'BASIC' as PlanTier,
    status: 'PUBLISHED' as PublicationStatus,
    posterUrl: '',
    backdropUrl: '',
    trailerUrl: '',
    videoUrl: '',
    introStartSeconds: '',
    introEndSeconds: '',
    recapSummary: '',
    moodTags: '',
    altPosterUrl: '',
    altPosterLanguage: 'Tamil' as Language,
  });
  const [uploadingPoster, setUploadingPoster] = useState(false);

  // Rights Modal
  const [rightsTitle, setRightsTitle] = useState<Title | null>(null);
  const [rightsDraft, setRightsDraft] = useState({
    status: 'PUBLISHED' as PublicationStatus,
    requiredTier: 'BASIC' as PlanTier,
    territories: ['IN', 'US'] as TerritoryCode[],
    publishAt: '',
    endDate: '',
  });

  // Delete confirms
  const [deleteTarget, setDeleteTarget] = useState<Title | null>(null);
  const [deleteRailTarget, setDeleteRailTarget] = useState<Rail | null>(null);

  // Add episode modal
  const [epTitle, setEpTitle] = useState<Title | null>(null);
  const [epForm, setEpForm] = useState({
    seasonNumber: 1,
    title: '',
    synopsis: '',
    durationMinutes: 45,
    introStartSeconds: '',
    introEndSeconds: '',
    recapSummary: '',
  });

  // New Rail & Add-Title-To-Rail state
  const [newRailName, setNewRailName] = useState('');
  const [addTitleToRail, setAddTitleToRail] = useState<Record<string, string>>({});

  const loadAll = async () => {
    setLoading(true);
    try {
      if (isOps) {
        const [ov, ttl, rls] = await Promise.all([
          api.opsOverview(),
          api.opsListTitles(),
          api.opsListRails(),
        ]);
        setStats((prev) => ({ ...prev, ...ov.stats }));
        setTitles(ttl.titles);
        setRails(rls.rails);
      } else {
        const [ov, ttl, rls, pln, usr, mon, aud] = await Promise.all([
          api.adminOverview(),
          api.adminListTitles(),
          api.adminListRails(),
          api.getPlans(),
          api.adminListUsers(),
          api.adminMonitoring(),
          api.adminAuditLogs(auditFilter, auditQuery),
        ]);
        setStats((prev) => ({ ...prev, ...ov.stats }));
        setActivity(ov.recentActivity);
        setTitles(ttl.titles);
        setRails(rls.rails);
        setPlans(pln.plans);
        const drafts: Record<string, { monthlyPriceInr: number; quality: string; maxStreams: number }> = {};
        for (const p of pln.plans) {
          drafts[p.id] = { monthlyPriceInr: p.monthlyPriceInr, quality: p.quality, maxStreams: p.maxStreams };
        }
        setPlanDrafts(drafts);
        setUsers(usr.users);
        setMonitoring(mon);
        setAuditLogs(aud.logs);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditingTitle(null);
    setForm({
      title: '',
      type: 'MOVIE',
      description: '',
      language: 'English',
      genres: 'Drama, Thriller',
      cast: '',
      director: '',
      releaseYear: 2026,
      durationMinutes: 118,
      ageRating: 'U/A 13+',
      requiredTier: 'BASIC',
      status: 'PUBLISHED',
      posterUrl: '',
      backdropUrl: '',
      trailerUrl: '',
      videoUrl: '',
      introStartSeconds: '',
      introEndSeconds: '',
      recapSummary: '',
      moodTags: 'Thriller, Excited',
      altPosterUrl: '',
      altPosterLanguage: 'Tamil',
    });
    setEditorOpen(true);
  };

  const openEdit = (t: Title) => {
    setEditingTitle(t);
    setForm({
      title: t.title,
      type: t.type,
      description: t.description,
      language: t.language,
      genres: t.genres.join(', '),
      cast: t.cast.join(', '),
      director: t.director,
      releaseYear: t.releaseYear,
      durationMinutes: t.durationMinutes,
      ageRating: t.ageRating,
      requiredTier: t.requiredTier,
      status: t.rights.status,
      posterUrl: t.posterUrl || '',
      backdropUrl: t.backdropUrl || '',
      trailerUrl: t.trailerUrl || '',
      videoUrl: t.videoUrl || '',
      introStartSeconds: t.introStartSeconds !== undefined ? String(t.introStartSeconds) : '',
      introEndSeconds: t.introEndSeconds !== undefined ? String(t.introEndSeconds) : '',
      recapSummary: t.recapSummary || '',
      moodTags: (t.moodTags || []).join(', '),
      altPosterUrl: t.alternatePosters?.[0]?.url || '',
      altPosterLanguage: (t.alternatePosters?.[0]?.language || 'Tamil') as Language,
    });
    setEditorOpen(true);
  };

  const handlePosterFileUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onToast('Please upload a JPEG, PNG, or WebP image.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onToast('Image file must be under 2 MB.', 'error');
      return;
    }
    setUploadingPoster(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = isOps ? await api.opsUploadPoster(dataUrl, file.type) : await api.adminUploadPoster(dataUrl, file.type);
      setForm((f) => ({ ...f, posterUrl: res.url, backdropUrl: f.backdropUrl || res.url }));
      onToast('Poster image uploaded securely.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploadingPoster(false);
    }
  };

  const handleSaveTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      onToast('Title name is required.', 'error');
      return;
    }
    try {
      const payload = {
        ...form,
        genres: form.genres.split(',').map((s) => s.trim()).filter(Boolean),
        cast: form.cast.split(',').map((s) => s.trim()).filter(Boolean),
        moodTags: form.moodTags.split(',').map((s) => s.trim()).filter(Boolean),
        posterUrl: form.posterUrl.trim() || undefined,
        backdropUrl: form.backdropUrl.trim() || undefined,
        trailerUrl: form.trailerUrl.trim() || undefined,
        videoUrl: form.videoUrl.trim() || undefined,
        introStartSeconds: form.introStartSeconds === '' ? undefined : Number(form.introStartSeconds),
        introEndSeconds: form.introEndSeconds === '' ? undefined : Number(form.introEndSeconds),
        recapSummary: form.recapSummary.trim() || undefined,
        alternatePosters: form.altPosterUrl.trim()
          ? [{ url: form.altPosterUrl.trim(), language: form.altPosterLanguage, label: `${form.altPosterLanguage} alt` }]
          : [],
      };
      if (editingTitle) {
        await (isOps ? api.opsUpdateTitle(editingTitle.id, payload) : api.adminUpdateTitle(editingTitle.id, payload));
        onToast(`Updated "${form.title}".`);
      } else {
        await (isOps ? api.opsCreateTitle(payload) : api.adminCreateTitle(payload));
        onToast(`Added "${form.title}" to catalog.`);
      }
      setEditorOpen(false);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save title.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await (isOps ? api.opsDeleteTitle(deleteTarget.id) : api.adminDeleteTitle(deleteTarget.id));
      onToast(`Deleted "${deleteTarget.title}".`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete title.', 'error');
    }
  };

  const openRights = (t: Title) => {
    setRightsTitle(t);
    setRightsDraft({
      status: t.rights.status,
      requiredTier: t.requiredTier,
      territories: [...t.rights.territories],
      publishAt: t.rights.publishAt.slice(0, 16),
      endDate: t.rights.endDate.slice(0, 10),
    });
  };

  const handleSaveRights = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rightsTitle) return;
    try {
      await (isOps ? api.opsUpdateRights : api.adminUpdateRights)(rightsTitle.id, {
        status: rightsDraft.status,
        requiredTier: rightsDraft.requiredTier,
        territories: rightsDraft.territories,
        publishAt: rightsDraft.publishAt ? new Date(rightsDraft.publishAt).toISOString() : undefined,
        endDate: rightsDraft.endDate ? new Date(`${rightsDraft.endDate}T23:59:00Z`).toISOString() : undefined,
      });
      onToast(`Updated rights window for "${rightsTitle.title}".`);
      setRightsTitle(null);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update rights.', 'error');
    }
  };

  const quickPublishToggle = async (t: Title, nextStatus: PublicationStatus, publishAt?: string, endDate?: string) => {
    try {
      await (isOps ? api.opsUpdateRights : api.adminUpdateRights)(t.id, { status: nextStatus, publishAt, endDate });
      onToast(`"${t.title}" updated to ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleAddEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!epTitle) return;
    try {
      await (isOps ? api.opsAddEpisode : api.adminAddEpisode)(epTitle.id, {
        seasonNumber: epForm.seasonNumber,
        title: epForm.title,
        synopsis: epForm.synopsis,
        durationMinutes: epForm.durationMinutes,
        introStartSeconds: epForm.introStartSeconds === '' ? undefined : Number(epForm.introStartSeconds),
        introEndSeconds: epForm.introEndSeconds === '' ? undefined : Number(epForm.introEndSeconds),
        recapSummary: epForm.recapSummary.trim() || undefined,
      });
      onToast(`Added episode "${epForm.title}" to ${epTitle.title}.`);
      setEpTitle(null);
      setEpForm({ seasonNumber: 1, title: '', synopsis: '', durationMinutes: 45, introStartSeconds: '', introEndSeconds: '', recapSummary: '' });
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add episode.', 'error');
    }
  };

  const moveRailItem = async (rail: Rail, index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= rail.titleIds.length) return;
    const ids = [...rail.titleIds];
    [ids[index], ids[nextIdx]] = [ids[nextIdx], ids[index]];
    try {
      await (isOps ? api.opsUpdateRail : api.adminUpdateRail)(rail.id, { titleIds: ids });
      setRails((prev) => prev.map((r) => (r.id === rail.id ? { ...r, titleIds: ids } : r)));
    } catch {
      onToast('Could not reorder rail.', 'error');
    }
  };

  const removeRailItem = async (rail: Rail, titleId: string) => {
    const ids = rail.titleIds.filter((id) => id !== titleId);
    try {
      await (isOps ? api.opsUpdateRail : api.adminUpdateRail)(rail.id, { titleIds: ids });
      setRails((prev) => prev.map((r) => (r.id === rail.id ? { ...r, titleIds: ids } : r)));
      onToast(`Removed title from "${rail.name}".`);
    } catch {
      onToast('Could not update rail.', 'error');
    }
  };

  const handleAddTitleToRail = async (rail: Rail) => {
    const chosenId = addTitleToRail[rail.id];
    if (!chosenId || rail.titleIds.includes(chosenId)) return;
    const ids = [...rail.titleIds, chosenId];
    try {
      await (isOps ? api.opsUpdateRail : api.adminUpdateRail)(rail.id, { titleIds: ids });
      setRails((prev) => prev.map((r) => (r.id === rail.id ? { ...r, titleIds: ids } : r)));
      setAddTitleToRail((prev) => ({ ...prev, [rail.id]: '' }));
      onToast(`Added title to "${rail.name}".`);
    } catch {
      onToast('Could not add title to rail.', 'error');
    }
  };

  const toggleRailVisibility = async (rail: Rail) => {
    try {
      await (isOps ? api.opsUpdateRail : api.adminUpdateRail)(rail.id, { isVisible: !rail.isVisible });
      setRails((prev) => prev.map((r) => (r.id === rail.id ? { ...r, isVisible: !r.isVisible } : r)));
      onToast(`"${rail.name}" is now ${rail.isVisible ? 'hidden' : 'visible'}.`);
    } catch {
      onToast('Could not update rail visibility.', 'error');
    }
  };

  const handleConfirmDeleteRail = async () => {
    if (!deleteRailTarget) return;
    try {
      await (isOps ? api.opsDeleteRail : api.adminDeleteRail)(deleteRailTarget.id);
      setRails((prev) => prev.filter((r) => r.id !== deleteRailTarget.id));
      onToast(`Deleted rail "${deleteRailTarget.name}".`);
      setDeleteRailTarget(null);
    } catch {
      onToast('Could not delete rail.', 'error');
    }
  };

  const handleCreateRail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRailName.trim()) {
      onToast('Please enter a name for the new rail.', 'error');
      return;
    }
    try {
      await (isOps ? api.opsCreateRail : api.adminCreateRail)({
        name: newRailName.trim(),
        description: 'Curated editorial rail.',
        titleIds: titles.slice(0, 4).map((t) => t.id),
      });
      setNewRailName('');
      onToast('Created new homepage rail.');
      await loadAll();
    } catch {
      onToast('Could not create rail.', 'error');
    }
  };

  const handleSavePlan = async (planId: PlanTier) => {
    const draft = planDrafts[planId];
    if (!draft) return;
    try {
      await api.adminUpdatePlan(planId, draft);
      onToast(`Updated ${planId} plan pricing to ₹${draft.monthlyPriceInr}/mo.`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update plan.', 'error');
    }
  };

  const handleRoleChange = async (userId: string, role: Role) => {
    try {
      await api.adminUpdateUserRole(userId, role);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
      onToast(`Updated role to ${role}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Role update failed.', 'error');
    }
  };

  const handleStatusChange = async (userId: string, status: 'ACTIVE' | 'SUSPENDED') => {
    try {
      await api.adminUpdateUserStatus(userId, status);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status } : u)));
      onToast(`Account marked as ${status}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  const refreshAuditLogs = async (nextType = auditFilter, nextQ = auditQuery) => {
    try {
      const res = await api.adminAuditLogs(nextType, nextQ);
      setAuditLogs(res.logs);
    } catch {
      onToast('Could not filter audit logs.', 'error');
    }
  };

  const handleRunAcceptanceTests = async () => {
    setRunningTests(true);
    try {
      const res = await api.adminRunAcceptanceTests();
      setAcResults(res);
      onToast(`Executed ${res.totalCount} tests — ${res.passedCount} passed.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to run acceptance tests.', 'error');
    } finally {
      setRunningTests(false);
    }
  };

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = isOps
    ? [
        { id: 'overview', label: 'Catalog Overview', icon: LayoutDashboard },
        { id: 'catalog', label: 'Movies & Series', icon: Film },
        { id: 'rights', label: 'Rights & Schedule', icon: CalendarClock },
        { id: 'rails', label: 'Homepage Rails', icon: ListOrdered },
      ]
    : [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'catalog', label: 'Catalog', icon: Film },
        { id: 'rights', label: 'Rights & Schedule', icon: CalendarClock },
        { id: 'rails', label: 'Content Rails', icon: ListOrdered },
        { id: 'plans', label: 'Plans & Pricing', icon: CreditCard },
        { id: 'users', label: 'Users & Roles', icon: Users },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        { id: 'monitoring', label: 'Monitoring', icon: Activity },
        { id: 'audit', label: 'Audit Logs', icon: ScrollText },
        { id: 'tests', label: 'Acceptance Tests', icon: ClipboardCheck },
      ];

  return (
    <div className="min-h-screen bg-[#0B0B0D] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-60 shrink-0 bg-[#111115] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col justify-between">
        <div>
          <div className="px-5 py-5 border-b border-white/[0.08]">
            <StreamOneLogo size="sm" />
            <p className="text-[11px] text-[#71717E] mt-1">
              {isOps ? 'Content Operations' : 'Administrator Console'}
            </p>
          </div>
          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'bg-[#E13C40]/15 text-[#F5F5F7]'
                      : 'text-[#A4A4B2] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onExit}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm text-[#A4A4B2] hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Back to Viewer App</span>
          </button>
        </div>
      </aside>

      {/* Main viewport */}
      <main className="flex-1 min-w-0 p-5 md:p-8 lg:p-10 space-y-8 overflow-y-auto">
        {!isOps && tab === 'analytics' ? (
          <AnalyticsView />
        ) : !isOps && tab === 'monitoring' ? (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">System Monitoring</h1>
              <p className="text-sm text-[#A4A4B2] mt-0.5">
                {monitoring?.sampleNote || 'Live runtime counters since server startup.'}
              </p>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'Active Stream Sessions', value: monitoring?.activeSessions ?? 0 },
                { label: 'Playback Start Failures', value: monitoring?.playbackStartFailures ?? 0 },
                { label: 'Authentication Failures', value: monitoring?.authFailures ?? 0 },
                { label: 'Concurrent Limit Hits', value: monitoring?.concurrentLimitHits ?? 0 },
                { label: 'Avg API Response (ms)', value: `${monitoring?.avgResponseMs ?? 0} ms` },
                { label: 'API Requests Tracked', value: monitoring?.requestsTracked ?? 0 },
              ].map((m) => (
                <div key={m.label} className="rounded-lg border border-white/[0.08] bg-[#141418] p-5">
                  <p className="text-xs text-[#71717E]">{m.label}</p>
                  <p className="font-display text-2xl font-semibold text-[#F5F5F7] mt-1 tabular-nums">{m.value}</p>
                </div>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={() => loadAll()}>Refresh Counters</Button>
          </div>
        ) : !isOps && tab === 'audit' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Audit Logs</h1>
                <p className="text-sm text-[#A4A4B2] mt-0.5">Trace logins, subscription updates, payment results, rights changes, privacy requests, and playback blocks.</p>
              </div>
              <div className="flex items-center gap-2">
                <Select
                  value={auditFilter}
                  onChange={(e) => {
                    setAuditFilter(e.target.value);
                    refreshAuditLogs(e.target.value, auditQuery);
                  }}
                >
                  <option value="ALL">All Types</option>
                  <option value="ACCOUNT">Account / Auth</option>
                  <option value="SUBSCRIPTION">Subscription</option>
                  <option value="TITLE">Title</option>
                  <option value="RIGHTS">Rights</option>
                  <option value="CAMPAIGN">Campaign</option>
                  <option value="PROFILE">Profile</option>
                  <option value="PRIVACY">Privacy</option>
                  <option value="PLAYBACK">Playback</option>
                </Select>
                <Input
                  placeholder="Search logs..."
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && refreshAuditLogs(auditFilter, auditQuery)}
                  className="w-44"
                />
                <Button size="sm" variant="outline" onClick={() => refreshAuditLogs(auditFilter, auditQuery)}>Filter</Button>
              </div>
            </div>
            <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#141418] text-[#71717E] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Time</th>
                    <th className="py-3 px-4 font-medium">Actor</th>
                    <th className="py-3 px-4 font-medium">Action</th>
                    <th className="py-3 px-4 font-medium">Type</th>
                    <th className="py-3 px-4 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4 font-mono text-[#71717E] whitespace-nowrap">{formatDateShort(log.createdAt)}</td>
                      <td className="py-2.5 px-4 text-[#D1D1DA] whitespace-nowrap">{log.actorEmail} <span className="text-[#71717E]">({log.actorRole})</span></td>
                      <td className="py-2.5 px-4 font-mono text-[#D4A95A] whitespace-nowrap">{log.action}</td>
                      <td className="py-2.5 px-4 font-mono text-[#A4A4B2]">{log.targetType}</td>
                      <td className="py-2.5 px-4 text-[#A4A4B2]">{log.notes || log.reasonCode || log.targetId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : !isOps && tab === 'tests' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Acceptance Test Report (AC-01 – AC-08)</h1>
                <p className="text-sm text-[#A4A4B2] mt-0.5">Runs real server-side checks against the Smart Entitlement Engine, search, rights window, trial rules, and role provisioning.</p>
              </div>
              <Button onClick={handleRunAcceptanceTests} disabled={runningTests}>
                <ClipboardCheck className="w-4 h-4" />
                {runningTests ? 'Running...' : 'Run Official Tests'}
              </Button>
            </div>
            {acResults ? (
              <>
                <div className="flex items-center gap-4 text-sm">
                  <span className="font-mono text-[#6FCF97]">{acResults.passedCount} / {acResults.totalCount} Passed</span>
                  <span className="text-xs text-[#71717E]">Executed at {new Date(acResults.executedAt).toLocaleString()}</span>
                </div>
                <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Test ID</th>
                        <th className="py-3 px-4 font-medium">Test Name</th>
                        <th className="py-3 px-4 font-medium">Expected Result</th>
                        <th className="py-3 px-4 font-medium">Actual Result</th>
                        <th className="py-3 px-4 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                      {acResults.results.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 px-4 font-mono text-xs text-[#D4A95A] whitespace-nowrap">{r.id}</td>
                          <td className="py-3 px-4 font-medium text-[#F5F5F7]">{r.name}</td>
                          <td className="py-3 px-4 text-xs text-[#A4A4B2] max-w-xs">{r.expected}</td>
                          <td className="py-3 px-4 text-xs font-mono text-[#D1D1DA] max-w-xs">{r.actual}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 text-xs font-mono font-medium ${r.passed ? 'text-[#6FCF97]' : 'text-[#F59A9D]'}`}>
                              {r.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                              {r.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-8 text-center text-sm text-[#A4A4B2]">
                Click <strong>Run Official Tests</strong> above to execute AC-01 through AC-08 live against the backend engine.
              </div>
            )}
          </div>
        ) : !isOps && tab === 'plans' ? (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Plans & Pricing</h1>
              <p className="text-sm text-[#A4A4B2] mt-0.5">
                Configure monthly INR pricing, video quality, and concurrent stream limits live across the entire platform.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-5">
              {plans.map((plan) => {
                const draft = planDrafts[plan.id] || {
                  monthlyPriceInr: plan.monthlyPriceInr,
                  quality: plan.quality,
                  maxStreams: plan.maxStreams,
                };
                return (
                  <div key={plan.id} className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
                    <div className="border-b border-white/[0.06] pb-3">
                      <h2 className="font-display text-lg font-semibold text-[#F5F5F7]">{plan.name}</h2>
                      <p className="text-xs text-[#71717E]">{plan.tagline}</p>
                    </div>
                    <div>
                      <Label>Monthly Price (₹ INR)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={draft.monthlyPriceInr}
                        onChange={(e) =>
                          setPlanDrafts((prev) => ({
                            ...prev,
                            [plan.id]: { ...draft, monthlyPriceInr: Math.max(0, Number(e.target.value) || 0) },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <Label>Video Quality</Label>
                      <Input
                        value={draft.quality}
                        onChange={(e) =>
                          setPlanDrafts((prev) => ({
                            ...prev,
                            [plan.id]: { ...draft, quality: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <Label>Concurrent Streams</Label>
                      <Input
                        type="number"
                        min={1}
                        max={10}
                        value={draft.maxStreams}
                        onChange={(e) =>
                          setPlanDrafts((prev) => ({
                            ...prev,
                            [plan.id]: { ...draft, maxStreams: Math.max(1, Number(e.target.value) || 1) },
                          }))
                        }
                      />
                    </div>
                    <Button className="w-full" onClick={() => handleSavePlan(plan.id)}>
                      Save {plan.name} Plan
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : !isOps && tab === 'users' ? (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Users, Accounts &amp; Roles</h1>
              <p className="text-sm text-[#A4A4B2] mt-0.5">
                Manage RBAC role assignments, account status, plan tiers, and live stream utilization.
              </p>
            </div>
            <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4 font-medium">User</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Account Status</th>
                    <th className="py-3 px-4 font-medium">Plan</th>
                    <th className="py-3 px-4 font-medium">Streams</th>
                    <th className="py-3 px-4 font-medium text-right">Period End</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#F5F5F7]">{u.fullName}</p>
                        <p className="text-xs text-[#71717E]">{u.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value as Role)}
                          className="bg-[#0B0B0D] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono text-[#D1D1DA]"
                        >
                          <option value="VIEWER">VIEWER</option>
                          <option value="CONTENT_OPS">CONTENT_OPS</option>
                          <option value="MARKETING">MARKETING</option>
                          <option value="SUPPORT">SUPPORT</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Account status for ${u.email}`}
                          value={u.status || 'ACTIVE'}
                          onChange={(e) => handleStatusChange(u.id, e.target.value as 'ACTIVE' | 'SUSPENDED')}
                          className={`bg-[#0B0B0D] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono ${
                            (u.status || 'ACTIVE') === 'ACTIVE' ? 'text-[#6FCF97]' : 'text-[#F59A9D]'
                          }`}
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="SUSPENDED">SUSPENDED</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#D4A95A]">{u.subscription.planId}</td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#A4A4B2]">{u.activeStreams}</td>
                      <td className="py-3 px-4 text-xs text-[#71717E] text-right tabular-nums">
                        {formatDateShort(u.subscription.currentPeriodEnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'overview' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">CMS Overview</h1>
                <p className="text-sm text-[#A4A4B2] mt-0.5">
                  Catalog health, rights schedules, and recent operations activity.
                </p>
              </div>
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Add Title
              </Button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: 'Total Titles', value: stats.totalTitles },
                { label: 'Published', value: stats.published },
                { label: 'Scheduled', value: stats.scheduled },
                { label: 'Unpublished', value: stats.unpublished },
                { label: 'Expired Rights', value: stats.expired },
                { label: 'Paid Accounts', value: stats.activeSubscribers },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-lg border border-white/[0.08] bg-[#141418] p-4">
                  <p className="text-xs text-[#71717E]">{kpi.label}</p>
                  <p className="font-display text-2xl font-semibold text-[#F5F5F7] mt-1 tabular-nums">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-base font-semibold text-[#F5F5F7]">Recent Content Activity</h2>
              <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Action</th>
                      <th className="py-3 px-4 font-medium">Details</th>
                      <th className="py-3 px-4 font-medium">Actor</th>
                      <th className="py-3 px-4 font-medium text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                    {activity.map((log) => (
                      <tr key={log.id}>
                        <td className="py-3 px-4 text-xs font-mono text-[#D4A95A] whitespace-nowrap">{log.action}</td>
                        <td className="py-3 px-4 text-sm text-[#F5F5F7]">{log.notes}</td>
                        <td className="py-3 px-4 text-xs text-[#A4A4B2] whitespace-nowrap">{log.actorEmail}</td>
                        <td className="py-3 px-4 text-xs text-[#71717E] text-right tabular-nums whitespace-nowrap">
                          {formatDateShort(log.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : tab === 'catalog' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Catalog Management</h1>
                <p className="text-sm text-[#A4A4B2] mt-0.5">Add, edit, publish, or remove movies and web series.</p>
              </div>
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Add Title
              </Button>
            </div>

            {loading ? (
              <div className="h-64 rounded-lg bg-white/[0.03]" />
            ) : (
              <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Title</th>
                      <th className="py-3 px-4 font-medium">Type</th>
                      <th className="py-3 px-4 font-medium">Language</th>
                      <th className="py-3 px-4 font-medium">Tier</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                    {titles.map((t) => (
                      <tr key={t.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#F5F5F7]">{t.title}</p>
                          <p className="text-xs text-[#71717E]">{t.releaseYear} · {t.ageRating}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#A4A4B2]">{t.type}</td>
                        <td className="py-3 px-4 text-xs text-[#A4A4B2]">{t.language}</td>
                        <td className="py-3 px-4 text-xs font-medium text-[#D4A95A]">{t.requiredTier}</td>
                        <td className="py-3 px-4 text-xs text-[#D1D1DA]">{t.availabilityState}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          {t.type === 'SERIES' && (
                            <Button variant="ghost" size="sm" onClick={() => setEpTitle(t)}>
                              + Episode
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => openEdit(t)}>
                            Edit
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(t)}>
                            <Trash2 className="w-3.5 h-3.5 text-[#E13C40]" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : tab === 'rights' ? (
          <>
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Rights & Availability</h1>
              <p className="text-sm text-[#A4A4B2] mt-0.5">
                Configure territories, licensing windows, and automated publish schedules. Expired titles disappear immediately from viewer search and rails.
              </p>
            </div>

            <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Title</th>
                    <th className="py-3 px-4 font-medium">Availability</th>
                    <th className="py-3 px-4 font-medium">Territories</th>
                    <th className="py-3 px-4 font-medium">Publish At</th>
                    <th className="py-3 px-4 font-medium">Rights End</th>
                    <th className="py-3 px-4 font-medium text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                  {titles.map((t) => (
                    <tr key={t.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-medium text-[#F5F5F7]">{t.title}</td>
                      <td className={`py-3 px-4 text-xs font-medium ${
                        t.availabilityState === 'AVAILABLE'
                          ? 'text-[#6FCF97]'
                          : t.availabilityState === 'EXPIRED'
                          ? 'text-[#F59A9D]'
                          : 'text-[#D4A95A]'
                      }`}>
                        {t.availabilityState}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[#A4A4B2]">{t.rights.territories.join(', ')}</td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#A4A4B2]">
                        {formatDateShort(t.rights.publishAt)}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#A4A4B2]">
                        {formatDateShort(t.rights.endDate)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        {t.availabilityState === 'SCHEDULED' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              quickPublishToggle(
                                t,
                                'PUBLISHED',
                                new Date(Date.now() - 60_000).toISOString(),
                                t.rights.endDate
                              )
                            }
                          >
                            Publish Now
                          </Button>
                        )}
                        {t.availabilityState === 'AVAILABLE' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              quickPublishToggle(
                                t,
                                'UNPUBLISHED'
                              )
                            }
                          >
                            Unpublish
                          </Button>
                        )}
                        {t.availabilityState === 'UNPUBLISHED' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              quickPublishToggle(
                                t,
                                'PUBLISHED',
                                new Date(Date.now() - 60_000).toISOString(),
                                new Date(Date.now() + 180 * 86400_000).toISOString()
                              )
                            }
                          >
                            Publish
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => openRights(t)}>
                          Configure
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Content Rails</h1>
                <p className="text-sm text-[#A4A4B2] mt-0.5">
                  Reorder titles inside homepage shelves. Changes reflect immediately in the Viewer app.
                </p>
              </div>
              <form onSubmit={handleCreateRail} className="flex items-center gap-2">
                <Input
                  placeholder="New rail name"
                  value={newRailName}
                  onChange={(e) => setNewRailName(e.target.value)}
                  className="w-48"
                />
                <Button type="submit" size="sm">
                  <Plus className="w-4 h-4" />
                  Add Rail
                </Button>
              </form>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              {rails.map((rail) => {
                const addable = titles.filter((t) => !rail.titleIds.includes(t.id));
                return (
                  <div key={rail.id} className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
                      <div className="min-w-0">
                        <h3 className="font-display font-semibold text-[#F5F5F7] truncate">{rail.name}</h3>
                        <p className="text-xs text-[#71717E]">
                          {rail.titleIds.length} titles · {rail.isVisible ? 'Visible' : 'Hidden'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleRailVisibility(rail)}
                          aria-label={rail.isVisible ? 'Hide rail' : 'Show rail'}
                          className="p-1.5 text-[#A4A4B2] hover:text-white cursor-pointer"
                        >
                          {rail.isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteRailTarget(rail)}
                          aria-label={`Delete ${rail.name}`}
                          className="p-1.5 text-[#A4A4B2] hover:text-[#E13C40] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="divide-y divide-white/[0.06]">
                      {rail.titleIds.map((id, idx) => {
                        const t = titles.find((item) => item.id === id);
                        if (!t) return null;
                        return (
                          <div key={id} className="flex items-center justify-between py-2 text-sm">
                            <span className="text-[#D1D1DA] truncate">
                              <span className="font-mono text-xs text-[#71717E] mr-2 tabular-nums">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              {t.title}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label="Move up"
                                onClick={() => moveRailItem(rail, idx, -1)}
                                className="p-1 text-[#A4A4B2] hover:text-white cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Move down"
                                onClick={() => moveRailItem(rail, idx, 1)}
                                className="p-1 text-[#A4A4B2] hover:text-white cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${t.title}`}
                                onClick={() => removeRailItem(rail, t.id)}
                                className="p-1 text-[#71717E] hover:text-[#E13C40] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {addable.length > 0 && (
                      <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06]">
                        <Select
                          value={addTitleToRail[rail.id] || ''}
                          onChange={(e) => setAddTitleToRail((prev) => ({ ...prev, [rail.id]: e.target.value }))}
                          aria-label={`Select title to add to ${rail.name}`}
                        >
                          <option value="">Add title to rail...</option>
                          {addable.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.title} ({t.language})
                            </option>
                          ))}
                        </Select>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!addTitleToRail[rail.id]}
                          onClick={() => handleAddTitleToRail(rail)}
                        >
                          Add
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      {/* Add/Edit Title Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingTitle ? 'Edit title' : 'Add new title'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveTitle} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Title</Label>
              <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as TitleType })}>
                <option value="MOVIE">Movie</option>
                <option value="SERIES">Web Series</option>
              </Select>
            </div>
            <div>
              <Label>Language</Label>
              <Select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value as Language })}>
                <option value="English">English</option>
                <option value="Tamil">Tamil</option>
                <option value="Telugu">Telugu</option>
                <option value="Hindi">Hindi</option>
              </Select>
            </div>
            <div>
              <Label>Subscription Tier</Label>
              <Select value={form.requiredTier} onChange={(e) => setForm({ ...form, requiredTier: e.target.value as PlanTier })}>
                <option value="FREE">Free</option>
                <option value="BASIC">Basic</option>
                <option value="PREMIUM">Premium</option>
              </Select>
            </div>
            <div>
              <Label>Age Rating</Label>
              <Select value={form.ageRating} onChange={(e) => setForm({ ...form, ageRating: e.target.value as AgeRating })}>
                <option value="U">U (Kids safe)</option>
                <option value="U/A 7+">U/A 7+ (Kids safe)</option>
                <option value="U/A 13+">U/A 13+</option>
                <option value="U/A 16+">U/A 16+</option>
                <option value="A 18+">A 18+ (PIN required)</option>
              </Select>
            </div>
            <div>
              <Label>Duration (minutes)</Label>
              <Input
                type="number"
                min={1}
                max={600}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Release Year</Label>
              <Input
                type="number"
                min={1900}
                max={2035}
                value={form.releaseYear}
                onChange={(e) => setForm({ ...form, releaseYear: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Director</Label>
              <Input
                value={form.director}
                onChange={(e) => setForm({ ...form, director: e.target.value })}
                placeholder="Director name"
              />
            </div>
            <div>
              <Label>Publication Status</Label>
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as PublicationStatus })}>
                <option value="PUBLISHED">Published</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="UNPUBLISHED">Unpublished</option>
                <option value="DRAFT">Draft</option>
              </Select>
            </div>
            <div>
              <Label>Genres (comma separated)</Label>
              <Input value={form.genres} onChange={(e) => setForm({ ...form, genres: e.target.value })} />
            </div>
            <div>
              <Label>Cast (comma separated)</Label>
              <Input value={form.cast} onChange={(e) => setForm({ ...form, cast: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Synopsis</Label>
            <Textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Poster Image URL or Upload</Label>
              <Input
                placeholder="https://... or upload below"
                value={form.posterUrl}
                onChange={(e) => setForm({ ...form, posterUrl: e.target.value })}
              />
              <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#D4A95A] hover:text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingPoster ? 'Uploading...' : 'Upload JPEG/PNG/WebP (max 2MB)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => handlePosterFileUpload(e.target.files?.[0])}
                />
              </label>
            </div>
            <div>
              <Label>Backdrop Image URL (optional)</Label>
              <Input
                placeholder="Defaults to poster image"
                value={form.backdropUrl}
                onChange={(e) => setForm({ ...form, backdropUrl: e.target.value })}
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Trailer URL (optional)</Label>
              <Input
                placeholder="https://..."
                value={form.trailerUrl}
                onChange={(e) => setForm({ ...form, trailerUrl: e.target.value })}
              />
            </div>
            <div>
              <Label>Video Stream URL (optional)</Label>
              <Input
                placeholder="https://...mp4"
                value={form.videoUrl}
                onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
              />
            </div>
            <div>
              <Label>Mood Tags (comma separated)</Label>
              <Input
                placeholder="Happy, Romantic, Thriller"
                value={form.moodTags}
                onChange={(e) => setForm({ ...form, moodTags: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Intro Start (sec)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.introStartSeconds}
                  onChange={(e) => setForm({ ...form, introStartSeconds: e.target.value })}
                  placeholder="e.g. 5"
                />
              </div>
              <div>
                <Label>Intro End (sec)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.introEndSeconds}
                  onChange={(e) => setForm({ ...form, introEndSeconds: e.target.value })}
                  placeholder="e.g. 45"
                />
              </div>
            </div>
          </div>
          <div>
            <Label>Episode / Title Recap Summary (optional)</Label>
            <Textarea
              rows={2}
              value={form.recapSummary}
              onChange={(e) => setForm({ ...form, recapSummary: e.target.value })}
              placeholder="Shown in the video player only when configured..."
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Alternate Dynamic Poster URL (optional)</Label>
              <Input
                placeholder="/src/assets/images/... or https://..."
                value={form.altPosterUrl}
                onChange={(e) => setForm({ ...form, altPosterUrl: e.target.value })}
              />
            </div>
            <div>
              <Label>Alternate Poster Language</Label>
              <Select
                value={form.altPosterLanguage}
                onChange={(e) => setForm({ ...form, altPosterLanguage: e.target.value as Language })}
              >
                <option value="Tamil">Tamil</option>
                <option value="Telugu">Telugu</option>
                <option value="Hindi">Hindi</option>
                <option value="English">English</option>
              </Select>
            </div>
          </div>
          {form.posterUrl && (
            <div className="flex items-center gap-3 text-xs text-[#A4A4B2]">
              <img
                src={form.posterUrl}
                alt="Poster preview"
                className="w-12 h-16 object-cover rounded border border-white/10"
              />
              <span className="truncate">{form.posterUrl}</span>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.08]">
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button type="submit">{editingTitle ? 'Save Changes' : 'Create Title'}</Button>
          </div>
        </form>
      </Modal>

      {/* Rights Configuration Modal */}
      <Modal
        open={Boolean(rightsTitle)}
        onClose={() => setRightsTitle(null)}
        title={`Rights & Schedule: ${rightsTitle?.title || ''}`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveRights} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Publication status</Label>
              <Select
                value={rightsDraft.status}
                onChange={(e) => setRightsDraft({ ...rightsDraft, status: e.target.value as PublicationStatus })}
              >
                <option value="PUBLISHED">Published</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="UNPUBLISHED">Unpublished</option>
                <option value="DRAFT">Draft</option>
              </Select>
            </div>
            <div>
              <Label>Subscription tier</Label>
              <Select
                value={rightsDraft.requiredTier}
                onChange={(e) => setRightsDraft({ ...rightsDraft, requiredTier: e.target.value as PlanTier })}
              >
                <option value="FREE">Free</option>
                <option value="BASIC">Basic</option>
                <option value="PREMIUM">Premium</option>
              </Select>
            </div>
          </div>

          <div>
            <Label>Available territories</Label>
            <div className="flex flex-wrap gap-2">
              {ALL_TERRITORIES.map((code) => {
                const active = rightsDraft.territories.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() =>
                      setRightsDraft((d) => ({
                        ...d,
                        territories: active
                          ? d.territories.filter((t) => t !== code)
                          : [...d.territories, code],
                      }))
                    }
                    className={`px-3 py-1.5 rounded text-xs font-mono border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E13C40]/20 border-[#E13C40] text-white'
                        : 'bg-[#111115] border-white/[0.12] text-[#A4A4B2]'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Publish date/time</Label>
              <Input
                type="datetime-local"
                value={rightsDraft.publishAt}
                onChange={(e) => setRightsDraft({ ...rightsDraft, publishAt: e.target.value })}
              />
            </div>
            <div>
              <Label>Rights end date</Label>
              <Input
                type="date"
                value={rightsDraft.endDate}
                onChange={(e) => setRightsDraft({ ...rightsDraft, endDate: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.08]">
            <Button variant="ghost" onClick={() => setRightsTitle(null)}>Cancel</Button>
            <Button type="submit">Save Rights</Button>
          </div>
        </form>
      </Modal>

      {/* Add Episode Modal */}
      <Modal
        open={Boolean(epTitle)}
        onClose={() => setEpTitle(null)}
        title={`Add episode to ${epTitle?.title || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddEpisode} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Season number</Label>
              <Input
                type="number"
                min={1}
                value={epForm.seasonNumber}
                onChange={(e) => setEpForm({ ...epForm, seasonNumber: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Duration (min)</Label>
              <Input
                type="number"
                min={1}
                value={epForm.durationMinutes}
                onChange={(e) => setEpForm({ ...epForm, durationMinutes: Number(e.target.value) })}
              />
            </div>
          </div>
          <div>
            <Label>Episode title</Label>
            <Input
              required
              value={epForm.title}
              onChange={(e) => setEpForm({ ...epForm, title: e.target.value })}
            />
          </div>
          <div>
            <Label>Synopsis</Label>
            <Textarea
              rows={2}
              value={epForm.synopsis}
              onChange={(e) => setEpForm({ ...epForm, synopsis: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Intro Start (sec)</Label>
              <Input
                type="number"
                min={0}
                value={epForm.introStartSeconds}
                onChange={(e) => setEpForm({ ...epForm, introStartSeconds: e.target.value })}
              />
            </div>
            <div>
              <Label>Intro End (sec)</Label>
              <Input
                type="number"
                min={0}
                value={epForm.introEndSeconds}
                onChange={(e) => setEpForm({ ...epForm, introEndSeconds: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label>Episode Recap (optional)</Label>
            <Textarea
              rows={2}
              value={epForm.recapSummary}
              onChange={(e) => setEpForm({ ...epForm, recapSummary: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEpTitle(null)}>Cancel</Button>
            <Button type="submit">Add Episode</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title || ''}"?`}
        message="This permanently removes the title from the catalog and all homepage rails."
        confirmLabel="Delete Title"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteRailTarget)}
        title={`Delete rail "${deleteRailTarget?.name || ''}"?`}
        message="This removes the rail from the Viewer homepage. Titles inside the catalog are not deleted."
        confirmLabel="Delete Rail"
        danger
        onConfirm={handleConfirmDeleteRail}
        onCancel={() => setDeleteRailTarget(null)}
      />
    </div>
  );
}
