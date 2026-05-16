# StudyWithPathShala — University Pitch Deck

**Audience:** Vice Chancellors, Principals, Deans, HoDs, Library/IT Heads, Curriculum Committee
**Format:** 10 slides, ~12-15 minute talk
**Goal:** Get approval for a 90-day department pilot

---

## Slide 1 — Title

**StudyWithPathShala**
*AI-Powered Digital Course Library for Colleges & Universities*

One secure platform for textbooks, course material, teacher uploads, and AI study tools — built for Indian higher education.

Speaker note: Open with one line. "We help colleges replace scattered PDFs and WhatsApp material sharing with one secure, AI-enabled digital library that students actually use."

---

## Slide 2 — The Problem on Indian Campuses

Today, every campus runs the same broken loop every semester:

- Students rely on expensive printed textbooks (Rs 500-2,000 each) or low-quality pirated PDFs.
- Course material is scattered across WhatsApp groups, Google Drives, USB drives, and email.
- Teachers cannot see if students actually opened, read, or understood the material.
- Hindi-medium and Tier 2/3 students struggle with English-only textbooks.
- Tons of paper printed every semester, much of it never read end-to-end.

Result: low engagement, weak outcomes, high book cost, and zero data for the institution.

Speaker note: Land one painful, relatable line — "Even in 2026, most teachers still ask: did you read chapter 4? And no one really knows."

---

## Slide 3 — Our Solution

**One platform, three roles, fully integrated:**

- **Students** read on a secure web reader with AI study tools built into every page.
- **Teachers** upload course books, set them as private to their university, and see engagement.
- **University admins** structure curriculum (Stream → Semester → Course), invite teachers, and onboard students with invite codes.

Built-in AI tools:
- Ask any question about the page being read.
- 3-5 bullet summaries of any page.
- Auto-generated MCQ quizzes with explanations.
- Flashcards from book content.
- Hindi translation with technical terms preserved.
- Doubt board with AI + community answers.

Speaker note: Pull up phone or laptop and demo one page → "Quiz Me" → flashcards. The "aha" lives in the demo, not in the bullet list.

---

## Slide 4 — University Workflow

```
Admin creates curriculum → Invites teachers → Teachers upload books
        ↓
Students join with invite code → Read on secure reader → Use AI tools
        ↓
University sees analytics: who read what, dropoff pages, engagement
```

What the university actually controls:
- Streams (e.g. B.Tech CSE, B.Com, BBA, MBA)
- Semesters within each stream
- Courses within each semester
- Which teachers can upload to which courses
- Which books are private to enrolled students only
- Which students belong to which batch / stream / semester

Speaker note: Emphasise that this is built around how Indian universities already think — Stream / Semester / Course — not a US-style LMS bolt-on.

---

## Slide 5 — Student Experience

For every page of every book, a student can:

- Read on a clean, dark-mode-first canvas reader (resumes from last page).
- Tap **Ask AI** to ask a question about the current page.
- Tap **Summarize** for instant bullet points.
- Tap **Quiz Me** to get 5 MCQs with explanations.
- Tap **Flashcards** for swipeable revision cards.
- Tap **Translate to Hindi** for any difficult section.
- Highlight, take notes (private or public), and bookmark.
- Track streaks, earn badges, climb the leaderboard.
- Post doubts on a per-page doubt board.
- Listen to AI responses with browser TTS.

One sentence to remember: *"Students don't just read. They study, revise, and ask doubts inside the book."*

Speaker note: This is the slide where principals say "my daughter would actually use this." Lean into it.

---

## Slide 6 — Environmental Impact

Going digital with course material is a real, measurable green initiative.

What we displace:
- Printed course packs and reference handouts every semester.
- Duplicate printing across batches and sections.
- Courier and storage of unsold or unused books.
- Paper waste at the end of each academic year.

What stays under university control:
- Private content visible only to enrolled students.
- Teacher-owned material that can be reused next semester without reprinting.
- One source of truth — no more "send me that PDF again" loops.

Honest framing:
- Servers, databases, and AI also use energy. We optimise via caching, page-level rendering, AI quotas, and India-region cloud hosting.
- We will publish a **per-pilot impact report** with conservative estimates of pages avoided, books avoided, and approximate paper saved — based on actual reading data, not marketing math.

See companion document: [`docs/university/ENVIRONMENT_IMPACT.md`](./ENVIRONMENT_IMPACT.md).

Speaker note: Universities increasingly need a sustainability story for NAAC, NIRF, and CSR reports. Position this as *"a green initiative your accreditation team will thank you for."*

---

## Slide 7 — Security, Privacy, and Control

Built like a real product, not a side project:

