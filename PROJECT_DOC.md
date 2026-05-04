# StudyWithPathShala - Project Documentation

> **Padho. Samjho. Score Karo.**

## About

**StudyWithPathShala** is an AI-powered online book reading platform built for Indian college students. Students can browse, read, and purchase textbooks directly in the browser with AI study tools — highlights, notes, quizzes, flashcards, Hindi translation, voice mode, and a crowdsourced doubt board. Login is required to read, ensuring user tracking and engagement.

**Target Audience:** College students in India (Tier 1, 2, 3 cities)
**Revenue Model:** Per-book purchase + Monthly/Yearly subscriptions + Google Ads
**Tagline:** Padho. Samjho. Score Karo. (Read. Understand. Score.)

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 6, Tailwind CSS 4 |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose 9 ODM |
| Authentication | Phone OTP (Twilio) + JWT |
| Payments | Razorpay (per-book + subscriptions) |
| AI Engine | Google Gemini 1.5 Flash |
| PDF Rendering | pdfjs-dist + node-canvas (server-side) |
| Email | Nodemailer (purchase receipts) |
| SEO | Dynamic meta tags, OpenGraph, JSON-LD, XML Sitemap |
| Voice | Web Speech API (browser-native TTS) |

---

## Project Scale

| Metric | Count |
|--------|-------|
| Total source files | **160+** |
| MongoDB Models | **22** |
| API Route Files | **24** |
| REST Endpoints | **85+** |
| Frontend Pages | **23** (12 user + 11 admin) |
| React Components | **27** |
| API Client Modules | **21** |

---

## Key Features

### 1. AI Study Assistant (Core Differentiator)
Powered by **Google Gemini 1.5 Flash** with 8 AI tools in the reader:

| Tool | What It Does |
|------|-------------|
| **Ask AI** | Student types any question — AI answers using the current page content as context |
| **Summarize** | One-click: generates 3-5 key points from the current page |
| **Quiz Me** | Auto-generates 5 MCQ questions with answers and explanations |
| **Flashcards** | Auto-generates question/answer cards — tap to flip, swipe to next |
| **Hindi Translation** | Translates page to Hindi (Devanagari). Technical terms stay in English |
| **Voice Read Aloud** | Browser reads AI responses aloud using Web Speech API (en-IN accent, zero API cost) |
| **Smart Doubt Board** | Crowdsourced Q&A per page — AI answers and saves for future students. Upvote system |
| **Explain Simply** | Explains any concept in simple language with real-world analogies |

**The Doubt Board creates a network effect:** Every question asked makes the platform more valuable for the next student. Over time, every page becomes a knowledge base — like StackOverflow for textbooks.

### 2. Secure PDF Reader
- **Server-side rendering** — PDFs are never sent to the browser. Each page rendered to PNG on server using `pdfjs-dist` + `node-canvas`
- **Canvas-based display** — Images drawn on `<canvas>`, not `<img>`, preventing right-click save
- **Anti-download protections** — Right-click disabled, Ctrl+P/S blocked, print CSS hides content, drag disabled, touch callout disabled
- **Page caching** — Rendered PNGs cached on disk per book for performance
- **Access control** — 4-tier: free (all pages) > paid preview (first N pages) > purchased (full) > subscribed (full)
- **Login required** — Even free books require login to read, ensuring user tracking

### 3. Phone OTP Authentication
- Login/signup with phone number + 6-digit OTP
- OTP sent via Twilio (dev mode: printed to server console)
- OTP hashed with bcrypt, auto-expires via MongoDB TTL index
- Max 3 verification attempts per OTP
- JWT token issued on success
- Separate admin auth (email/password)
- **Login required to read any book** (including free)

### 4. Dual Revenue: Per-Book Purchase + Subscriptions
**Per-book purchase:**
- Razorpay checkout integration
- HMAC-SHA256 payment signature verification
- Purchase receipt email via Nodemailer
- Coupon/promo code support (flat/percentage discounts)

**Subscription plans:**
- Admin-managed plans (monthly/quarterly/yearly)
- Razorpay payment flow
- Subscribers can read ALL paid books
- Cancel anytime, access remains until end date

