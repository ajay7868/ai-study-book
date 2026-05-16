# StudyWithPathShala — 90-Day University Pilot Proposal

**Audience:** Principal / VC / Dean Academics / HoD signing off the pilot
**Format:** Send as a 3-4 page PDF after the pitch meeting

---

## 1. Pilot Summary

StudyWithPathShala will set up an AI-powered digital course library for **one department** at your institution, run it end-to-end for **90 days**, and deliver an impact report covering student adoption, reading engagement, AI study usage, and estimated paper/CO2 saved.

**Scope:** 1 department · ~1,000 students · ~20 teachers · ~50 books / course packs
**Duration:** 90 days from agreed launch date
**Effort from university:** 1 coordinator, course list, teachers' consent, content permissions
**Effort from us:** Full setup, onboarding, weekly status, mid- and end-of-pilot reviews

---

## 2. Why a Pilot, Not a Full Rollout

We strongly prefer department pilots over full-campus contracts because:

- It de-risks the institution. A small group, 90 days, clear success metrics.
- It produces real data — usage, engagement, environmental impact — for the academic council and accreditation reports.
- It gives our team time to align with the university's curriculum, content permissions, and teacher workflows.
- It builds a clear case for expansion based on what worked, not on slideware promises.

If the pilot meets agreed success metrics, we move to a phased campus rollout with confidence on both sides.

---

## 3. Roles

| Role | Owner | Responsibilities |
|------|-------|------------------|
| **University Sponsor** | Principal / VC / Dean | Approves pilot, names coordinator, blesses content permissions |
| **Pilot Coordinator** | Faculty member or academic admin | Single point of contact, scheduling, communications inside the university |
| **Participating Teachers** | Department faculty | Upload course books / packs, assign reading, answer queries |
| **Student Cohort** | Department students | Use platform, give feedback in mid- and end-of-pilot surveys |
| **StudyWithPathShala Lead** | Our side | Setup, training, support, reporting |
| **StudyWithPathShala Engineer** | Our side | Platform configuration, integrations, performance, on-call |
| **StudyWithPathShala Designer / Comms** | Our side | Onboarding posters, QR codes, WhatsApp templates, screencasts |

---

## 4. Timeline (90 Days)

```
Week 0  : Pilot kickoff and content review
Week 1  : University and curriculum setup
Week 2  : Teacher onboarding and book uploads
Week 3  : Soft launch with student coordinators / class reps
Week 4  : Full student onboarding (department-wide)
Day 30  : First status review with sponsor
Day 60  : Mid-pilot review and survey
Day 90  : End-of-pilot impact report and expansion decision
```

### Week 0 — Kickoff and content review

- Sign 1-page pilot MoU.
- Pick department, semester(s), and course list in scope.
- Identify 5-10 priority books / course packs.
- Confirm content permissions: university-owned, teacher-created, licensed, or public-domain.
- Agree success metrics (Section 6).
- Agree launch date — ideally a Monday in the first 4 weeks of a semester.

### Week 1 — University and curriculum setup

- Create the institution as a Vendor in the platform with `university` profile.
- Define streams (e.g. "B.Tech CSE"), semesters, and courses (e.g. "Sem 3 / Data Structures").
- Generate teacher and student invite codes.
- Configure branding (university name + logo) on landing surfaces.
- Backend prep — see [`server/src/controllers/universityController.js`](../../server/src/controllers/universityController.js) and [`server/src/utils/bookAccess.js`](../../server/src/utils/bookAccess.js).

### Week 2 — Teacher onboarding and book uploads

- 60-minute teacher onboarding session (live + recording).
- Walkthrough of: dashboard, upload, set visibility = `private`, link to course.
- Upload first wave of 20-30 books / packs.
- Validate access: a private book opens for an enrolled student, returns 403 for outsiders.
- Reference: [`server/src/controllers/teacherController.js`](../../server/src/controllers/teacherController.js).

### Week 3 — Soft launch

- Onboard 50-100 student coordinators / class representatives first.
- Collect rapid feedback (10-question survey + WhatsApp group).
- Fix friction points (login flow, naming, reader UX).

### Week 4 — Full student onboarding

