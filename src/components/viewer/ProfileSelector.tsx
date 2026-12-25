import { useState } from 'react';
import { Lock, Pencil, Plus, Trash2, User } from 'lucide-react';
import type { Profile, SafeAccount } from '../../../shared/types';
import { api } from '../../services/api';
import { avatarPalette } from '../../lib/utils';
import { StreamOneLogo } from '../brand/StreamOneLogo';
import { Button, Input, Label, Modal, Select } from '../ui/primitives';

const AVATARS = ['crimson', 'gold', 'slate', 'emerald', 'indigo'];

export function ProfileSelector({
  account,
  currentProfile,
  onSelect,
  onAccountUpdated,
  onToast,
}: {
  account: SafeAccount;
  currentProfile: Profile | null;
  onSelect: (profile: Profile) => void;
  onAccountUpdated: (account: SafeAccount) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [managing, setManaging] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<'ADULT' | 'KIDS'>('ADULT');
  const [avatarKey, setAvatarKey] = useState('crimson');
  const [busy, setBusy] = useState(false);

  // Parental PIN gate when switching away from Kids to Adult profile
  const [pinTarget, setPinTarget] = useState<Profile | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const handleChoose = (profile: Profile) => {
    if (managing) {
      setEditing(profile);
      setName(profile.name);
      setType(profile.type);
      setAvatarKey(profile.avatarKey);
      setCreateOpen(true);
      return;
    }

    if (
      currentProfile?.type === 'KIDS' &&
      profile.type === 'ADULT' &&
      account.hasParentalPin
    ) {
      setPinTarget(profile);
      setPinValue('');
      setPinError(null);
      return;
    }
    onSelect(profile);
  };

  const handleVerifySwitchPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTarget) return;
    setPinError(null);
    setBusy(true);
    try {
      await api.verifyPin(pinValue);
      const target = pinTarget;
      setPinTarget(null);
      onSelect(target);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Incorrect PIN.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editing) {
        await api.updateProfile(editing.id, { name, type, avatarKey });
        onToast(`Updated profile "${name}".`);
      } else {
        await api.createProfile({ name, type, avatarKey });
        onToast(`Created profile "${name}".`);
      }
      const me = await api.me();
      onAccountUpdated(me.account);
      setCreateOpen(false);
      setEditing(null);
      setName('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save profile.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProfile = async (profile: Profile) => {
    setBusy(true);
    try {
      await api.deleteProfile(profile.id);
      const me = await api.me();
      onAccountUpdated(me.account);
      setCreateOpen(false);
      setEditing(null);
      onToast(`Removed profile "${profile.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Cannot delete profile.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0D] flex flex-col">
      <header className="px-6 md:px-12 py-6">
        <StreamOneLogo size="md" />
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 pb-20">
        <div className="text-center mb-10 space-y-2">
          <h1 className="font-display text-3xl md:text-5xl font-semibold text-[#F5F5F7] tracking-tight">
            Who is watching?
          </h1>
          <p className="text-sm text-[#A4A4B2]">
            Select a profile to load your watchlist, Continue Watching, and age-appropriate catalog.
          </p>
        </div>

        <div className="flex flex-wrap items-start justify-center gap-6 md:gap-8 max-w-4xl">
          {account.profiles.map((profile) => {
            const palette = avatarPalette(profile.avatarKey);
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => handleChoose(profile)}
                className="group flex flex-col items-center gap-3 w-28 md:w-32 cursor-pointer focus-visible:outline-none"
              >
                <div
                  className="relative w-28 h-28 md:w-32 md:h-32 rounded-lg border-2 border-transparent group-hover:border-[#F5F5F7] transition-all flex items-center justify-center"
                  style={{ backgroundColor: palette.bg }}
                >
                  <span
                    className="font-display text-4xl font-bold select-none"
                    style={{ color: palette.fg }}
                  >
                    {profile.name.charAt(0).toUpperCase()}
                  </span>
                  {managing && (
                    <div className="absolute inset-0 bg-black/55 rounded-md flex items-center justify-center">
                      <Pencil className="w-6 h-6 text-white" />
                    </div>
                  )}
                  {!managing && currentProfile?.type === 'KIDS' && profile.type === 'ADULT' && account.hasParentalPin && (
                    <div className="absolute bottom-2 right-2 p-1 rounded bg-black/70 text-[#D4A95A]">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
                <div className="text-center min-w-0 w-full">
                  <p className="text-sm font-medium text-[#D1D1DA] group-hover:text-white truncate">
                    {profile.name}
                  </p>
                  <p className="text-[11px] text-[#71717E]">
                    {profile.type === 'KIDS' ? 'Kids' : 'Adult'}
                  </p>
                </div>
              </button>
            );
          })}

          {account.profiles.length < 5 && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setName('');
                setType('ADULT');
                setAvatarKey('slate');
                setCreateOpen(true);
              }}
              className="group flex flex-col items-center gap-3 w-28 md:w-32 cursor-pointer"
            >
              <div className="w-28 h-28 md:w-32 md:h-32 rounded-lg border border-dashed border-white/20 group-hover:border-white/50 bg-[#141418] transition-colors flex items-center justify-center">
                <Plus className="w-8 h-8 text-[#71717E] group-hover:text-white transition-colors" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-[#A4A4B2] group-hover:text-white">Add Profile</p>
                <p className="text-[11px] text-[#71717E] tabular-nums">
                  {account.profiles.length} / 5 used
                </p>
              </div>
            </button>
          )}
        </div>

        <div className="mt-12">
          <Button variant="outline" onClick={() => setManaging((m) => !m)}>
            {managing ? 'Done Managing' : 'Manage Profiles'}
          </Button>
        </div>
      </main>

      {/* Create / Edit Profile Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={editing ? 'Edit profile' : 'Add profile'}
        subtitle="Up to 5 profiles per account with independent watchlists and history."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <Label htmlFor="prof-name">Profile name</Label>
            <Input
              id="prof-name"
              required
              maxLength={24}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav"
            />
          </div>
          <div>
            <Label htmlFor="prof-type">Profile type</Label>
            <Select id="prof-type" value={type} onChange={(e) => setType(e.target.value as 'ADULT' | 'KIDS')}>
              <option value="ADULT">Adult (Full catalog)</option>
              <option value="KIDS">Kids (U & U/A 7+ only)</option>
            </Select>
          </div>
          <div>
            <Label>Avatar color</Label>
            <div className="flex items-center gap-3">
              {AVATARS.map((key) => {
                const pal = avatarPalette(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAvatarKey(key)}
                    aria-label={`Choose ${key} avatar`}
                    className={`w-10 h-10 rounded-md flex items-center justify-center cursor-pointer border-2 transition-colors ${
                      avatarKey === key ? 'border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: pal.bg, color: pal.fg }}
                  >
                    <User className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/[0.08]">
            {editing && account.profiles.length > 1 ? (
              <Button
                variant="danger"
                size="sm"
                disabled={busy}
                onClick={() => handleDeleteProfile(editing)}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy || !name.trim()}>
                {busy ? 'Saving...' : 'Save Profile'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Parental PIN verification when leaving Kids profile */}
      <Modal
        open={Boolean(pinTarget)}
        onClose={() => setPinTarget(null)}
        title="Parental PIN required"
        subtitle={`Enter your 4-digit PIN to switch to ${pinTarget?.name || 'adult profile'}.`}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleVerifySwitchPin} className="space-y-4">
          <div>
            <Label htmlFor="switch-pin">4-digit PIN (demo: 1234)</Label>
            <Input
              id="switch-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={pinValue}
              onChange={(e) => setPinValue(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
            />
          </div>
          {pinError && <p className="text-xs text-[#F59A9D]">{pinError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPinTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || pinValue.length !== 4}>
              Unlock
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