- **Server-side PDF rendering** — students see image pages, not raw PDFs. Significantly harder to leak compared to pdf.js-style readers used by competitors.
- **Role-based access** — Admin, Vendor (institution), Teacher, Student — each with their own scope.
- **Private books** — visibility restricted to enrolled students of the specific university.
- **Enrollment-based access** — gated by `UserUniversity` membership, not just login.
- **Strong auth** — Phone OTP via Twilio + JWT, bcrypt-hashed passwords (12 rounds).
- **Bank/payout encryption** — AES-256-GCM at field level for vendor banking.
- **Hardening** — Helmet, CSP with nonce, HSTS, NoSQL sanitiser, XSS escaping, CSRF tokens, MIME + magic-byte file checks.
- **Rate limiting + abuse protection** — 8 configurable limiters, progressive blocking (15min → 1hr → 24hr → 7 days).
- **AI quota** — tiered daily limits (10/50/200) so usage is predictable.

Speaker note: This is the slide that wins over Library and IT Heads. Mention OWASP Top 10 coverage; offer a security one-pager as follow-up.

---

## Slide 8 — Pilot Proposal

**90-day department pilot, fully managed by us:**

- 1 department (e.g. CSE Sem 3 or B.Com Sem 1)
- ~1,000 students
- ~20 teachers
- ~50 books / course packs uploaded
- Onboarding sessions for teachers and student coordinators
- Weekly status updates, mid-pilot review, end-of-pilot impact report

Success metrics we commit to measure:
- 60%+ invited students join
- 30%+ monthly active readers
- 20+ minutes average reading time per active user / week
- 3+ AI study interactions per active user / week
- 80%+ of teachers successfully upload or assign material

Full plan: [`docs/university/PILOT_PROPOSAL.md`](./PILOT_PROPOSAL.md).

Speaker note: Anchor on a single department + a single semester. "Let us prove it in one department before we talk about the whole campus."

---

## Slide 9 — Pricing & Per-User Economics

We charge institutions, not students directly.

| Plan | Price | What's Included |
|------|-------|-----------------|
| **Department Pilot (90 days)** | Rs 25,000 - 50,000 fixed | Up to 1,000 students, 20 teachers, 50 books, onboarding, analytics, impact report |
| **Annual Campus Plan** | Rs 149-299 / student / year | Curriculum portal, teacher uploads, secure reader, standard AI quota |
| **AI Plus Add-on** | Rs 49-99 / student / year | Higher daily AI quotas + premium features for power users |
| **Custom (10k+ students)** | On request | Volume pricing, dedicated SLA, optional managed hosting |

What it costs us to run (so you know our math is real):

| Scale | Estimated infra cost / month | Per student / month |
|-------|------------------------------|---------------------|
| 1,000 students (pilot) | Rs 8,000 - 15,000 | Rs 8 - 15 |
| 5,000 students | Rs 25,000 - 45,000 | Rs 5 - 9 |
| 10,000 students | Rs 45,000 - 75,000 | Rs 4.5 - 7.5 |

Detailed model with assumptions and unit economics: [`docs/university/COST_CALCULATOR.md`](./COST_CALCULATOR.md).

Speaker note: Be transparent about cost. Indian universities respect honesty over hype. Mention: "This is *less than the cost of one printed reference book per student per year.*"

---

## Slide 10 — Our Ask

To start the pilot, we need 4 simple things from the university:

1. **Approval** for a single-department, 90-day pilot.
2. **A coordinator** — one faculty member or academic admin as point of contact.
3. **Course list + content permissions** — which subjects, which books, which teachers can upload.
4. **A launch date** — a Monday in the first 4 weeks of a semester works best.

What we bring:
- Full platform setup (university account, streams, semesters, courses, teacher accounts, invite codes).
- Onboarding sessions for teachers and student coordinators.
- Weekly status reports, mid-pilot review, end-of-pilot impact report.
- Direct WhatsApp / email support for teachers and the coordinator.
- A clear path to scale across departments and campuses after the pilot.

Closing line: *"Approve the pilot today, we go live in 4 weeks, and you have data to share at your next academic council meeting."*

---

## Appendix Slides (use only if asked)

**A1. Tech Stack** — React 19 + Vite, Node.js + Express 5, MongoDB Atlas, Gemini AI, Razorpay, Twilio, PM2 cluster, Nginx, AWS EC2 (Mumbai). 311 source files, 40 collections, 120+ APIs, 80 automated tests.

**A2. AI Cost Math** — Free tier 10 req/day (covered by Gemini free quota), Subscribed 50 req/day (~Rs 0.02/user/day), Premium AI 200 req/day (~Rs 0.10/user/day). Quotas are enforced server-side via `AIUsage` model.

**A3. Roles & Routes** — University admin, Teacher, Student, Vendor, Platform admin. Backed by `Vendor`, `Teacher`, `User`, `UserUniversity`, `Book` (with visibility = private/public) models.

**A4. Roadmap (Post-Pilot)** — PWA / native app, regional language expansion (Marathi, Tamil, Telugu), LMS integrations, single sign-on (SSO via Google Workspace), exam-mode (timed quizzes), syllabus alignment for AICTE / UGC.

**A5. Risk & Mitigation** — Copyright (only university-owned / licensed / public domain content), AI overspend (quotas + add-on), SMS overspend (invite codes first), server load (page caching + CDN at scale), procurement delay (single department pilot first).

---

*Last updated: 2026. Prepared for institutional decision-makers.*
