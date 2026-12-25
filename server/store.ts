import fs from 'fs';
import path from 'path';
import { createSeedCampaigns, createSeedData, SEEDED_MEDIA_MAP, type StoreSchema } from './seed';
import { hashSecret, makeId } from './auth';
import type {
  Account,
  AuditLog,
  PlanTier,
  SafeAccount,
  Subscription,
  TerritoryCode,
  Title,
} from '../shared/types';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'streamone.json');

class StreamOneStore {
  private data: StoreSchema;

  constructor() {
    this.data = this.load();
    this.applyScheduledTransitions();
  }

  private load(): StoreSchema {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        const parsed = JSON.parse(raw) as StoreSchema;
        if (parsed && Array.isArray(parsed.titles) && Array.isArray(parsed.accounts)) {
          let dirty = false;
          if (!Array.isArray(parsed.reminders)) {
            parsed.reminders = [];
            dirty = true;
          }
          if (!Array.isArray(parsed.campaigns)) {
            parsed.campaigns = createSeedCampaigns();
            dirty = true;
          }
          if (!Array.isArray(parsed.loginEvents)) {
            parsed.loginEvents = [];
            dirty = true;
          }
          if (!Array.isArray(parsed.accountRequests)) {
            parsed.accountRequests = [];
            dirty = true;
          }
          // Backfill ₹0 / ₹99 / ₹199 plan prices once if legacy defaults (299/649) are present
          const basic = parsed.plans?.find((p) => p.id === 'BASIC');
          const prem = parsed.plans?.find((p) => p.id === 'PREMIUM');
          if (basic && basic.monthlyPriceInr === 299) {
            basic.monthlyPriceInr = 99;
            basic.monthlyPriceUsd = 2.99;
            dirty = true;
          }
          if (prem && prem.monthlyPriceInr === 649) {
            prem.monthlyPriceInr = 199;
            prem.monthlyPriceUsd = 5.99;
            dirty = true;
          }
          // Align legacy payment records with ₹99 / ₹199 plan pricing
          for (const pay of parsed.payments || []) {
            if (pay.id === 'pay_001' || pay.id === 'pay_002') {
              if (pay.amountInr === 299) { pay.amountInr = 99; dirty = true; }
            }
            if (pay.id === 'pay_003' && pay.amountInr === 649) {
              pay.amountInr = 199;
              dirty = true;
            }
          }
          // Backfill account UC-10 fields
          for (const acc of parsed.accounts) {
            if (acc.personalizationConsent === undefined) {
              acc.personalizationConsent = true;
              dirty = true;
            }
            if (!acc.status) {
              acc.status = 'ACTIVE';
              dirty = true;
            }
          }
          // Non-destructively add CONTENT_OPS and MARKETING demo accounts if absent
          const demoPassword = process.env.DEMO_SEED_PASSWORD || 'StreamOne#2026';
          if (!parsed.accounts.some((a) => a.email === 'ops@streamone.example')) {
            parsed.accounts.push({
              id: 'acc_ops',
              email: 'ops@streamone.example',
              fullName: 'Ananya Sundaram',
              role: 'CONTENT_OPS',
              territory: 'IN',
              passwordHash: hashSecret(demoPassword),
              hasParentalPin: false,
              freeTrialEligible: false,
              personalizationConsent: true,
              status: 'ACTIVE',
              createdAt: new Date(Date.now() - 210 * 86400_000).toISOString(),
            });
            parsed.profiles.push({
              id: 'prof_ops_main',
              accountId: 'acc_ops',
              name: 'Ananya',
              avatarKey: 'gold',
              type: 'ADULT',
              preferredLanguages: ['Tamil', 'English'],
              createdAt: new Date(Date.now() - 210 * 86400_000).toISOString(),
            });
            parsed.subscriptions.push({
              id: 'sub_ops',
              accountId: 'acc_ops',
              planId: 'PREMIUM',
              status: 'ACTIVE',
              startDate: new Date(Date.now() - 210 * 86400_000).toISOString(),
              currentPeriodEnd: new Date(Date.now() + 365 * 86400_000).toISOString(),
              cancelAtPeriodEnd: false,
              scheduledDowngradePlanId: null,
              trialUsed: true,
              goodwillDaysTotal: 0,
            });
            dirty = true;
          }
          if (!parsed.accounts.some((a) => a.email === 'marketing@streamone.example')) {
            parsed.accounts.push({
              id: 'acc_marketing',
              email: 'marketing@streamone.example',
              fullName: 'Vikram Sethi',
              role: 'MARKETING',
              territory: 'IN',
              passwordHash: hashSecret(demoPassword),
              hasParentalPin: false,
              freeTrialEligible: false,
              personalizationConsent: true,
              status: 'ACTIVE',
              createdAt: new Date(Date.now() - 180 * 86400_000).toISOString(),
            });
            parsed.profiles.push({
              id: 'prof_marketing_main',
              accountId: 'acc_marketing',
              name: 'Vikram',
              avatarKey: 'crimson',
              type: 'ADULT',
              preferredLanguages: ['Hindi', 'English'],
              createdAt: new Date(Date.now() - 180 * 86400_000).toISOString(),
            });
            parsed.subscriptions.push({
              id: 'sub_marketing',
              accountId: 'acc_marketing',
              planId: 'PREMIUM',
              status: 'ACTIVE',
              startDate: new Date(Date.now() - 180 * 86400_000).toISOString(),
              currentPeriodEnd: new Date(Date.now() + 365 * 86400_000).toISOString(),
              cancelAtPeriodEnd: false,
              scheduledDowngradePlanId: null,
              trialUsed: true,
              goodwillDaysTotal: 0,
            });
            dirty = true;
          }
          for (const t of parsed.titles) {
            const media = SEEDED_MEDIA_MAP[t.id];
            if (media) {
              if (!t.posterUrl) {
                t.posterUrl = media.posterUrl;
                dirty = true;
              }
              if (!t.backdropUrl) {
                t.backdropUrl = media.backdropUrl;
                dirty = true;
              }
              if (media.isFeatured && !t.isFeatured) {
                t.isFeatured = true;
                dirty = true;
              }
              if (media.ageRating && t.ageRating !== media.ageRating) {
                t.ageRating = media.ageRating;
                t.isKidsFriendly = false;
                dirty = true;
              }
              if (media.introStartSeconds !== undefined && t.introStartSeconds === undefined) {
                t.introStartSeconds = media.introStartSeconds;
                t.introEndSeconds = media.introEndSeconds;
                dirty = true;
              }
              if (media.recapSummary && !t.recapSummary) {
                t.recapSummary = media.recapSummary;
                dirty = true;
              }
              if (media.moodTags && !t.moodTags) {
                t.moodTags = media.moodTags;
                dirty = true;
              }
              if (media.alternatePosters && !t.alternatePosters) {
                t.alternatePosters = media.alternatePosters;
                dirty = true;
              }
            }
          }
          for (const p of parsed.profiles || []) {
            if (p.type === 'KIDS' && !p.maxAgeRating) {
              p.maxAgeRating = 'U/A 7+';
              dirty = true;
            }
            if (p.dailyWatchLimitMinutes === undefined) {
              p.dailyWatchLimitMinutes = p.type === 'KIDS' ? 90 : 0;
              dirty = true;
            }
          }
          if (dirty) this.saveRaw(parsed);
          return parsed;
        }
      }
    } catch {
      // Fall back to fresh seed on corrupted store
    }
    const seeded = createSeedData();
    this.saveRaw(seeded);
    return seeded;
  }

  private saveRaw(state: StoreSchema): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only runtimes; keep in-memory state
    }
  }

  public get state(): StoreSchema {
    this.applyScheduledTransitions();
    return this.data;
  }

  public save(): void {
    this.saveRaw(this.data);
  }

  /** Automatically publishes scheduled titles whose publishAt <= now and updates expired subscriptions */
  public applyScheduledTransitions(): void {
    const now = Date.now();
    let changed = false;

    for (const title of this.data.titles) {
      if (title.rights.status === 'SCHEDULED') {
        const pubTime = Date.parse(title.rights.publishAt);
        if (!Number.isNaN(pubTime) && pubTime <= now) {
          title.rights.status = 'PUBLISHED';
          title.updatedAt = new Date().toISOString();
          if (Array.isArray(this.data.reminders)) {
            for (const rem of this.data.reminders) {
              if (rem.titleId === title.id && !rem.notified) {
                rem.notified = true;
              }
            }
          }
          changed = true;
        }
      }
    }

    for (const sub of this.data.subscriptions) {
      const endMs = Date.parse(sub.currentPeriodEnd);
      if (!Number.isNaN(endMs) && endMs <= now) {
        if (sub.cancelAtPeriodEnd) {
          sub.planId = 'FREE';
          sub.status = 'ACTIVE';
          sub.cancelAtPeriodEnd = false;
          sub.scheduledDowngradePlanId = null;
          sub.currentPeriodEnd = new Date(now + 365 * 86400_000).toISOString();
          changed = true;
        } else if (sub.scheduledDowngradePlanId) {
          sub.planId = sub.scheduledDowngradePlanId;
          sub.scheduledDowngradePlanId = null;
          sub.currentPeriodEnd = new Date(now + 30 * 86400_000).toISOString();
          changed = true;
        }
      }
    }

    // Auto-transition scheduled/active marketing campaigns
    if (Array.isArray(this.data.campaigns)) {
      for (const cmp of this.data.campaigns) {
        const startMs = Date.parse(cmp.startDate);
        const endMs = Date.parse(cmp.endDate);
        if (cmp.status === 'SCHEDULED' && !Number.isNaN(startMs) && startMs <= now && (Number.isNaN(endMs) || endMs >= now)) {
          cmp.status = 'ACTIVE';
          cmp.updatedAt = new Date().toISOString();
          changed = true;
        }
        if (cmp.status === 'ACTIVE' && !Number.isNaN(endMs) && endMs < now) {
          cmp.status = 'EXPIRED';
          cmp.updatedAt = new Date().toISOString();
          changed = true;
        }
      }
    }

    const beforeSessions = this.data.streamSessions.length;
    this.data.streamSessions = this.data.streamSessions.filter((s) => {
      const hb = Date.parse(s.lastHeartbeatAt);
      return Number.isNaN(hb) || now - hb < 4 * 3600_000;
    });
    if (this.data.streamSessions.length !== beforeSessions) {
      changed = true;
    }

    if (changed) {
      this.saveRaw(this.data);
    }
  }

  public appendAudit(entry: Omit<AuditLog, 'id' | 'createdAt'>): AuditLog {
    const log: AuditLog = {
      id: makeId('aud'),
      createdAt: new Date().toISOString(),
      ...entry,
    };
    this.data.auditLogs.unshift(log);
    if (this.data.auditLogs.length > 500) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 500);
    }
    return log;
  }

  public sanitizeAccount(account: Account & { passwordHash?: string }): SafeAccount {
    const { passwordHash: _pw, parentalPinHash: _pin, ...safe } = account;
    void _pw;
    void _pin;
    const subscription = this.data.subscriptions.find((s) => s.accountId === account.id) || this.ensureSubscription(account.id);
    const profiles = this.data.profiles.filter((p) => p.accountId === account.id);
    return {
      ...safe,
      subscription,
      profiles,
    };
  }

  public ensureSubscription(accountId: string): Subscription {
    let sub = this.data.subscriptions.find((s) => s.accountId === accountId);
    if (!sub) {
      sub = {
        id: `sub_${accountId}`,
        accountId,
        planId: 'FREE',
        status: 'ACTIVE',
        startDate: new Date().toISOString(),
        currentPeriodEnd: new Date(Date.now() + 365 * 86400_000).toISOString(),
        cancelAtPeriodEnd: false,
        scheduledDowngradePlanId: null,
        trialUsed: false,
        goodwillDaysTotal: 0,
      };
      this.data.subscriptions.push(sub);
      this.save();
    }
    return sub;
  }

  public getPlanRank(planId: PlanTier): number {
    return this.data.plans.find((p) => p.id === planId)?.tierRank ?? 0;
  }

  public computeAvailabilityState(
    title: Title,
    territory: TerritoryCode = 'IN'
  ): NonNullable<Title['availabilityState']> {
    const now = Date.now();
    if (title.rights.status === 'DRAFT' || title.rights.status === 'UNPUBLISHED') {
      return 'UNPUBLISHED';
    }
    const pubMs = Date.parse(title.rights.publishAt);
    if (title.rights.status === 'SCHEDULED' && !Number.isNaN(pubMs) && pubMs > now) {
      return 'SCHEDULED';
    }
    const startMs = Date.parse(title.rights.startDate);
    const endMs = Date.parse(title.rights.endDate);
    if (!Number.isNaN(startMs) && now < startMs) {
      return 'SCHEDULED';
    }
    if (!Number.isNaN(endMs) && now > endMs) {
      return 'EXPIRED';
    }
    if (!title.rights.territories.includes(territory)) {
      return 'GEO_BLOCKED';
    }
    return 'AVAILABLE';
  }

  public isVisibleToViewer(
    title: Title,
    territory: TerritoryCode = 'IN',
    isKidsProfile = false,
    profile?: { maxAgeRating?: string; allowedGenres?: string[] } | null
  ): boolean {
    const state = this.computeAvailabilityState(title, territory);
    if (state !== 'AVAILABLE') return false;
    if (isKidsProfile && !title.isKidsFriendly) return false;
    const rankMap: Record<string, number> = { U: 0, 'U/A 7+': 1, 'U/A 13+': 2, 'U/A 16+': 3, 'A 18+': 4 };
    if (profile?.maxAgeRating && rankMap[profile.maxAgeRating] !== undefined) {
      const titleRank = rankMap[title.ageRating] ?? 2;
      if (titleRank > rankMap[profile.maxAgeRating]) return false;
    }
    if (isKidsProfile && profile?.allowedGenres && profile.allowedGenres.length > 0) {
      if (!title.genres.some((g) => profile.allowedGenres!.includes(g))) return false;
    }
    return true;
  }

  public searchTitles(
    query: string,
    opts: {
      territory?: TerritoryCode;
      isKidsProfile?: boolean;
      profile?: { maxAgeRating?: string; allowedGenres?: string[] } | null;
      type?: string;
      language?: string;
      genre?: string;
      year?: string;
      ageRating?: string;
    } = {}
  ): Title[] {
    const territory = opts.territory || 'IN';
    const isKids = Boolean(opts.isKidsProfile);
    let list = this.state.titles
      .filter((t) => this.isVisibleToViewer(t, territory, isKids, opts.profile))
      .map((t) => ({ ...t, availabilityState: 'AVAILABLE' as const }));

    if (opts.type && opts.type !== 'ALL') {
      const targetType = opts.type.toUpperCase();
      list = list.filter((t) => t.type === targetType);
    }
    if (opts.language && opts.language !== 'ALL') {
      list = list.filter((t) => t.language.toLowerCase() === opts.language!.toLowerCase());
    }
    if (opts.genre && opts.genre !== 'ALL') {
      list = list.filter((t) => t.genres.some((g) => g.toLowerCase() === opts.genre!.toLowerCase()));
    }
    if (opts.year && opts.year !== 'ALL') {
      const targetYear = Number(opts.year);
      if (Number.isFinite(targetYear)) {
        list = list.filter((t) => t.releaseYear === targetYear);
      }
    }
    if (opts.ageRating && opts.ageRating !== 'ALL') {
      list = list.filter((t) => t.ageRating === opts.ageRating);
    }

    const q = query.trim().toLowerCase();
    if (!q) return list;

    const queryTokens = q.split(/\s+/).filter(Boolean);

    const scored = list
      .map((title) => {
        const haystacks = [
          title.title.toLowerCase(),
          title.language.toLowerCase(),
          title.director.toLowerCase(),
          ...title.genres.map((g) => g.toLowerCase()),
          ...title.cast.map((c) => c.toLowerCase()),
        ];

        let score = 0;
        if (title.title.toLowerCase().includes(q)) score += 100;

        for (const qt of queryTokens) {
          let tokenMatched = false;
          for (const h of haystacks) {
            if (h.includes(qt)) {
              score += 25;
              tokenMatched = true;
              break;
            }
            const words = h.split(/\s+/);
            for (const w of words) {
              if (qt.length >= 3 && Math.abs(w.length - qt.length) <= 2) {
                const dist = levenshtein(qt, w);
                const maxAllowed = qt.length >= 6 ? 2 : 1;
                if (dist <= maxAllowed) {
                  score += 14 - dist * 4;
                  tokenMatched = true;
                  break;
                }
              }
            }
            if (tokenMatched) break;
          }
        }

        return { title, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored.map((s) => s.title);
  }
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export const store = new StreamOneStore();
