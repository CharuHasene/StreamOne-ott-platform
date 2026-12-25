import { useEffect, useState } from 'react';
import { Clock, Lock, RotateCcw, ShieldCheck } from 'lucide-react';
import type { AgeRating, Profile, SafeAccount, Title, WatchProgress } from '../../../shared/types';
import { api } from '../../services/api';
import { formatDateShort } from '../../lib/utils';
import { Button, Input, Label } from '../ui/primitives';

const AGE_RATINGS: AgeRating[] = ['U', 'U/A 7+', 'U/A 13+', 'U/A 16+', 'A 18+'];
const GENRE_OPTIONS = ['Action', 'Adventure', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Mystery', 'Romance', 'Sci-Fi', 'Thriller'];

export function ParentalControlsView({
  account,
  onRequireAuth,
  onAccountUpdated,
  onToast,
}: {
  account: SafeAccount | null;
  onRequireAuth: () => void;
  onAccountUpdated: (account: SafeAccount) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [pin, setPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [maxAgeRating, setMaxAgeRating] = useState<AgeRating>('U/A 7+');
  const [dailyLimit, setDailyLimit] = useState(90);
  const [allowedGenres, setAllowedGenres] = useState<string[]>([]);
  const [history, setHistory] = useState<{ progress: WatchProgress; title: Title }[]>([]);
  const [busy, setBusy] = useState(false);

  const profiles: Profile[] = account?.profiles || [];
  const activeTarget = profiles.find((p) => p.id === selectedProfileId) || profiles.find((p) => p.type === 'KIDS') || profiles[0];

  useEffect(() => {
    if (activeTarget && selectedProfileId !== activeTarget.id) {
      setSelectedProfileId(activeTarget.id);
    }
    if (activeTarget) {
      setMaxAgeRating(activeTarget.maxAgeRating || (activeTarget.type === 'KIDS' ? 'U/A 7+' : 'A 18+'));
      setDailyLimit(activeTarget.dailyWatchLimitMinutes ?? (activeTarget.type === 'KIDS' ? 90 : 0));
      setAllowedGenres(activeTarget.allowedGenres || []);
    }
  }, [activeTarget?.id, account?.id]);

  useEffect(() => {
    if (!account) return;
    api
      .getHistory()
      .then((res) => setHistory(res.items))
      .catch(() => setHistory([]));
  }, [account?.id]);

  if (!account) {
    return (
      <div className="max-w-3xl mx-auto px-5 md:px-10 py-20 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-[#E13C40] mx-auto" />
        <h1 className="font-display text-3xl font-semibold text-[#F5F5F7]">Kids Safety & Parental Controls</h1>
        <p className="text-sm text-[#A4A4B2]">Sign in to configure age limits, allowed genres, daily viewing time, and parental PIN protection.</p>
        <Button onClick={onRequireAuth}>Sign In</Button>
      </div>
    );
  }

  const toggleGenre = (g: string) => {
    setAllowedGenres((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));
  };

  const handleSaveControls = async (resetTodayUsage = false) => {
    if (!activeTarget) return;
    setBusy(true);
    try {
      await api.updateProfileParental(activeTarget.id, {
        pin,
        maxAgeRating,
        dailyWatchLimitMinutes: dailyLimit,
        allowedGenres,
        resetTodayUsage,
      });
      const me = await api.me();
      onAccountUpdated(me.account);
      onToast(
        resetTodayUsage
          ? `Reset today's usage and saved controls for ${activeTarget.name}.`
          : `Saved parental controls for ${activeTarget.name}.`
      );
      setPin('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save parental controls.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSetNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      onToast('Parental PIN must be exactly 4 digits.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await api.setParentalPin(newPin);
      onAccountUpdated(res.account);
      setNewPin('');
      onToast('Parental PIN updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update PIN.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-10 py-12 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D4A95A]">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Smart Kids Safety</span>
        </div>
        <h1 className="font-display text-3xl md:text-5xl font-semibold text-[#F5F5F7] tracking-tight">
          Parental Controls
        </h1>
        <p className="text-sm text-[#A4A4B2]">
          Enforced server-side across home rails, search, mood picks, and playback. Switching from Kids to an Adult profile always requires your 4-digit PIN.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Profile Restrictions Form */}
        <div className="lg:col-span-2 border border-white/[0.08] bg-[#141418] rounded-lg p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <h2 className="font-display text-lg font-semibold text-[#F5F5F7]">Profile Safety Settings</h2>
            <select
              aria-label="Select profile"
              value={activeTarget?.id || ''}
              onChange={(e) => setSelectedProfileId(e.target.value)}
              className="h-9 px-3 rounded-md bg-[#111115] border border-white/[0.12] text-xs text-[#F5F5F7]"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.type})
                </option>
              ))}
            </select>
          </div>

          {activeTarget && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="pc-rating">Maximum age rating</Label>
                  <select
                    id="pc-rating"
                    value={maxAgeRating}
                    onChange={(e) => setMaxAgeRating(e.target.value as AgeRating)}
                    className="w-full h-10 px-3 rounded-md bg-[#111115] border border-white/[0.12] text-sm text-[#F5F5F7]"
                  >
                    {AGE_RATINGS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label htmlFor="pc-limit">Daily viewing limit (minutes, 0 = unlimited)</Label>
                  <Input
                    id="pc-limit"
                    type="number"
                    min={0}
                    max={720}
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(Math.max(0, Number(e.target.value) || 0))}
                  />
                  <p className="text-[11px] text-[#71717E] mt-1 flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3" />
                    Used today: {activeTarget.todayWatchMinutes || 0} min
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Allowed genres (leave empty to allow all age-appropriate genres)</Label>
                <div className="flex flex-wrap gap-2">
                  {GENRE_OPTIONS.map((g) => {
                    const selected = allowedGenres.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => toggleGenre(g)}
                        className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#E13C40]/15 border-[#E13C40] text-[#F5F5F7]'
                            : 'bg-[#111115] border-white/[0.08] text-[#A4A4B2] hover:text-white'
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              {account.hasParentalPin && (
                <div>
                  <Label htmlFor="pc-pin">Confirm 4-digit Parental PIN to apply changes</Label>
                  <Input
                    id="pc-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="max-w-[180px] font-mono tracking-widest"
                  />
                  <p className="text-[11px] text-[#71717E] mt-1">Demo account PIN: 1234</p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button onClick={() => handleSaveControls(false)} disabled={busy}>
                  Save Controls
                </Button>
                <Button variant="outline" onClick={() => handleSaveControls(true)} disabled={busy}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Today&apos;s Timer</span>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* PIN Management */}
        <div className="border border-white/[0.08] bg-[#141418] rounded-lg p-6 space-y-5 h-fit">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#D4A95A]" />
            <h2 className="font-display text-lg font-semibold text-[#F5F5F7]">Parental PIN</h2>
          </div>
          <p className="text-xs text-[#A4A4B2] leading-relaxed">
            {account.hasParentalPin
              ? 'PIN lock is active for A 18+ titles, leaving Kids profiles, and editing safety rules.'
              : 'No PIN set yet. Set a 4-digit PIN to protect adult content and profile settings.'}
          </p>
          <form onSubmit={handleSetNewPin} className="space-y-3">
            <div>
              <Label htmlFor="pc-new-pin">{account.hasParentalPin ? 'Change PIN' : 'Create 4-digit PIN'}</Label>
              <Input
                id="pc-new-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4 digits"
                className="font-mono tracking-widest"
              />
            </div>
            <Button type="submit" variant="outline" size="sm" disabled={busy || newPin.length !== 4}>
              {account.hasParentalPin ? 'Update PIN' : 'Enable PIN'}
            </Button>
          </form>
        </div>
      </div>

      {/* Viewing Activity Log */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#F5F5F7]">Recent Viewing Activity (Active Profile)</h2>
        {history.length === 0 ? (
          <div className="border border-white/[0.08] bg-[#141418] rounded-lg p-6 text-sm text-[#A4A4B2]">
            No viewing history recorded yet.
          </div>
        ) : (
          <div className="border border-white/[0.08] rounded-lg overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                <tr>
                  <th className="py-3 px-4 font-medium">Title</th>
                  <th className="py-3 px-4 font-medium">Rating</th>
                  <th className="py-3 px-4 font-medium">Progress</th>
                  <th className="py-3 px-4 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                {history.slice(0, 8).map((item) => (
                  <tr key={item.progress.id}>
                    <td className="py-3 px-4 text-[#F5F5F7] font-medium">{item.title.title}</td>
                    <td className="py-3 px-4 text-xs text-[#A4A4B2]">{item.title.ageRating}</td>
                    <td className="py-3 px-4 text-xs text-[#D4A95A] tabular-nums">{item.progress.percentComplete}%</td>
                    <td className="py-3 px-4 text-xs text-[#71717E] text-right tabular-nums">
                      {formatDateShort(item.progress.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