### 5. Study Tools
- **Bookmarks** — Save/toggle bookmarks per page, sidebar with page-jump
- **Notes** — Create, edit, delete notes per page. Toggle public/private for sharing with classmates
- **Highlights** — Drag-to-create colored rectangles on pages. 5 color options (yellow, green, blue, pink, orange). Delete on hover. Color picker in toolbar
- **Dark Mode** — CSS filter inversion on canvas. Persisted in localStorage. Toggle in reader toolbar
- **Reading Progress** — Auto-saves on page turn (debounced 1s), resume from last page, progress bar on book cards and in reader

### 6. Reading Analytics & Gamification
- **Reading sessions** — Tracked with start/end times, heartbeat every 60s, pages viewed
- **Stats on profile** — Total hours, books completed, pages read, sessions
- **Reading streaks** — Daily consecutive reading tracked, current + longest streak
- **10 badges** — First Book, Bookworm (5), Scholar (10), Library Master (25), 3/7/30-Day Streak, Night Owl (10h), Reviewer (3), Critic (10)
- **Leaderboard** — Weekly/monthly rankings by reading time and books completed

### 7. Growth Features
- **Referral system** — Unique referral code per user, shareable link, WhatsApp sharing, referral stats page
- **Coupon codes** — Admin-created, flat/percentage, expiry date, usage limits, per-user tracking
- **Wishlist** — Separate from favorites, for paid books users want to buy later
- **Share button** — Copy link, WhatsApp, Twitter/X sharing on every book
- **Book collections** — Semester/subject/curated/exam collections managed by admin

### 8. Social Features
- **Book reviews & ratings** — 1-5 stars + text review, average rating on book cards, admin moderation queue
- **Public notes sharing** — Students can toggle notes public for classmates to see
- **Study groups** — Create/join groups, invite codes, max members, set currently reading book, member roles
- **Smart Doubt Board** — Crowdsourced Q&A per page with upvotes (see AI section above)

### 9. Full Admin Dashboard
10 management sections:

| Section | Features |
|---------|----------|
| Dashboard | Stats overview: users, books, orders, revenue, recent orders |
| Books | CRUD with PDF + cover upload, page count extraction, slug auto-generation |
| Categories | Inline create/edit/delete with auto-slugs |
| Users | Search by phone/name, view purchase history |
| Orders | Filter by status, view all payments |
| Reviews | Moderation queue: approve/reject/delete |
| Subscriptions | Plan CRUD: name, price, duration, features, popular flag |
| Coupons | Create codes: flat/%, expiry, usage limits |
| Collections | Semester/subject book collections |
| Blocked Users | View/unblock rate-limited users |

### 10. SEO
- **Dynamic meta tags** — Title, description, keywords per page
- **OpenGraph + Twitter Cards** — Rich previews when shared on social media
- **JSON-LD structured data** — WebSite schema on homepage, Book schema on detail pages with author, price, ratings
- **XML Sitemap** — Auto-generated at `/sitemap.xml` from all books and categories
- **robots.txt** — Blocks admin/profile/reader pages from crawlers
- **SEO-friendly URLs** — `/books/book-title-author-name` slugs instead of MongoDB IDs
- **Canonical URLs** — Prevents duplicate content

### 11. Google Ads Ready
- **AdBanner component** — Supports horizontal, large-horizontal, vertical, rectangle, fluid formats
- **4 ad placements** — Below hero, between sections (HomePage), above filters (Browse), above reviews (BookDetail)
- **Dev mode** — Shows dashed placeholder boxes
- **Production** — Set `VITE_ADSENSE_CLIENT` env var to activate real AdSense
- **CSP configured** — Google Ads domains whitelisted in Content Security Policy

---

## Security

| Protection | Implementation |
|-----------|---------------|
| NoSQL Injection | Custom Express 5-compatible middleware strips `$` and `.` from request body keys |
| XSS | HTML entity escaping on all string inputs |
| Password Hashing | bcrypt with 12 salt rounds |
| OTP Hashing | bcrypt with 10 salt rounds + TTL auto-delete |
| Payment Verification | HMAC-SHA256 signature validation (Razorpay) |
| JWT | Signed tokens with configurable expiry |
| Helmet | Security headers: CSP, X-Content-Type-Options, X-Frame-Options |
| Content Security Policy | Whitelisted: self, Razorpay, Google Ads domains only |
| CORS | Restricted origin, methods (GET/POST/PUT/DELETE), headers (Content-Type/Authorization) |
| Rate Limiting | Global: 100/min, OTP: 5/15min, Auth: 10/15min, Reader pages: 30/min |
| **Abuse Protection** | **Progressive blocking: 1st=warning, 2nd=15min, 3rd=1hr, 4th=24hr, 5th=7days. Tracks per-user + per-IP. Admin can view/unblock** |
| PDF Protection | Server-side rendering, no raw PDF bytes reach client |
| Copy Protection | Right-click, print, keyboard shortcuts, touch callout blocked in reader |
| Login Required | All reading (even free books) requires authentication |

