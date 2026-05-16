# StudyWithPathShala — Environmental Impact Model

Audience: NAAC / NIRF / sustainability committee, Library Head, Dean Academics, university CSR/Green-Campus office.

This document explains how digital course delivery via StudyWithPathShala reduces avoidable paper, printing, transport, and waste — and is honest about the digital footprint that remains. The goal is a defensible "estimated avoided impact" report we can publish per pilot, not marketing CO2 claims.

---

## 1. What We Displace

A typical Indian college student in a printed-material workflow generates:

- 1-3 printed textbooks per semester (purchased or photocopied bundles).
- 4-8 course packs / handouts / printed notes per semester.
- Repeated photocopying around mid-terms and finals.
- Disposed / discarded printed material at the end of each year.

Plus institution-side waste:
- Library copies that get printed in bulk and rarely circulate.
- Unsold / overprinted publisher inventory.
- Courier and storage of physical books.

The platform replaces a large share of these flows for the duration of a course.

---

## 2. Conservative Per-Student Assumptions

Use these defaults for any pilot impact report. They are deliberately on the low side so we don't overclaim.

| Variable | Default | Rationale |
|----------|---------|-----------|
| Printed pages avoided / active student / semester | **600 pages** | ~3 books/handouts averaging 200 pages, only counting fully-substituted material |
| Print-to-read ratio | **1.4x** | Each "needed" page is typically printed ~1.4 times due to spares, photocopies, batch copies |
| Effective printed pages avoided / active student / semester | **840 pages** | 600 × 1.4 |
| Sheets per page | **0.5** | Most academic printing is double-sided |
| Effective A4 sheets avoided / student / semester | **420 sheets** | 840 × 0.5 |
| Paper weight | **80 gsm A4** | Standard office paper used for course packs |
| Mass per A4 sheet | **~5 g** | (210 mm × 297 mm × 80 gsm) |
| Paper avoided / student / semester | **~2.1 kg** | 420 × 5 g |
| Active semesters / year | **2** | Standard Indian university calendar |
| Paper avoided / student / academic year | **~4.2 kg** | |

For an institutional carbon-equivalent estimate, use a *range*, not a single number, because Indian printing emission factors vary widely:

| Emission factor | gCO2e / kg paper (cradle-to-grave, printed) | Source style |
|------------------|----------------------------------------------|--------------|
| Low estimate | 1,500 | High-recycled-content paper, efficient mill |
| Mid estimate | 3,000 | Mixed virgin/recycled, average mill |
| High estimate | 4,500 | Virgin paper, transport-heavy supply chain |

So per student, per academic year:

- Low: 4.2 kg × 1,500 g = **~6.3 kg CO2e avoided**
- Mid: 4.2 kg × 3,000 g = **~12.6 kg CO2e avoided**
- High: 4.2 kg × 4,500 g = **~18.9 kg CO2e avoided**

> **Rule of thumb to use in slides:** "An average active student saves ~4 kg of paper and ~6-19 kg of CO2-equivalent per year. Multiply by your active student count for an institutional estimate."

This is presented as **estimated avoided impact**, never as guaranteed carbon neutrality.

---

## 3. Pilot-Scale Estimate (1,000 students)

Using the same assumptions as Section 2.1 of [`COST_CALCULATOR.md`](./COST_CALCULATOR.md): 1,000 enrolled, ~600 MAU.

| Metric | Value |
|--------|-------|
| Active students | 600 |
| Paper avoided / year | 600 × 4.2 kg = **~2.5 tonnes** |
| Trees-equivalent (~17 reams = ~1 tree, 1 ream ≈ 2.5 kg) | 2,500 / 2.5 = ~1,000 reams ≈ **~60 trees** |
| CO2e avoided / year (low-mid-high) | **~3.8 / 7.6 / 11.4 tonnes CO2e** |
| Photocopy / printing trips avoided | "Tens of thousands" — better expressed qualitatively |

> Tree equivalence is intentionally approximate; we use it only as a relatable analogy, never as a substitute for the kg/tonne CO2 figure.

---

## 4. Department / Campus Scale Reference

| Scale | Active students (60% of enrolled) | Paper avoided / year | CO2e avoided / year (mid) |
|-------|-----------------------------------|----------------------|---------------------------|
| 1,000 enrolled | 600 | ~2.5 t | ~7.6 t |
| 5,000 enrolled | 3,000 | ~12.6 t | ~38 t |
| 10,000 enrolled | 6,000 | ~25.2 t | ~76 t |
| 25,000 enrolled (multi-campus) | 15,000 | ~63 t | ~189 t |

