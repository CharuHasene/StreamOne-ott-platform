import { useState } from 'react';
import { Globe, Lock } from 'lucide-react';
import type { SafeAccount, TerritoryCode } from '../../../shared/types';
import { api } from '../../services/api';
import { Button, Input, Label, Modal, Select } from '../ui/primitives';

export function AccountSettingsModal({
  open,
  account,
  onClose,
  onAccountUpdated,
  onToast,
}: {
  open: boolean;
  account: SafeAccount;
  onClose: () => void;
  onAccountUpdated: (account: SafeAccount) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [territory, setTerritory] = useState<TerritoryCode>(account.territory);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [busyTerritory, setBusyTerritory] = useState(false);
  const [busyPin, setBusyPin] = useState(false);

  const handleSaveTerritory = async () => {
    setBusyTerritory(true);
    try {
      const res = await api.updateTerritory(territory);
      onAccountUpdated(res.account);
      onToast(`Streaming region updated to ${territory}. Catalog rights refreshed.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update territory.', 'error');
    } finally {
      setBusyTerritory(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!/^\d{4}$/.test(pin)) {
      setPinError('Parental PIN must be exactly 4 digits.');
      return;
    }
    setBusyPin(true);
    try {
      const res = await api.setParentalPin(pin);
      onAccountUpdated(res.account);
      setPin('');
      onToast('Parental PIN updated.');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Could not save PIN.');
    } finally {
      setBusyPin(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Account & Parental Controls"
      subtitle={`${account.fullName} · ${account.email}`}
      maxWidth="max-w-md"
    >
      <div className="space-y-6">
        {/* Territory control — lets viewers & judges test Geo-Restriction live */}
        <div className="space-y-2.5 pb-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2 text-sm font-medium text-[#F5F5F7]">
            <Globe className="w-4 h-4 text-[#D4A95A]" />
            <span>Streaming Territory</span>
          </div>
          <p className="text-xs text-[#A4A4B2]">
            Rights enforcement automatically filters catalog titles and blocks playback outside licensed territories (e.g., Vellore Run is licensed in IN and SG).
          </p>
          <div className="flex items-center gap-2 pt-1">
            <Select
              value={territory}
              onChange={(e) => setTerritory(e.target.value as TerritoryCode)}
              aria-label="Select streaming territory"
            >
              <option value="IN">India (IN)</option>
              <option value="US">United States (US)</option>
              <option value="GB">United Kingdom (GB)</option>
              <option value="SG">Singapore (SG)</option>
            </Select>
            <Button onClick={handleSaveTerritory} disabled={busyTerritory}>
              {busyTerritory ? 'Saving...' : 'Apply'}
            </Button>
          </div>
        </div>

        {/* Parental PIN management */}
        <form onSubmit={handleSavePin} className="space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-medium text-[#F5F5F7]">
            <Lock className="w-4 h-4 text-[#E13C40]" />
            <span>Parental PIN</span>
          </div>
          <p className="text-xs text-[#A4A4B2]">
            {account.hasParentalPin
              ? 'A 4-digit PIN is active. Required for A 18+ titles, account settings, and switching off Kids profiles.'
              : 'No parental PIN set yet. Set one to lock A 18+ titles and protect Kids profiles.'}
          </p>
          <div className="pt-1">
            <Label htmlFor="new-parental-pin">New 4-digit PIN</Label>
            <div className="flex items-center gap-2">
              <Input
                id="new-parental-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              />
              <Button type="submit" disabled={busyPin || pin.length !== 4}>
                {busyPin ? 'Saving...' : 'Update PIN'}
              </Button>
            </div>
            {pinError && <p className="text-xs text-[#F59A9D] mt-1.5">{pinError}</p>}
          </div>
        </form>
      </div>
    </Modal>
  );
}
