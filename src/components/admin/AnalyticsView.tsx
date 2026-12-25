import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary } from '../../../shared/types';
import { api } from '../../services/api';

const PIE_COLORS = ['#71717E', '#E13C40', '#D4A95A'];

export function AnalyticsView() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [range, setRange] = useState<'30d' | '90d' | '6m' | '12m'>('6m');

  useEffect(() => {
    api.adminAnalytics(range).then(setData).catch(() => {});
  }, [range]);

  if (!data) {
    return <div className="h-96 rounded-lg bg-white/[0.03]" />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Analytics &amp; Reports</h1>
          <p className="text-sm text-[#A4A4B2] mt-0.5">
            Subscriber growth, revenue, churn, watch minutes, and operational health.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-md border border-white/[0.1] bg-[#141418] p-0.5">
            {(['30d', '90d', '6m', '12m'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                  range === r ? 'bg-[#E13C40] text-white' : 'text-[#A4A4B2] hover:text-white'
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>
          <span className="text-xs font-mono text-[#D4A95A]">Sample / demo metrics</span>
        </div>
      </div>

      {/* 15 KPI summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Registered Users', value: data.kpis.totalRegisteredUsers.toLocaleString() },
          { label: 'Active Subscribers', value: data.kpis.activeSubscribers.toLocaleString() },
          { label: 'Free Subscribers', value: data.kpis.freeSubscribers.toLocaleString() },
          { label: 'Basic Subscribers', value: data.kpis.basicSubscribers.toLocaleString() },
          { label: 'Premium Subscribers', value: data.kpis.premiumSubscribers.toLocaleString() },
          { label: 'Monthly Revenue (Est.)', value: `₹${data.kpis.monthlyRevenueInr.toLocaleString('en-IN')}` },
          { label: 'Upgrades', value: data.kpis.upgrades.toLocaleString() },
          { label: 'Downgrades', value: data.kpis.downgrades.toLocaleString() },
          { label: 'New Subscribers', value: data.kpis.newSubscribers.toLocaleString() },
          { label: 'Cancellations', value: data.kpis.cancellations.toLocaleString() },
          { label: 'Churn Rate', value: `${data.kpis.churnRatePercent.toFixed(1)}%` },
          { label: 'Total Watch Minutes', value: data.kpis.totalWatchMinutes.toLocaleString() },
          { label: 'Avg Min / Subscriber', value: data.kpis.avgWatchMinutesPerSubscriber.toLocaleString() },
          { label: 'Live Active Sessions', value: data.kpis.activeSessions.toLocaleString() },
          { label: 'Playback Failures', value: data.kpis.playbackFailures.toLocaleString() },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-lg border border-white/[0.08] bg-[#141418] p-4">
            <p className="text-[11px] text-[#71717E]">{kpi.label}</p>
            <p className="font-display text-xl font-semibold text-[#F5F5F7] mt-1 tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Subscriber growth + Plan distribution */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Active Subscribers Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthlyTrend}>
                <defs>
                  <linearGradient id="streamRed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E13C40" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#E13C40" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#26262E" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke="#71717E" fontSize={12} tickLine={false} axisLine={false} />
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
                <Area type="monotone" dataKey="active" stroke="#E13C40" strokeWidth={2} fill="url(#streamRed)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Subscription Plan Distribution</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.planDistribution}
                  dataKey="subscribers"
                  nameKey="plan"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {data.planDistribution.map((entry, index) => (
                    <Cell key={entry.plan} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid #26262E',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#F5F5F7',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-xs">
            {data.planDistribution.map((p, idx) => (
              <div key={p.plan} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#D1D1DA]">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PIE_COLORS[idx] }} />
                  {p.plan}
                </span>
                <span className="font-mono tabular-nums text-[#A4A4B2]">{p.subscribers.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Genres + Most watched */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Popular Genres (Watch Minutes)</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.topGenres}>
                <CartesianGrid stroke="#26262E" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="genre" stroke="#71717E" fontSize={12} tickLine={false} axisLine={false} />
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
                <Bar dataKey="watchMinutes" fill="#D4A95A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Most-Watched Titles</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-[#71717E] border-b border-white/[0.08]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Title</th>
                  <th className="py-2 px-3 font-medium">Lang</th>
                  <th className="py-2 px-3 font-medium text-right">Minutes</th>
                  <th className="py-2 pl-3 font-medium text-right">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.mostWatched.map((row) => (
                  <tr key={row.titleId}>
                    <td className="py-2.5 pr-3 font-medium text-[#F5F5F7]">{row.title}</td>
                    <td className="py-2.5 px-3 text-xs text-[#A4A4B2]">{row.language}</td>
                    <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-right text-[#D1D1DA]">
                      {row.minutes.toLocaleString()}
                    </td>
                    <td className="py-2.5 pl-3 text-xs font-mono tabular-nums text-right text-[#D4A95A]">
                      {row.completionRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {/* Popular languages + Most watched series */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Popular Languages (Watch Minutes)</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.popularLanguages}>
                <CartesianGrid stroke="#26262E" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="language" stroke="#71717E" fontSize={12} tickLine={false} axisLine={false} />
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
                <Bar dataKey="watchMinutes" fill="#E13C40" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Most-Watched Series</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-[#71717E] border-b border-white/[0.08]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Series</th>
                  <th className="py-2 px-3 font-medium">Lang</th>
                  <th className="py-2 px-3 font-medium text-right">Minutes</th>
                  <th className="py-2 pl-3 font-medium text-right">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.mostWatchedSeries.map((row) => (
                  <tr key={row.titleId}>
                    <td className="py-2.5 pr-3 font-medium text-[#F5F5F7]">{row.title}</td>
                    <td className="py-2.5 px-3 text-xs text-[#A4A4B2]">{row.language}</td>
                    <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-right text-[#D1D1DA]">
                      {row.minutes.toLocaleString()}
                    </td>
                    <td className="py-2.5 pl-3 text-xs font-mono tabular-nums text-right text-[#D4A95A]">
                      {row.completionRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
