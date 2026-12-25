import type {
  AcceptanceTestResult,
  AccountRequest,
  AnalyticsSummary,
  AuditLog,
  Campaign,
  ContinueWatchingItem,
  Device,
  EntitlementResult,
  Episode,
  LoginEvent,
  MoodRecommendationItem,
  Payment,
  Plan,
  PlanTier,
  Profile,
  ProrationPreview,
  Rail,
  Role,
  SafeAccount,
  StreamSession,
  Subscription,
  SystemMonitoring,
  TerritoryCode,
  Title,
  ViewerDashboardData,
  ViewingInsights,
  ViewingReminder,
  WatchPartyMessage,
  WatchPartyRoom,
  WatchProgress,
  WatchlistEntry,
} from '../../shared/types';
import { getOrCreateBrowserDeviceId } from '../lib/utils';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';

// Token stays strictly in JS memory for security (never written to localStorage)
let authToken: string | null = null;
let activeProfileId: string | null = null;

export function setApiToken(token: string | null) {
  authToken = token;
}

export function getApiToken(): string | null {
  return authToken;
}

export function setApiProfileId(profileId: string | null) {
  activeProfileId = profileId;
}

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-device-id': getOrCreateBrowserDeviceId(),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (activeProfileId) headers['x-profile-id'] = activeProfileId;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }

  if (!res.ok) {
    throw new ApiError(
      (json.error as string) || (json.message as string) || `Request failed (${res.status})`,
      res.status,
      json
    );
  }
  return json as T;
}

export interface HomeCatalogResponse {
  hero: Title | null;
  heroSlides: Title[];
  rails: (Rail & { titles: Title[] })[];
  continueWatching: ContinueWatchingItem[];
  recommendations: Title[];
  isKidsProfile: boolean;
  territory: TerritoryCode;
}

export interface TitleDetailResponse {
  title: Title;
  similar: Title[];
  savedProgress: WatchProgress | null;
  inWatchlist: boolean;
  entitlement: EntitlementResult;
}

export interface SupportCustomerDetail {
  customer: SafeAccount;
  devices: Device[];
  activeSessions: StreamSession[];
  payments: Payment[];
  watchHistory: {
    id: string;
    profileName: string;
    titleName: string;
    percentComplete: number;
    positionSeconds: number;
    durationSeconds: number;
    updatedAt: string;
  }[];
  auditLogs: AuditLog[];
  issues?: { code: string; severity: 'WARN' | 'INFO'; summary: string }[];
}

