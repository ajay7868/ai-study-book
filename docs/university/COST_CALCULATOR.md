# StudyWithPathShala — Per-User Cost Calculator

Audience: Internal sales prep + university CFO / finance committee.

This document explains exactly what it costs us to run StudyWithPathShala for a university, and how that translates into a defensible per-student pricing structure. All Rupee figures are at INR ~83/USD; verify on the day of any commercial proposal.

> **Note on inputs.** Public-cloud prices and Gemini token rates change frequently. Numbers below are based on AWS Mumbai (`ap-south-1`) on-demand Linux pricing, MongoDB Atlas dedicated tiers, Twilio India SMS pricing, and Gemini 2.5 Flash list rates as published in 2026. Re-confirm before sending any binding quote.

---

## 1. Cost Buckets

We split cost into 3 buckets; each behaves differently with scale.

| Bucket | Examples | Behaviour with scale |
|--------|----------|----------------------|
| **A. Fixed platform** | EC2 server, MongoDB Atlas, disk/EBS, backups, domain, SSL, monitoring, logs, error tracking | Mostly flat at small scale; steps up at thresholds |
| **B. Variable usage** | Gemini AI, PDF page rendering CPU/egress, Twilio OTP, transactional email, S3/CDN egress | Scales roughly linearly with active users |
| **C. Revenue / payments** | Razorpay fee on collected payments | Scales with money collected, NOT with platform usage. Excluded from infra cost. |

The actual code paths driving these costs:
- AI: [`server/src/services/aiService.js`](../../server/src/services/aiService.js), quota in [`server/src/middleware/aiQuota.js`](../../server/src/middleware/aiQuota.js).
- PDF rendering & cache: [`server/src/services/pdfService.js`](../../server/src/services/pdfService.js), reader API in [`server/src/controllers/readerController.js`](../../server/src/controllers/readerController.js).
- OTP/SMS: [`server/src/services/otpService.js`](../../server/src/services/otpService.js).
- Email: [`server/src/services/emailService.js`](../../server/src/services/emailService.js).
- Tunables: `PDF_RENDER_SCALE`, `AI_QUOTA_*`, `MAX_PDF_SIZE`, `OTP_*` — see [`server/.env.example`](../../server/.env.example).

---

## 2. Pilot (1,000 students) — Detailed Cost Model

### 2.1 Assumptions

| Input | Pilot value | Notes |
|-------|------------|-------|
| Enrolled students | 1,000 | Single department |
| MAU | 600 | 60% join target from pilot success metrics |
| DAU | 150 | ~25% DAU/MAU on a focused academic pilot |
| Avg pages read / DAU / day | 25 | Conservative; reading is concentrated near exams |
| AI requests / DAU / day | 4 | Within 10/day free + 50/day subscribed quota mix |
| Books on platform | 50 | Pilot content set |
| Avg book size | 30 MB PDF | After our cover/PDF caps |
| OTP per student | ~2 / month | Login + occasional re-verification |
| Email per student | ~1 / month | Receipts + announcements |

### 2.2 Fixed platform (A)

