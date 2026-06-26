# StudyWithPathShala — Feature Presentation

**AI-Powered Digital Book Platform for Indian Students**

*Padho. Samjho. Score Karo.* — Read. Understand. Score.

---

## One-Line Pitch

StudyWithPathShala is a web platform where college students read textbooks with **AI study tools built into every page** — summaries, quizzes, flashcards, Hindi translation, and a crowdsourced doubt board — replacing scattered PDFs, expensive print books, and five separate study apps.

---

## The Problem

**160 million** Indian college students face the same struggle every semester:

| Pain Point | Impact |
|------------|--------|
| Expensive textbooks (₹500–2,000 each) | Students buy books they never finish |
| Pirated PDFs on WhatsApp | Low quality, no study tools, easy to lose |
| Passive reading | No way to test understanding while reading |
| English-only textbooks | Hindi-medium and Tier 2/3 students struggle |
| Scattered course material | WhatsApp, Google Drive, USB — no single source |
| Isolated study | No page-level notes, doubts, or collaboration |

**Result:** Students study inefficiently and score below their potential.

---

## The Solution

One platform replaces **Kindle + ChatGPT + Anki + Quizlet + Google Translate + WhatsApp groups**.

```
Discover book → Login → Read on secure reader → Use AI tools on any page
     → Save notes, bookmarks, highlights → Track progress → Return tomorrow
```

**Core promise:** Read textbooks, understand faster, score better in exams.

---

## Product Surfaces

| Surface | Purpose | Audience |
|---------|---------|----------|
| **Exam Coach Homepage** | Explain the promise, show popular books, push students to start studying | Students |
| **Student Dashboard** | Today's goal, streak, continue reading, saved notes, next action | Students |
| **Smart Reader** | Page rendering + AI tools + study artifacts in one workspace | Students |
| **Book Browse & Detail** | Discover, preview, purchase, subscribe | Students |
| **University Portal** | Curriculum, teachers, private books, invite codes | Institutions |
| **Teacher Portal** | Upload course books, set visibility, view engagement | Faculty |
| **Vendor Portal** | Self-publish, analytics, promotions, payouts | Publishers & authors |
| **Admin Dashboard** | Platform management, moderation, revenue | Platform team |

---

## Features by Role

### 🎓 For Students

#### Smart Reader
| Feature | Description |
|---------|-------------|
| **Secure PDF Reader** | Server-rendered canvas pages — raw PDF never reaches the browser; anti-piracy by design |
| **Resume Reading** | Auto-saves progress; pick up exactly where you left off |
| **Page Search** | Find content across the book |
| **Dark Mode** | Eye-friendly night reading, persisted preference |
| **Zoom Controls** | Adjust page size for phone and tablet |
| **Touch Swipe** | Left/right swipe for page navigation on mobile |
| **Offline Reading** | Download books for reading without internet; sync when back online |

#### AI Study Assistant (9 Tools)
Powered by **Google Gemini** — context-aware to the page you're reading.

| Tool | What It Does |
|------|-------------|
| **Ask AI** | Ask any question; AI answers using current page content |
| **Summarize** | One-click 3–5 bullet point summary of any page |
| **Quiz Me** | Auto-generates MCQs with answers and explanations |
| **Flashcards** | Swipeable Q&A cards generated from book content |
| **Explain Simply** | Breaks down concepts with real-world analogies |
| **Define** | AI-powered word definitions in context |
| **Hindi Translation** | Translate page to Devanagari; technical terms stay in English |
| **Voice Read Aloud** | Browser TTS reads AI responses (zero API cost) |
| **Smart Doubt Board** | Ask doubts per page — AI answers + community upvotes; builds a knowledge base over time |

**AI Quota Tiers**

| Tier | Daily Limit | Tools Included |
|------|-------------|----------------|
| Free | 10 requests | Ask, Summarize, Explain, Define |
| Subscribed | 50 requests | All AI tools |
| Premium AI | 200 requests | All tools + priority |

#### Study Tools
| Feature | Description |
|---------|-------------|
| **Bookmarks** | Save and jump to important pages with labels |
| **Notes** | Per-page notes; toggle public/private for classmates |
| **Highlights** | 5-color drag-to-highlight on pages |
| **Reading Progress** | Progress bar, pages read, completion tracking |

