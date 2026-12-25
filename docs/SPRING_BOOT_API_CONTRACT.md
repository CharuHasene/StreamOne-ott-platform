# StreamOne Backend API Contract (Spring Boot + MySQL Mapping)

This prototype executes full server-side business logic in Node.js + Express (`server/routes.ts` & `server/entitlement.ts`) backed by a structured file store (`.data/streamone.json`). Every endpoint and entity is designed to map 1:1 to a Java Spring Boot + Spring Security + MySQL deployment.

## Frontend Integration Point
All frontend API requests pass through `src/services/api.ts`. To connect to a live Java Spring Boot backend, update `VITE_API_BASE_URL` (defaults to `/api`) and keep the exact JSON request/response contracts below.

## Core Entities -> MySQL Tables
- `Account` -> `accounts` (id, email, full_name, password_hash, role, territory, parental_pin_hash, free_trial_eligible)
- `Profile` -> `profiles` (id, account_id FK, name, avatar_key, type, created_at)
- `Plan` -> `plans` (id, name, monthly_price_inr, quality, max_streams, max_profiles, tier_rank)
- `Subscription` -> `subscriptions` (id, account_id FK, plan_id FK, status, start_date, current_period_end, cancel_at_period_end, scheduled_downgrade_plan_id, trial_used, goodwill_days_total)
- `Payment` -> `payments` (id, account_id FK, amount_inr, type, plan_id, status, method_label, description, created_at)
- `Title` -> `titles` (id, slug, title, type, description, release_year, duration_minutes, language, age_rating, required_tier, rating_score, is_kids_friendly, poster_url, backdrop_url, video_url)
- `Season` / `Episode` -> `seasons`, `episodes`
- `RightsWindow` -> `rights_windows` (title_id PK/FK, territories_json, start_date, end_date, publish_at, status)
- `Rail` / `RailItem` -> `rails`, `rail_items` (rail_id, title_id, sort_order)
- `WatchProgress` -> `watch_progress` (profile_id, title_id, episode_id, position_seconds, duration_seconds, percent_complete, updated_at)
- `WatchlistEntry` -> `watchlist_entries` (profile_id, title_id, added_at)
- `Device` / `StreamSession` -> `devices`, `stream_sessions`
- `AuditLog` -> `audit_logs` (actor_id, actor_email, actor_role, action, target_type, target_id, reason_code, notes, created_at)

## REST Endpoints
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `GET /api/auth/me`
- **Profiles**: `GET /api/profiles`, `POST /api/profiles`, `PUT /api/profiles/:id`, `DELETE /api/profiles/:id`, `POST /api/profiles/verify-pin`
- **Catalog**: `GET /api/catalog/home`, `GET /api/catalog/search`, `GET /api/titles/:id`, `GET /api/titles/:id/entitlement`
- **Playback**: `POST /api/playback/start`, `POST /api/playback/heartbeat`, `POST /api/playback/stop`, `GET /api/sessions`, `DELETE /api/sessions/:id`
- **Progress & Watchlist**: `POST /api/progress`, `GET /api/history`, `GET /api/watchlist`, `POST /api/watchlist`, `DELETE /api/watchlist/:titleId`
- **Subscriptions**: `GET /api/plans`, `GET /api/subscription`, `POST /api/subscription/checkout`, `POST /api/subscription/cancel`
- **Admin CMS (`ROLE_ADMIN`)**: `/api/admin/overview`, `/api/admin/titles`, `/api/admin/titles/:id/rights`, `/api/admin/rails`, `/api/admin/analytics`
- **Support Console (`ROLE_SUPPORT`, `ROLE_ADMIN`)**: `/api/support/customers`, `/api/support/customers/:accountId`, `/api/support/customers/:accountId/extend`, `/api/support/audit-logs`
