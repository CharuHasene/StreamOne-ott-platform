export type Role = 'VIEWER' | 'ADMIN' | 'CONTENT_OPS' | 'MARKETING' | 'SUPPORT';
export type PlanTier = 'FREE' | 'BASIC' | 'PREMIUM';
export type ProfileType = 'ADULT' | 'KIDS';
export type TitleType = 'MOVIE' | 'SERIES';
export type PublicationStatus = 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'UNPUBLISHED';
export type AgeRating = 'U' | 'U/A 7+' | 'U/A 13+' | 'U/A 16+' | 'A 18+';
export type Language = 'English' | 'Tamil' | 'Telugu' | 'Hindi';
export type TerritoryCode = 'IN' | 'US' | 'GB' | 'SG';
export type SubscriptionStatus = 'ACTIVE' | 'TRIALING' | 'CANCELLED' | 'EXPIRED';

export interface Plan {
  id: PlanTier;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  monthlyPriceUsd: number;
  quality: string;
  maxStreams: number;
  maxProfiles: number;
  tierRank: number;
  features: string[];
  highlighted?: boolean;
}

export interface Profile {
  id: string;
  accountId: string;
  name: string;
  avatarKey: string;
  type: ProfileType;
  preferredLanguages: Language[];
  favoriteGenres?: string[];
  maxAgeRating?: AgeRating;
  allowedGenres?: string[];
  dailyWatchLimitMinutes?: number;
  todayWatchMinutes?: number;
  dateOfBirth?: string;
  createdAt: string;
}

export interface Subscription {
  id: string;
  accountId: string;
  planId: PlanTier;
  status: SubscriptionStatus;
  startDate: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  scheduledDowngradePlanId: PlanTier | null;
  trialUsed: boolean;
  goodwillDaysTotal: number;
  lastPaymentMethodToken?: string;
}

export interface Payment {
  id: string;
  accountId: string;
  amountInr: number;
  type: 'SUBSCRIPTION' | 'UPGRADE_PRORATION' | 'TRIAL_START' | 'GOODWILL_CREDIT';
  planId: PlanTier;
  status: 'SUCCEEDED' | 'SIMULATED' | 'FAILED';
  methodLabel: string;
  description: string;
  createdAt: string;
}

export interface Account {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  territory: TerritoryCode;
  parentalPinHash?: string;
  hasParentalPin: boolean;
  freeTrialEligible: boolean;
  personalizationConsent?: boolean;
  privacyMarketingEmails?: boolean;
  dataExportRequestedAt?: string;
  deletionRequestedAt?: string;
  status?: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
}

export interface SafeAccount extends Account {
  subscription: Subscription;
  profiles: Profile[];
}

export interface RightsWindow {
  territories: TerritoryCode[];
  startDate: string;
  endDate: string;
  publishAt: string;
  status: PublicationStatus;
}

export interface AlternatePoster {
  url: string;
  label?: string;
  language?: Language;
  category?: string;
}

export interface Episode {
  id: string;
  seasonId: string;
  number: number;
  title: string;
  synopsis: string;
  durationMinutes: number;
  videoUrl: string;
  subtitleLabel?: string;
  introStartSeconds?: number;
  introEndSeconds?: number;
  recapSummary?: string;
}

export interface Season {
  id: string;
  number: number;
  title: string;
  episodes: Episode[];
}

export interface PosterTheme {
  baseColor: string;
  secondaryColor: string;
  accentColor: string;
  motif: 'horizon' | 'noir' | 'geometric' | 'wave' | 'arch' | 'prism' | 'eclipse' | 'grid' | 'crest' | 'flame';
  tagline?: string;
}

