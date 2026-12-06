# Sendmates

> Find and connect with like-minded boulderers, share pads, spray beta, and hop on the send train.

**Status:** Planning. All product decisions are locked (section 9); a few small confirmations remain (section 11). This file is the source of truth for what we are building. Update it when a decision changes, before changing code.

## Working agreement

- **Always push after an edit.** After every change, commit it and push to `origin`; don't leave work only on the local machine.

---

## 1. What we're building

Sendmates matches outdoor boulderers with like-minded climbers based on their **wishlists** of boulder problems (and their **notable sends**), then lets them **connect through a mutual opt-in**. A user signs in with Google, builds a climber profile, adds boulders they want to send, gets a ranked list of similar climbers, and requests a match. If the other climber accepts, both see each other's Instagram handle or phone number.

**The goal is that climbers actually climb together.** Sendmates does the finding and the introduction. **Scheduling and session planning happen offline**, between the climbers, using the contact info exchanged after a mutual match. We deliberately do not build scheduling, chat, or calendars.

Because meetups happen off-platform, we can't measure them directly. Our proxy success metric is **mutual matches** (requests accepted) per active user.

The question we answer: *"Who else wants to climb what I want to climb, at roughly my level, near where I want to climb it?"*

### Non-goals (for v1)
- **No scheduling, trips, availability, or session management.** That happens offline.
- **No chat or messaging.** Contact is exchanged via Instagram/phone after a mutual match.
- Not a logbook or ticklist replacement (we are not Mountain Project or 27crags). Notable sends exist to improve matching.
- Not a route/gym/sport/trad product. Outdoor bouldering only.
- No email notifications (in-app only for now).
- No native mobile app. Mobile-first responsive web.
- No private profiles (see Consent, section 4).

---

## 2. Source of truth: Mountain Project

Mountain Project (MP) is canonical for **problem names, grades, and location**. We never let users type free-text boulders. Every wishlist item and every send must resolve to an MP problem.

| Field | Source | Notes |
|---|---|---|
| Problem name | MP | Display exactly as MP shows it |
| Grade | MP (V-scale) | Stored as a **float** for math (VB = -1, V0 = 0, V4 = 4, V4+ = 4.5, V3-4 = 3.5, ...) plus the MP display string |
| Location (lat/lng) | MP | Problem-level where available, else area-level |
| Area hierarchy | MP | State > Area > Sub-area > Boulder/Problem |
| MP ID + URL | MP | Stored on every record; link out to MP for beta and attribution |

**Important constraint:** MP has no open public API for new users and its terms restrict scraping. **Decision:** ingest from **OpenBeta** (open climbing database that derives from MP data) and store the MP ID/URL as the canonical key, linking back to MP. We only need truthful names and grades, so nothing else from the source is required. Before building on it, confirm OpenBeta's license and data freshness for our three launch regions.

Data is imported into our own Postgres tables (a read-only `problems` catalog), not queried live. Refreshed by a scheduled job.

---

## 3. What "like-minded" means

Two climbers are similar when their wishlists (and notable sends) overlap on five axes. Each produces a 0-1 sub-score; the final score is a weighted sum.

1. **Shared problems.** Same MP problem on both wishlists. Strongest signal.
2. **Spatial proximity.** Their wishlist problems are physically near each other (same boulder, same sector, same area), even if not identical. Computed with PostGIS distance between problem sets, e.g. for each of A's problems, distance to B's nearest problem, with a decay curve (same boulder ~1.0, within 100 m ~0.9, within 1 km ~0.6, within 25 km ~0.2, beyond ~0).
3. **Grade range.** Overlap of each climber's wishlist grade distribution (interval overlap or histogram intersection on the V-scale float).
4. **Style.** Overlap of the user's style preferences, chosen from a **predefined list** (slab, overhang, roof, crack, compression, dyno, highball, technical, powerful, etc.). Style is set **at the user level only**. No per-boulder style tags and no inference from MP descriptions.
5. **Notable sends.** Computed only when both climbers have logged sends. Overlap of problems both have sent, similarity of sent-grade distribution (actual level vs. stated range), and overlap of areas climbed. Also surfaces "problems you've sent that they want" and vice versa, a natural reason to climb together (beta swap, spotting).

