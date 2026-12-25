import { useEffect, useState } from 'react';
import { Check, CreditCard, Landmark, ShieldCheck, Smartphone } from 'lucide-react';
import type { Payment, Plan, PlanTier, ProrationPreview, SafeAccount, Subscription } from '../../../shared/types';
import { api } from '../../services/api';
import { formatDateShort } from '../../lib/utils';
import { Button, ConfirmDialog, Input, Label, Modal } from '../ui/primitives';

export function PricingView({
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
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [useTrial, setUseTrial] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [prorationPreview, setProrationPreview] = useState<ProrationPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'NET_BANKING'>('UPI');
  const [upiId, setUpiId] = useState('maya@okaxis');
  const [cardLast4, setCardLast4] = useState('8821');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const load = async () => {
    const planRes = await api.getPlans();
    setPlans(planRes.plans);
    if (account) {
      const subRes = await api.getSubscription();
      setSubscription(subRes.subscription);
      setPayments(subRes.payments);
    } else {
      setSubscription(null);
      setPayments([]);
    }
  };

  useEffect(() => {
    load().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id]);

  useEffect(() => {
    if (!selectedPlan || !account) {
      setProrationPreview(null);
      setCheckoutError(null);
      setSimulateFailure(false);
      return;
    }
    let active = true;
    setLoadingPreview(true);
    setCheckoutError(null);
    api
      .getProrationPreview(selectedPlan.id)
      .then((res) => {
        if (active) setProrationPreview(res.preview);
      })
      .catch(() => {
        if (active) setProrationPreview(null);
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [selectedPlan?.id, account?.id]);

  const currentPlanId: PlanTier = subscription?.planId || 'FREE';
  const currentRank = plans.find((p) => p.id === currentPlanId)?.tierRank ?? 0;

  const handleConfirmCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setBusy(true);
    try {
      const token =
        paymentMethod === 'UPI'
          ? `upi_${upiId.trim().toLowerCase() || 'demo@upi'}`
          : paymentMethod === 'NET_BANKING'
          ? `nb_${bankName.toLowerCase().replace(/\s+/g, '_')}`
          : `card_demo_${cardLast4}`;
      const label =
        paymentMethod === 'UPI'
          ? `Simulated UPI • ${upiId.trim() || 'demo@upi'}`
          : paymentMethod === 'NET_BANKING'
          ? `Simulated Net Banking • ${bankName}`
          : `Simulated Card •••• ${cardLast4}`;

      const res = await api.checkoutSubscription({
        planId: selectedPlan.id,
        useFreeTrial: useTrial,
        simulateFailure,
        paymentMethodType: paymentMethod,
        paymentMethodToken: token,
        methodLabel: label,
      });
      onToast(res.message);
      const me = await api.me();
      onAccountUpdated(me.account);
      await load();
      setSelectedPlan(null);
      setUseTrial(false);
      setSimulateFailure(false);
      setCheckoutError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Checkout failed.';
      setCheckoutError(msg);
      onToast(msg, 'error');
      await load().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const handleCancelSubscription = async () => {
    setBusy(true);
    try {
      const res = await api.cancelSubscription();
      onToast(res.message);
      const me = await api.me();
      onAccountUpdated(me.account);
      await load();
      setCancelOpen(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not cancel subscription.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-10 py-14 space-y-12">
      <div className="max-w-2xl space-y-3">
        <h1 className="font-display text-3xl md:text-5xl font-semibold text-[#F5F5F7] tracking-tight text-balance">
          Choose the plan that fits how you watch
        </h1>
        <p className="text-sm md:text-base text-[#A4A4B2] leading-relaxed">
          Upgrade immediately with simulated prorated billing. Downgrades take effect on your next renewal date. Cancelled plans stay active through the paid period.
        </p>
      </div>

      {/* My Subscription dashboard summary */}
      {account && subscription && (
        <div className="border border-white/[0.08] bg-[#141418] rounded-lg px-6 py-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-[#71717E]">My Subscription</p>
              <p className="text-base text-[#F5F5F7]">
                <span className="font-semibold text-[#D4A95A]">{subscription.planId}</span>
                <span className="text-[#71717E] mx-2">·</span>
                <span className="text-[#A4A4B2]">{subscription.status}</span>
                <span className="text-[#71717E] mx-2">·</span>
                <span className="text-xs text-[#A4A4B2]">
                  {account.freeTrialEligible ? '14-day free trial eligible' : 'Free trial already used'}
                </span>
              </p>
            </div>
            {subscription.planId !== 'FREE' && !subscription.cancelAtPeriodEnd && (
              <Button variant="outline" size="sm" onClick={() => setCancelOpen(true)}>
                Cancel Subscription
              </Button>
            )}
          </div>
          <div className="grid sm:grid-cols-3 gap-3 pt-3 border-t border-white/[0.06] text-xs tabular-nums">
            <div>
              <p className="text-[#71717E]">Billing date / period end</p>
              <p className="text-[#F5F5F7] font-medium mt-0.5">{formatDateShort(subscription.currentPeriodEnd)}</p>
            </div>
            <div>
              <p className="text-[#71717E]">Renewal status</p>
              <p className="text-[#F5F5F7] font-medium mt-0.5">
                {subscription.cancelAtPeriodEnd
                  ? 'Ends after paid period'
                  : subscription.scheduledDowngradePlanId
                  ? `Downgrade → ${subscription.scheduledDowngradePlanId}`
                  : 'Auto-renewing (simulated)'}
              </p>
            </div>
            <div>
              <p className="text-[#71717E]">Goodwill credits</p>
              <p className="text-[#F5F5F7] font-medium mt-0.5">
                {subscription.goodwillDaysTotal > 0 ? `${subscription.goodwillDaysTotal} days added` : 'None'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Three-tier grid */}
      <div className="grid md:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const isCurrent = Boolean(account && currentPlanId === plan.id);
          const isUpgrade = plan.tierRank > currentRank;
          const isDowngrade = Boolean(account && plan.tierRank < currentRank);

          return (
            <div
              key={plan.id}
              className={`flex flex-col rounded-lg border p-6 bg-[#141418] ${
                plan.highlighted ? 'border-[#E13C40]/60' : 'border-white/[0.08]'
              }`}
            >
              <div className="space-y-2 pb-5 border-b border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold text-[#F5F5F7]">{plan.name}</h2>
                  {plan.highlighted && (
                    <span className="text-xs font-medium text-[#D4A95A]">Recommended</span>
                  )}
                </div>
                <p className="text-xs text-[#A4A4B2] leading-relaxed min-h-[32px]">{plan.tagline}</p>
                <div className="pt-2 flex items-baseline gap-1 tabular-nums">
                  <span className="font-display text-3xl font-bold text-[#F5F5F7]">
                    {plan.monthlyPriceInr === 0 ? '₹0' : `₹${plan.monthlyPriceInr}`}
                  </span>
                  <span className="text-xs text-[#71717E]">/ month</span>
                </div>
              </div>

              <div className="py-5 space-y-2.5 text-xs text-[#D1D1DA] flex-1">
                <div className="flex items-center justify-between py-1.5 border-b border-white/[0.05]">
                  <span className="text-[#71717E]">Video quality</span>
                  <span className="font-medium text-[#F5F5F7]">{plan.quality}</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-white/[0.05]">
                  <span className="text-[#71717E]">Concurrent streams</span>
                  <span className="font-mono font-medium text-[#F5F5F7] tabular-nums">{plan.maxStreams}</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-white/[0.05]">
                  <span className="text-[#71717E]">Max profiles</span>
                  <span className="font-mono font-medium text-[#F5F5F7] tabular-nums">{plan.maxProfiles}</span>
                </div>
                <ul className="pt-3 space-y-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-[#6FCF97] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3">
                {isCurrent ? (
                  <Button variant="outline" className="w-full" disabled>
                    Current Plan
                  </Button>
                ) : (
                  <Button
                    variant={plan.highlighted || isUpgrade ? 'primary' : 'outline'}
                    className="w-full"
                    onClick={() => {
                      if (!account) {
                        onRequireAuth();
                        return;
                      }
                      setSelectedPlan(plan);
                      setUseTrial(Boolean(account.freeTrialEligible && plan.id !== 'FREE'));
                    }}
                  >
                    {!account
                      ? `Choose ${plan.name}`
                      : isUpgrade
                      ? `Upgrade to ${plan.name}`
                      : isDowngrade
                      ? `Switch to ${plan.name}`
                      : `Select ${plan.name}`}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Simulated Payment History */}
      {account && payments.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F5F5F7]">Billing History (Simulated)</h3>
          <div className="overflow-x-auto border border-white/[0.08] rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                <tr>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Description</th>
                  <th className="py-3 px-4 font-medium">Method</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 text-xs text-[#A4A4B2] tabular-nums whitespace-nowrap">
                      {formatDateShort(p.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-sm text-[#F5F5F7]">{p.description}</td>
                    <td className="py-3 px-4 text-xs text-[#A4A4B2] whitespace-nowrap">{p.methodLabel}</td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          p.status === 'FAILED'
                            ? 'text-[#F59A9D] font-medium'
                            : p.status === 'SIMULATED'
                            ? 'text-[#D4A95A] font-medium'
                            : 'text-[#6FCF97] font-medium'
                        }
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm font-mono tabular-nums text-right text-[#F5F5F7]">
                      ₹{p.amountInr}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      <Modal
        open={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        title={`Confirm ${selectedPlan?.name || ''} plan`}
        subtitle="Prototype checkout — no real payment is charged."
        maxWidth="max-w-md"
      >
        {selectedPlan && (
          <form onSubmit={handleConfirmCheckout} className="space-y-4">
            <div className="rounded-md bg-[#111115] border border-white/[0.08] p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#A4A4B2]">Selected plan</span>
                <span className="font-semibold text-[#F5F5F7]">{selectedPlan.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A4A4B2]">Monthly rate</span>
                <span className="font-mono tabular-nums text-[#F5F5F7]">₹{selectedPlan.monthlyPriceInr}</span>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-white/[0.06]">
                <span className="text-[#71717E]">Change timing</span>
                <span className="text-[#D4A95A]">
                  {selectedPlan.tierRank > currentRank
                    ? 'Applies immediately (prorated)'
                    : 'Next billing cycle'}
                </span>
              </div>
              {loadingPreview ? (
                <p className="text-[11px] text-[#71717E] pt-1">Calculating proration preview…</p>
              ) : prorationPreview ? (
                <div className="pt-2 border-t border-white/[0.06] space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#A4A4B2]">
                      {useTrial ? 'Due today (free trial)' : 'Amount due today (preview)'}
                    </span>
                    <span className="font-mono font-semibold text-[#F5F5F7] tabular-nums">
                      ₹{useTrial ? 0 : prorationPreview.proratedChargeInr}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#71717E]">
                    <span>Timing</span>
                    <span className="text-[#D4A95A]">{prorationPreview.effectiveLabel}</span>
                  </div>
                  <p className="text-[11px] text-[#A4A4B2] leading-snug pt-0.5 tabular-nums">
                    {prorationPreview.isUpgrade
                      ? `Immediate upgrade from ${prorationPreview.currentPlan.name} with ${prorationPreview.remainingDays} day${prorationPreview.remainingDays === 1 ? '' : 's'} remaining in your current cycle.`
                      : prorationPreview.isDowngrade
                      ? `Scheduled downgrade from ${prorationPreview.currentPlan.name}; current benefits continue for ${prorationPreview.remainingDays} remaining day${prorationPreview.remainingDays === 1 ? '' : 's'}.`
                      : 'No additional prorated charge for this plan selection.'}
                  </p>
                </div>
              ) : null}
            </div>

            {selectedPlan.id !== 'FREE' && (
              <>
                <div className="space-y-2.5">
                  <Label>Payment method (simulated)</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { key: 'UPI' as const, label: 'UPI', Icon: Smartphone },
                      { key: 'CARD' as const, label: 'Card', Icon: CreditCard },
                      { key: 'NET_BANKING' as const, label: 'Net Banking', Icon: Landmark },
                    ].map(({ key, label, Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPaymentMethod(key)}
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                          paymentMethod === key
                            ? 'bg-[#E13C40]/15 border-[#E13C40] text-[#F5F5F7]'
                            : 'bg-[#111115] border-white/[0.08] text-[#A4A4B2] hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'UPI' && (
                  <div>
                    <Label htmlFor="sim-upi-id">UPI ID</Label>
                    <Input
                      id="sim-upi-id"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="name@okaxis"
                    />
                  </div>
                )}

                {paymentMethod === 'CARD' && (
                  <div>
                    <Label htmlFor="sim-card-last4">Card last 4 digits</Label>
                    <Input
                      id="sim-card-last4"
                      maxLength={4}
                      value={cardLast4}
                      onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="8821"
                    />
                    <p className="text-[11px] text-[#71717E] mt-1">
                      Try <span className="font-mono">4242</span> with free trial to test duplicate-trial protection.
                    </p>
                  </div>
                )}

                {paymentMethod === 'NET_BANKING' && (
                  <div>
                    <Label htmlFor="sim-bank">Select bank</Label>
                    <select
                      id="sim-bank"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full h-10 px-3 rounded-md bg-[#111115] border border-white/[0.12] text-sm text-[#F5F5F7]"
                    >
                      <option>HDFC Bank</option>
                      <option>ICICI Bank</option>
                      <option>State Bank of India</option>
                      <option>Axis Bank</option>
                      <option>Kotak Mahindra Bank</option>
                    </select>
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-xs text-[#D1D1DA] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useTrial}
                    onChange={(e) => setUseTrial(e.target.checked)}
                    className="mt-0.5 accent-[#E13C40]"
                  />
                  <span>
                    Apply 14-day free trial (one-time per eligible account & payment method)
                  </span>
                </label>

                <div className="rounded-md border border-white/[0.08] bg-[#111115] px-3 py-2.5 space-y-2">
                  <p className="text-[11px] font-medium text-[#A4A4B2]">Simulated Payment Outcome (Test Mode)</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSimulateFailure(false);
                        setCheckoutError(null);
                      }}
                      className={`py-1.5 rounded text-xs font-medium border cursor-pointer transition-colors ${
                        !simulateFailure
                          ? 'bg-[#142018] border-[#6FCF97]/60 text-[#C7F0D3]'
                          : 'bg-[#141418] border-white/[0.08] text-[#A4A4B2] hover:text-white'
                      }`}
                    >
                      Simulate Success
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSimulateFailure(true);
                        setCheckoutError(null);
                      }}
                      className={`py-1.5 rounded text-xs font-medium border cursor-pointer transition-colors ${
                        simulateFailure
                          ? 'bg-[#261416] border-[#E13C40] text-[#F59A9D]'
                          : 'bg-[#141418] border-white/[0.08] text-[#A4A4B2] hover:text-white'
                      }`}
                    >
                      Simulate Failure
                    </button>
                  </div>
                </div>
              </>
            )}

            {checkoutError && (
              <p role="alert" className="text-xs text-[#F59A9D] bg-[#261416] border border-[#E13C40]/40 rounded-md px-3 py-2">
                {checkoutError}
              </p>
            )}

            <div className="flex items-center gap-2 text-xs text-[#A4A4B2] bg-[#141418] border border-white/[0.08] rounded-md px-3 py-2">
              <ShieldCheck className="w-4 h-4 text-[#6FCF97] shrink-0" />
              <span>Simulated payment confirmation only. Entitlements update only after payment succeeds.</span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setSelectedPlan(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy
                  ? 'Processing...'
                  : simulateFailure
                  ? 'Test Declined Payment'
                  : useTrial
                  ? 'Start Free Trial'
                  : 'Confirm Plan Change'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel subscription?"
        message={`Your ${currentPlanId} plan will remain active until ${subscription ? formatDateShort(subscription.currentPeriodEnd) : 'the end of your billing cycle'}, then automatically return to Free.`}
        confirmLabel="Cancel Subscription"
        danger
        onConfirm={handleCancelSubscription}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
