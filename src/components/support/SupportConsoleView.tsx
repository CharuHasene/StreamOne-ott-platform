import { useEffect, useState } from 'react';
import { LogOut, Monitor, Search, ShieldCheck } from 'lucide-react';
import type { AuditLog, SafeAccount } from '../../../shared/types';
import { api, type SupportCustomerDetail } from '../../services/api';
import { formatDateShort, formatTime } from '../../lib/utils';
import { StreamOneLogo } from '../brand/StreamOneLogo';
import { Button, Input, Label, Select, Textarea } from '../ui/primitives';

const REASON_CODES = [
  { code: 'PLAYBACK_OUTAGE', label: 'Playback Outage / CDN Issue' },
  { code: 'BILLING_DISPUTE', label: 'Billing Dispute Credit' },
  { code: 'APP_CRASH', label: 'Client App Crash' },
  { code: 'LOYALTY_RETENTION', label: 'Loyalty Retention Goodwill' },
];

export function SupportConsoleView({
  onExit,
  onToast,
}: {
  onExit: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [query, setQuery] = useState('');
  const [customers, setCustomers] = useState<SafeAccount[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SupportCustomerDetail | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [tab, setTab] = useState<'customers' | 'audit'>('customers');

  // Goodwill extension form
  const [days, setDays] = useState(7);
  const [reasonCode, setReasonCode] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const search = async (q: string) => {
    try {
      const res = await api.supportSearchCustomers(q);
      setCustomers(res.customers);
      if (!selectedId && res.customers.length > 0) {
        setSelectedId(res.customers[0].id);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to search customers.', 'error');
    }
  };

  const loadAudit = async () => {
    try {
      const res = await api.supportAuditLogs();
      setAuditLogs(res.logs);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    search('');
    loadAudit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    api
      .supportCustomerDetail(selectedId)
      .then(setDetail)
      .catch((err) => onToast(err instanceof Error ? err.message : 'Could not load customer.', 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const handleExtend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    if (!reasonCode) {
      onToast('A mandatory reason code is required.', 'error');
      return;
    }
    setBusy(true);
    try {
      await api.supportExtendSubscription(selectedId, { days, reasonCode, notes });
      onToast(`Issued ${days}-day goodwill extension (${reasonCode}). Logged in audit trail.`);
      setNotes('');
      const [updated, logs] = await Promise.all([
        api.supportCustomerDetail(selectedId),
        api.supportAuditLogs(),
      ]);
      setDetail(updated);
      setAuditLogs(logs.logs);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Extension failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0D] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-60 shrink-0 bg-[#111115] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col justify-between">
        <div>
          <div className="px-5 py-5 border-b border-white/[0.08]">
            <StreamOneLogo size="sm" />
            <p className="text-[11px] text-[#71717E] mt-1">Customer Support Console</p>
          </div>
          <nav className="p-3 flex lg:flex-col gap-1">
            <button
              type="button"
              onClick={() => setTab('customers')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                tab === 'customers' ? 'bg-[#E13C40]/15 text-white' : 'text-[#A4A4B2] hover:text-white'
              }`}
            >
              <Search className="w-4 h-4" />
              Customer Lookup
            </button>
            <button
              type="button"
              onClick={() => setTab('audit')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                tab === 'audit' ? 'bg-[#E13C40]/15 text-white' : 'text-[#A4A4B2] hover:text-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Audit Log
            </button>
          </nav>
        </div>

        <div className="p-3 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onExit}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm text-[#A4A4B2] hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Back to Viewer App
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-5 md:p-8 lg:p-10 space-y-6">
        {tab === 'audit' ? (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Support & Operations Audit Log</h1>
              <p className="text-sm text-[#A4A4B2] mt-0.5">Immutable record of goodwill extensions and catalog operations.</p>
            </div>
            <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Action</th>
                    <th className="py-3 px-4 font-medium">Reason</th>
                    <th className="py-3 px-4 font-medium">Target</th>
                    <th className="py-3 px-4 font-medium">Notes</th>
                    <th className="py-3 px-4 font-medium">Actor</th>
                    <th className="py-3 px-4 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4 text-xs font-mono text-[#D4A95A] whitespace-nowrap">{log.action}</td>
                      <td className="py-3 px-4 text-xs font-mono text-[#A4A4B2] whitespace-nowrap">{log.reasonCode || '—'}</td>
                      <td className="py-3 px-4 text-xs font-mono text-[#F5F5F7] whitespace-nowrap">{log.targetId}</td>
                      <td className="py-3 px-4 text-xs text-[#D1D1DA]">{log.notes}</td>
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
        ) : (
          <div className="grid xl:grid-cols-12 gap-6">
            {/* Customer Search List */}
            <div className="xl:col-span-4 space-y-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">Customer Lookup</h1>
                <p className="text-xs text-[#A4A4B2] mt-0.5">Search by account ID, email, or name.</p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  search(query);
                }}
                className="flex gap-2"
              >
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="maya@streamone.example or acc_maya"
                />
                <Button type="submit" size="sm">Find</Button>
              </form>

              <div className="divide-y divide-white/[0.08] border border-white/[0.08] rounded-lg overflow-hidden bg-[#141418]">
                {customers.length === 0 ? (
                  <p className="p-4 text-xs text-[#71717E] text-center">No customer accounts match that search.</p>
                ) : (
                  customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                        selectedId === c.id ? 'bg-[#E13C40]/12' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <p className="text-sm font-medium text-[#F5F5F7]">{c.fullName}</p>
                      <p className="text-xs text-[#A4A4B2] truncate">{c.email}</p>
                      <p className="text-[11px] font-mono text-[#71717E] mt-1">
                        {c.id} · {c.subscription.planId} · {c.subscription.status}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Customer detail panel */}
            <div className="xl:col-span-8 space-y-6">
              {!detail ? (
                <div className="p-12 text-center border border-white/[0.08] rounded-lg bg-[#141418] text-sm text-[#A4A4B2]">
                  Select a customer account to inspect subscription, devices, and read-only watch history.
                </div>
              ) : (
                <>
                  {/* Account + Subscription summary */}
                  <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 grid sm:grid-cols-3 gap-4">
                    <div>
                      <p className="text-xs text-[#71717E]">Customer</p>
                      <p className="text-base font-semibold text-[#F5F5F7] mt-0.5">{detail.customer.fullName}</p>
                      <p className="text-xs text-[#A4A4B2]">{detail.customer.email}</p>
                      <p className="text-[11px] font-mono text-[#71717E] mt-1">{detail.customer.id} · {detail.customer.territory}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#71717E]">Subscription</p>
                      <p className="text-base font-semibold text-[#D4A95A] mt-0.5">{detail.customer.subscription.planId}</p>
                      <p className="text-xs text-[#A4A4B2]">{detail.customer.subscription.status}</p>
                      <p className="text-[11px] font-mono text-[#71717E] mt-1 tabular-nums">
                        Ends {formatDateShort(detail.customer.subscription.currentPeriodEnd)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#71717E]">Goodwill Days Issued</p>
                      <p className="font-display text-2xl font-semibold text-[#F5F5F7] mt-0.5 tabular-nums">
                        {detail.customer.subscription.goodwillDaysTotal}
                      </p>
                      <p className="text-xs text-[#71717E]">{detail.customer.profiles.length} viewer profiles</p>
                    </div>
                  </div>

                  {/* Subscription Issues */}
                  {detail.issues && detail.issues.length > 0 && (
                    <div className="rounded-lg border border-[#D4A95A]/30 bg-[#D4A95A]/10 p-4 space-y-2">
                      <p className="text-xs font-mono uppercase tracking-wider text-[#D4A95A]">Active Subscription Flags</p>
                      <div className="space-y-1 text-xs text-[#F5F5F7]">
                        {detail.issues.map((iss) => (
                          <p key={iss.code}>
                            <span className="font-mono text-[#D4A95A] mr-2">{iss.code}</span>
                            {iss.summary}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Registered Profiles */}
                  <div className="space-y-2.5">
                    <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Registered Profiles</h2>
                    <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {detail.customer.profiles.map((prof) => (
                        <div key={prof.id} className="rounded-lg border border-white/[0.08] bg-[#141418] px-4 py-3 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-sm text-[#F5F5F7]">{prof.name}</span>
                            <span className="font-mono text-[11px] text-[#D4A95A]">{prof.type}</span>
                          </div>
                          <p className="text-[#A4A4B2]">
                            Rating cap: {prof.maxAgeRating || (prof.type === 'KIDS' ? 'U/A 7+' : 'A 18+')}
                          </p>
                          <p className="text-[#71717E] tabular-nums">
                            Today: {prof.todayWatchMinutes || 0}m / {prof.dailyWatchLimitMinutes || 0}m limit
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Goodwill Extension Form */}
                  <form onSubmit={handleExtend} className="rounded-lg border border-white/[0.08] bg-[#141418] p-5 space-y-4">
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#F5F5F7]">Issue Goodwill Subscription Extension</h2>
                      <p className="text-xs text-[#71717E] mt-0.5">Mandatory reason code is logged permanently to the audit trail.</p>
                    </div>
                    <div className="grid sm:grid-cols-3 gap-4">
                      <div>
                        <Label>Extension days (1–90)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={90}
                          value={days}
                          onChange={(e) => setDays(Number(e.target.value))}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label>Mandatory reason code</Label>
                        <Select required value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}>
                          <option value="">Select reason code...</option>
                          {REASON_CODES.map((r) => (
                            <option key={r.code} value={r.code}>
                              {r.code} — {r.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label>Agent notes</Label>
                      <Textarea
                        rows={2}
                        placeholder="Summarize ticket context..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" disabled={busy}>
                        {busy ? 'Applying...' : 'Apply Goodwill Extension'}
                      </Button>
                    </div>
                  </form>

                  {/* Active Devices */}
                  <div className="space-y-2.5">
                    <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Active Devices & Streams</h2>
                    <div className="divide-y divide-white/[0.08] border border-white/[0.08] rounded-lg bg-[#141418]">
                      {detail.devices.length === 0 ? (
                        <p className="p-4 text-xs text-[#71717E]">No registered devices yet.</p>
                      ) : (
                        detail.devices.map((d) => {
                          const active = detail.activeSessions.find((s) => s.deviceId === d.id);
                          return (
                            <div key={d.id} className="flex items-center justify-between px-4 py-3 text-xs">
                              <div className="flex items-center gap-3">
                                <Monitor className="w-4 h-4 text-[#A4A4B2]" />
                                <div>
                                  <p className="text-sm text-[#F5F5F7]">{d.name}</p>
                                  <p className="text-[#71717E]">{d.location} · {d.deviceType}</p>
                                </div>
                              </div>
                              <span className={active ? 'text-[#6FCF97]' : 'text-[#71717E]'}>
                                {active ? `Streaming ${active.titleName}` : 'Idle'}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Read-only Watch History (Enforced: no edit/delete controls) */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Watch History</h2>
                      <span className="text-[11px] font-mono text-[#71717E]">Read-only</span>
                    </div>
                    <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#141418] text-[#71717E] border-b border-white/[0.08]">
                          <tr>
                            <th className="py-2.5 px-4 font-medium">Profile</th>
                            <th className="py-2.5 px-4 font-medium">Title</th>
                            <th className="py-2.5 px-4 font-medium">Position</th>
                            <th className="py-2.5 px-4 font-medium text-right">Updated</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                          {detail.watchHistory.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="py-6 text-center text-[#71717E]">
                                No viewing activity recorded.
                              </td>
                            </tr>
                          ) : (
                            detail.watchHistory.map((wh) => (
                              <tr key={wh.id}>
                                <td className="py-2.5 px-4 text-[#A4A4B2]">{wh.profileName}</td>
                                <td className="py-2.5 px-4 text-[#F5F5F7] font-medium">{wh.titleName}</td>
                                <td className="py-2.5 px-4 font-mono tabular-nums text-[#A4A4B2]">
                                  {formatTime(wh.positionSeconds)} ({wh.percentComplete}%)
                                </td>
                                <td className="py-2.5 px-4 text-right tabular-nums text-[#71717E]">
                                  {formatDateShort(wh.updatedAt)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Payment History */}
                  <div className="space-y-2.5">
                    <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">Payment History</h2>
                    <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#141418] text-[#71717E] border-b border-white/[0.08]">
                          <tr>
                            <th className="py-2.5 px-4 font-medium">Date</th>
                            <th className="py-2.5 px-4 font-medium">Description</th>
                            <th className="py-2.5 px-4 font-medium">Method</th>
                            <th className="py-2.5 px-4 font-medium">Status</th>
                            <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                          {detail.payments.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-6 text-center text-[#71717E]">
                                No payment records.
                              </td>
                            </tr>
                          ) : (
                            detail.payments.map((p) => (
                              <tr key={p.id}>
                                <td className="py-2.5 px-4 font-mono tabular-nums text-[#71717E] whitespace-nowrap">
                                  {formatDateShort(p.createdAt)}
                                </td>
                                <td className="py-2.5 px-4 text-[#F5F5F7]">{p.description}</td>
                                <td className="py-2.5 px-4 text-[#A4A4B2] whitespace-nowrap">{p.methodLabel}</td>
                                <td className="py-2.5 px-4 font-mono text-[#6FCF97] whitespace-nowrap">{p.status}</td>
                                <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[#F5F5F7]">
                                  ₹{p.amountInr}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