#### Student Dashboard
| Feature | Description |
|---------|-------------|
| **Exam Command Center** | Books in progress, completed, pages read, saved artifacts |
| **Continue Reading** | Quick resume for active books |
| **Next Action** | Suggested next study step |
| **Reading Stats** | Hours, sessions, books completed |
| **Reading Heatmap & Calendar** | Visual study history |
| **Taste Profile** | Reading preferences and patterns |
| **Loyalty Points** | Earn points for engagement |

#### Gamification & Motivation
| Feature | Description |
|---------|-------------|
| **Reading Streaks** | Daily consecutive reading (Duolingo-style) |
| **10 Achievement Badges** | Bookworm, Scholar, Night Owl, 3/7/30-day streak, and more |
| **Leaderboard** | Weekly/monthly rankings by reading time |
| **Reading Challenges** | Personal goals — books, pages, hours with deadlines |
| **Group Challenges** | Compete with study group members |

#### Social & Discovery
| Feature | Description |
|---------|-------------|
| **Book Reviews & Ratings** | 1–5 stars + text; average on book cards |
| **Study Groups** | Create/join groups, invite codes, set currently reading book |
| **Public Notes** | Share notes with classmates on specific pages |
| **Follow Readers** | Follow other students, see activity feed |
| **Reading Lists** | Curate and share book lists |
| **Public Profiles** | View other readers' stats and activity |
| **AI Recommendations** | Personalized book suggestions |
| **Mood-Based Search** | "Give me something light" — AI-powered discovery |

#### Book Access & Commerce
| Feature | Description |
|---------|-------------|
| **Free Books** | Full access to free/public domain titles |
| **Paid Preview** | First N pages free before purchase |
| **Per-Book Purchase** | Razorpay checkout; receipt email |
| **Subscriptions** | Monthly/yearly unlimited reading |
| **Coupons** | Flat or percentage discounts at checkout |
| **Wishlist** | Save paid books to buy later |
| **Favorites** | Quick access to loved books |
| **Purchase History** | Track all orders |
| **Referral Program** | Unique code, WhatsApp share, referral stats |

#### University Student Features
| Feature | Description |
|---------|-------------|
| **Join with Invite Code** | Enroll in your college's digital library |
| **Private University Books** | Access course material visible only to enrolled students |
| **My Universities** | Manage multiple enrollments |
| **Stream / Semester / Course Browse** | Books organized like your syllabus |

#### Account & Preferences
| Feature | Description |
|---------|-------------|
| **Phone OTP Login** | Sign up/login with phone + 6-digit OTP (Twilio) |
| **Profile Management** | Name, email, avatar |
| **Reading Preferences** | Customizable study settings |
| **Notifications** | In-app alerts for activity |
| **Feedback** | Direct product feedback submission |

---

### 🏫 For Universities & Institutions

| Feature | Description |
|---------|-------------|
| **University Portal** | Register as institution; manage entire digital library |
| **Curriculum Structure** | Stream → Semester → Course (e.g. B.Tech CSE → Sem 3 → Data Structures) |
| **Teacher Management** | Invite teachers, assign to courses |
| **Invite Codes** | Generate codes for student onboarding |
| **Private Books** | Content visible only to enrolled students |
| **Book Upload & Visibility** | Upload PDFs; set public/private per book |
| **University Analytics** | Total books, teachers, students, reading activity |
| **Environmental Impact Report** | Paper saved, pages read — for NAAC/NIRF/CSR |

**Workflow**
```
Admin creates curriculum → Invites teachers → Teachers upload books
        ↓
Students join with invite code → Read on secure reader → Use AI tools
        ↓
University sees analytics: who read what, dropoff pages, engagement
```

**Pilot Package:** 90-day department pilot — up to 1,000 students, 20 teachers, 50 books.

---

### 👨‍🏫 For Teachers

| Feature | Description |
|---------|-------------|
| **Teacher Accounts** | Invited by university; set password on first login |
| **Book Upload** | Upload course PDFs with cover and metadata |
| **Visibility Control** | Set books private to university students |
| **Course Assignment** | Link books to Stream / Semester / Course |
| **Read Analytics** | Per-book reads, engagement, dropoff pages |
| **Overview Dashboard** | Summary of all uploaded content performance |
| **Author Q&A** | Answer student questions about your books |