export interface Title {
  id: string;
  slug: string;
  title: string;
  type: TitleType;
  description: string;
  releaseYear: number;
  durationMinutes: number; // for movies or average episode
  language: Language;
  genres: string[];
  cast: string[];
  director: string;
  ageRating: AgeRating;
  requiredTier: PlanTier;
  ratingScore: number;
  posterUrl?: string; // local /src/assets/images/... if generated
  backdropUrl?: string;
  alternatePosters?: AlternatePoster[];
  posterTheme: PosterTheme;
  videoUrl: string;
  trailerUrl?: string;
  introStartSeconds?: number;
  introEndSeconds?: number;
  recapSummary?: string;
  moodTags?: string[];
  subtitleTracks?: { lang: string; label: string }[];
  isFeatured?: boolean;
  isKidsFriendly: boolean;
  rights: RightsWindow;
  seasons?: Season[];
  createdAt: string;
  updatedAt: string;
  // Computed availability flag sent on viewer responses
  availabilityState?: 'AVAILABLE' | 'SCHEDULED' | 'EXPIRED' | 'UNPUBLISHED' | 'GEO_BLOCKED';
}

export interface Rail {
  id: string;
  slug: string;
  name: string;
  description: string;
  order: number;
  isVisible: boolean;
  titleIds: string[];
}

export interface WatchProgress {
  id: string;
  accountId: string;
  profileId: string;
  titleId: string;
  episodeId?: string;
  positionSeconds: number;
  durationSeconds: number;
  percentComplete: number;
  updatedAt: string;
}

export interface WatchlistEntry {
  id: string;
  accountId: string;
  profileId: string;
  titleId: string;
  addedAt: string;
  title?: Title;
  unavailable?: boolean;
}

export interface Device {
  id: string;
  accountId: string;
  name: string;
  deviceType: 'TV' | 'WEB' | 'MOBILE' | 'TABLET';
  location: string;
  lastActiveAt: string;
}

export interface StreamSession {
  id: string;
  accountId: string;
  profileId: string;
  deviceId: string;
  deviceName: string;
  deviceType: 'TV' | 'WEB' | 'MOBILE' | 'TABLET';
  titleId: string;
  titleName: string;
  episodeId?: string;
  startedAt: string;
  lastHeartbeatAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: Role;
  action: string;
  targetType: 'SUBSCRIPTION' | 'TITLE' | 'RAIL' | 'RIGHTS' | 'ACCOUNT' | 'CAMPAIGN' | 'PROFILE' | 'PRIVACY' | 'PLAYBACK';
  targetId: string;
  reasonCode?: string;
  notes?: string;
  createdAt: string;
}

export type EntitlementReasonCode =
  | 'ALLOWED'
  | 'AUTH_REQUIRED'
  | 'SUBSCRIPTION_INACTIVE'
  | 'PLAN_UPGRADE_REQUIRED'
  | 'GEO_RESTRICTED'
  | 'RIGHTS_EXPIRED'
  | 'NOT_YET_PUBLISHED'
  | 'UNPUBLISHED'
  | 'KIDS_PROFILE_RESTRICTED'
  | 'WATCH_TIME_LIMIT_EXCEEDED'
  | 'PARENTAL_PIN_REQUIRED'
  | 'CONCURRENT_STREAM_LIMIT';

export interface EntitlementResult {
  allowed: boolean;
  code: EntitlementReasonCode;
  headline: string;
  message: string;
  requiredTier?: PlanTier;
  currentTier?: PlanTier;
  activeSessions?: StreamSession[];
  maxStreams?: number;
  requiresPin?: boolean;
  checks: {
    label: string;
    passed: boolean;
    detail: string;
  }[];
}

export interface ContinueWatchingItem {
  progress: WatchProgress;
  title: Title;
  episode?: Episode;
}

export interface MoodRecommendationItem {
  title: Title;
  score: number;
  reason: string;
}

export interface ViewingReminder {
  id: string;
  accountId: string;
  titleId: string;
  createdAt: string;
  notified?: boolean;
  title?: Title;
}

export interface WatchPartyParticipant {
  accountId: string;
  profileId: string;
  name: string;
  avatarKey: string;
  isHost: boolean;
  joinedAt: string;
}

export interface WatchPartyMessage {
  id: string;
  senderName: string;
  senderId: string;
  text: string;
  createdAt: string;
  isSystem?: boolean;
}

export interface WatchPartyRoom {
  code: string;
  titleId: string;
  titleName: string;
  episodeId?: string;
  hostAccountId: string;
  hostName: string;
  playbackState: 'PAUSED' | 'PLAYING';
  positionSeconds: number;
  updatedAt: string;
  participants: WatchPartyParticipant[];
  messages: WatchPartyMessage[];
}

