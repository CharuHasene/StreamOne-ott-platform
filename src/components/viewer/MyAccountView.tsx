import { useEffect, useState } from 'react';
import {
  CreditCard,
  Download,
  Laptop,
  Lock,
  LogOut,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import type {
  AccountRequest,
  Device,
  LoginEvent,
  SafeAccount,
  StreamSession,
  TerritoryCode,
} from '../../../shared/types';
import { api } from '../../services/api';
import { formatDateShort } from '../../lib/utils';
import { Button, ConfirmDialog, Input, Label, Select } from '../ui/primitives';

type AccountTab = 'info' | 'devices' | 'privacy';

export function MyAccountView({
  account,
  initialTab = 'info',
  onRequireAuth,
  onAccountUpdated,
  onOpenPricing,
  onOpenParental,
  onToast,
}: {
  account: SafeAccount | null;
  initialTab?: AccountTab;
  onRequireAuth: () => void;
  onAccountUpdated: (account: SafeAccount) => void;
  onOpenPricing: () => void;
  onOpenParental: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<AccountTab>(initialTab);
  const [fullName, setFullName] = useState(account?.fullName || '');
  const [territory, setTerritory] = useState<TerritoryCode>(account?.territory || 'IN');
  const [sessions, setSessions] = useState<StreamSession[]>([]);
  const [maxStreams, setMaxStreams] = useState(1);
  const [devices, setDevices] = useState<Device[]>([]);
  const [loginEvents, setLoginEvents] = useState<LoginEvent[]>([]);
  const [requests, setRequests] = useState<AccountRequest[]>([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadActivity = async () => {
    if (!account) return;
    try {
      const [sessRes, actRes] = await Promise.all([api.getSessions(), api.getLoginActivity()]);
      setSessions(sessRes.sessions);
      setMaxStreams(sessRes.maxStreams);
      setDevices(actRes.devices);
      setLoginEvents(actRes.events);
      setRequests(actRes.requests);
    } catch {
      // Keep UI usable
    }
  };

  useEffect(() => {
    loadActivity();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id]);

  if (!account) {
    return (
      <div className="max-w-lg mx-auto px-6 py-28 text-center space-y-4">
        <Shield className="w-8 h-8 text-[#D4A95A] mx-auto" />
        <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">My Account &amp; Privacy Centre</h1>
        <p className="text-sm text-[#A4A4B2]">Sign in to manage account settings, active devices, password, and privacy controls.</p>
        <Button onClick={onRequireAuth}>Sign In</Button>
      </div>
    );
  }

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.updateAccountProfile({ fullName: fullName.trim(), territory });
      onAccountUpdated(res.account);
      onToast('Account preferences updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      onToast('Password updated successfully.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not change password.', 'error');
    }
  };

  const handleDisconnectSession = async (id: string) => {
    try {
      await api.disconnectSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      onToast('Device session logged out.');
    } catch {
      onToast('Failed to log out device.', 'error');
    }
  };

  const handleDisconnectAll = async () => {
    try {
      const res = await api.disconnectAllSessions();
      setSessions([]);
      onToast(`Logged out ${res.removedCount} active device session(s).`);
    } catch {
      onToast('Failed to log out devices.', 'error');
    }
  };

  const handleToggleConsent = async (field: 'personalizationConsent' | 'privacyMarketingEmails', value: boolean) => {
    try {
      const res = await api.updatePrivacy({ [field]: value });
      onAccountUpdated(res.account);
      onToast('Privacy preferences saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update preference.', 'error');
    }
  };

  const handleExportDownload = async () => {
    try {
      const payload = await api.exportPrivacyData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `streamone-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onToast('Viewing history & account export downloaded.');
    } catch {
      onToast('Could not export account data.', 'error');
    }
  };

  const handlePrivacyRequest = async (type: 'DATA_EXPORT' | 'ACCOUNT_DELETE') => {
    try {
      const res = await api.submitPrivacyRequest(type);
      onAccountUpdated(res.account);
      setRequests((prev) => [res.request, ...prev]);
      setDeleteDialogOpen(false);
      onToast(
        type === 'DATA_EXPORT'
          ? 'Formal data export request logged.'
          : 'Account deletion request recorded (manual review in prototype).'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Request failed.', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-5 md:px-10 py-10 space-y-8 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-semibold text-[#F5F5F7]">My Account</h1>
          <p className="text-sm text-[#A4A4B2] mt-1">Manage account settings, active devices, password, and privacy controls.</p>
        </div>
        <Button variant="outline" size="sm" onClick={onOpenPricing}>
          <CreditCard className="w-4 h-4" /> My Subscription ({account.subscription.planId})
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/[0.08] overflow-x-auto">
        {[
          { id: 'info' as AccountTab, label: 'Account Info', icon: User },
          { id: 'devices' as AccountTab, label: 'Devices & Sessions', icon: Laptop },
          { id: 'privacy' as AccountTab, label: 'Privacy & Security Centre', icon: Shield },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === id ? 'border-[#E13C40] text-[#F5F5F7]' : 'border-transparent text-[#A4A4B2] hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'info' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveAccount} className="rounded-lg border border-white/[0.08] bg-[#141418] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F5F5F7]">Personal Information</h2>
            <div>
              <Label htmlFor="acc-name">Full Name</Label>
              <Input id="acc-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="acc-email">Email</Label>
              <Input id="acc-email" disabled value={account.email} />
            </div>
            <div>
              <Label htmlFor="acc-terr">Simulated Territory (Demo)</Label>
              <Select id="acc-terr" value={territory} onChange={(e) => setTerritory(e.target.value as TerritoryCode)}>
                <option value="IN">India (IN)</option>
                <option value="US">United States (US)</option>
                <option value="GB">United Kingdom (GB)</option>
                <option value="SG">Singapore (SG)</option>
              </Select>
              <p className="text-[11px] text-[#71717E] mt-1">Simulated selector for testing geo-rights enforcement (no live Geo-IP).</p>
            </div>
            <Button type="submit">Save Account Info</Button>
          </form>

          <form onSubmit={handlePasswordChange} className="rounded-lg border border-white/[0.08] bg-[#141418] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F5F5F7] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#D4A95A]" /> Login &amp; Password
            </h2>
            <div>
              <Label htmlFor="pw-current">Current Password</Label>
              <Input id="pw-current" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="pw-new">New Password (min 6 characters)</Label>
              <Input id="pw-new" type="password" minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button type="submit">Update Password</Button>
              <Button type="button" variant="ghost" size="sm" onClick={onOpenParental}>Manage Parental PIN</Button>
            </div>
          </form>
        </div>
      )}

      {tab === 'devices' && (
        <div className="space-y-6">
          <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#F5F5F7]">Active Streaming Sessions</h2>
                <p className="text-xs text-[#71717E]">{sessions.length} of {maxStreams} concurrent stream slot(s) in use.</p>
              </div>
              {sessions.length > 0 && (
                <Button variant="outline" size="sm" onClick={handleDisconnectAll}>
                  <LogOut className="w-3.5 h-3.5" /> Logout All Devices
                </Button>
              )}
            </div>
            {sessions.length === 0 ? (
              <p className="text-xs text-[#71717E]">No active playback sessions right now.</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {sessions.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#F5F5F7]">{s.deviceName}</p>
                      <p className="text-xs text-[#71717E]">Watching {s.titleName} · Last heartbeat {formatDateShort(s.lastHeartbeatAt)}</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => handleDisconnectSession(s.id)}>Logout</Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F5F5F7]">Registered Devices</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {devices.length === 0 ? (
                <p className="text-xs text-[#71717E]">No registered devices logged yet.</p>
              ) : devices.map((d) => (
                <div key={d.id} className="rounded border border-white/[0.06] bg-[#111115] p-3">
                  <p className="text-sm font-medium text-[#F5F5F7]">{d.name}</p>
                  <p className="text-xs text-[#71717E]">{d.deviceType} · {d.location} · Active {formatDateShort(d.lastActiveAt)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'privacy' && (
        <div className="space-y-6">
          <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-6 space-y-5">
            <h2 className="font-display text-base font-semibold text-[#F5F5F7]">Privacy Preferences</h2>
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-[#F5F5F7]">Personalization Consent</p>
                <p className="text-xs text-[#A4A4B2]">Allow StreamOne to use your viewing history and language picks for personalized recommendations. When off, only general Top Rated titles are shown.</p>
              </div>
              <input
                type="checkbox"
                checked={account.personalizationConsent !== false}
                onChange={(e) => handleToggleConsent('personalizationConsent', e.target.checked)}
                className="mt-1 accent-[#E13C40] w-4 h-4"
              />
            </label>
            <label className="flex items-start justify-between gap-4 cursor-pointer border-t border-white/[0.06] pt-4">
              <div>
                <p className="text-sm font-medium text-[#F5F5F7]">Promotional Email Preferences</p>
                <p className="text-xs text-[#A4A4B2]">Opt in to occasional new release notices (email delivery is disabled in prototype mode).</p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(account.privacyMarketingEmails)}
                onChange={(e) => handleToggleConsent('privacyMarketingEmails', e.target.checked)}
                className="mt-1 accent-[#E13C40] w-4 h-4"
              />
            </label>
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F5F5F7]">Data Controls &amp; Exports</h2>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" size="sm" onClick={handleExportDownload}>
                <Download className="w-4 h-4" /> Download Viewing History (JSON)
              </Button>
              <Button variant="outline" size="sm" onClick={() => handlePrivacyRequest('DATA_EXPORT')}>
                Request Full Account Data Export
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setDeleteDialogOpen(true)} className="text-[#F59A9D]">
                <Trash2 className="w-4 h-4" /> Request Account Deletion
              </Button>
            </div>
            {requests.length > 0 && (
              <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
                <p className="text-xs font-medium text-[#A4A4B2]">Submitted Privacy Requests</p>
                {requests.map((r) => (
                  <p key={r.id} className="text-xs font-mono text-[#71717E]">
                    {r.type} · {r.status} · {formatDateShort(r.createdAt)}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#141418] p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#F5F5F7]">Recent Login Activity</h2>
            {loginEvents.length === 0 ? (
              <p className="text-xs text-[#71717E]">No recent login events logged in this session yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[#71717E] border-b border-white/[0.06]">
                    <tr>
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 px-4">Role</th>
                      <th className="py-2 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {loginEvents.slice(0, 8).map((ev) => (
                      <tr key={ev.id}>
                        <td className="py-2 pr-4 font-mono text-[#A4A4B2]">{new Date(ev.createdAt).toLocaleString()}</td>
                        <td className="py-2 px-4 font-mono text-[#D1D1DA]">{ev.role}</td>
                        <td className={`py-2 px-4 font-mono ${ev.status === 'SUCCESS' ? 'text-[#6FCF97]' : 'text-[#F59A9D]'}`}>{ev.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Request account deletion?"
        message="In this prototype, submitting logs a manual review request and records an audit entry without wiping your demo account immediately."
        confirmLabel="Submit Request"
        danger
        onConfirm={() => handlePrivacyRequest('ACCOUNT_DELETE')}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