```
score = w1*shared + w2*proximity + w3*grade + w4*style + w5*history
starting weights: 0.32 / 0.24 / 0.18 / 0.10 / 0.16
```

If either user has no logged sends, w5 is redistributed proportionally across the other weights (no penalty for not logging). Weights live in config, not hardcoded, so we can tune them.

Every recommendation shows **why** it matched ("4 shared problems at Red Rock, both V4-V7, both like roofs"), because explainability builds trust and helps the user decide whether to send a match request.

**Minimum match:** wishlist overlap is sufficient grounds for a recommendation, and overlap includes both **shared problems** and **nearby problems** (e.g. same boulder or sector) with no exact shared problem. Shared problems score highest, so they rank above proximity-only matches. A minimum score threshold still applies so we never show noise.

---

## 4. Consent and privacy (core product requirement)

All profiles are discoverable. There is **no private mode**. That is a deliberate product decision, so consent must be unmistakable and informed, not buried.

**Principles**
- **The consent screen comes before the login page.** It is shown on the landing page, and the "Sign in with Google" button stays disabled until the user has agreed. We never ask for Google credentials from someone who hasn't seen what they are agreeing to.
- Users must confirm they are **18 or older** on the consent screen; if not, they cannot sign in.
- Nothing is public until the user has actively agreed (unchecked checkbox + button; no pre-ticked boxes, no consent-by-signup).
- The consent screen lists *exactly* what other users will see, in three clearly separated, color-coded boxes: what others **can** see (green), what is seen **only with your approval** (amber, contact info), and what is **never** shown (red). There is no sample profile card. After sign-in and profile setup, a final **Review & publish** step shows their real card; the profile is not discoverable until they press publish.
- Because the user is not authenticated yet, acceptance is held in a short-lived httpOnly cookie (self-attested, so no signature is needed), then written to the append-only `consents` table (version, timestamp) by the server in the auth callback on first sign-in. If the cookie is missing or the version is stale, the user is sent back to the consent screen and no profile is created.
- The consent screen states plainly that **Instagram handle / phone number is shared only with climbers you mutually match with**, and never shown otherwise.
- Notable sends are treated like every other profile field: it is visible on the profile card and used for matching, with no separate toggle. It is listed on the consent screen, and a user who adds no sends is simply matched on the other axes.
- Consent is versioned. If we change what is shared, existing users must re-consent before the change applies to them.
- Withdrawing is easy: **Delete my account** in settings removes profile, wishlist, notable sends, contact info, and metadata, and removes them from other users' recommendations immediately. (Hard delete, not soft.)
- Users can edit or remove individual wishlist items, sends, and fields at any time.

**Visible to other signed-in users (on the profile card):** display name, avatar (opt-in, defaults to initials), bio, home region (coarse, e.g. "Las Vegas, NV"), grade range, height and wingspan, style preferences, favorite crags, wishlist problems, and notable sends.

**Visible only to mutually matched climbers:** Instagram handle and/or phone number.

**Never shown to other users:** Google email, Google account ID, exact home address or live location, last-active timestamps, who viewed whose profile, whether you rejected or ignored someone's request.

**Discoverability:** profiles are visible to **signed-in users only**, never to the open web or search engines (not indexed).

**Safety:** meeting strangers for outdoor climbing carries real risk. Include a visible report/block button, a short safety guide, and block lists that are honored in recommendations and requests from day one.

---

## 5. Core user flows