export interface ViewingInsights {
  isPartiallySample: boolean;
  totalWatchHours: number;
  moviesWatched: number;
  episodesWatched: number;
  favouriteGenres: { genre: string; count: number; minutes: number }[];
  languages: { language: string; minutes: number }[];
  monthlyActivity: { month: string; hours: number }[];
  recentlyWatched: { title: Title; percentComplete: number; updatedAt: string; positionSeconds: number }[];
}

export interface AnalyticsSummary {
  isSampleData: true;
  kpis: {
    totalRegisteredUsers: number;
    activeSubscribers: number;
    freeSubscribers: number;
    basicSubscribers: number;
    premiumSubscribers: number;
    upgrades: number;
    newSubscribers: number;
    cancellations: number;
    churnRatePercent: number;
    totalWatchMinutes: number;
    avgWatchMinutesPerSubscriber: number;
    upcomingReleases: number;
    monthlyRevenueInr: number;
    downgrades: number;
    activeSessions: number;
    playbackFailures: number;
  };
  dateRange?: string;
  monthlyTrend: {
    month: string;
    active: number;
    newSubs: number;
    cancellations: number;
    watchMinutes: number;
  }[];
  planDistribution: {
    plan: string;
    subscribers: number;
    revenueShare: number;
  }[];
  topGenres: {
    genre: string;
    watchMinutes: number;
    titles: number;
  }[];
  popularLanguages: {
    language: string;
    watchMinutes: number;
  }[];
  mostWatched: {
    titleId: string;
    title: string;
    language: string;
    type: string;
    minutes: number;
    completionRate: number;
  }[];
  mostWatchedSeries: {
    titleId: string;
    title: string;
    language: string;
    minutes: number;
    completionRate: number;
  }[];
}

export type CampaignStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'EXPIRED';
export type CampaignType = 'BANNER' | 'FREE_TRIAL' | 'OFFER' | 'FEATURED';

export interface Campaign {
  id: string;
  title: string;
  description: string;
  bannerUrl?: string;
  offerCode?: string;
  campaignType: CampaignType;
  featuredTitleIds: string[];
  startDate: string;
  endDate: string;
  status: CampaignStatus;
  impressions: number;
  clicks: number;
  conversions: number;
  createdAt: string;
  updatedAt: string;
}

export interface LoginEvent {
  id: string;
  accountId: string;
  email: string;
  role: Role;
  userAgent?: string;
  status: 'SUCCESS' | 'FAILED';
  createdAt: string;
}

export interface AccountRequest {
  id: string;
  accountId: string;
  type: 'DATA_EXPORT' | 'ACCOUNT_DELETE';
  status: 'RECEIVED' | 'PROCESSING' | 'COMPLETED';
  createdAt: string;
}

export interface AcceptanceTestResult {
  id: string;
  name: string;
  expected: string;
  actual: string;
  passed: boolean;
  status: 'PASS' | 'FAIL';
  executedAt: string;
}

export interface SystemMonitoring {
  activeSessions: number;
  playbackStartFailures: number;
  authFailures: number;
  avgResponseMs: number;
  requestsTracked: number;
  concurrentLimitHits: number;
  sampleNote: string;
}

export interface ProrationPreview {
  currentPlan: Plan;
  targetPlan: Plan;
  remainingDays: number;
  isUpgrade: boolean;
  isDowngrade: boolean;
  isSamePlan: boolean;
  proratedChargeInr: number;
  effectiveLabel: string;
}

export interface ViewerDashboardData {
  account: SafeAccount;
  profile: Profile;
  plan: Plan;
  personalizationEnabled: boolean;
  continueWatching: ContinueWatchingItem[];
  watchlist: WatchlistEntry[];
  recentlyWatched: { title: Title; percentComplete: number; updatedAt: string; positionSeconds: number }[];
  recommendations: Title[];
  becauseYouWatched: { anchorTitle: Title; titles: Title[] } | null;
  trending: Title[];
  upcoming: { title: Title; reminded: boolean }[];
  notifications: (ViewingReminder & { title: Title })[];
  stats: {
    totalWatchHours: number;
    moviesWatched: number;
    episodesWatched: number;
    favouriteGenres: string[];
    preferredLanguages: string[];
  };
}