---

## Mobile & Tablet Responsive

- **Hamburger menu** — Full mobile navigation with all links (Browse, Pricing, Favorites, Wishlist, Purchases, Referrals, Subscription, Profile), active page highlighting
- **Admin sidebar** — Collapsible overlay on mobile with dark backdrop, persistent on desktop (lg breakpoint)
- **44px touch targets** — All buttons/links meet WCAG minimum on mobile
- **16px input font** — Prevents iOS Safari auto-zoom on focus
- **Touch swipe** — Left/right swipe for page navigation in reader (disabled during highlight mode)
- **Admin tables** — Horizontal scroll on mobile (`min-w-[640px]`) instead of layout break
- **Safe area** — Padding for iPhone X+ notch (`env(safe-area-inset-bottom)`)
- **Responsive grids** — Book cards: 2-6 columns scaling with screen size
- **Responsive logo** — Text scales down on small screens
- **Study sidebar** — Full-width on mobile, 320px on desktop
- **AI panel** — Full-width on mobile, 384px on desktop
- **Theme color** — Indigo (#4F46E5) for mobile browser chrome
- **Apple mobile web app** — Capable + status bar style for iOS home screen

---

## Accessibility (WCAG AA)

- Color contrast ratios audited and fixed across all pages (5 failures fixed, 2 enhancements)
- Minimum 4.5:1 for normal text, 3:1 for large text and UI components
- Logo adapts colors for dark/light backgrounds via `dark` prop
- All interactive elements have minimum 44px touch targets on mobile
- `user-scalable=yes` with `maximum-scale=5.0` — allows pinch zoom for accessibility

---

## Database Schema (22 Collections)

```
User              — phone, name, email, purchasedBooks[], referralCode, readingStreak{current,longest,lastReadDate}, earnedBadges[], referredBy, referralCount
Admin             — email, password (bcrypt), name, role
Book              — title, slug, author, description, category, coverImage, pdfFile, totalPages, previewPages, isFree, price, averageRating, totalReviews
Category          — name, slug, description, isActive
Order             — user, book, amount, razorpayOrderId/PaymentId/Signature, status, coupon, discount
Otp               — phone, otp (hashed), expiresAt (TTL), attempts, isVerified
Favorite          — user, book (unique compound)
Wishlist          — user, book (unique compound)
Review            — user, book, rating 1-5, text, isApproved, isReported
ReadingProgress   — user, book, lastPageRead, totalPagesRead, isCompleted, lastReadAt
Bookmark          — user, book, pageNumber, label
Note              — user, book, pageNumber, content, isPublic
Highlight         — user, book, pageNumber, region{x,y,width,height}, color, note
ReadingSession    — user, book, startedAt, endedAt, durationSeconds, pagesViewed[]
SubscriptionPlan  — name, slug, price, duration, interval, features[], isPopular, isActive
UserSubscription  — user, plan, status, startDate, endDate, razorpayOrderId, cancelledAt
Coupon            — code, discountType, discountValue, maxDiscount, expiresAt, usageLimit, usedCount, usedBy[]
Referral          — referrer, referee, status, rewardType, rewardValue
Badge             — name, description, icon, criteriaType, criteriaThreshold
Collection        — name, slug, type(semester/subject/curated/exam), books[], isActive
StudyGroup        — name, creator, members[{user,role,joinedAt}], inviteCode, maxMembers, isPublic, currentlyReading
Doubt             — book, pageNumber, user, question, aiAnswer, upvotes[], isResolved
BlockedUser       — identifier, type(ip/user), reason, violations, blockedUntil, permanent
```

---

## API Endpoints Summary

| Area | Endpoints | Auth |
|------|----------|------|
| Auth | 5 (send-otp, verify-otp, me, update-me, admin-login) | Mixed |
| Books | 5 (list, detail, create, update, delete) | Public + Admin |
| Categories | 5 (list, detail, create, update, delete) | Public + Admin |
| Reader | 2 (page image, book info) | **Login required** for pages |
| Favorites | 2 (toggle, list) | User |
| Wishlist | 2 (toggle, list) | User |
| Orders | 4 (create, verify, list, detail) | User |
| Reviews | 4 user + 3 admin moderation | Mixed |
| Progress | 3 (save, get, continue-reading) | User |
| Bookmarks | 3 (toggle, list, delete) | User |
| Notes | 6 (create, list, update, delete, share-toggle, public-list) | Mixed |
| Highlights | 4 (create, list, update, delete) | User |
| Analytics | 4 (start-session, end, heartbeat, my-stats) | User |
| Subscriptions | 5 user + 4 admin | Mixed |
| Coupons | 1 user + 4 admin | Mixed |
| Referrals | 3 (code, stats, apply) | Mixed |
| Gamification | 2 (streak, badges) | User |
| Collections | 2 public + 4 admin | Mixed |
| Study Groups | 7 (create, public-list, my-list, detail, join, leave, set-reading) | Mixed |
| Leaderboard | 1 (weekly/monthly) | Public |
| **AI** | **6 (ask, summarize, quiz, flashcards, explain, translate)** | **User** |
| **Doubts** | **4 (ask-doubt, page-doubts, counts, upvote)** | **User** |
| Sitemap | 1 (XML sitemap) | Public |
| Admin: Blocked Users | 2 (list, unblock) | Admin |
| **Total** | **~85+** | |

---

## Project Structure

```
./                                   # Repository root (ai-study-book)
├── client/                          # React Frontend
│   ├── src/
│   │   ├── api/                     # 21 API client modules
│   │   ├── components/
│   │   │   ├── admin/               # AdminSidebar, BookForm
│   │   │   ├── books/               # BookCard, BookGrid, StarRating, ReviewSection, ShareButton, FavoriteButton, CategoryFilter, ReviewCard
│   │   │   ├── common/              # Navbar, Logo, SEO, AdBanner, Loader, Pagination, EmptyState, ProtectedRoute, AdminRoute
│   │   │   ├── payment/             # PurchaseButton
│   │   │   ├── profile/             # ReadingStats
│   │   │   └── reader/              # PdfReader, ReaderControls, StudySidebar, HighlightOverlay, AiPanel
│   │   ├── context/                 # AuthContext
│   │   ├── layouts/                 # AdminLayout
│   │   ├── pages/                   # 12 user pages
│   │   │   └── admin/               # 11 admin pages
│   │   └── utils/                   # formatters, disableCopyPrint
│   ├── public/                      # robots.txt
│   └── index.html                   # Meta tags, viewport, theme-color, apple-mobile-web-app
│
├── server/                          # Node.js Backend
│   ├── src/
│   │   ├── config/                  # db, env, razorpay
│   │   ├── controllers/             # 17 controllers (including AI + doubt)
│   │   ├── middleware/              # auth, admin, upload, errorHandler, rateLimiter, security, abuseProtection
│   │   ├── models/                  # 22 MongoDB models
│   │   ├── routes/                  # 24 route files
│   │   ├── services/                # otp, payment, pdf, token, email, ai (Gemini)
│   │   ├── utils/                   # ApiError, ApiResponse, asyncHandler, findBook, constants
│   │   └── scripts/                 # seedAdmin, seedBadges
│   ├── uploads/                     # books/, covers/, renders/
│   ├── ecosystem.config.js          # PM2 production config
│   └── .env
│
├── .github/workflows/deploy.yml     # CI/CD: auto-deploy on push to main
├── scripts/ec2-setup.sh             # One-command AWS EC2 server provisioning
├── PROJECT_DOC.md                   # This file
├── DEPLOYMENT_GUIDE.md              # AWS + GoDaddy deployment guide
└── package.json                     # Root scripts (dev, seed)
```

---

## How to Run

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure environment
# Edit server/.env — MongoDB URI, JWT secret required
# Optional: Twilio, Razorpay, SMTP, Gemini API key

# 3. Seed database
cd server
npm run seed:all    # Creates admin user + 10 badges

# 4. Start development
cd ..
npm run dev         # Starts both frontend (5173) + backend (5000)
```

**Default admin credentials:**
- Email: admin@bookreader.com
- Password: admin123456

**Dev mode (all services work without real credentials):**
- OTP printed to server console (no Twilio needed)
- Payments show error (set Razorpay keys to enable)
- Email receipts logged to console (no SMTP needed)
- Ad spaces show dashed placeholders (set AdSense key to enable)
- AI features show error (set `GEMINI_API_KEY` to enable — free at https://aistudio.google.com/apikey)

---

## What Makes This Project Unique

### vs Free PDF Sharing (WhatsApp/Telegram)
A free PDF can't answer questions, generate quizzes, create flashcards, translate to Hindi, or read aloud. This platform can.

### vs Kindle / Amazon
Kindle doesn't offer study tools (bookmarks with labels, page-level notes, highlights with colors), AI assistance, Hindi translation, doubt boards, study groups, or gamification. This platform is built specifically for academic studying, not casual reading.

### vs ChatGPT
ChatGPT doesn't know which page you're reading, can't generate quizzes from your textbook content, doesn't save doubt history for future students, and can't track your reading progress. This platform's AI is context-aware — it reads the same page you're reading.

### 10 Unique Differentiators

1. **AI Study Assistant with 8 tools** — Ask, Summarize, Quiz, Flashcards, Hindi, Voice, Doubt Board, Explain. All context-aware to the current page.

2. **Smart Doubt Board (Network Effect)** — Every student's question improves the platform for the next student. Over time, every page becomes a knowledge base. More users = more value.

3. **Hindi Translation** — Read English textbooks in Hindi with one click. Technical terms stay in English. Massive market in Tier 2/3 Indian cities where students understand Hindi better.

4. **Voice Study Mode** — Listen to AI responses while commuting. Zero API cost (browser-native TTS). Indian English accent.

5. **PDF Security** — Server-side rendering means zero raw PDF data reaches the browser. Competitors use client-side pdf.js which is easily bypassed.

6. **Triple Revenue** — Per-book purchase + subscription model + Google Ads. Three revenue streams from day one.

7. **Gamification** — Reading streaks, 10 achievement badges, weekly leaderboard. Drives daily engagement through inter-student competition.

8. **Social Learning** — Study groups, public note sharing, crowdsourced doubt board. Turns solo reading into collaborative studying.

9. **Progressive Abuse Protection** — Smart blocking system: warning → 15min → 1hr → 24hr → 7 days. Protects against scraping and abuse.

10. **Mobile-First** — Touch swipe reader, hamburger nav, responsive admin, 44px touch targets, iOS safe areas. Built for the 80%+ of Indian students who access on phones.

---

## Reader Toolbar

When reading a book, the toolbar provides:

```
[← Back]  [◄ Prev] [Page X / N] [Next ►]  [Zoom −] [100%] [Zoom +]  [✏️ Highlight] [🌙 Dark] [🧠 AI] [🔖 Study Tools]
```

**AI Panel (🧠) contains:**
```
Row 1:  [Summarize] [Quiz Me] [Flashcards]
Row 2:  [🌐 Hindi] [🔊 Read Aloud] [💬 Doubts (3)]

Doubt Board:  Shows all Q&As for current page with upvotes
Chat:         Free-form question input
Quiz:         MCQs with instant grading + explanations
Flashcards:   Tap-to-flip cards with navigation
```

**Study Sidebar (🔖) contains:**
```
Tabs:  [Bookmarks] [Notes] [Highlights]
```

---

## Environment Variables

### Server (.env)
```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/bookreader
JWT_SECRET=<random-64-char-string>
JWT_EXPIRES_IN=7d

# Optional: Twilio (OTP)
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1...

# Optional: Razorpay (Payments)
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...

# Optional: Email (Receipts)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=StudyWithPathShala <noreply@studywithpathshala.com>

# Optional: Google Gemini AI (free key at https://aistudio.google.com/apikey)
GEMINI_API_KEY=AIzaSy...
```

### Client (.env)
```
VITE_API_URL=http://localhost:5000/api
VITE_RAZORPAY_KEY_ID=rzp_test_...
VITE_ADSENSE_CLIENT=ca-pub-...    # Optional: Google AdSense
```