---

### 📚 For Publishers & Vendors (Authors)

| Feature | Description |
|---------|-------------|
| **Self-Service Registration** | Sign up as vendor; admin approval |
| **Book Upload** | PDF + cover; set price; go live after approval |
| **Revenue Dashboard** | Sales, earnings, pending payouts |
| **Dropoff Analytics** | See which pages cause readers to abandon |
| **Read Analytics** | Engagement metrics per book |
| **Promotions** | Time-limited discounts on your books |
| **Author Q&A** | Threaded Q&A with readers; upvotes |
| **Payout Management** | Encrypted bank details; payout history |
| **Vendor OTP Login** | Secure phone-based vendor authentication |

---

### ⚙️ For Platform Admins

| Section | Capabilities |
|---------|-------------|
| **Dashboard** | Users, books, orders, revenue overview |
| **Books** | CRUD, PDF/cover upload, page count, slug generation |
| **Categories** | Create/edit/delete with auto-slugs |
| **Users** | Search, view purchase history |
| **Orders** | Filter by status, view payments |
| **Reviews** | Moderation queue — approve/reject/delete |
| **Subscriptions** | Plan CRUD — name, price, duration, features |
| **Coupons** | Create codes — flat/%, expiry, usage limits |
| **Collections** | Semester/subject/curated/exam book collections |
| **Vendors** | Approve/manage publisher accounts |
| **Q&A Moderation** | Manage author Q&A threads |
| **Blocked Users** | View/unblock rate-limited users |

---

## Platform Capabilities

### Security & Trust
| Protection | Implementation |
|-----------|---------------|
| Server-side PDF rendering | Zero raw PDF in browser; canvas display |
| Copy/print/download blocked | Right-click, Ctrl+P/S, drag disabled in reader |
| Phone OTP + JWT auth | Twilio OTP; bcrypt-hashed passwords (12 rounds) |
| Payment verification | HMAC-SHA256 Razorpay signature validation |
| Bank detail encryption | AES-256-GCM field-level for vendor payouts |
| NoSQL injection protection | Custom sanitizer on all inputs |
| XSS protection | HTML entity escaping |
| CSRF tokens | Stateless HMAC-signed |
| Rate limiting | 8 configurable limiters (OTP, auth, AI, reader, etc.) |
| Abuse protection | Progressive blocking: 15min → 1hr → 24hr → 7 days |
| File upload validation | MIME check + magic byte verification |
| CSP + HSTS | Nonce-based Content Security Policy |

### Mobile & Accessibility
- Mobile-first responsive design (80%+ Indian students on phones)
- 44px touch targets (WCAG)
- Hamburger navigation, touch swipe reader
- iOS safe areas, Apple web app capable
- WCAG AA color contrast
- Pinch zoom enabled for accessibility

### SEO & Growth
- Dynamic meta tags, OpenGraph, Twitter Cards
- JSON-LD structured data (Book schema)
- Auto-generated XML sitemap
- SEO-friendly URLs (`/books/book-title-author`)
- Google AdSense ready (4 ad placements)
- Referral system with WhatsApp sharing

### Audio
- Text-to-speech for AI responses (browser-native, zero cost)
- Audiobook streaming support for compatible titles

---

## Revenue Model

| Stream | Pricing | Projected Share |
|--------|---------|-------------------|
| **Per-book purchase** | ₹49–499 per book | 35% |
| **Monthly subscription** | ₹99/month — unlimited reading + 50 AI/day | 30% |
| **Yearly subscription** | ₹799/year | (included above) |
| **University campus plan** | ₹149–299 / student / year | B2B |
| **Vendor commissions** | 20–30% of each sale | 15% |
| **Google AdSense** | Display ads on free tier | 10% |
| **Premium AI add-on** | ₹49–99 / student / year | 10% |

**Unit economics at 10,000 MAU:** AI cost ₹3,000–5,000/month; subscription revenue ₹50,000+/month; **70%+ gross margin**.

---

## Market Opportunity

