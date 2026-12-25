import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import type { Campaign, CampaignStatus, CampaignType } from '../../../shared/types';
import { api } from '../../services/api';
import { formatDateShort } from '../../lib/utils';
import { StreamOneLogo } from '../brand/StreamOneLogo';
import { Button, ConfirmDialog, Input, Label, Modal, Select, Textarea } from '../ui/primitives';

type MarketingTab = 'overview' | 'campaigns' | 'featured' | 'performance';

interface SimpleTitle {
  id: string;
  title: string;
  type: string;
  language: string;
  isFeatured: boolean;
  posterUrl?: string;
}

export function MarketingDashboardView({
  onExit,
  onToast,
}: {
  onExit: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<MarketingTab>('overview');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [titles, setTitles] = useState<SimpleTitle[]>([]);
  const [featuredIds, setFeaturedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    bannerUrl: '',
    offerCode: '',
    campaignType: 'BANNER' as CampaignType,
    status: 'DRAFT' as CampaignStatus,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    featuredTitleIds: [] as string[],
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await api.marketingList();
      setCampaigns(res.campaigns);
      setTitles(res.titles);
      setFeaturedIds(new Set(res.titles.filter((t) => t.isFeatured).map((t) => t.id)));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load marketing dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      description: '',
      bannerUrl: '',
      offerCode: '',
      campaignType: 'BANNER',
      status: 'DRAFT',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
      featuredTitleIds: [],
    });
    setEditorOpen(true);
  };

  const openEdit = (cmp: Campaign) => {
    setEditing(cmp);
    setForm({
      title: cmp.title,
      description: cmp.description,
      bannerUrl: cmp.bannerUrl || '',
      offerCode: cmp.offerCode || '',
      campaignType: cmp.campaignType,
      status: cmp.status,
      startDate: cmp.startDate.slice(0, 10),
      endDate: cmp.endDate.slice(0, 10),
      featuredTitleIds: cmp.featuredTitleIds || [],
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      onToast('Campaign title is required.', 'error');
      return;
    }
    try {
      const payload = {
        ...form,
        bannerUrl: form.bannerUrl.trim() || undefined,
        offerCode: form.offerCode.trim() || undefined,
        startDate: new Date(`${form.startDate}T00:00:00Z`).toISOString(),
        endDate: new Date(`${form.endDate}T23:59:00Z`).toISOString(),
      };
      if (editing) {
        await api.marketingUpdateCampaign(editing.id, payload);
        onToast(`Updated campaign "${form.title}".`);
      } else {
        await api.marketingCreateCampaign(payload);
        onToast(`Created campaign "${form.title}".`);
      }
      setEditorOpen(false);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save campaign.', 'error');
    }
  };

  const handleStatusChange = async (cmp: Campaign, status: CampaignStatus) => {
    try {
      await api.marketingUpdateCampaign(cmp.id, { status });
      onToast(`"${cmp.title}" marked as ${status}.`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.marketingDeleteCampaign(deleteTarget.id);
      onToast(`Deleted campaign "${deleteTarget.title}".`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete campaign.', 'error');
    }
  };

  const handleSaveFeatured = async () => {
    try {
      await api.marketingUpdateFeatured([...featuredIds]);
      onToast(`Updated ${featuredIds.size} featured homepage spotlight title(s).`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save featured titles.', 'error');
    }
  };

  const toggleFeatured = (id: string) => {
    setFeaturedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeCount = campaigns.filter((c) => c.status === 'ACTIVE').length;
  const scheduledCount = campaigns.filter((c) => c.status === 'SCHEDULED').length;
  const draftCount = campaigns.filter((c) => c.status === 'DRAFT').length;
  const expiredCount = campaigns.filter((c) => c.status === 'EXPIRED').length;
  const totalImpressions = campaigns.reduce((s, c) => s + c.impressions, 0);
  const totalClicks = campaigns.reduce((s, c) => s + c.clicks, 0);
  const totalConversions = campaigns.reduce((s, c) => s + c.conversions, 0);

  const navItems: { id: MarketingTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
    { id: 'featured', label: 'Featured Spotlight', icon: Star },
    { id: 'performance', label: 'Performance', icon: BarChart3 },
  ];

  const statusTone = (status: CampaignStatus) =>
    status === 'ACTIVE'
      ? 'text-[#6FCF97]'
      : status === 'SCHEDULED'
      ? 'text-[#D4A95A]'
      : status === 'EXPIRED'
      ? 'text-[#F59A9D]'
      : 'text-[#A4A4B2]';

  return (
    <div className="min-h-screen bg-[#0B0B0D] flex flex-col lg:flex-row">
      <aside className="w-full lg:w-60 shrink-0 bg-[#111115] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col justify-between">
        <div>
          <div className="px-5 py-5 border-b border-white/[0.08]">
            <StreamOneLogo size="sm" />
            <p className="text-[11px] text-[#71717E] mt-1">Marketing &amp; Promotions</p>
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
                    tab === item.id ? 'bg-[#E13C40]/15 text-[#F5F5F7]' : 'text-[#A4A4B2] hover:text-white hover:bg-white/[0.04]'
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
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm text-[#A4A4B2] hover:text-white hover:bg-white/[0.04] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Back to Viewer App</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-5 md:p-8 lg:p-10 space-y-8 overflow-y-auto">
        {loading ? (
          <div className="h-64 rounded-lg bg-white/[0.03]" />
        ) : tab === 'overview' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Marketing Overview</h1>
                <p className="text-sm text-[#A4A4B2] mt-0.5">
                  Manage promotional banners, free-trial offers, and featured homepage titles. Admin user/billing controls are restricted.
                </p>
              </div>
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" />
                New Campaign
              </Button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Active Campaigns', value: activeCount },
                { label: 'Scheduled', value: scheduledCount },
                { label: 'Drafts', value: draftCount },
                { label: 'Expired', value: expiredCount },
                { label: 'Featured Spotlight Titles', value: featuredIds.size },
                { label: 'Impressions (Sample)', value: totalImpressions.toLocaleString() },
                { label: 'Clicks (Sample)', value: totalClicks.toLocaleString() },
                { label: 'Conversions (Sample)', value: totalConversions.toLocaleString() },
              ].map((stat) => (
                <div key={stat.label} className="rounded-lg border border-white/[0.08] bg-[#141418] p-4">
                  <p className="text-xs text-[#71717E]">{stat.label}</p>
                  <p className="font-display text-2xl font-semibold text-[#F5F5F7] mt-1 tabular-nums">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Active Homepage Promotions</h2>
              <div className="grid md:grid-cols-2 gap-4">
                {campaigns.filter((c) => c.status === 'ACTIVE').map((cmp) => (
                  <div key={cmp.id} className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-mono text-[#D4A95A]">{cmp.campaignType}</p>
                      <span className="text-xs font-mono text-[#6FCF97]">ACTIVE</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#F5F5F7]">{cmp.title}</h3>
                    <p className="text-xs text-[#A4A4B2]">{cmp.description}</p>
                    <p className="text-[11px] font-mono text-[#71717E] pt-1">
                      Offer: {cmp.offerCode || '—'} · Ends {formatDateShort(cmp.endDate)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : tab === 'campaigns' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Campaign Management</h1>
                <p className="text-sm text-[#A4A4B2] mt-0.5">Schedule banners, free-trial drives, and promotional codes. Scheduled campaigns auto-activate on start date.</p>
              </div>
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Create Campaign
              </Button>
            </div>

            <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Campaign</th>
                    <th className="py-3 px-4 font-medium">Type</th>
                    <th className="py-3 px-4 font-medium">Offer Code</th>
                    <th className="py-3 px-4 font-medium">Window</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                  {campaigns.map((cmp) => (
                    <tr key={cmp.id}>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#F5F5F7]">{cmp.title}</p>
                        <p className="text-xs text-[#71717E] line-clamp-1">{cmp.description}</p>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[#A4A4B2]">{cmp.campaignType}</td>
                      <td className="py-3 px-4 text-xs font-mono text-[#D4A95A]">{cmp.offerCode || '—'}</td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#A4A4B2]">
                        {formatDateShort(cmp.startDate)} → {formatDateShort(cmp.endDate)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Status for ${cmp.title}`}
                          value={cmp.status}
                          onChange={(e) => handleStatusChange(cmp, e.target.value as CampaignStatus)}
                          className={`bg-[#0B0B0D] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono ${statusTone(cmp.status)}`}
                        >
                          <option value="DRAFT">DRAFT</option>
                          <option value="SCHEDULED">SCHEDULED</option>
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="EXPIRED">EXPIRED</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(cmp)}>Edit</Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cmp)}
                          aria-label={`Delete ${cmp.title}`}
                          className="p-1.5 text-[#A4A4B2] hover:text-[#E13C40] align-middle cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : tab === 'featured' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Featured Homepage Spotlight</h1>
                <p className="text-sm text-[#A4A4B2] mt-0.5">Choose which movies and series appear in the Viewer homepage hero carousel.</p>
              </div>
              <Button onClick={handleSaveFeatured}>Save Spotlight ({featuredIds.size})</Button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {titles.map((t) => {
                const active = featuredIds.has(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleFeatured(t.id)}
                    className={`flex items-center justify-between gap-3 rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                      active ? 'border-[#D4A95A] bg-[#D4A95A]/10' : 'border-white/[0.08] bg-[#141418] hover:border-white/25'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-[#F5F5F7] truncate">{t.title}</p>
                      <p className="text-xs text-[#71717E]">{t.type} · {t.language}</p>
                    </div>
                    <Star className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4A95A] fill-[#D4A95A]' : 'text-[#5A5A66]'}`} />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Campaign Performance</h1>
                <p className="text-sm text-[#A4A4B2] mt-0.5">Impressions, clicks, and conversions across promotional campaigns.</p>
              </div>
              <span className="text-xs font-mono text-[#D4A95A]">Sample / demo campaign metrics</span>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={campaigns.map((c) => ({ name: c.title.slice(0, 18), clicks: c.clicks, conversions: c.conversions }))}>
                  <CartesianGrid stroke="#26262E" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke="#71717E" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#71717E" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid #26262E',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#F5F5F7',
                    }}
                  />
                  <Bar dataKey="clicks" fill="#D4A95A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="conversions" fill="#E13C40" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </main>

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit Campaign' : 'Create Promotional Campaign'}
        subtitle="Configure promotional banner text, offer code, and schedule window."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="cmp-title">Campaign Title</Label>
            <Input id="cmp-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required />
          </div>
          <div>
            <Label htmlFor="cmp-desc">Description</Label>
            <Textarea id="cmp-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cmp-type">Type</Label>
              <Select id="cmp-type" value={form.campaignType} onChange={(e) => setForm((f) => ({ ...f, campaignType: e.target.value as CampaignType }))}>
                <option value="BANNER">Banner</option>
                <option value="FREE_TRIAL">Free Trial</option>
                <option value="OFFER">Offer</option>
                <option value="FEATURED">Featured</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="cmp-status">Status</Label>
              <Select id="cmp-status" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as CampaignStatus }))}>
                <option value="DRAFT">Draft</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="ACTIVE">Active</option>
                <option value="EXPIRED">Expired</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cmp-code">Offer Code (optional)</Label>
              <Input id="cmp-code" placeholder="STREAM14" value={form.offerCode} onChange={(e) => setForm((f) => ({ ...f, offerCode: e.target.value }))} />
            </div>
            <div>
              <Label htmlFor="cmp-banner">Banner URL (optional)</Label>
              <Input id="cmp-banner" placeholder="https://..." value={form.bannerUrl} onChange={(e) => setForm((f) => ({ ...f, bannerUrl: e.target.value }))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cmp-start">Start Date</Label>
              <Input id="cmp-start" type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
            </div>
            <div>
              <Label htmlFor="cmp-end">End Date</Label>
              <Input id="cmp-end" type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Create Campaign'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete campaign?"
        message={`Remove "${deleteTarget?.title}" permanently?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
