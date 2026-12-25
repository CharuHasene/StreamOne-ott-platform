import type {
  Account,
  AgeRating,
  EntitlementResult,
  Profile,
  TerritoryCode,
  Title,
} from '../shared/types';
import { store } from './store';

const RATING_RANK: Record<AgeRating, number> = {
  'U': 0,
  'U/A 7+': 1,
  'U/A 13+': 2,
  'U/A 16+': 3,
  'A 18+': 4,
};

interface EvaluateEntitlementInput {
  account: (Account & { passwordHash: string }) | null;
  profile: Profile | null;
  title: Title;
  deviceId?: string;
  pinVerified?: boolean;
  territoryOverride?: TerritoryCode;
}

/**
 * Smart Content Entitlement Engine (Server-Authoritative)
 * Validates all 7 playback gates before issuing playback permission:
 * 1. Authentication & active subscription
 * 2. Plan tier access
 * 3. Geographic territory availability
 * 4. Rights window & publication status
 * 5. Profile age appropriateness (Kids restriction)
 * 6. Parental PIN check (for mature titles when PIN is set & profile requires verification)
 * 7. Concurrent stream limit
 */
export function evaluateEntitlement(input: EvaluateEntitlementInput): EntitlementResult {
  const { account, profile, title, deviceId, pinVerified } = input;
  const checks: EntitlementResult['checks'] = [];
  const territory = input.territoryOverride || account?.territory || 'IN';

  // Gate 0: Authentication
  if (!account) {
    checks.push({
      label: 'Account Sign-In',
      passed: false,
      detail: 'Sign in required to start playback.',
    });
    return {
      allowed: false,
      code: 'AUTH_REQUIRED',
      headline: 'Sign in to watch',
      message: 'Create a free StreamOne account or sign in to start watching this title and save your progress.',
      requiredTier: title.requiredTier,
      checks,
    };
  }

  const subscription = store.ensureSubscription(account.id);
  const currentPlan = store.state.plans.find((p) => p.id === subscription.planId) || store.state.plans[0];
  const requiredPlan = store.state.plans.find((p) => p.id === title.requiredTier) || store.state.plans[0];

  // Gate 1: Active subscription check (cancelled stays active until currentPeriodEnd)
  const periodActive = Date.parse(subscription.currentPeriodEnd) > Date.now();
  const subActive =
    (subscription.status === 'ACTIVE' || subscription.status === 'TRIALING' || subscription.status === 'CANCELLED') &&
    periodActive;

  checks.push({
    label: 'Subscription Active',
    passed: subActive,
    detail: subActive
      ? subscription.cancelAtPeriodEnd
        ? `${currentPlan.name} active until ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}`
        : `${currentPlan.name} plan active`
      : 'Subscription expired or inactive',
  });

  if (!subActive) {
    return {
      allowed: false,
      code: 'SUBSCRIPTION_INACTIVE',
      headline: 'Subscription inactive',
      message: 'Your subscription period has ended. Renew your plan to resume playback.',
      currentTier: subscription.planId,
      requiredTier: title.requiredTier,
      checks,
    };
  }

  // Gate 2: Plan tier check
  const tierAllowed = currentPlan.tierRank >= requiredPlan.tierRank;
  checks.push({
    label: 'Plan Entitlement',
    passed: tierAllowed,
    detail: tierAllowed
      ? `Included in ${currentPlan.name}`
      : `Requires ${requiredPlan.name} (you have ${currentPlan.name})`,
  });

  // Gate 3: Territory availability
  const geoAllowed = title.rights.territories.includes(territory);
  checks.push({
    label: 'Territory Availability',
    passed: geoAllowed,
    detail: geoAllowed
      ? `Licensed in ${territory}`
      : `Not available in ${territory} (licensed: ${title.rights.territories.join(', ')})`,
  });

  // Gate 4: Rights window & publication status
  const availState = store.computeAvailabilityState(title, territory);
  const rightsWindowOpen = availState !== 'EXPIRED' && availState !== 'SCHEDULED' && availState !== 'UNPUBLISHED';
  checks.push({
    label: 'Rights Window',
    passed: rightsWindowOpen,
    detail:
      availState === 'EXPIRED'
        ? `Rights expired on ${new Date(title.rights.endDate).toLocaleDateString()}`
        : availState === 'SCHEDULED'
        ? `Scheduled for ${new Date(title.rights.publishAt).toLocaleString()}`
        : availState === 'UNPUBLISHED'
        ? 'Currently unpublished'
        : `Active until ${new Date(title.rights.endDate).toLocaleDateString()}`,
  });

  // Gate 5: Profile age appropriateness + Parental allowed genres + Daily viewing time limit
  const isKids = profile?.type === 'KIDS';
  const maxAllowedRatingRank = profile?.maxAgeRating
    ? RATING_RANK[profile.maxAgeRating]
    : isKids
    ? RATING_RANK['U/A 7+']
    : RATING_RANK['A 18+'];
  const titleRatingRank = RATING_RANK[title.ageRating] ?? 2;
  const ratingAllowed = (!isKids || title.isKidsFriendly) && titleRatingRank <= maxAllowedRatingRank;
  const genreRestricted =
    Boolean(isKids && profile?.allowedGenres && profile.allowedGenres.length > 0) &&
    !title.genres.some((g) => profile!.allowedGenres!.includes(g));
  const ageAllowed = ratingAllowed && !genreRestricted;

  checks.push({
    label: 'Profile Rating Check',
    passed: ageAllowed,
    detail: genreRestricted
      ? `Genres (${title.genres.join(', ')}) blocked by parental controls`
      : ageAllowed
      ? `Suitable for ${profile?.name || 'profile'} (${title.ageRating})`
      : `Rated ${title.ageRating} — restricted by profile controls`,
  });

  // Daily viewing time limit check
  const dailyLimit = profile?.dailyWatchLimitMinutes || 0;
  const todayUsed = profile?.todayWatchMinutes || 0;
  const timeLimitOk = dailyLimit === 0 || todayUsed < dailyLimit;
  if (dailyLimit > 0) {
    checks.push({
      label: 'Daily Time Limit',
      passed: timeLimitOk,
      detail: `${todayUsed} of ${dailyLimit} min used today`,
    });
  }

  // Gate 6: Parental PIN for mature titles (18+)
  const needsPin = !isKids && title.ageRating === 'A 18+' && account.hasParentalPin && !pinVerified;
  checks.push({
    label: 'Parental Controls',
    passed: !needsPin,
    detail: needsPin ? 'Parental PIN required for A 18+ content' : 'Cleared for viewing',
  });

  // Gate 7: Concurrent stream limit
  const activeSessions = store.state.streamSessions.filter((s) => s.accountId === account.id);
  const alreadyStreamingThisDevice = deviceId
    ? activeSessions.some((s) => s.deviceId === deviceId)
    : false;
  const effectiveCount = alreadyStreamingThisDevice ? activeSessions.length : activeSessions.length + 1;
  const streamLimitOk = effectiveCount <= currentPlan.maxStreams;

  checks.push({
    label: 'Concurrent Streams',
    passed: streamLimitOk,
    detail: `${activeSessions.length} of ${currentPlan.maxStreams} active screens in use`,
  });

  // Return prioritized failure reason
  if (!rightsWindowOpen) {
    if (availState === 'EXPIRED') {
      return {
        allowed: false,
        code: 'RIGHTS_EXPIRED',
        headline: 'No longer available',
        message: `The licensing window for "${title.title}" ended on ${new Date(title.rights.endDate).toLocaleDateString()}.`,
        currentTier: subscription.planId,
        requiredTier: title.requiredTier,
        checks,
      };
    }
    if (availState === 'SCHEDULED') {
      return {
        allowed: false,
        code: 'NOT_YET_PUBLISHED',
        headline: 'Coming soon',
        message: `"${title.title}" is scheduled to premiere on ${new Date(title.rights.publishAt).toLocaleString()}.`,
        currentTier: subscription.planId,
        requiredTier: title.requiredTier,
        checks,
      };
    }
    return {
      allowed: false,
      code: 'UNPUBLISHED',
      headline: 'Title unavailable',
      message: 'This title is currently unpublished by StreamOne content operations.',
      currentTier: subscription.planId,
      requiredTier: title.requiredTier,
      checks,
    };
  }

  if (!geoAllowed) {
    return {
      allowed: false,
      code: 'GEO_RESTRICTED',
      headline: 'Not available in your region',
      message: `"${title.title}" is not licensed for streaming in ${territory}.`,
      currentTier: subscription.planId,
      requiredTier: title.requiredTier,
      checks,
    };
  }

  if (!ageAllowed) {
    return {
      allowed: false,
      code: 'KIDS_PROFILE_RESTRICTED',
      headline: genreRestricted ? 'Genre restricted on profile' : 'Restricted on Kids profile',
      message: genreRestricted
        ? `"${title.title}" is outside the allowed genres configured in Parental Controls.`
        : `"${title.title}" is rated ${title.ageRating}. Adjust Parental Controls or switch to an adult profile with your PIN to watch.`,
      currentTier: subscription.planId,
      requiredTier: title.requiredTier,
      checks,
    };
  }

  if (!timeLimitOk) {
    return {
      allowed: false,
      code: 'WATCH_TIME_LIMIT_EXCEEDED',
      headline: 'Daily viewing limit reached',
      message: `${profile?.name || 'This profile'} has reached the configured daily limit of ${dailyLimit} minutes. A parent can adjust this limit in Parental Controls.`,
      currentTier: subscription.planId,
      requiredTier: title.requiredTier,
      checks,
    };
  }

  if (!tierAllowed) {
    return {
      allowed: false,
      code: 'PLAN_UPGRADE_REQUIRED',
      headline: `${requiredPlan.name} plan required`,
      message: `This title is available with the ${requiredPlan.name} plan. Upgrade your subscription to enjoy this content.`,
      currentTier: subscription.planId,
      requiredTier: title.requiredTier,
      checks,
    };
  }

  if (needsPin) {
    return {
      allowed: false,
      code: 'PARENTAL_PIN_REQUIRED',
      headline: 'Parental PIN required',
      message: `Enter your 4-digit parental PIN to watch "${title.title}" (${title.ageRating}).`,
      currentTier: subscription.planId,
      requiredTier: title.requiredTier,
      requiresPin: true,
      checks,
    };
  }

  if (!streamLimitOk) {
    return {
      allowed: false,
      code: 'CONCURRENT_STREAM_LIMIT',
      headline: 'Too many active screens',
      message: `Your ${currentPlan.name} plan allows ${currentPlan.maxStreams} concurrent stream${currentPlan.maxStreams > 1 ? 's' : ''}. Disconnect an active device or upgrade your plan to watch here.`,
      currentTier: subscription.planId,
      requiredTier: title.requiredTier,
      activeSessions,
      maxStreams: currentPlan.maxStreams,
      checks,
    };
  }

  return {
    allowed: true,
    code: 'ALLOWED',
    headline: 'Ready to play',
    message: `Authorized under ${currentPlan.name} (${currentPlan.quality}).`,
    currentTier: subscription.planId,
    requiredTier: title.requiredTier,
    maxStreams: currentPlan.maxStreams,
    activeSessions,
    checks,
  };
}