| Segment | Size (India) | Our Edge |
|---------|-------------|----------|
| College students | 40M enrolled | AI tools inside the reader — no one else does this |
| Competitive exam aspirants | 50M (UPSC, CAT, GATE) | Quiz generation from any textbook |
| Tier 2/3 city students | 100M+ | Hindi translation — massive underserved market |
| University course materials | 1,000+ universities | Stream/semester organization replaces WhatsApp chaos |

**TAM:** ₹50,000 Cr (Indian EdTech, 30% YoY growth)

---

## Competitive Advantage

| vs. | Why We Win |
|-----|-----------|
| **Kindle / Amazon** | No AI, no Hindi, no doubt boards, no gamification, no university workflow |
| **Free PDF sharing** | A PDF can't quiz you, summarize, translate, or track progress |
| **ChatGPT** | Doesn't know which page you're reading; can't generate textbook quizzes |
| **BYJU'S / Unacademy** | Video-focused, ₹10K+/year — we're book-focused, ₹99/month |
| **Notion / Anki** | Separate tools — we integrate everything into reading |

### Defensible Moats
1. **Smart Doubt Board** — Network effect; every question makes the platform smarter
2. **University lock-in** — Curriculum + private books = high switching cost
3. **Hindi translation** — First one-click Hindi for English textbooks
4. **Server-side PDF rendering** — Real piracy protection publishers trust

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 6, Tailwind CSS 4 |
| Backend | Node.js, Express 5 |
| Database | MongoDB Atlas, Mongoose 9 (45 collections) |
| AI | Google Gemini Flash |
| Payments | Razorpay |
| Auth | Phone OTP (Twilio) + JWT |
| PDF | Server-side rendering (pdfjs + canvas) |
| Email | Nodemailer |
| Deployment | AWS EC2, PM2, Nginx, GitHub Actions CI/CD |

### Platform Scale
| Metric | Count |
|--------|-------|
| Source files | 311+ |
| MongoDB collections | 45 |
| REST API endpoints | 120+ |
| Frontend pages | 48 |
| React components | 49+ |
| Automated tests | 80 |

---

## Product Roadmap

### Now (Built & Ready)
- Full student reader with 9 AI tools
- Student dashboard with exam coach UX
- Offline reading with sync queue
- University / teacher / vendor portals
- Payments, subscriptions, coupons
- Gamification, social, recommendations
- Production security hardening

### Next 90 Days (Student MVP Launch)
1. **Trust the core** — Login, reader, AI, search, payments dependable
2. **Exam study loop** — Connect summaries → quizzes → flashcards → notes → progress
3. **Launch & learn** — Onboarding, pricing clarity, retention, feedback

### Future
- PWA / native mobile app
- Regional languages (Marathi, Tamil, Telugu)
- LMS integrations, SSO (Google Workspace)
- Exam-mode timed quizzes
- Syllabus alignment (AICTE / UGC)
- B2B university scale across campuses

---

## Why Now?

1. **AI costs near zero** — Gemini free tier makes AI study tools economically viable
2. **NEP 2020** — Universities actively seeking digital-first platforms
3. **700M smartphones** — Students study on phones, not laptops
4. **PDF fatigue** — Students want organized, interactive reading over WhatsApp chaos
5. **500M Hindi speakers** — Almost zero Hindi EdTech; massive untapped market

---

## Status & Ask

| Item | Status |
|------|--------|
| Platform | Built, tested, production-ready |
| Security | OWASP Top 10 addressed |
| Tests | 80 automated tests passing |
| Funding spent | ₹0 — 100% bootstrapped |
| Next step | Pilot with 3–4 colleges; onboard first 500 students |

**What we need:** Seed funding (₹10–25 Lakh), publisher partnerships, campus ambassadors, co-founder (business/BD).

---

## Contact & Links

| Resource | Location |
|----------|----------|
| GitHub | [github.com/ajay7868/ai-study-book](https://github.com/ajay7868/ai-study-book) |
| University pitch deck | `docs/university/UNIVERSITY_PITCH_DECK.md` |
| Pilot proposal | `docs/university/PILOT_PROPOSAL.md` |
| Cost calculator | `docs/university/COST_CALCULATOR.md` |
| Deployment runbook | `docs/PRODUCTION_RUNBOOK.md` |

---

*StudyWithPathShala — Padho. Samjho. Score Karo.*

*Last updated: May 2026*