1. **Consent screen (landing page)**, before login. Includes the 18+ confirmation (section 4).
2. **Sign in** with Google (Supabase Auth). The server records the consent on first sign-in.
3. **Create profile:** display name, bio, home region, typical grade range, height and wingspan, style preferences (predefined list, incl. hold types and moves), favorite crags (dropdown), and **contact info: Instagram handle and/or phone number (at least one required)**. Contact info is private until a mutual match.
4. **Pick some sends:** during onboarding, search and pick a few problems you've already sent. They show on your profile and are used for matching.
5. **Build wishlist:** search MP problems by name/area, filter by grade, add to wishlist. Optional per-item note. **Ticking "sent" on a wishlist item automatically adds it to notable sends** (and removes it from the wishlist).
6. **Manage notable sends later:** add or remove sends manually at any time.
7. **Review & publish:** preview your real profile card, then publish. Not discoverable before this.
8. **Recommendations feed:** ranked similar climbers with score, "why you matched", and overlapping problems on a map. Each card has a **Match** button.
9. **Match request:** pressing **Match** sends a request. The recipient sees it in their inbox and can:
   - **Accept:** the match becomes mutual. Both climbers can now see each other's Instagram/phone and the match appears in both users' **Matches** list.
   - **Reject:** the request is closed. The two climbers are hidden from each other's recommendations from then on. The requester is not told it was a rejection.
   - **Ignore:** do nothing; it stays in the inbox and can be answered later. The requester just sees "Requested".
10. **Take it offline:** matched climbers coordinate on Instagram/phone. Sendmates is out of the loop from here.
11. **Settings:** edit profile and contact info, edit consent, block list, delete account.

**Request rules:** a requester may withdraw a pending request; there is a cap on simultaneous pending outgoing requests (starting at 10) to prevent spam. Blocked users can't request each other.

**Notifications (in-app only):** a badge/inbox for incoming match requests and a notice when a request is accepted. No email, no push, in v1.

---

## 6. Architecture

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router) + TypeScript + Tailwind |
| Hosting | Vercel, auto-deployed from GitHub (PRs get preview deploys, `main` is production). Default `*.vercel.app` domain |
| Backend | Supabase: Postgres, Auth (Google OAuth), Row Level Security |
| Geo | PostGIS extension in Supabase |
| Maps | MapLibre GL (open source; avoids Google Maps costs) |
| Matching | Postgres SQL functions (RPC), results cached per user in `recommendation_cache`: rebuilt every 5 minutes by pg_cron (picks up new users) and on page view when a user's list is over 10 minutes old; deleted users cascade out immediately and reads re-check publish/block/request state |
| Jobs | Supabase scheduled functions / pg_cron for the problem-catalog sync |

**Security model:** RLS on every table. Users can write only their own rows. Reads of other users' profile data go through views/RPCs that expose only the "visible" fields from section 4, and only for users with a current consent record and a published profile. **Contact info lives in its own table and is readable only by its owner and by users with an `accepted` match request with the owner.** The service-role key is never shipped to the client.

**Environments:** `local` (Supabase CLI), `preview` (per-PR), `production`. Secrets in Vercel/Supabase env vars, never in the repo.

---

## 7. Data model (draft)