- Department-wide rollout via:
  - 5-minute in-class demo by teachers.
  - QR posters + WhatsApp templates + emails with invite codes.
  - Help desk on WhatsApp for the first 2 weeks.
- First complete week of usage measured.

### Day 30 — First status review

- Joining %, MAU/DAU, books opened, top courses, AI usage, top doubts.
- Quick wins + blockers + adjustments.

### Days 30-60 — Steady-state usage

- Weekly snapshot to coordinator.
- Monthly snapshot to sponsor.
- Optional second teacher cohort onboarded.
- Optional second course added if demand exceeds the initial set.

### Day 60 — Mid-pilot review

- Full survey (students + teachers).
- Health-check on metrics vs targets.
- Decision: continue as-is, expand within department, or course-correct.

### Days 60-90 — Polish and impact

- Final round of teacher uploads.
- Targeted nudges to inactive students.
- Begin drafting the impact report.

### Day 90 — End-of-pilot impact report and decision

- Deliver impact report (Section 7).
- Present to sponsor + academic council if requested.
- Decision: expand to additional departments, full campus, or stop.

---

## 5. What's Included (Our Side)

- Full platform setup for the institution.
- Curriculum modeling: streams, semesters, courses.
- Teacher accounts + invite-code-based student onboarding.
- Up to 50 books / course packs uploaded and configured.
- Teacher onboarding session + screencasts.
- Student onboarding kit: posters, QR codes, WhatsApp templates, mailers.
- WhatsApp + email support for the coordinator and teachers.
- Weekly status snapshot, mid-pilot review, end-of-pilot report.
- Standard SLA on uptime and incident response.
- AI features enabled with the platform's tiered daily quotas.

## 5.1 What's Out of Scope (For This Pilot)

- Custom integrations with the university's ERP / SIS / LMS (post-pilot upgrade).
- Single sign-on (SSO) integration (post-pilot upgrade).
- Native mobile apps (web is the pilot surface; PWA install supported).
- Bulk content scanning of legacy printed books (we can quote separately).
- Per-teacher custom analytics dashboards beyond standard reports.

---

## 6. Success Metrics

These are the metrics we commit to measure and report. They are aligned with the success metrics in [`UNIVERSITY_PITCH_DECK.md`](./UNIVERSITY_PITCH_DECK.md) Slide 8 and with our internal definition of a healthy pilot.

| # | Metric | Target | How we measure |
|---|--------|--------|----------------|
| 1 | **Joining rate** | 60%+ of invited students | Invite codes redeemed / invites sent |
| 2 | **Monthly active readers** | 30%+ of enrolled | Unique students with a reading session in the month |
| 3 | **Avg reading time / active user / week** | 20+ minutes | Reader time logs |
| 4 | **AI study interactions / active user / week** | 3+ | `AIUsage` model events |
| 5 | **Teacher activation** | 80%+ teachers upload or assign at least one item | Backend audit |
| 6 | **Department continuation** | At least one department continues / expands | Sponsor sign-off |
| 7 | **NPS-style satisfaction** | 7+/10 from students; 8+/10 from teachers | End-of-pilot survey |

If 5 of 7 are hit, the pilot is declared successful.

---

## 7. End-of-Pilot Impact Report

A polished PDF delivered on Day 90, containing:

1. Executive summary (1 page).
2. Adoption: invited / joined / active by week.
3. Engagement: reading time, pages read, top books, top courses.
4. Learning: AI usage breakdown, top doubts, popular flashcards / quizzes.
5. Teacher activity: uploads, assignments, response to doubts.
6. **Environmental impact estimate** — based on real reading data + assumptions in [`ENVIRONMENT_IMPACT.md`](./ENVIRONMENT_IMPACT.md). Reported as low/mid/high range. Net of our digital footprint.
7. Cost summary — what running the pilot actually consumed in infra (transparency).
8. Lessons learned and recommended next steps.
9. Methodology + assumptions table.

This is exactly the kind of artefact that fits NAAC/NIRF reporting, IQAC reviews, and CSR / Green Campus filings.

---

## 8. Pricing

Two simple options. Pick whichever the institution prefers.

### Option A — Fixed Department Pilot Fee