export const api = {
  // Auth
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    territory: TerritoryCode;
    parentalPin?: string;
  }) => request<{ token: string; account: SafeAccount }>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  login: (email: string, password: string) =>
    request<{ token: string; account: SafeAccount }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  forgotPassword: (email: string) =>
    request<{ ok: boolean; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  me: () => request<{ account: SafeAccount }>('/auth/me'),

  // Profiles
  listProfiles: () => request<{ profiles: Profile[] }>('/profiles'),
  createProfile: (payload: { name: string; type: 'ADULT' | 'KIDS'; avatarKey: string; preferredLanguages?: string[] }) =>
    request<{ profile: Profile }>('/profiles', { method: 'POST', body: JSON.stringify(payload) }),
  updateProfile: (id: string, payload: Partial<Profile>) =>
    request<{ profile: Profile }>(`/profiles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteProfile: (id: string) => request<{ ok: boolean }>(`/profiles/${id}`, { method: 'DELETE' }),
  verifyPin: (pin: string) =>
    request<{ valid: boolean }>('/profiles/verify-pin', { method: 'POST', body: JSON.stringify({ pin }) }),
  setParentalPin: (pin: string) =>
    request<{ ok: boolean; account: SafeAccount }>('/account/parental-pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
  updateProfileParental: (
    id: string,
    payload: {
      pin?: string;
      maxAgeRating?: string;
      allowedGenres?: string[];
      favoriteGenres?: string[];
      dailyWatchLimitMinutes?: number;
      resetTodayUsage?: boolean;
    }
  ) => request<{ profile: Profile }>(`/profiles/${id}/parental`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateTerritory: (territory: TerritoryCode) =>
    request<{ ok: boolean; account: SafeAccount }>('/account/territory', {
      method: 'PUT',
      body: JSON.stringify({ territory }),
    }),
  updateAccountProfile: (payload: { fullName?: string; territory?: TerritoryCode }) =>
    request<{ ok: boolean; account: SafeAccount }>('/account/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>('/account/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  updatePrivacy: (payload: { personalizationConsent?: boolean; privacyMarketingEmails?: boolean }) =>
    request<{ ok: boolean; account: SafeAccount }>('/account/privacy', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  exportPrivacyData: () =>
    request<Record<string, unknown>>('/account/privacy/export'),
  submitPrivacyRequest: (type: 'DATA_EXPORT' | 'ACCOUNT_DELETE') =>
    request<{ request: AccountRequest; account: SafeAccount }>('/account/privacy/request', {
      method: 'POST',
      body: JSON.stringify({ type }),
    }),
  getLoginActivity: () =>
    request<{ events: LoginEvent[]; devices: Device[]; requests: AccountRequest[] }>('/account/login-activity'),
  getViewerDashboard: () => request<ViewerDashboardData>('/viewer/dashboard'),

  // Catalog
  getPlans: () => request<{ plans: Plan[] }>('/plans'),
  getHomeCatalog: () => request<HomeCatalogResponse>('/catalog/home'),
  getActiveCampaigns: () => request<{ campaigns: Campaign[] }>('/marketing/active'),
  searchCatalog: (params: { q?: string; type?: string; language?: string; genre?: string; year?: string; ageRating?: string }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.type && params.type !== 'ALL') sp.set('type', params.type);
    if (params.language && params.language !== 'ALL') sp.set('language', params.language);
    if (params.genre && params.genre !== 'ALL') sp.set('genre', params.genre);
    if (params.year && params.year !== 'ALL') sp.set('year', params.year);
    if (params.ageRating && params.ageRating !== 'ALL') sp.set('ageRating', params.ageRating);
    return request<{ results: Title[]; query: string; isKidsProfile: boolean }>(`/catalog/search?${sp.toString()}`);
  },
  getSearchSuggestions: (q: string) =>
    request<{ suggestions: string[] }>(`/catalog/suggestions?q=${encodeURIComponent(q)}`),
  getTitleDetail: (id: string) => request<TitleDetailResponse>(`/titles/${id}`),
  checkEntitlement: (id: string, pinVerified = false) =>
    request<{ entitlement: EntitlementResult }>(`/titles/${id}/entitlement?pinVerified=${pinVerified}`),
  getUpcoming: () =>
    request<{ items: { title: Title; reminded: boolean }[]; notifications: (ViewingReminder & { title: Title })[] }>(
      '/catalog/upcoming'
    ),
  getReminders: () => request<{ reminders: ViewingReminder[] }>('/reminders'),
  addReminder: (titleId: string) =>
    request<{ reminder: ViewingReminder; reminded: boolean }>('/reminders', {
      method: 'POST',
      body: JSON.stringify({ titleId }),
    }),
  removeReminder: (titleId: string) =>
    request<{ ok: boolean; reminded: boolean }>(`/reminders/${titleId}`, { method: 'DELETE' }),
  getMoodRecommendations: (mood: string) =>
    request<{ mood: string; items: MoodRecommendationItem[]; engine: string }>('/recommendations/mood', {
      method: 'POST',
      body: JSON.stringify({ mood }),
    }),
  getInsights: () => request<ViewingInsights>('/insights'),

  // Watch Party (SSE + REST)
  listWatchParties: () => request<{ rooms: WatchPartyRoom[] }>('/watch-party'),
  createWatchParty: (payload: { titleId: string; episodeId?: string; pinVerified?: boolean }) =>
    request<{ room: WatchPartyRoom }>('/watch-party', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getWatchParty: (code: string) => request<{ room: WatchPartyRoom; title: Title | null }>(`/watch-party/${encodeURIComponent(code)}`),
  joinWatchParty: (code: string, pinVerified = false) =>
    request<{ room: WatchPartyRoom; title: Title | null }>(`/watch-party/${encodeURIComponent(code)}/join`, {
      method: 'POST',
      body: JSON.stringify({ pinVerified }),
    }),
  controlWatchParty: (code: string, action: 'PLAY' | 'PAUSE' | 'SEEK', positionSeconds: number) =>
    request<{ room: WatchPartyRoom }>(`/watch-party/${encodeURIComponent(code)}/control`, {
      method: 'POST',
      body: JSON.stringify({ action, positionSeconds }),
    }),
  sendWatchPartyChat: (code: string, text: string) =>
    request<{ message: WatchPartyMessage }>(`/watch-party/${encodeURIComponent(code)}/chat`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  leaveWatchParty: (code: string) =>
    request<{ ok: boolean }>(`/watch-party/${encodeURIComponent(code)}/leave`, { method: 'POST' }),
  getWatchPartyStreamUrl: (code: string) =>
    `${API_BASE}/watch-party/${encodeURIComponent(code)}/stream?token=${encodeURIComponent(authToken || '')}`,

  // Watchlist & history
  getWatchlist: () => request<{ items: WatchlistEntry[] }>('/watchlist'),
  addToWatchlist: (titleId: string) =>
    request<{ ok: boolean; inWatchlist: boolean }>('/watchlist', {
      method: 'POST',
      body: JSON.stringify({ titleId }),
    }),
  removeFromWatchlist: (titleId: string) =>
    request<{ ok: boolean; inWatchlist: boolean }>(`/watchlist/${titleId}`, { method: 'DELETE' }),
  getHistory: () => request<{ items: { progress: WatchProgress; title: Title }[] }>('/history'),
  saveProgress: (payload: {
    titleId: string;
    episodeId?: string;
    positionSeconds: number;
    durationSeconds: number;
  }) =>
    request<{ progress: WatchProgress; removedFromContinueWatching: boolean }>('/progress', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Playback & streams
  getSessions: () => request<{ sessions: StreamSession[]; maxStreams: number; planName: string }>('/sessions'),
  disconnectSession: (id: string) => request<{ ok: boolean }>(`/sessions/${id}`, { method: 'DELETE' }),
  disconnectAllSessions: () => request<{ ok: boolean; removedCount: number }>('/sessions', { method: 'DELETE' }),
  startPlayback: (payload: {
    titleId: string;
    episodeId?: string;
    deviceName?: string;
    pinVerified?: boolean;
  }) =>
    request<{ session: StreamSession; entitlement: EntitlementResult; resumeSeconds: number }>('/playback/start', {
      method: 'POST',
      body: JSON.stringify({ ...payload, deviceId: getOrCreateBrowserDeviceId() }),
    }),
  heartbeatPlayback: (sessionId: string) =>
    request<{ ok: boolean; lastHeartbeatAt: string }>('/playback/heartbeat', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    }),
  stopPlayback: (sessionId: string) =>
    request<{ ok: boolean }>('/playback/stop', { method: 'POST', body: JSON.stringify({ sessionId }) }),

  // Subscription
  getSubscription: () =>
    request<{ subscription: Subscription; plan: Plan; payments: Payment[]; sessions: StreamSession[] }>('/subscription'),
  getProrationPreview: (planId: PlanTier) =>
    request<{ preview: ProrationPreview }>(`/subscription/proration-preview?planId=${encodeURIComponent(planId)}`),
  checkoutSubscription: (payload: {
    planId: PlanTier;
    useFreeTrial?: boolean;
    simulateFailure?: boolean;
    paymentMethodType?: 'UPI' | 'CARD' | 'NET_BANKING';
    paymentMethodToken?: string;
    methodLabel?: string;
  }) =>
    request<{ subscription: Subscription; payment?: Payment; message: string }>('/subscription/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  cancelSubscription: () =>
    request<{ subscription: Subscription; message: string }>('/subscription/cancel', { method: 'POST' }),

  // Admin CMS
  adminOverview: () =>
    request<{
      stats: {
        totalTitles: number;
        published: number;
        scheduled: number;
        unpublished: number;
        expired: number;
        activeSubscribers: number;
      };
      recentActivity: AuditLog[];
    }>('/admin/overview'),
  adminListTitles: () => request<{ titles: Title[] }>('/admin/titles'),
  adminCreateTitle: (payload: Record<string, unknown>) =>
    request<{ title: Title }>('/admin/titles', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateTitle: (id: string, payload: Record<string, unknown>) =>
    request<{ title: Title }>(`/admin/titles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  adminUpdateRights: (id: string, payload: Record<string, unknown>) =>
    request<{ title: Title }>(`/admin/titles/${id}/rights`, { method: 'PUT', body: JSON.stringify(payload) }),
  adminAddEpisode: (
    id: string,
    payload: {
      seasonNumber: number;
      title: string;
      synopsis: string;
      durationMinutes: number;
      videoUrl?: string;
      introStartSeconds?: number;
      introEndSeconds?: number;
      recapSummary?: string;
    }
  ) =>
    request<{ title: Title; episode: Episode }>(`/admin/titles/${id}/episodes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminDeleteTitle: (id: string) => request<{ ok: boolean }>(`/admin/titles/${id}`, { method: 'DELETE' }),
  adminUpdatePlan: (id: PlanTier, payload: Partial<Plan>) =>
    request<{ plan: Plan; plans: Plan[] }>(`/admin/plans/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminListUsers: () => request<{ users: (SafeAccount & { activeStreams: number })[] }>('/admin/users'),
  adminUploadPoster: (dataBase64: string, mimeType: string) =>
    request<{ url: string }>('/admin/upload-poster', {
      method: 'POST',
      body: JSON.stringify({ dataBase64, mimeType }),
    }),
  adminListRails: () => request<{ rails: Rail[] }>('/admin/rails'),
  adminCreateRail: (payload: { name: string; description: string; titleIds: string[] }) =>
    request<{ rail: Rail }>('/admin/rails', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateRail: (id: string, payload: Partial<Rail>) =>
    request<{ rail: Rail }>(`/admin/rails/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  adminDeleteRail: (id: string) => request<{ ok: boolean }>(`/admin/rails/${id}`, { method: 'DELETE' }),
  adminAnalytics: (range = '6m') => request<AnalyticsSummary>(`/admin/analytics?range=${encodeURIComponent(range)}`),
  adminUpdateUserRole: (id: string, role: Role) =>
    request<{ user: SafeAccount }>(`/admin/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }),
  adminUpdateUserStatus: (id: string, status: 'ACTIVE' | 'SUSPENDED') =>
    request<{ user: SafeAccount }>(`/admin/users/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
  adminMonitoring: () => request<SystemMonitoring>('/admin/monitoring'),
  adminAuditLogs: (targetType = 'ALL', q = '') =>
    request<{ logs: AuditLog[] }>(`/admin/audit-logs?targetType=${encodeURIComponent(targetType)}&q=${encodeURIComponent(q)}`),
  adminRunAcceptanceTests: () =>
    request<{ executedAt: string; passedCount: number; totalCount: number; results: AcceptanceTestResult[] }>(
      '/admin/acceptance-tests/run',
      { method: 'POST' }
    ),

  // Content Operations Console (CONTENT_OPS + ADMIN)
  opsOverview: () =>
    request<{
      stats: {
        totalTitles: number;
        movies: number;
        series: number;
        published: number;
        scheduled: number;
        unpublished: number;
        expired: number;
        featured: number;
      };
    }>('/content-ops/overview'),
  opsListTitles: () => request<{ titles: Title[] }>('/content-ops/titles'),
  opsCreateTitle: (payload: Record<string, unknown>) =>
    request<{ title: Title }>('/content-ops/titles', { method: 'POST', body: JSON.stringify(payload) }),
  opsUpdateTitle: (id: string, payload: Record<string, unknown>) =>
    request<{ title: Title }>(`/content-ops/titles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  opsUpdateRights: (id: string, payload: Record<string, unknown>) =>
    request<{ title: Title }>(`/content-ops/titles/${id}/rights`, { method: 'PUT', body: JSON.stringify(payload) }),
  opsAddEpisode: (id: string, payload: Record<string, unknown>) =>
    request<{ title: Title; episode: Episode }>(`/content-ops/titles/${id}/episodes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  opsDeleteTitle: (id: string) => request<{ ok: boolean }>(`/content-ops/titles/${id}`, { method: 'DELETE' }),
  opsUploadPoster: (dataBase64: string, mimeType: string) =>
    request<{ url: string }>('/content-ops/upload-poster', {
      method: 'POST',
      body: JSON.stringify({ dataBase64, mimeType }),
    }),
  opsListRails: () => request<{ rails: Rail[] }>('/content-ops/rails'),
  opsCreateRail: (payload: { name: string; description: string; titleIds: string[] }) =>
    request<{ rail: Rail }>('/content-ops/rails', { method: 'POST', body: JSON.stringify(payload) }),
  opsUpdateRail: (id: string, payload: Partial<Rail>) =>
    request<{ rail: Rail }>(`/content-ops/rails/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  opsDeleteRail: (id: string) => request<{ ok: boolean }>(`/content-ops/rails/${id}`, { method: 'DELETE' }),

  // Marketing Dashboard (MARKETING + ADMIN)
  marketingList: () =>
    request<{
      campaigns: Campaign[];
      titles: { id: string; title: string; type: string; language: string; isFeatured: boolean; posterUrl?: string }[];
    }>('/marketing/campaigns'),
  marketingCreateCampaign: (payload: Partial<Campaign>) =>
    request<{ campaign: Campaign }>('/marketing/campaigns', { method: 'POST', body: JSON.stringify(payload) }),
  marketingUpdateCampaign: (id: string, payload: Partial<Campaign>) =>
    request<{ campaign: Campaign }>(`/marketing/campaigns/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  marketingDeleteCampaign: (id: string) => request<{ ok: boolean }>(`/marketing/campaigns/${id}`, { method: 'DELETE' }),
  marketingUpdateFeatured: (titleIds: string[]) =>
    request<{ featuredIds: string[] }>('/marketing/featured', { method: 'PUT', body: JSON.stringify({ titleIds }) }),

  // Support Console
  supportSearchCustomers: (q = '') =>
    request<{ customers: SafeAccount[] }>(`/support/customers?q=${encodeURIComponent(q)}`),
  supportCustomerDetail: (accountId: string) =>
    request<SupportCustomerDetail>(`/support/customers/${accountId}`),
  supportExtendSubscription: (accountId: string, payload: { days: number; reasonCode: string; notes?: string }) =>
    request<{ subscription: Subscription; payment: Payment; auditLog: AuditLog }>(
      `/support/customers/${accountId}/extend`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  supportAuditLogs: () => request<{ logs: AuditLog[] }>('/support/audit-logs'),
};
