import { useState } from 'react';
import { User } from 'lucide-react';
import type { Language, Profile, SafeAccount } from '../../../shared/types';
import { api } from '../../services/api';
import { avatarPalette, formatDateShort } from '../../lib/utils';
import { Button, Input, Label } from '../ui/primitives';

const AVATARS = ['crimson', 'gold', 'slate', 'emerald', 'indigo'];
const LANGUAGES: Language[] = ['English', 'Tamil', 'Telugu', 'Hindi'];
const GENRES = ['Drama', 'Thriller', 'Action', 'Comedy', 'Romance'];

export function MyProfileView({
  account,
  profile,
  onRequireAuth,
  onAccountUpdated,
  onToast,
}: {
  account: SafeAccount | null;
  profile: Profile | null;
  onRequireAuth: () => void;
  onAccountUpdated: (account: SafeAccount) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(account?.fullName || '');
  const [profileName, setProfileName] = useState(profile?.name || '');
  const [avatarKey, setAvatarKey] = useState(profile?.avatarKey || 'crimson');
  const [dateOfBirth, setDateOfBirth] = useState(profile?.dateOfBirth || '');
  const [preferredLanguages, setPreferredLanguages] = useState<Language[]>(profile?.preferredLanguages || ['English']);
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>(profile?.favoriteGenres || ['Drama']);

  if (!account || !profile) {
    return (
      <div className="max-w-lg mx-auto px-6 py-28 text-center space-y-4">
        <User className="w-8 h-8 text-[#D4A95A] mx-auto" />
        <h1 className="font-display text-2xl font-semibold text-[#F5F5F7]">My Profile</h1>
        <p className="text-sm text-[#A4A4B2]">Sign in to view and edit your personal profile preferences.</p>
        <Button onClick={onRequireAuth}>Sign In</Button>
      </div>
    );
  }

  const resetDraft = () => {
    setFullName(account.fullName);
    setProfileName(profile.name);
    setAvatarKey(profile.avatarKey);
    setDateOfBirth(profile.dateOfBirth || '');
    setPreferredLanguages(profile.preferredLanguages);
    setFavoriteGenres(profile.favoriteGenres || []);
    setEditing(false);
  };

  const toggleLanguage = (lang: Language) => {
    setPreferredLanguages((prev) =>
      prev.includes(lang) ? (prev.length > 1 ? prev.filter((l) => l !== lang) : prev) : [...prev, lang]
    );
  };

  const toggleGenre = (genre: string) => {
    setFavoriteGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !profileName.trim()) {
      onToast('Name fields cannot be empty.', 'error');
      return;
    }
    setSaving(true);
    try {
      const [accRes, profRes] = await Promise.all([
        api.updateAccountProfile({ fullName: fullName.trim() }),
        api.updateProfile(profile.id, {
          name: profileName.trim(),
          avatarKey,
          dateOfBirth: dateOfBirth || undefined,
          preferredLanguages,
          favoriteGenres,
        }),
      ]);
      const updatedAccount: SafeAccount = {
        ...accRes.account,
        profiles: accRes.account.profiles.map((p) => (p.id === profRes.profile.id ? profRes.profile : p)),
      };
      onAccountUpdated(updatedAccount);
      setEditing(false);
      onToast('Profile details saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const palette = avatarPalette(avatarKey);

  return (
    <div className="max-w-3xl mx-auto px-5 md:px-10 py-10 space-y-8 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-semibold text-[#F5F5F7]">My Profile</h1>
          <p className="text-sm text-[#A4A4B2] mt-1">Manage your profile identity, language preferences, and favourite genres.</p>
        </div>
        {!editing && (
          <Button variant="outline" onClick={() => setEditing(true)}>Edit Profile</Button>
        )}
      </div>

      <form onSubmit={handleSave} className="rounded-xl border border-white/[0.08] bg-[#141418] p-6 md:p-8 space-y-6">
        <div className="flex items-center gap-5">
          <div
            className="w-20 h-20 rounded-xl flex items-center justify-center font-display text-3xl font-bold shrink-0"
            style={{ backgroundColor: palette.bg, color: palette.fg }}
          >
            {(profileName || profile.name).charAt(0).toUpperCase()}
          </div>
          <div className="space-y-2">
            <p className="text-xs text-[#71717E]">Profile Avatar</p>
            <div className="flex items-center gap-2">
              {AVATARS.map((key) => {
                const pal = avatarPalette(key);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!editing}
                    onClick={() => setAvatarKey(key)}
                    aria-label={`Avatar color ${key}`}
                    className={`w-7 h-7 rounded-md cursor-pointer transition-transform ${
                      avatarKey === key ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                    } ${!editing ? 'cursor-default' : ''}`}
                    style={{ backgroundColor: pal.bg }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="mp-fullname">Full Name (Account)</Label>
            <Input id="mp-fullname" disabled={!editing} value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="mp-profname">Display Name (Active Profile)</Label>
            <Input id="mp-profname" disabled={!editing} maxLength={24} value={profileName} onChange={(e) => setProfileName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="mp-email">Email Address</Label>
            <Input id="mp-email" disabled value={account.email} />
          </div>
          <div>
            <Label htmlFor="mp-dob">Date of Birth</Label>
            <Input id="mp-dob" type="date" disabled={!editing} value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Preferred Languages</Label>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((lang) => {
              const active = preferredLanguages.includes(lang);
              return (
                <button
                  key={lang}
                  type="button"
                  disabled={!editing}
                  onClick={() => toggleLanguage(lang)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                    active ? 'border-[#E13C40] bg-[#E13C40]/15 text-[#F5F5F7]' : 'border-white/[0.1] text-[#A4A4B2]'
                  } ${editing ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Favourite Genres</Label>
          <div className="flex flex-wrap gap-2">
            {GENRES.map((genre) => {
              const active = favoriteGenres.includes(genre);
              return (
                <button
                  key={genre}
                  type="button"
                  disabled={!editing}
                  onClick={() => toggleGenre(genre)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                    active ? 'border-[#D4A95A] bg-[#D4A95A]/15 text-[#F5F5F7]' : 'border-white/[0.1] text-[#A4A4B2]'
                  } ${editing ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs text-[#71717E]">
          <span>Account created: {formatDateShort(account.createdAt)} · Profile type: {profile.type}</span>
          {editing && (
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={resetDraft}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