- `profiles` - id (= auth user id), display_name, bio, avatar_url, home_region, home_point (coarse), grade_min (numeric), grade_max (numeric), height_cm, wingspan_cm, published_at, created_at
- `contacts` - user_id, instagram_handle (nullable), phone (nullable); at least one non-null. Access restricted as described in section 6.
- `consents` - id, user_id, consent_version, accepted_at (append-only)
- `styles` - id, slug, label (predefined list, admin-managed)
- `profile_styles` - profile_id, style_id (user-level only)
- `crags` - id, region, name (pick-list, seeded from the launch regions' sectors)
- `profile_crags` - profile_id, crag_id (favorite crags)
- `areas` - id, mp_id, name, parent_id, path, geom
- `problems` - id, mp_id, mp_url, name, grade_label, grade_value (numeric, e.g. 4.5 for V4+), area_id, geom (point), source, synced_at
- `wishlist_items` - id, user_id, problem_id, note, added_at
- `send_history` - id, user_id, problem_id, sent_at (nullable), source (onboarding / wishlist_tick / manual). Readable by other users like the rest of a published profile.
- `match_requests` - id, requester_id, recipient_id, status (pending / accepted / rejected / withdrawn), created_at, responded_at. Unique per ordered pair.
- `notifications` - id, user_id, type (request_received / request_accepted), ref_id, read_at, created_at
- `blocks` - blocker_id, blocked_id
- `reports` - id, reporter_id, reported_id, reason, created_at
- `recommendation_cache` - user_id, candidate_id, score, shared_* breakdown; `recommendation_state` - user_id, refreshed_at (migration 0009)

---

## 8. Milestones

1. **Foundations:** repo, Next.js app, Supabase project, GitHub > Vercel pipeline, RLS skeleton.
2. **Consent + login:** pre-login consent screen with 18+ gate, Google login, consent recording and versioning.
3. **Catalog:** import MP-derived problems/areas for the three launch regions (section 10), search UI.
4. **Profile:** profile CRUD, contact info, Review & publish, delete account.
5. **Wishlist + notable sends:** add/remove/search, onboarding send picks, tick-to-send, manual adds, map view.
6. **Matching v1:** scoring functions (including history), recommendations feed, "why matched".
7. **Match requests:** request / accept / reject / ignore, contact reveal on mutual accept, in-app notifications, request caps.
8. **Safety + polish:** block/report, safety guide, empty states, mobile pass.
9. **Beta:** invite a small climbing community in the three regions, measure mutual matches, tune weights.

---

## 9. Decisions

| # | Topic | Decision |
|---|---|---|
| Q1 | Data source | OpenBeta ingestion, MP ID/URL canonical. Only truthful names and grades needed. |
| Q2 | Style | Predefined list, chosen by the user, user-level only. No boulder-level style. |
| Q3 | Visibility | Signed-in users only. |
| Q4 | Launch regions | Red Rock (NV), Moe's Valley (UT), Leavenworth (WA). |
| Q5 | Contact | User provides Instagram handle and/or phone number; shared **only with mutually accepted matches**. No chat. |
| Q6 | Minimum match | Wishlist overlap is sufficient: shared problems or nearby problems (proximity-only matches shown, ranked lower). |
| Q7 | Age | 18+ gate on the consent screen (self-attested). |
| Q8 | Name / domain | "Sendmates" on the default `*.vercel.app` domain. |
| Q9 | Monetization | None. Free. Stay within Supabase and Vercel free tiers. |
| Q10 | Product goal | Climbers find each other and connect. **No scheduling in the app**; session planning happens offline. Proxy metric: mutual matches. |
| Q11 | Notable sends | Not special: shown on the profile and used in matching like any other field, with no toggle. A few picked at onboarding, auto-added when ticking "sent" on a wishlist item, manual adds later. Not a full logbook. |
| Q12 | Consent order | Consent screen comes before the login page; login disabled until consent given. |
| Q13 | Match flow | Recommend, user presses Match, recipient chooses Accept / Reject / Ignore. Contact revealed only on accept. |
| Q14 | Notifications | In-app only for now. No email provider. |

## 10. Launch regions

Catalog import and testing are limited to: **Red Rock Canyon (NV)**, **Moe's Valley (St. George, UT)**, **Leavenworth (WA)**. Users can only wishlist problems in these regions at launch. Proximity decay is tuned per region (Red Rock and Leavenworth are spread out; Moe's is compact).

## 11. Still open

Small defaults I assumed; change any you disagree with:
- **Reject is silent:** the requester isn't told, they just see "Requested", and the pair is hidden from each other afterward (permanent).
- **Phone numbers are not verified** (no SMS verification, to avoid cost). Instagram handles aren't verified either. Report/block is the safety net.
- **Request cap:** 10 pending outgoing requests at a time.

Pre-work checks:
- OpenBeta license and freshness for the three launch regions.
- Supabase/Vercel free-tier limits (DB size, project pausing after inactivity, auth limits) are adequate for beta.
