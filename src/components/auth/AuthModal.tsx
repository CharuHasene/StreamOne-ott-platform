import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { SafeAccount, TerritoryCode } from '../../../shared/types';
import { Button, Input, Label, Modal, Select } from '../ui/primitives';

type AuthMode = 'login' | 'register' | 'forgot';

const DEMO_ACCOUNTS = [
  { email: 'maya@streamone.example', role: 'Basic Viewer · 2 active streams', label: 'Maya' },
  { email: 'arjun@streamone.example', role: 'Premium Viewer · Trial eligible', label: 'Arjun' },
  { email: 'admin@streamone.example', role: 'Administrator (Full CMS, RBAC & Tests)', label: 'Admin' },
  { email: 'ops@streamone.example', role: 'Content Operations (Catalog, Rights & Rails)', label: 'Content Ops' },
  { email: 'marketing@streamone.example', role: 'Marketing Team (Campaigns & Offers)', label: 'Marketing' },
  { email: 'support@streamone.example', role: 'Customer Support Agent', label: 'Support' },
];

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}: {
  open: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onAuthenticated: (token: string, account: SafeAccount, isNewUser: boolean) => void;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [territory, setTerritory] = useState<TerritoryCode>('IN');
  const [parentalPin, setParentalPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login(email, password);
        onAuthenticated(res.token, res.account, false);
      } else if (mode === 'register') {
        const res = await api.register({
          fullName,
          email,
          password,
          territory,
          parentalPin: parentalPin || undefined,
        });
        onAuthenticated(res.token, res.account, true);
      } else {
        const res = await api.forgotPassword(email);
        setSuccessMsg(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        mode === 'login'
          ? 'Sign in to StreamOne'
          : mode === 'register'
          ? 'Create your StreamOne account'
          : 'Reset your password'
      }
      subtitle="One Platform. Endless Entertainment."
      maxWidth="max-w-md"
    >
      <div className="space-y-5">
        {mode !== 'forgot' && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#0E0E12]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-[#E13C40] text-white' : 'text-[#A4A4B2] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-[#E13C40] text-white' : 'text-[#A4A4B2] hover:text-white'
              }`}
            >
              Join Now
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <Label htmlFor="auth-name">Full name</Label>
              <Input
                id="auth-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
              />
            </div>
          )}

          <div>
            <Label htmlFor="auth-email">Email address</Label>
            <Input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="auth-password" className="mb-0">
                  Password
                </Label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError(null);
                    }}
                    className="text-xs text-[#A4A4B2] hover:text-white cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <Input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          )}

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="auth-territory">Territory</Label>
                <Select
                  id="auth-territory"
                  value={territory}
                  onChange={(e) => setTerritory(e.target.value as TerritoryCode)}
                >
                  <option value="IN">India (IN)</option>
                  <option value="US">United States (US)</option>
                  <option value="GB">United Kingdom (GB)</option>
                  <option value="SG">Singapore (SG)</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="auth-pin">Parental PIN (optional)</Label>
                <Input
                  id="auth-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={parentalPin}
                  onChange={(e) => setParentalPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="4 digits"
                />
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-[#F59A9D] bg-[#261416] border border-[#E13C40]/40 rounded-md px-3 py-2">
              {error}
            </p>
          )}
          {successMsg && (
            <p role="status" className="text-xs text-[#C7F0D3] bg-[#142018] border border-[#2E5A3C] rounded-md px-3 py-2">
              {successMsg}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account'
              : 'Send Reset Link'}
          </Button>

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setSuccessMsg(null);
              }}
              className="w-full text-center text-xs text-[#A4A4B2] hover:text-white cursor-pointer"
            >
              Back to Sign In
            </button>
          )}
        </form>

        {/* Prototype demo accounts helper */}
        {mode === 'login' && (
          <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-[#71717E]">
              <span>Demo accounts</span>
              <span className="font-mono">Enter password to sign in</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_ACCOUNTS.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => {
                    setEmail(d.email);
                    setError(null);
                  }}
                  className="text-left flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[#111115] border border-white/[0.06] hover:border-white/20 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F5F5F7] truncate">{d.email}</p>
                    <p className="text-[11px] text-[#71717E] truncate">{d.role}</p>
                  </div>
                  <span className="text-[11px] text-[#E13C40] shrink-0">Use</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#71717E]">
              Default demo password: <span className="font-mono text-[#A4A4B2]">StreamOne#2026</span> · Parental PIN:{' '}
              <span className="font-mono text-[#A4A4B2]">1234</span>
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