| Item | Tier | Monthly | Source |
|------|------|---------|--------|
| API server | AWS EC2 `t3.medium` Mumbai (Linux, on-demand) | ~Rs 2,900 | AWS pricing |
| MongoDB Atlas | M10 dedicated, 10 GB | ~Rs 5,000 | Atlas pricing (~$60) |
| EBS / disk for PDFs + render cache | 100 GB gp3 | ~Rs 800 | AWS EBS |
| Backups (Atlas + EBS snapshots) | Standard | ~Rs 500 | Estimate |
| Domain + SSL (Let's Encrypt) + Cloudflare free | — | ~Rs 100 | Annualised |
| Monitoring + error tracking (Sentry/Logtail free tiers OK at pilot) | Free tier | Rs 0 | — |
| **Subtotal (A)** | | **~Rs 9,300** | |

### 2.3 Variable usage (B)

**Gemini AI**
- Active users: 600 MAU; on average ~120 students/day actually use AI.
- Requests/day: 120 × 4 = 480, ~14,400 / month.
- Avg tokens per request: ~1,500 in + 400 out (reasonable for "ask page" style calls).
- Gemini 2.5 Flash list: ~$0.30 / 1M input, ~$2.50 / 1M output.
- Cost / month: input 21.6M tokens × $0.30 + output 5.76M × $2.50 ≈ **$6.5 + $14.4 = ~$21 (~Rs 1,750)**.
- After applying Gemini free-tier headroom and prompt caching, real spend is typically **Rs 800-1,500**.

**PDF rendering & egress**
- Pages served / day: 150 DAU × 25 pages ≈ 3,750.
- Most served from disk cache after first render (server-side image cache).
- CPU is included in EC2 above; only marginal egress cost.
- Avg page size ~150 KB → ~17 GB / month egress. AWS Mumbai egress ~$0.10/GB → ~Rs 140.
- Free 100 GB CloudFront tier or Cloudflare proxy can absorb this entirely → **Rs 0-200**.

**Twilio OTP**
- 1,000 students × 2 OTPs / month = 2,000 SMS.
- India SMS via Twilio: ~Rs 0.25-0.40 per segment (verify current rate; Twilio India pricing varies).
- Cost: **~Rs 600-1,000**.

**Transactional email**
- ~1,000 emails / month via SES or transactional SMTP → effectively **Rs 0-200**.

**Subtotal (B):** **~Rs 1,400 - 2,900**

### 2.4 Pilot total

| Bucket | Monthly |
|--------|---------|
| A. Fixed platform | ~Rs 9,300 |
| B. Variable usage | ~Rs 1,400 - 2,900 |
| **Total (1,000-student pilot)** | **~Rs 10,700 - 12,200** |
| **Per enrolled student / month** | **~Rs 11 - 12** |
| **Per MAU / month** | **~Rs 18 - 20** |

Round to **Rs 8,000 - 15,000 / month total**, or **Rs 8 - 15 per enrolled student / month**, to leave headroom for unplanned spikes.

---

## 3. Mid-Scale (5,000 students)

### 3.1 What changes
- API server steps up to `t3.large` or 2× `t3.medium` behind a load balancer.
- MongoDB Atlas grows to M20 or M10 with extra storage (~30-60 GB).
- Add Cloudflare / CloudFront in front for page image caching.
- Add an S3 bucket for original PDFs + render cache → ~200 GB.
- AI usage scales ~5x; SMS scales ~5x.

### 3.2 Estimated monthly cost

| Item | Monthly |
|------|---------|
| API server(s) | ~Rs 6,000 |
| MongoDB Atlas (M20-ish) | ~Rs 12,000 - 16,000 |
| S3 + CloudFront (PDFs + image cache + egress) | ~Rs 2,500 - 4,000 |
| Backups + monitoring | ~Rs 1,500 |
| Gemini AI (5x pilot, with prompt caching) | ~Rs 4,000 - 7,500 |
| Twilio OTP (~10k SMS / month) | ~Rs 3,000 - 4,000 |
| Email + misc | ~Rs 500 |
| **Total** | **~Rs 29,500 - 39,500** |

Round to **Rs 25,000 - 45,000 / month total**, or **Rs 5 - 9 per enrolled student / month**.

---

## 4. Scale (10,000 students)

### 4.1 What changes
- Move to 2-3 small servers behind ALB or ECS / Fargate.
- MongoDB Atlas M30 + dedicated backups.
- Mandatory CDN with regional caching for image pages.
- Dedicated SMS sender ID + WhatsApp Business API for cheaper notifications.
- AI prompt caching, model tier mixing (Flash + Lite), and per-feature caps.

### 4.2 Estimated monthly cost

| Item | Monthly |
|------|---------|
| API servers (2-3 nodes) | ~Rs 12,000 - 18,000 |
| MongoDB Atlas (M30) | ~Rs 22,000 - 28,000 |
| Storage + CDN (~500 GB + heavy egress) | ~Rs 5,000 - 8,000 |
| Backups + monitoring + observability (Sentry / Datadog) | ~Rs 3,000 - 5,000 |
| Gemini AI (10x pilot, optimised) | ~Rs 7,000 - 12,000 |
| SMS / WhatsApp notifications | ~Rs 4,000 - 6,000 |
| Email + misc | ~Rs 1,000 |
| **Total** | **~Rs 54,000 - 78,000** |

Round to **Rs 45,000 - 75,000 / month total**, or **Rs 4.5 - 7.5 per enrolled student / month**.

---

## 5. Pricing to Universities

We charge the institution, not the student.

| Plan | Price | Margin logic |
|------|-------|--------------|
| **Department Pilot (90 days)** | Rs 25,000 - 50,000 fixed | Covers ~3x infra + onboarding + analytics + impact report |
| **Annual Campus Plan** | Rs 149 - 299 / student / year | Floor pricing protects margin even at pilot scale; ceiling targets premium institutions |
| **AI Plus Add-on** | Rs 49 - 99 / student / year | Pays for raised AI quota tier + prioritised support |
| **Multi-campus / 10k+** | Custom, on request | Volume discount + SLA |

### 5.1 Margin check

At Rs 199 / student / year (mid annual plan):

| Scale | Annual revenue | Annual infra cost | Gross margin |
|-------|---------------|-------------------|--------------|
| 1,000 students | Rs 1,99,000 | ~Rs 1,30,000 | ~35% |
| 5,000 students | Rs 9,95,000 | ~Rs 4,20,000 | ~58% |
| 10,000 students | Rs 19,90,000 | ~Rs 7,80,000 | ~61% |

Margins improve materially after the pilot because fixed cost amortises over more students. Onboarding/support cost (people, not servers) also flattens out per institution.

### 5.2 What we tell the CFO

> *"Your printed-book and course-pack cost per student per semester is typically Rs 800 - 3,000. We're asking for Rs 149-299 per student for the entire year, with a controlled, secure, AI-enabled platform on top. Even before counting the environmental and engagement benefits, the line-item is smaller than one reference textbook."*

---

## 6. Knobs We Can Pull If Cost Spikes

All controlled via env vars in [`server/.env.example`](../../server/.env.example) or constants in [`server/src/utils/constants.js`](../../server/src/utils/constants.js):

- **`AI_QUOTA_FREE` / `AI_QUOTA_SUBSCRIBED` / `AI_QUOTA_PREMIUM`** — daily AI cap per tier.
- **`PDF_RENDER_SCALE` and `PDF_RENDER_MAX_EFFECTIVE_SCALE`** — lower scale = less CPU + smaller images + less egress.
- **`RATE_LIMIT.READER` / `RATE_LIMIT.AI`** — per-window request caps.
- **`MAX_PDF_SIZE` / `MAX_COVER_SIZE`** — limit storage growth.
- **`OTP_MODE`** — invite-code-first onboarding sharply reduces SMS.
- Cache tier — switching to S3 + CloudFront / Cloudflare for image pages cuts EC2 egress.
- Region — staying in Mumbai keeps egress cheap and respects data-residency expectations of Indian universities.

---

## 7. Quick Inputs for Custom Quotes

When pricing a specific university, capture these and recompute Section 2:

1. Total enrolled students in scope (department vs campus).
2. Expected MAU / DAU split (default 60% / 25% of MAU).
3. Number of books / course packs to upload in first 90 days.
4. Whether AI is enabled for all students or only a subset.
5. Whether OTP login or SSO / invite-code login is preferred.
6. Whether data residency must stay in India (yes by default).
7. SLA expectation (best-effort vs 99.9% with on-call).

These inputs map directly to buckets A and B and produce a defensible quote within minutes.

---

*This calculator is a living document. Update infra prices quarterly and AI prices any time the underlying provider changes rates.*
