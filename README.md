# AI Marketing Manager

[AdOptimize](https://adoptimize.app/)

AI Marketing Manager is an autonomous AI marketing agent that helps businesses manage, analyze, and optimize their advertising campaigns.

Instead of simply showing dashboards and metrics, the AI agent continuously monitors advertising performance, understands what is happening, identifies problems and opportunities, decides what actions should be taken, and can optimize campaigns automatically.

## The AI Marketing Agent

The core of the product is an AI agent that acts like a dedicated marketing manager.

It continuously monitors connected advertising accounts and can:

- Analyze campaign performance
- Detect wasted advertising spend
- Identify underperforming campaigns
- Find high-performing campaigns
- Detect sudden performance changes
- Analyze CPA, ROAS, CTR, CPC, conversions, and other metrics
- Identify problematic keywords and search terms
- Detect budget allocation problems
- Find opportunities to improve ROI
- Explain why performance changed
- Recommend specific actions
- Execute supported optimizations
- Monitor the results after making changes
- Continue optimizing based on the new results

The goal is to give a business an AI agent that can perform many of the tasks normally handled by a human performance marketer.

The agent can create Search, App and Demand Gen campaigns. For YouTube video
promotion it builds a ready-to-serve Demand Gen campaign in one atomic request:
budget, bidding, campaign-level locations and languages, an ad group on YouTube
in-stream, in-feed and Shorts (or chosen placements), the YouTube video asset,
and a video ad. The logo comes from a supplied image URL, a chosen image asset,
or an existing square account image named like a logo. "Europe" and "EU" expand
to their countries. The Google Ads API cannot create classic Video campaigns, and
Search campaigns cannot get new language targeting. Every change still requires
approval.

For existing Demand Gen ad groups, the agent can inspect and change channel
controls (including YouTube in-stream, in-feed and Shorts) without changing
delivery status. It can attach or replace a saved account audience when grouped
audiences were enabled at ad-group creation; newly created Demand Gen ad groups
enable that setting. Google Ads does not allow it to be enabled on an existing
ad group. The agent validates targeting proposals before approval and reads the
settings back after execution. It can also create reusable audiences from a new
or existing custom segment (keywords, URLs, apps), affinity and in-market
interests, life events, detailed demographics, your data segments, age and
gender, with optional data-segment exclusions, and can attach the new audience
to an eligible Demand Gen ad group in the same approved change. It does not clone legacy
ad groups or edit site/video placement exclusions. Performance Max, Shopping
and Display campaign creation are not currently supported.

If a model hits its output limit without returning text or requesting data, the
agent can retry once with lower reasoning effort, within the turn's remaining
time and model-call budget. The retry keeps the selected model and its tools;
account changes still require approval.

Long chats keep their full saved transcript, but each model request is
cost-bounded. The current turn and the two before it are sent verbatim,
including Google Ads tool results. Older turns keep the user's message and the
agent's answer (long answers are cut at 2,000 characters), and their raw tool
payloads are replaced by a one-line list of the lookups made. The agent re-runs
those tools when exact or current figures are needed. If condensed older turns
exceed about 8,000 tokens, the oldest are folded into a short digest of each
question and answer. Task memory, known campaigns and proposals stay in the
system prompt. The saved chat and the user's view of it are unchanged.

When prior messages and tool results reach roughly 4,096 tokens, the
agent requests OpenRouter's short-lived prompt cache for Claude. A warm cache
discounts repeated input. A cold cache can cost more to write, and a changed
prefix or expired cache may miss.
Other models keep their provider's default caching behavior. The chat API's
`usage` records cache-read and cache-write prompt tokens when reported, alongside
the billed cost. Caching does not extend the model's context window.

## How It Works

```text
Connect Advertising Account
            ↓
      AI Monitors Data
            ↓
      Analyze Performance
            ↓
 Detect Problems & Opportunities
            ↓
      Decide What To Do
            ↓
 Recommend / Execute Changes
            ↓
      Monitor Results
            ↓
      Optimize Again
```

## Homepage 3D scenes

The hero podium, free-audit chart, pricing coin and four capability models share a lazy-loaded Three.js studio.
The meshes and reflections are generated locally; no external model or HDR asset
is fetched. The studio renders on motion, selection, or resize updates while in
view, supersamples at 2x on standard displays (up to 3x on high-density displays),
and holds a static pose with reduced motion enabled. Canvas buffers use untransformed
layout sizes; responsive artwork is measured before display and scenes preload
before entering view, without swapping a smaller placeholder into a larger model.
Hero and pricing text panels use pointer parallax instead of persistent perspective
tilt to keep lettering sharp. Models start at their final size; billing flips and
pointer interactions remain available.
The hero panel, podium and floating props follow the cursor with small,
spring-smoothed offsets, reset on pointer leave/cancel, and stay still with reduced motion.
Hero glass uses narrow edge reflections and localized contact shadows instead of
emissive halos. Its text and icons stay native HTML/SVG, front-facing and free of
blur filters; the panel dimensions, content and surface palette are unchanged.
Desktop hero artwork includes framing space for its podium and floating props.
Capability models share an orthographic frame with a surrounding in-scene orbit,
so the ring and each model remain aligned during pointer and selection motion.
WebGL initialization failures and context loss are logged and display a CSS or SVG
fallback without blocking the page controls.

## Sign-up

Sign-up has three steps: Account, Plan, and Connect Google Ads. Free users can
open their workspace after connecting or skipping. Selecting Pro opens secure
checkout for the chosen interval; connection follows verified payment confirmation.
Returning from checkout alone does not unlock paid access.

## Deployment

The AI agent stores conversations, proposals and execution records in Cloudflare D1.
The database must exist before the Worker can be deployed, because Wrangler validates
the `database_id` at deploy time.

One-time setup:

```bash
npm run db:create     # creates the D1 database and prints its database_id
# paste the database_id into the d1_databases binding in wrangler.jsonc
npm run db:migrate    # creates the tables in the remote database
```

Then deploy:

```bash
npm run deploy
```

`npm run deploy` runs `scripts/predeploy-check.js` first. If the D1 binding is missing
or still contains a placeholder id, it stops with the exact fix instead of letting
Wrangler fail with error 10021.

Production requires the D1 binding; deployment and chat requests fail explicitly
if durable storage is unavailable rather than silently saving to memory.
Development and tests can still use `AI_STORE=memory`.

Chat history belongs to the signed-in Firebase user and is stored in D1. After
sign-in, the chat loads the account's conversation list and fetches messages when
a conversation is opened, even if browser storage was cleared or a different device
is used. Rename, delete and clear-history actions update the account's saved data.
The browser cache is only a convenience, not the source of account history.
Clearing cookies signs the user out; signing back into the same account restores
server-saved chats. Older chats that only exist in a browser cache are not
automatically uploaded; continuing such a chat recovers its transcript when the
server has no messages for that conversation.

The marketing agent can read campaign ad groups, ads and configured creative
assets from the connected Google Ads account. This includes responsive search,
App, responsive display, video responsive, in-stream video and Demand Gen
(video, image, carousel and product) ad creative fields, the images and YouTube
videos those ads use, Performance Max
asset-group links, and campaign-level asset links. Other ad types return ad
metadata. These reads show what's configured, not which creative combinations
served. They do not change ads or bypass proposal approval.

Agent performance reads report the campaign type and can break results down by
users' country. Rolling periods (last 7/14/30/90 days, and the default) cover
those complete days plus today so far in the account time zone, so today's
spend is never missed; reports, audits and the dashboard keep the Google Ads
convention of complete days ending yesterday.

Agent replies present multi-segment performance data as tables. Every chat
table can be sorted by clicking a column header: highest value first, then
lowest first, then the original order; empty values and "Total" rows stay at
the bottom. A reply that hits the model's output limit is continued
automatically (up to twice) instead of stopping mid-sentence.

## Google Ads audit

Free accounts can run five completed audits per UTC
calendar month, across all connected accounts. Failed runs release their slot;
expiring reservations enforce the limit across concurrent Worker requests. Pro
audits have no monthly quota (technical rate limits still apply). Dashboard,
campaigns, activity history, the agent, reports and optimizer use the same workspace
interface on Free, with live data and actions locked. The chat returns an
upgrade prompt on submission without invoking the AI or storing messages.
Authenticated page checks pass the entitlement to the workspace server-side;
premium API guards remain in place.
Settings and billing remain accessible on Free for connection and upgrades.

Apply `migrations\0006_free_audit_usage.sql` before deploying this access model
(`npm run db:migrate:billing` includes it). Quotas require D1; they do not fall
back to browser storage or memory. The public audit landing page is
`/tools/google-ads-audit`; the private report workspace `/audit` stays noindex.

The Audit page runs a read-only report against the signed-in user's connected
Google Ads account, not the cached insights feed. Choose complete-day presets
or custom dates (up to 366 days), with an equally long previous-period comparison.
Dates use the Google Ads account time zone. Optional CPA and ROAS targets are
audit benchmarks only; they never change bidding settings.

Reports include campaign performance, non-converting reported search queries,
current keyword Quality Scores, prioritized review steps and a CSV export.
The CSV is a single findings table (priority, category, campaign, finding,
evidence and next step), with the reporting dates in its filename. Account
details, metric summaries and coverage notes remain on the audit page.
Checks are deterministic and disclose their thresholds, missing data and row
limits. Zero conversions are not proof of waste, missing revenue is not zero
ROAS, and overlapping campaign/query spend is not added into a savings claim.
Keyword and query failures are shown as incomplete coverage, not passing checks.
Campaign-level failures stop the report. Google Ads reads may use the shared
60-second query cache.

Automations is no longer an application page or navigation item. The AI
Marketing Agent and its explicit proposal/approval workflow are unchanged.

## Reports and activity

Reports reads selected-period and equally long previous-period campaign
performance directly from the signed-in user's server-bound Google Ads account.
Presets and custom dates use the account time zone (maximum 366 days).
Account totals include all non-removed campaigns; the campaign table loads
the top 200 by spend, with explicit coverage notes. Table search, current-status
filters and sorting also control the clean campaign CSV and printable report.
Missing CPA/ROAS stays unavailable rather than becoming a misleading zero.

Dashboard custom date ranges also read the exact inclusive dates and equally
long preceding period from Google Ads (up to 366 days, account time zone),
instead of slicing recent cached history. KPIs, the chart and spend use these
results; distribution and top-element sections remain labeled as last-sync
data. Preset ranges and other pages are unchanged.

Activity is a read-only AdOptimize history, not Google's complete change log.
AI proposal, approval, cancellation and execution events are loaded from D1,
scoped by verified user and server-bound account before pagination. Load older
AI events to extend the searchable history. Account-linked app records are
read from Firestore; up to 200 are displayed. Older app records without an
account ID are excluded rather than attributed to the wrong account.
Filters and CSV export apply to loaded records. Source failures are disclosed.

An approval does not mean a change ran. AI executions distinguish verified,
failed and unverified outcomes, with recorded details and available snapshots.
App mutations accepted by the API are labelled separately from read-back
verified executions; app-only records are not proof of Google Ads changes.
The former activity-page Revert action only changed app records and has been
removed. Undoing a live change requires a fresh, explicitly approved proposal.

## Contact form delivery

The public contact form posts to `POST /api/contact`, which validates the message
and sends it through Resend to `support@adoptimize.app`. Configure these
server-side Cloudflare secrets:

- `RESEND_API_KEY`
- `CONTACT_FROM_EMAIL` (a verified sender, for example
  `AdOptimize <contact@adoptimize.app>`)

Do not expose either value through a `NEXT_PUBLIC_` variable. If delivery is
not configured, the endpoint returns an explicit error instead of showing a
false success.

## Daily Telegram statistics

The optional `adoptimize-daily-report` Worker sends one report at **09:00 UTC**
for the previous calendar date. Signups and billing use the UTC day; GA4 traffic
uses the property's UTC or Morocco (`Africa/Casablanca`) calendar day, which
may cover different hours. The message labels the Morocco traffic window.
It runs separately from the website: no analytics queries or Telegram requests
are added to visitor requests.

The report includes:

- GA4 visits (sessions), unique visitors (`totalUsers`), page views, and the top
  five session source/medium pairs.
- Firebase accounts created that day, including Free and Pro signups, rather
  than counting reloads of `/welcome` as new accounts.
- Polar new paid subscriptions (initial paid orders), cancellation requests,
  active paid subscriptions at delivery time, pending cancellations, paid-order
  count, and revenue by currency. Only the two configured Pro products count.

Revenue means paid orders **created that day**, paid by report time, after
discounts, excluding tax, before fees/refunds. It is not a cash-flow or net-profit
measure, and delayed payments can change historical figures. Cancellation
requests use Polar's `canceled_at`; a cancellation later withdrawn may no longer
appear. Active subscriptions are a current snapshot, not historical midnight
balances. Sandbox billing is conspicuously labeled.

### 1. Create your private Telegram bot

1. In Telegram, open the official **@BotFather**, run `/newbot`, and follow the
   prompts. Keep the bot token private; do not paste it into chat or source code.
2. Open a private conversation with your new bot and send `/start`. Bots cannot
   start a conversation with you.
3. Find your private chat ID locally with PowerShell. This prints only private
   numeric chat IDs, not message content or the token:

   ```powershell
   $credential = New-Object System.Management.Automation.PSCredential('bot', (Read-Host 'Bot token' -AsSecureString))
   try {
     $updates = Invoke-RestMethod -Uri ("https://api.telegram.org/bot" + $credential.GetNetworkCredential().Password + "/getUpdates") -ErrorAction Stop
     $updates.result.message.chat | Where-Object { $_.type -eq 'private' } | Select-Object -ExpandProperty id -Unique
   } catch {
     Write-Error 'Could not read Telegram updates. Check the token and send /start to your bot.'
   } finally {
     Remove-Variable credential, updates -ErrorAction SilentlyContinue
   }
   ```

Use your own positive numeric private chat ID, not your Telegram username.
Do not configure a webhook or another polling application on this bot:
`getUpdates` cannot be used while a bot webhook is active.

### 2. Grant read-only access to Google

1. Verify that your existing GTM container actually sends page views to the
   correct **GA4 property**. This feature reads existing GA4 data; it does not
   install or duplicate a tracking tag or bypass consent.
2. Set that property's reporting timezone to **UTC** or **Morocco time**
   (`Africa/Casablanca`). Use a dedicated website property; the report includes
   all traffic in the configured property.
   The property ID is numeric, **not** a `G-...` measurement ID.
3. Create a dedicated Google Cloud service account. Enable **Google Analytics
   Data API** and **Identity Toolkit API** in its project.
4. In GA4 Admin -> Property access management, grant that service account's email
   the **Viewer** role on the property.
5. In your Firebase project's Google Cloud IAM, grant the service account a
   custom role containing only **`firebaseauth.users.get`**. Do not grant Owner,
   Editor, or access to password-hash configuration.
6. Create a service-account JSON key and keep it outside this repository.
   Store it only as the Worker secret below; rotate/revoke it when appropriate.

GA4 [automatically excludes known bots](https://support.google.com/analytics/answer/9888366),
not every bot. Users are an estimate of distinct analytics identities, not
verified people. Consent choices, ad blockers and cross-device identity affect
coverage. Daily GA4 figures can take 24-48 hours to finalize; this 09:00 report
is preliminary. Thresholding and sampling are disclosed when GA4 reports them.
No new visitor cookies, IP collection or fingerprinting are added.

Firebase is queried with a field mask requesting **only creation timestamps**;
no names, emails or password material are needed. Accounts deleted before the
report cannot be counted. Listing is paginated, with a 100,000-account safety
limit and a shared four-minute collection deadline; exceeding either reports
the source as unavailable, never as a complete lower count.

### 3. Configure the reporting Worker

Edit the non-secret `vars` in `wrangler.reports.jsonc`:

- `GA4_PROPERTY_ID`: your numeric GA4 property ID.
- `FIREBASE_PROJECT_ID`: the Firebase project used by this SaaS.
- `REPORT_POLAR_ENVIRONMENT`: `production`, or explicitly `sandbox` for testing.
- `REPORT_POLAR_ORGANIZATION_ID`.
- `REPORT_POLAR_PRODUCT_MONTHLY_ID` and `REPORT_POLAR_PRODUCT_YEARLY_ID`: the
  two product IDs belonging to that same environment.

Create a separate Polar organization access token with only **`orders:read`**
and **`subscriptions:read`** for that environment. Do not reuse a write-capable
billing token. Configure the three reporting secrets interactively:

```powershell
npx wrangler secret put TELEGRAM_BOT_TOKEN --config wrangler.reports.jsonc
npx wrangler secret put TELEGRAM_CHAT_ID --config wrangler.reports.jsonc
npx wrangler secret put REPORT_POLAR_ACCESS_TOKEN --config wrangler.reports.jsonc
```

Upload the Google JSON key without printing it (replace the example path):

```powershell
Get-Content -Raw 'C:\secure\report-service-account.json' | npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON --config wrangler.reports.jsonc
```

These are secrets on the **reporting Worker**, not the main website Worker.
Never use `NEXT_PUBLIC_` variables or commit keys. The reporting Worker has no
public HTTP endpoint, and Telegram messages contain aggregate statistics only.
Polar responses are aggregated in memory; customer records are not logged or
stored by this feature. The D1 delivery table stores only report date, attempt
metadata, state and Telegram message ID.

### 4. Migrate and deploy

```powershell
npm run db:migrate:reports
npm run deploy:reports
```

This migration is additive. If you use a different D1 database, keep the `DB`
binding/database ID consistent between `wrangler.jsonc` and
`wrangler.reports.jsonc`. The normal website deployment does not deploy this
optional Worker, and no existing authentication or billing migrations change.

### 5. Verify delivery and monitor failures

For a local end-to-end test, put the four reporting secrets in a local,
gitignored `.dev.vars` file (never commit it). The non-secret values above
still come from `wrangler.reports.jsonc`. Then, in separate terminals:

```powershell
npx wrangler d1 execute adoptimize-ai --local --config wrangler.reports.jsonc --file=migrations/0007_daily_reports.sql
npx wrangler dev --config wrangler.reports.jsonc --test-scheduled --ip 127.0.0.1 --port 8788
```

```powershell
curl.exe "http://127.0.0.1:8788/__scheduled"
```

This sends a **real Telegram message** using read-only live sources but local
delivery deduplication. Repeating it on the same UTC day should not send another
message. Stop the local Worker after testing. Local and deployed delivery
ledgers are separate; a local test does not suppress the production report.

Production attempts run at 09:00, with retry opportunities at 09:15, 09:30 and
09:45 UTC. D1 atomically claims each date so concurrent/repeated invocations
cannot normally send duplicates. Explicit Telegram rejection permits a retry.
A timeout after sending could mean Telegram already accepted the message:
such deliveries are marked **`uncertain`**, and are not retried blindly.
A process interrupted during a send can leave **`sending`**, also held for review.
Exactly-once delivery across Telegram and D1 cannot be guaranteed.

Inspect logs with `npx wrangler tail --config wrangler.reports.jsonc`, and delivery
state with:

```powershell
npx wrangler d1 execute adoptimize-ai --remote --command "SELECT report_date, state, message_id FROM daily_reports ORDER BY report_date DESC LIMIT 10"
```

If a report section is **unavailable**, check API enablement, read permissions,
credentials, timezone, quotas, pagination limits and provider availability.
GA4 failures include a safe diagnostic in the Telegram message and Worker logs:
access failures require GA4 Viewer access for the service-account email and the
Google Analytics Data API enabled in its Cloud project; timezone failures require
the GA4 property reporting timezone to be UTC or Morocco time. Check the numeric
property ID for request failures.
Other sections still arrive; the partial report is considered delivered and is
not repeatedly sent. Provider errors are not logged verbatim, to avoid leaking
tokens, customer details or credential-bearing request URLs.

For `uncertain`/`sending`, first inspect your Telegram chat before taking any
action. Only if the message is definitely absent, an operator can deliberately
reset that exact report date to `failed` in D1 before a remaining retry slot.
Do not reset a delivered report. A missed entire day is not automatically
backfilled; monitor Cron failures and Worker logs.

## Polar billing (sandbox first)

One paid plan, **Pro: USD $29/month or $99/year**, plus applicable taxes.
Basic dashboard/campaign viewing, settings, billing, and activity history remain
free. Pro protects AI chat/approval/execution, Ads Audit, Reports, Budget Optimizer,
Google Ads mutations, and the HTTP MCP endpoint. Conversation history and canceling
an unexecuted proposal remain available after expiration.

The official `@polar-sh/sdk` is pinned to API version `2026-10`.
Use Node.js 24+ for local tooling/builds, as required by the SDK package.
Billing uses Firebase ID tokens and D1, never a browser-selected plan. An HttpOnly, SameSite
session cookie lets server pages check the same stored entitlement; only its
SHA-256 hash is stored, and it expires no later than its Firebase token.
Token refresh rotates the session; logout invalidates it. Clearing cookies does
not delete subscriptions or account history.

The homepage always remains public, including for signed-in users. Sign In opens
`/sign-in`; free-audit CTAs open `/sign-up?next=/audit`, where Google
authentication is initiated. Sign-in synchronizes the secure server session
before navigating to the workspace. The audit requires a signed-in session;
dashboard and campaign routes show the locked workspace for authenticated Free users.
Supplying a demo flag never unlocks live data or paid actions.
Subscription management is available in Settings and `/billing`, not a
sidebar "Billing & Pro" button. Rebuild before deploying routing changes;
deploying an existing `.open-next` bundle can publish stale UI.
Paid signup follows Account -> Plan -> Polar payment -> Connect Google Ads.
Verified Pro access reveals the connection step; returning to
sign-up with an active subscription resumes it. It reuses the app's connection
modal instead of a standalone pre-payment onboarding page. Google Ads consent
still requires an explicit user click, separately from login. Users choosing the
Free plan synchronize their secure session and go to their requested workspace
page (or the audit workspace by default); they
connect Google Ads in Settings before running an audit.
The post-payment Connect button opens Google authorization directly, without a
second confirmation dialog. If multiple accounts are found, selection appears
inline and reuses the completed authorization. The Google Ads logo is the official
asset from `www.gstatic.com`, served locally.
Auth screens include an illustrative AI Marketing Agent conversation, not customer
data or promised performance results. Keep decorative sparkle icons out of the website UI;
navigation and loading indicators use functional icons instead.
Email signup requires **Email/Password** to be enabled under Firebase Console ->
Authentication -> Sign-in method in the project used by `firebase-applet-config.json`.
`OPERATION_NOT_ALLOWED` from `accounts:signUp` means that provider is disabled;
changing Cloudflare secrets or the form will not enable it. Enable Email/Password
(not just email-link sign-in) and save before testing signup.

**Only verified webhooks write subscription state.** Checkout creation, redirect
parameters, and portal access cannot grant Pro. The SDK verifies the original raw
body, signature, and delivery timestamp (five-minute tolerance). D1 atomically
commits the event marker and state, so retries/concurrent duplicates are harmless
and failed writes can be retried. Resource modification times preserve ordering;
equal-time contradictory subscription states resolve conservatively. Only minimal
IDs/statuses/dates and payload hashes are saved, not webhook bodies, customer
addresses, payment details, portal tokens, or SDK errors.

Access normally requires an active allowlisted subscription with an unexpired
paid-through date. A single optional server-side `COMPLIMENTARY_PRO_UID` grants
complimentary Pro to that exact Firebase Authentication UID, without creating a
subscription or bypassing authentication or rate limits. Obtain the UID from
Firebase Console, not from an email or client-supplied value. Configure it as a
Cloudflare Worker secret, never a `NEXT_PUBLIC_` variable; removing the secret
revokes the grant. It applies in either billing environment on that Worker. The
account's owner is responsible for securing the Firebase account; an account
takeover would also grant access. Protect Worker configuration permissions.
Complimentary access is shown separately from billing and blocks new checkout.
Scheduled cancellation retains paid access until that date; revocation, pausing,
and `past_due` suspend it. A newer active webhook restores recovered payments.
Subscription management displays scheduled cancellations as canceled with access
until period end, rather than simply active. It reloads webhook-backed status on
tab focus/visibility and every 30 seconds while visible; no manual refresh is
required. Status read failures remain visible and offer a retry.
Order/refund events are recorded but do not independently change access: refunds
follow the subscription's state. There is no invented `payment.failed` event;
failed renewals arrive as `subscription.past_due`/subscription updates.
Missing D1/configuration fails explicitly; `AI_STORE=memory` and
`AI_ALLOW_ANONYMOUS` never bypass paid-route authentication or entitlement checks.

### Configure sandbox

1. In your **Polar sandbox organization**, create two recurring fixed-price
   products: Pro Monthly ($29 USD, every one month), Pro Yearly ($99 USD, every one
   year). Each product should have exactly one enabled fixed USD price, with no
   metered or seat-based additions. Checkout validates this catalog configuration.
   Keep **Organization Settings > Subscriptions > Allow multiple subscriptions**
   disabled to prevent duplicate subscriptions, including concurrent checkouts.
   Trials and checkout discount codes are disabled by this integration.
   A checkout `503` with `billing_product_mismatch` means the fetched product
   fails catalog validation, even if all Wrangler secret names exist. The error
   lists the mismatched organization, archive state, cycle, price count, amount,
   or currency without exposing IDs or credentials. Check **Products** in the
   selected Polar environment, then update that environment's product IDs if
   necessary. Monthly and yearly IDs must refer to two separate products;
   recurring cycles are fixed at product creation.
2. Create an organization-scoped token with `checkouts:write`,
   `customer_sessions:write`, and `products:read`. Copy both product UUIDs and the
   organization UUID. Never put billing credentials in `NEXT_PUBLIC_*`.
3. Configure the server environment from `.env.example`. One flag,
   `POLAR_ENVIRONMENT` (`sandbox` or `production`, default **sandbox**), selects the
   whole credential set together: Polar API server, access token, organization,
   product IDs and webhook secret. **Production uses the plain names; sandbox uses
   the same names with a `_SANDBOX` suffix.** The sets are never mixed, and a
   missing value fails closed instead of falling back to the other environment.

   ```dotenv
   APP_URL=http://localhost:3000
   POLAR_ENVIRONMENT=sandbox
   # Sandbox set (used when POLAR_ENVIRONMENT is sandbox or unset)
   POLAR_ACCESS_TOKEN_SANDBOX=<sandbox-organization-token>
   POLAR_WEBHOOK_SECRET_SANDBOX=<exact-sandbox-webhook-secret>
   POLAR_ORGANIZATION_ID_SANDBOX=<sandbox-organization-uuid>
   POLAR_PRODUCT_PRO_MONTHLY_SANDBOX=<monthly-product-uuid>
   POLAR_PRODUCT_PRO_YEARLY_SANDBOX=<yearly-product-uuid>
   # Production set (used only when POLAR_ENVIRONMENT=production)
   POLAR_ACCESS_TOKEN=
   POLAR_WEBHOOK_SECRET=
   POLAR_ORGANIZATION_ID=
   POLAR_PRODUCT_PRO_MONTHLY=
   POLAR_PRODUCT_PRO_YEARLY=
   ```

   `APP_URL` is required for secure sign-in, even before Polar is configured.
   It is the canonical application origin, not user input. Use the actual
   HTTPS application/tunnel origin outside local development; it controls trusted
   return URLs and same-origin checks. Omitting `POLAR_ENVIRONMENT` defaults to
   sandbox; switching environments isolates customer/subscription/event records.
   Local billing also requires the D1 binding and schema. Choose the appropriate
   command; do not replay old ALTER TABLE migrations on an existing AI database:

   ```powershell
   # Fresh local database only:
   npm run db:migrate:local
   # Existing local database with AI migrations already applied:
   npm run db:migrate:billing:local
   ```

4. Create an API-version **2026-10** webhook endpoint at
   `https://YOUR_APP_OR_TUNNEL/api/billing/webhook`. Subscribe to:

   ```text
   subscription.created   subscription.updated    subscription.active
   subscription.canceled  subscription.uncanceled subscription.cycled
   subscription.revoked   subscription.past_due   subscription.paused
   subscription.resumed   subscription.migrated
   order.created          order.updated          order.paid
   order.refunded         refund.created         refund.updated
   ```

   Pass the dashboard webhook secret **unchanged**, including any `whsec_` prefix.
   Use an HTTPS tunnel or a sandbox deployment for local deliveries. Do not use
   public checkout links: start checkout from the signed-in app so Polar receives
   the verified Firebase UID as `external_customer_id`.
5. On Cloudflare, `wrangler.jsonc` sets the non-secret `APP_URL` variable to
   `https://adoptimize.app`. Update this value for another deployment domain;
   do not also create a secret with the same name.
   Configure the Polar values interactively (not as CLI values that can leak
   through shell history), then apply the schema before deployment. The migration
   creates the secure-session and rate-limit tables too, so it is required for
   sign-in even if Polar payments have not been configured:

   ```powershell
   npx wrangler secret put POLAR_ACCESS_TOKEN_SANDBOX
   npx wrangler secret put POLAR_WEBHOOK_SECRET_SANDBOX
   npx wrangler secret put POLAR_ORGANIZATION_ID_SANDBOX
   npx wrangler secret put POLAR_PRODUCT_PRO_MONTHLY_SANDBOX
   npx wrangler secret put POLAR_PRODUCT_PRO_YEARLY_SANDBOX
   # Production credentials (plain names) are only used once POLAR_ENVIRONMENT=production.
   npx wrangler secret put TOKEN_ENCRYPTION_KEY
   npm run db:migrate:billing
   npm run deploy
   ```

   `TOKEN_ENCRYPTION_KEY` is 32 random bytes, base64 encoded
   (`[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))`
   or `openssl rand -base64 32`). It encrypts stored Google Ads credentials; keep it
   secret and stable, because losing it means users must reconnect Google Ads.

   Start with sandbox values. Do not run these commands against a live deployment
   until you intend to change its configuration. `db:migrate:billing` applies the
   billing/session tables and the encrypted Google Ads token tables; both migrations
   are additive and repeatable. For a brand-new remote database, run the full
   `npm run db:migrate` once instead. Existing installations must use the
   billing-only command to avoid replaying earlier ALTER TABLE migrations.

### Sign-up, payment and routes

| Route | Purpose |
|---|---|
| `/sign-up` | **Account → Plan → Connect**; Pro checkout happens after plan selection and before connection. The step is derived from server-side state (signed in? active subscription?), so a returning user resumes correctly. Accepts `?plan=monthly\|yearly` and `?next=<app path>` (whitelisted). |
| `/sign-in` | Email/password or Google sign-in, then returns to `?next=` (whitelisted) or the dashboard. |
| `/billing` | Manage an existing subscription (status, portal, invoices) inside the app. |
| `/billing/success` | Return page after checkout. It polls the verified server state; returning from checkout never grants access by itself. |

The homepage's primary **Start Now** CTAs send new visitors to
`/sign-up?plan=monthly&next=/dashboard`, with Pro Monthly preselected.
Existing subscribers open the dashboard; signed-in Free users see an upgrade link.
Free-plan cards and audit-specific CTAs still open the audit flow.
Pricing's Pro buttons send new visitors to signup with the selected billing interval
and signed-in users to a server-created checkout. Visitors can continue with the free plan.
Paid pages redirect unauthenticated or unpaid users to `/sign-up?next=<page>`.

Email sign-up requires at least eight characters and a number or symbol, plus
matching password confirmation. Mixed-case letters are not required by the form.
Firebase Authentication's password policy must also have uppercase/lowercase
requirements disabled for the same passwords to be accepted by the provider.

### Google Ads authorization

Google sign-in requests only `openid`, `email` and `profile`. Google Ads access is a
separate, incremental authorization-code flow (with PKCE and a single-use state)
that starts only when the user clicks **Connect Google Ads**. The server exchanges the
code, then stores the refresh and access tokens AES-256-GCM encrypted in D1
(`TOKEN_ENCRYPTION_KEY`), each bound to its owner. The browser never receives a
refresh token; it only receives short-lived access tokens minted by
`POST /api/google-ads/token`. Credentials stored in plaintext by earlier versions are
deleted automatically on the user's next load, and those users reconnect Google Ads.
The OAuth redirect URI registered with Google must be
`https://YOUR_DOMAIN/api/google-ads/oauth-callback`.

Endpoints: authenticated `POST /api/billing/checkout` accepts only
`{"interval":"monthly"}` or `{"interval":"yearly"}`; `POST /api/billing/portal`
accepts `{}`. `GET /api/billing/status` reads stored state. Responses containing
billing status or redirects are `no-store`; portal links are generated on click,
not stored. Checkout and portal are limited per verified user in D1 (5 and 10
requests per ten minutes). Other sensitive routes have persistent limits too.
Cloudflare connecting IPs are validated, hashed for short-lived auth rate limits,
and forwarded to checkout for country/tax detection; they are not logged.

### Verify and go live

- Run `npx vitest run`, TypeScript, and lint. The billing suite uses the real SDK
  signature verifier and an isolated real D1 instance; the Google Ads suite covers
  encryption at rest, single-use state, and credential isolation.
- Complete sandbox checkout for **both** intervals. Confirm Pro stays locked
  before the webhook and unlocks afterward, including after reload/new sign-in.
  Verify the portal, monthly/yearly switching, invoices, duplicate deliveries,
  scheduled cancellation, revocation, failed renewal/recovery, and refunds.
- Confirm unpaid users cannot call any premium API directly; free viewing,
  history, billing, and payment recovery must remain accessible. Test logout,
  expired sessions, and a second user's account.
- Monitor webhook delivery failures in Polar; correct failures and redeliver.
  Do not manually toggle database access flags. Alert on repeated non-2xx
  deliveries. Protect unsigned webhook traffic with Cloudflare WAF/rate limits.
- Review dependency audit findings and get a production Cloudflare build/preview
  passing. Automated mocked-provider tests are not a real sandbox payment test.
- Create equivalent **production** products/token/webhook and configure allowed
  portal plan changes between only the two Pro products. Keep multiple
  subscriptions disabled. Set the plain-named production secrets, then set
  `POLAR_ENVIRONMENT=production` (the one switch for API server, token,
  organization, products and webhook secret) and the real HTTPS `APP_URL`, deploy,
  and verify one controlled live purchase and webhook before launch.

Official references:
[TypeScript SDK](https://polar.sh/docs/integrate/sdk/typescript.md),
[webhook verification](https://polar.sh/docs/integrate/webhooks/endpoints.md),
[checkout sessions](https://polar.sh/docs/features/checkout/session.md),
[customer portal](https://polar.sh/docs/features/customer-portal/navigate-customers.md),
[subscriptions](https://polar.sh/docs/features/subscriptions/introduction.md).