These are the numbers to put in a sustainability report — clearly tagged as *estimated avoided impact based on usage data*.

---

## 5. The Honest Caveat: Digital Footprint

We don't pretend digital is free. Per active student, the platform consumes:

- Some EC2 / DB compute for serving pages and metadata.
- Disk + bandwidth for image-rendered PDF pages.
- Some Gemini AI tokens for summaries, quizzes, flashcards, Q&A, translation.
- A small share of cloud datacenter overhead (cooling, power).

Order-of-magnitude estimate per active student per year (very approximate):

| Source | Annual energy / student | Annual CO2e / student (Indian grid ~0.7 kg/kWh) |
|--------|------------------------|--------------------------------------------------|
| Cloud compute + DB share | ~0.3 - 0.8 kWh | ~0.2 - 0.6 kg |
| Bandwidth + storage | ~0.1 - 0.3 kWh | ~0.1 - 0.2 kg |
| AI inference (within quota) | ~0.1 - 0.4 kWh | ~0.1 - 0.3 kg |
| **Subtotal (digital footprint)** | **~0.5 - 1.5 kWh** | **~0.4 - 1.1 kg CO2e** |

Compared with paper saved (~6-19 kg CO2e / student / year), the **net avoided CO2e per active student is roughly 5-18 kg / year** in the mid-to-high paper-substitution case. This is the figure we should claim — net, not gross.

Student device energy (laptop / phone) is *not* counted because students would be using those devices regardless of whether they read on paper or screen.

---

## 6. What We Optimise on the Platform

Operational practices that keep the digital footprint low:

- **Image cache for PDF pages** — first render is CPU-heavy, subsequent reads are cheap (see [`server/src/services/pdfService.js`](../../server/src/services/pdfService.js)).
- **`PDF_RENDER_SCALE` tuning** — we render at the minimum scale that still looks crisp on student devices.
- **Gemini quota** — `AI_QUOTA_*` caps prevent runaway AI usage; prompt caching reduces repeat-token cost.
- **Compression + CDN** — image pages compressed, future-rolled to CloudFront / Cloudflare for regional caching.
- **India-region hosting** — AWS Mumbai (`ap-south-1`); shorter network paths, predictable energy mix, and aligned with university data-residency expectations.
- **Renewable energy** — AWS publishes regional renewable progress; we will track and report this in annual sustainability summaries.
- **No download spam** — server-rendered reader avoids the "everyone downloads the full 30 MB PDF" pattern that wastes bandwidth.

---

## 7. The Pilot Impact Report

At the end of every 90-day pilot, we deliver a one-page Environmental Impact Report containing:

1. Active students and total reading hours.
2. Pages read on the platform (real measurement, not estimate).
3. Estimated printed pages avoided (using a per-student multiplier the university's faculty validates).
4. Estimated paper mass avoided (kg).
5. Estimated CO2e range avoided (low / mid / high).
6. Net avoided CO2e (paper minus digital).
7. A brief methodology note + assumptions table.
8. Suggested talking points for NAAC / NIRF / annual report submission.

A draft template lives alongside the pilot proposal: [`PILOT_PROPOSAL.md`](./PILOT_PROPOSAL.md).

---

## 8. What We Won't Claim

To stay credible:

- We **will not** claim "carbon neutral" or "zero emission" — the platform consumes energy.
- We **will not** assume 100% of printing is replaced — students still print key materials.
- We **will not** quote a single dramatic CO2 number without a low-mid-high band.
- We **will not** count student devices in our savings or our footprint.
- We **will not** rely on tree-equivalence in the headline number — only as a relatable analogy.

This restraint is the point: universities increasingly need *defensible* sustainability data, not eye-catching infographics. We give them the defensible version.

---

## 9. One-Line Summary For Slide 6

> *"For every 1,000 active students using StudyWithPathShala for an academic year, we conservatively avoid ~2.5 tonnes of paper and ~4-11 tonnes of CO2-equivalent (net of our digital footprint). Real numbers per university are reported at the end of each pilot, with full methodology."*

---

*Last updated: 2026. Refresh paper-emission factors and Indian grid factors annually.*
