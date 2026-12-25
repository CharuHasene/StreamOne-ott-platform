import { useState } from 'react';
import { Check, Lock, Monitor, ShieldAlert, XCircle } from 'lucide-react';
import type { EntitlementResult } from '../../../shared/types';
import { api } from '../../services/api';
import { Button, Input, Label, Modal } from '../ui/primitives';

export function EntitlementModal({
  open,
  entitlement,
  titleName,
  onClose,
  onOpenPricing,
  onOpenAuth,
  onOpenParental,
  onRetryPlayback,
}: {
  open: boolean;
  entitlement: EntitlementResult | null;
  titleName: string;
  onClose: () => void;
  onOpenPricing: () => void;
  onOpenAuth: () => void;
  onOpenParental?: () => void;
  onRetryPlayback: (pinVerified?: boolean) => void;
}) {
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!entitlement) return null;

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setBusy(true);
    try {
      await api.verifyPin(pin);
      setPin('');
      onRetryPlayback(true);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Incorrect parental PIN.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnectDevice = async (sessionId: string) => {
    setDisconnectingId(sessionId);
    try {
      await api.disconnectSession(sessionId);
      onRetryPlayback(false);
    } finally {
      setDisconnectingId(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={entitlement.headline} subtitle={titleName} maxWidth="max-w-xl">
      <div className="space-y-5">
        <div className="flex items-start gap-3.5 rounded-md bg-[#1B1416] border border-[#E13C40]/30 p-4">
          {entitlement.code === 'PLAN_UPGRADE_REQUIRED' || entitlement.code === 'PARENTAL_PIN_REQUIRED' ? (
            <Lock className="w-5 h-5 text-[#D4A95A] shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-[#E13C40] shrink-0 mt-0.5" />
          )}
          <p className="text-sm text-[#F5F5F7] leading-relaxed">{entitlement.message}</p>
        </div>

        {/* Concurrent streams device manager (Scenario 3) */}
        {entitlement.code === 'CONCURRENT_STREAM_LIMIT' && entitlement.activeSessions && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-medium text-[#A4A4B2]">
              Active devices ({entitlement.activeSessions.length} of {entitlement.maxStreams} allowed)
            </h3>
            <div className="divide-y divide-white/[0.08] border border-white/[0.08] rounded-md">
              {entitlement.activeSessions.map((sess) => (
                <div key={sess.id} className="flex items-center justify-between gap-3 px-4 py-3 bg-[#111115]">
                  <div className="flex items-center gap-3 min-w-0">
                    <Monitor className="w-4 h-4 text-[#A4A4B2] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm text-[#F5F5F7] truncate">{sess.deviceName}</p>
                      <p className="text-xs text-[#71717E] truncate">Watching {sess.titleName}</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={disconnectingId === sess.id}
                    onClick={() => handleDisconnectDevice(sess.id)}
                  >
                    {disconnectingId === sess.id ? 'Stopping...' : 'Disconnect'}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Parental PIN form */}
        {entitlement.code === 'PARENTAL_PIN_REQUIRED' && (
          <form onSubmit={handleVerifyPin} className="space-y-3">
            <div>
              <Label htmlFor="entitlement-pin">4-digit parental PIN (demo PIN: 1234)</Label>
              <Input
                id="entitlement-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="Enter PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            {pinError && <p className="text-xs text-[#F07174]">{pinError}</p>}
            <Button type="submit" disabled={busy || pin.length !== 4}>
              {busy ? 'Verifying...' : 'Unlock & Watch'}
            </Button>
          </form>
        )}

        {/* Itemized 7-check engine output */}
        <div className="pt-2">
          <h3 className="text-xs font-medium text-[#A4A4B2] mb-2.5">Entitlement verification checks</h3>
          <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-md overflow-hidden">
            {entitlement.checks.map((c) => (
              <div key={c.label} className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs bg-[#111115]">
                <div className="flex items-center gap-2.5 min-w-0">
                  {c.passed ? (
                    <Check className="w-3.5 h-3.5 text-[#6FCF97] shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-[#E13C40] shrink-0" />
                  )}
                  <span className="font-medium text-[#F5F5F7] whitespace-nowrap">{c.label}</span>
                </div>
                <span className={c.passed ? 'text-[#A4A4B2] text-right truncate' : 'text-[#F59A9D] text-right truncate'}>
                  {c.detail}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          {entitlement.code === 'AUTH_REQUIRED' && (
            <Button onClick={onOpenAuth}>Sign In / Join</Button>
          )}
          {(entitlement.code === 'PLAN_UPGRADE_REQUIRED' ||
            entitlement.code === 'SUBSCRIPTION_INACTIVE' ||
            entitlement.code === 'CONCURRENT_STREAM_LIMIT') && (
            <Button onClick={onOpenPricing}>Upgrade Plan</Button>
          )}
          {onOpenParental &&
            (entitlement.code === 'WATCH_TIME_LIMIT_EXCEEDED' ||
              entitlement.code === 'KIDS_PROFILE_RESTRICTED') && (
              <Button onClick={onOpenParental}>Parental Controls</Button>
            )}
        </div>
      </div>
    </Modal>
  );
}