| Inclusions | Fee |
|------------|-----|
| Up to 1,000 students, 20 teachers, 50 books, full setup, onboarding, support, weekly + mid + final reports, environmental impact report | **Rs 25,000 - 50,000 (one-time, 90 days)** |

Best for: institutions that prefer a clean line-item, no per-student math, fast approvals.

### Option B — Per-Student Annual Plan, Pro-Rated for the Pilot

| Plan | Price |
|------|-------|
| Annual Campus Plan | Rs 149 - 299 / student / year |
| AI Plus Add-on (optional) | Rs 49 - 99 / student / year |
| Pilot price | 25% of annual plan, billed once for 90 days |

Best for: institutions that want to lock in long-term pricing and convert the pilot directly into an annual contract.

A detailed cost / pricing logic is in [`COST_CALCULATOR.md`](./COST_CALCULATOR.md).

### Payment Terms

- 50% on signing the pilot MoU.
- 50% on Day 30 status review.
- All amounts in INR. GST extra as applicable.
- Razorpay invoice or direct bank transfer accepted.

### What's Free, Always

- The actual platform during the pilot (no per-feature add-ons sold separately during pilot).
- All onboarding, training, and reporting work.
- Access to all current AI features within standard quotas.

---

## 9. Data, Privacy, and Compliance

- **Data residency:** All university and student data stays in AWS Mumbai (`ap-south-1`).
- **Access scoping:** Private books are visible only to enrolled students of that university; enforced server-side in [`server/src/utils/bookAccess.js`](../../server/src/utils/bookAccess.js).
- **Encryption:** TLS in transit; bank/payout data encrypted at field level (AES-256-GCM).
- **Auth:** Phone OTP via Twilio + JWT; bcrypt-hashed passwords (12 rounds).
- **No data sale:** University and student data is never sold or shared with third parties.
- **Data export at end of pilot:** On request, we provide a clean CSV / JSON export of your university's metadata.
- **Deletion on exit:** If the pilot does not continue, the university's private content can be deleted on written request within 30 days.

A separate Data Processing Addendum (DPA) is available on request before signature.

---

## 10. Risks and Mitigations (For the University to Review)

| Risk | Likelihood | Mitigation |
|------|-----------|------------|
| Content copyright concern | Medium | Pilot uploads restricted to university-owned, teacher-created, licensed, or public-domain content. Permission checklist in onboarding. |
| Low student adoption | Medium | Soft launch with class reps in Week 3; teacher endorsement; QR posters; WhatsApp helper. |
| Teacher uploads slow to start | Medium | 1:1 onboarding with first 5-10 teachers; pre-uploaded sample course packs. |
| Server overload during peak (exam season) | Low | PM2 cluster + page cache + CDN-ready architecture; we monitor + scale during the pilot. |
| AI quota frustration for power users | Low | Tiered quotas; AI Plus add-on can be enabled mid-pilot if needed. |
| Procurement / billing delay | Medium | Pilot can begin on a signed MoU and a 50% advance; final invoice can follow standard university payment cycle. |

---

## 11. Decision Checklist for the Sponsor

Before saying yes, the university confirms:

- [ ] One department and at least one full semester is in scope.
- [ ] One pilot coordinator is named (faculty or academic admin).
- [ ] Up to 20 teachers are willing to participate.
- [ ] Initial content permissions are clear (we will provide a 1-page checklist).
- [ ] A Monday in the next 4 weeks works for launch.
- [ ] Pilot pricing option (A or B) is selected.
- [ ] Required signatures are identified (Principal / VC / Registrar / Dean).

Once these are ticked, we can be live in 4 weeks.

---

## 12. Appendix — Companion Documents

- [`UNIVERSITY_PITCH_DECK.md`](./UNIVERSITY_PITCH_DECK.md) — full 10-slide deck copy.
- [`COST_CALCULATOR.md`](./COST_CALCULATOR.md) — per-user infrastructure cost model.
- [`ENVIRONMENT_IMPACT.md`](./ENVIRONMENT_IMPACT.md) — paper / CO2 / digital footprint methodology.
- [`SALES_OUTREACH.md`](./SALES_OUTREACH.md) — email / WhatsApp / meeting scripts for follow-up.

---

*Document version: 1.0 · 2026. Replace placeholders with university-specific details before sending.*
