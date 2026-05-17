# Student Dashboard Launch Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first student-MVP checkpoint: an authenticated exam-coach dashboard that summarizes reading progress and sends students back into the smart reader.

**Architecture:** Add a focused backend dashboard endpoint that aggregates existing user, progress, note, bookmark, and highlight data. Add a frontend dashboard page and navigation entry that reuses the current React, axios, Tailwind, and protected-route patterns. Keep the reader, payments, and AI implementations unchanged in this slice.

**Tech Stack:** React 19, Vite, Tailwind CSS 4, React Router 7, axios, Node.js, Express 5, MongoDB, Mongoose, Jest, Supertest.

---

## Scope

This plan implements the smallest useful launch slice from `docs/superpowers/specs/2026-05-17-student-first-product-direction-design.md`.

Included:

- Student dashboard backend endpoint.
- Student dashboard frontend page.
- Navigation from desktop, mobile, and homepage.
- Backend tests for dashboard auth and data shape.
- Client lint/build verification.

Deferred:

- New AI tools.
- Reader rendering changes.
- Payment flow changes.
- Teacher, university, vendor, or publisher dashboards.
- Advanced gamification beyond showing existing streak/progress data.

## File Structure

- Create `server/src/controllers/dashboardController.js`: authenticated dashboard aggregation only.
- Create `server/src/routes/dashboardRoutes.js`: dashboard route registration.
- Modify `server/src/app.js`: mount `/api/dashboard`.
- Create `server/tests/student-dashboard.test.js`: endpoint tests with in-memory MongoDB.
- Create `client/src/api/dashboardApi.js`: client wrapper for dashboard endpoint.
- Create `client/src/pages/StudentDashboardPage.jsx`: exam-coach dashboard UI.
- Modify `client/src/router.jsx`: add protected `/dashboard` route.
- Modify `client/src/components/common/Navbar.jsx`: add dashboard link to desktop and mobile menus.
- Modify `client/src/components/common/MobileBottomNav.jsx`: add dashboard tab for authenticated students.
- Modify `client/src/pages/HomePage.jsx`: make the primary CTA point authenticated students to the dashboard.

---

### Task 1: Backend Student Dashboard Endpoint

**Files:**

- Create: `server/src/controllers/dashboardController.js`
- Create: `server/src/routes/dashboardRoutes.js`
- Modify: `server/src/app.js`
- Test: `server/tests/student-dashboard.test.js`

- [ ] **Step 1: Write the failing backend tests**

Create `server/tests/student-dashboard.test.js` with:

```javascript
const request = require('supertest');
const app = require('../src/app');
const {
  connectDB,
  disconnectDB,
  clearDB,
  seedUser,
  seedCategory,
} = require('./setup');

const Book = require('../src/models/Book');
const Bookmark = require('../src/models/Bookmark');
const Highlight = require('../src/models/Highlight');
const Note = require('../src/models/Note');
const ReadingProgress = require('../src/models/ReadingProgress');

jest.setTimeout(30000);

let token;
let user;
let book;

beforeAll(async () => {
  await connectDB();
});

beforeEach(async () => {
  await clearDB();

  const seededUser = await seedUser('+919777777777');
  user = seededUser.user;
  token = seededUser.token;

  const category = await seedCategory('Exam Prep');
  book = await Book.create({
    title: 'Exam Ready Physics',
    author: 'Pathshala Team',
    description: 'A student test book',
    category: category._id,
    pdfFile: '/tmp/exam-ready-physics.pdf',
    totalPages: 100,
    previewPages: 5,
    isFree: true,
    price: 0,
    isPublished: true,
    coverImage: 'covers/physics.jpg',
  });
});

afterAll(async () => {
  await disconnectDB();
});

describe('Student Dashboard API', () => {
  it('GET /api/dashboard/student rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/dashboard/student');

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/dashboard/student returns an empty dashboard for a new student', async () => {
    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.summary.booksInProgress).toBe(0);
    expect(res.body.data.summary.completedBooks).toBe(0);
    expect(res.body.data.summary.savedArtifacts).toBe(0);
    expect(res.body.data.continueReading).toEqual([]);
    expect(res.body.data.nextAction.type).toBe('browse');
    expect(res.body.data.nextAction.href).toBe('/books');
  });

  it('GET /api/dashboard/student summarizes progress and study artifacts', async () => {
    await ReadingProgress.create({
      user: user._id,
      book: book._id,
      lastPageRead: 25,
      totalPagesRead: 25,
      isCompleted: false,
      lastReadAt: new Date('2026-05-17T08:00:00.000Z'),
    });

    await Bookmark.create({
      user: user._id,
      book: book._id,
      pageNumber: 25,
      label: 'Important derivation',
    });

    await Note.create({
      user: user._id,
      book: book._id,
      pageNumber: 25,
      content: 'Revise this before the exam.',
    });

    await Highlight.create({
      user: user._id,
      book: book._id,
      pageNumber: 24,
      region: { x: 10, y: 10, width: 100, height: 30 },
      color: 'yellow',
    });

    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.booksInProgress).toBe(1);
    expect(res.body.data.summary.completedBooks).toBe(0);
    expect(res.body.data.summary.pagesRead).toBe(25);
    expect(res.body.data.summary.savedArtifacts).toBe(3);
    expect(res.body.data.continueReading).toHaveLength(1);
    expect(res.body.data.continueReading[0]).toMatchObject({
      title: 'Exam Ready Physics',
      author: 'Pathshala Team',
      lastPageRead: 25,
      totalPages: 100,
      progress: 25,
      readHref: `/read/${book.slug}`,
    });
    expect(res.body.data.nextAction.type).toBe('continue-reading');
    expect(res.body.data.nextAction.href).toBe(`/read/${book.slug}`);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
cd server && npm test -- --runInBand tests/student-dashboard.test.js
```

Expected: FAIL with 404 for `/api/dashboard/student` because the route does not exist yet.

- [ ] **Step 3: Implement the dashboard controller**

Create `server/src/controllers/dashboardController.js` with:

```javascript
const Bookmark = require('../models/Bookmark');
const Highlight = require('../models/Highlight');
const Note = require('../models/Note');
const ReadingProgress = require('../models/ReadingProgress');
const User = require('../models/User');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const toPercent = (lastPageRead, totalPages) => {
  if (!totalPages || totalPages < 1) return 0;
  return Math.min(100, Math.round((lastPageRead / totalPages) * 100));
};

const serializeProgress = (progress) => {
  const book = progress.book;
  const slugOrId = book.slug || book._id.toString();

  return {
    _id: book._id,
    title: book.title,
    author: book.author,
    slug: book.slug,
    coverImage: book.coverImage,
    category: book.category,
    totalPages: book.totalPages,
    isFree: book.isFree,
    price: book.price,
    lastPageRead: progress.lastPageRead,
    totalPagesRead: progress.totalPagesRead,
    progress: toPercent(progress.lastPageRead, book.totalPages),
    lastReadAt: progress.lastReadAt,
    readHref: `/read/${slugOrId}`,
  };
};

// @desc    Get student exam-coach dashboard summary
// @route   GET /api/dashboard/student
const getStudentDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const [user, progressList, completedBooks, bookmarkCount, noteCount, highlightCount] =
    await Promise.all([
      User.findById(userId).select('name phone readingStreak'),
      ReadingProgress.find({ user: userId, isCompleted: false })
        .populate({
          path: 'book',
          select: 'title author slug coverImage totalPages category isFree price isPublished',
          populate: { path: 'category', select: 'name slug' },
        })
        .sort({ lastReadAt: -1 })
        .limit(4),
      ReadingProgress.countDocuments({ user: userId, isCompleted: true }),
      Bookmark.countDocuments({ user: userId }),
      Note.countDocuments({ user: userId }),
      Highlight.countDocuments({ user: userId }),
    ]);

  const activeProgress = progressList.filter((progress) => (
    progress.book && progress.book.isPublished !== false
  ));

  const continueReading = activeProgress.map(serializeProgress);
  const pagesRead = continueReading.reduce((sum, item) => sum + (item.totalPagesRead || 0), 0);
  const savedArtifacts = bookmarkCount + noteCount + highlightCount;
  const firstBook = continueReading[0];

  const nextAction = firstBook
    ? {
        type: 'continue-reading',
        label: `Continue ${firstBook.title}`,
        href: firstBook.readHref,
        bookId: firstBook._id,
        pageNumber: firstBook.lastPageRead,
      }
    : {
        type: 'browse',
        label: 'Find your first exam book',
        href: '/books',
      };

  res.status(200).json(
    new ApiResponse(200, {
      student: {
        name: user?.name || '',
        phone: user?.phone || '',
      },
      summary: {
        booksInProgress: continueReading.length,
        completedBooks,
        pagesRead,
        savedArtifacts,
        currentStreak: user?.readingStreak?.current || 0,
        longestStreak: user?.readingStreak?.longest || 0,
      },
      continueReading,
      nextAction,
    })
  );
});

module.exports = { getStudentDashboard };
```

- [ ] **Step 4: Add the dashboard route**

Create `server/src/routes/dashboardRoutes.js` with:

```javascript
const express = require('express');
const { getStudentDashboard } = require('../controllers/dashboardController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/student', getStudentDashboard);

module.exports = router;
```

- [ ] **Step 5: Mount the dashboard route**

Modify `server/src/app.js`.

Add this import near the other route imports:

```javascript
const dashboardRoutes = require('./routes/dashboardRoutes');
```

Add this route mount after `app.use('/api/progress', progressRoutes);`:

```javascript
app.use('/api/dashboard', dashboardRoutes);
```

- [ ] **Step 6: Run backend test to verify it passes**

Run:

```bash
cd server && npm test -- --runInBand tests/student-dashboard.test.js
```

Expected: PASS with 3 passing dashboard tests.

- [ ] **Step 7: Commit backend endpoint**

Run:

```bash
git add server/src/controllers/dashboardController.js server/src/routes/dashboardRoutes.js server/src/app.js server/tests/student-dashboard.test.js
git commit -m "feat: Add student dashboard API"
```

---

### Task 2: Frontend Dashboard Page

**Files:**

- Create: `client/src/api/dashboardApi.js`
- Create: `client/src/pages/StudentDashboardPage.jsx`
- Modify: `client/src/router.jsx`

- [ ] **Step 1: Add the dashboard API wrapper**

Create `client/src/api/dashboardApi.js` with:

```javascript
import api from './axiosInstance';

export const getStudentDashboard = () => api.get('/dashboard/student');
```

- [ ] **Step 2: Create the dashboard page**

Create `client/src/pages/StudentDashboardPage.jsx` with:

```javascript
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiArrowRight,
  FiBookOpen,
  FiEdit3,
  FiRefreshCw,
  FiTarget,
  FiTrendingUp,
  FiZap,
} from 'react-icons/fi';
import { getStudentDashboard } from '../api/dashboardApi';
import BookGrid from '../components/books/BookGrid';
import Loader from '../components/common/Loader';
import SEO from '../components/common/SEO';

const StatCard = ({ icon: Icon, label, value, helper }) => (
  <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
      <Icon className="text-xl" aria-hidden="true" />
    </div>
    <p className="text-2xl font-extrabold text-gray-900">{value}</p>
    <p className="mt-1 text-sm font-medium text-gray-600">{label}</p>
    {helper && <p className="mt-1 text-xs text-gray-400">{helper}</p>}
  </div>
);

const EmptyStudyState = () => (
  <div className="rounded-3xl border border-dashed border-indigo-200 bg-indigo-50/60 p-8 text-center">
    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-sm">
      <FiBookOpen className="text-2xl" aria-hidden="true" />
    </div>
    <h2 className="text-xl font-bold text-gray-900">Start your first exam study session</h2>
    <p className="mx-auto mt-2 max-w-xl text-sm text-gray-600">
      Pick a textbook, open the smart reader, and use summaries, quizzes, flashcards,
      notes, and highlights to turn reading into revision.
    </p>
    <Link
      to="/books"
      className="mt-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700"
    >
      Browse exam books
      <FiArrowRight aria-hidden="true" />
    </Link>
  </div>
);

const StudentDashboardPage = () => {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getStudentDashboard();
      setDashboard(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load your dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) return <Loader />;

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-2xl border border-red-100 bg-red-50 p-6 text-center">
          <h1 className="text-xl font-bold text-red-700">Dashboard unavailable</h1>
          <p className="mt-2 text-sm text-red-600">{error}</p>
          <button
            type="button"
            onClick={fetchDashboard}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
          >
            <FiRefreshCw aria-hidden="true" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const summary = dashboard?.summary || {};
  const continueReading = dashboard?.continueReading || [];
  const nextAction = dashboard?.nextAction || { href: '/books', label: 'Find your first exam book' };
  const displayName = dashboard?.student?.name || 'Student';

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-white">
      <SEO
        title="My Study Dashboard"
        description="Continue reading, track study progress, and jump back into AI-powered exam preparation."
        url="/dashboard"
      />

      <section className="mx-auto max-w-7xl px-4 py-8 sm:py-12">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-purple-700 p-6 text-white shadow-xl sm:p-8">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-white/70">Today&apos;s Study Plan</p>
              <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">
                Welcome back, {displayName}. Ready to score better?
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/80 sm:text-base">
                Continue your latest textbook, revise saved notes, and keep your reading streak alive.
              </p>
            </div>
            <Link
              to={nextAction.href}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-bold text-indigo-700 shadow-lg transition-colors hover:bg-indigo-50"
            >
              {nextAction.label}
              <FiArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={FiBookOpen}
            label="Books in progress"
            value={summary.booksInProgress || 0}
            helper="Open textbooks you can continue"
          />
          <StatCard
            icon={FiTrendingUp}
            label="Pages read"
            value={summary.pagesRead || 0}
            helper="Across active books"
          />
          <StatCard
            icon={FiEdit3}
            label="Saved study items"
            value={summary.savedArtifacts || 0}
            helper="Notes, bookmarks, and highlights"
          />
          <StatCard
            icon={FiZap}
            label="Current streak"
            value={`${summary.currentStreak || 0} days`}
            helper={`Best: ${summary.longestStreak || 0} days`}
          />
        </div>

        <section className="mt-10">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Continue Reading</p>
              <h2 className="text-2xl font-extrabold text-gray-900">Pick up your exam prep</h2>
            </div>
            <Link
              to="/books"
              className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Browse more books
              <FiArrowRight aria-hidden="true" />
            </Link>
          </div>

          {continueReading.length > 0 ? (
            <BookGrid books={continueReading} />
          ) : (
            <EmptyStudyState />
          )}
        </section>

        <section className="mt-10 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <FiTarget className="text-xl" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Suggested exam loop</h2>
              <p className="mt-1 text-sm leading-6 text-gray-600">
                Read a few pages, generate a summary, take a quiz, save one note, and bookmark
                the hardest concept for revision.
              </p>
            </div>
          </div>
        </section>
      </section>
    </div>
  );
};

export default StudentDashboardPage;
```

- [ ] **Step 3: Register the dashboard route**

Modify `client/src/router.jsx`.

Add the import near the other public/student page imports:

```javascript
import StudentDashboardPage from './pages/StudentDashboardPage';
```

Add this route after the home route:

```jsx
{
  path: 'dashboard',
  element: <ProtectedRoute><StudentDashboardPage /></ProtectedRoute>,
},
```

- [ ] **Step 4: Run client lint**

Run:

```bash
cd client && npm run lint
```

Expected: PASS. If ESLint reports an issue in `StudentDashboardPage.jsx`, fix only that file and rerun the command.

- [ ] **Step 5: Commit dashboard page**

Run:

```bash
git add client/src/api/dashboardApi.js client/src/pages/StudentDashboardPage.jsx client/src/router.jsx
git commit -m "feat: Add student study dashboard"
```

---

### Task 3: Navigation And Homepage Entry Points

**Files:**

- Modify: `client/src/components/common/Navbar.jsx`
- Modify: `client/src/components/common/MobileBottomNav.jsx`
- Modify: `client/src/pages/HomePage.jsx`

- [ ] **Step 1: Add dashboard link to desktop and mobile nav**

Modify `client/src/components/common/Navbar.jsx`.

Update the icon import to include `FiTarget`:

```javascript
import {
  FiHeart, FiUser, FiLogOut, FiShoppingBag, FiMenu, FiX,
  FiBook, FiDollarSign, FiGift, FiList, FiGrid, FiTarget,
} from 'react-icons/fi';
```

Inside the authenticated desktop fragment, add this link before `NotificationBell`:

```jsx
<Link
  to="/dashboard"
  className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-indigo-600 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
>
  Dashboard
</Link>
```

Inside the authenticated mobile fragment, add this link before `Favorites`:

```jsx
<MobileLink
  to="/dashboard"
  icon={FiTarget}
  isActive={location.pathname === '/dashboard'}
  onNavigate={closeMobile}
>
  Study Dashboard
</MobileLink>
```

- [ ] **Step 2: Add dashboard to bottom navigation**

Modify `client/src/components/common/MobileBottomNav.jsx`.

Update the icon import:

```javascript
import { FiHome, FiUser, FiTarget, FiSearch } from 'react-icons/fi';
```

Replace the authenticated tab entries:

```javascript
...(isAuthenticated
  ? [
      { to: '/dashboard', icon: FiTarget, label: 'Study' },
      { to: '/profile', icon: FiUser, label: 'Profile' },
    ]
  : [
      { to: '/login', icon: FiUser, label: 'Login' },
    ]),
```

- [ ] **Step 3: Point authenticated homepage CTA to dashboard**

Modify `client/src/pages/HomePage.jsx`.

Replace the primary hero CTA link:

```jsx
<Link
  to={isAuthenticated ? '/dashboard' : '/books'}
  className="group inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-white text-indigo-600 font-bold rounded-2xl hover:bg-indigo-50 transition-all shadow-xl shadow-black/10 text-sm sm:text-base"
>
  {isAuthenticated ? 'Start Studying' : 'Browse Books'}
  <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
</Link>
```

- [ ] **Step 4: Run client lint and build**

Run:

```bash
cd client && npm run lint && npm run build
```

Expected: PASS. The build should create `client/dist/` and complete prerendering.

- [ ] **Step 5: Commit navigation updates**

Run:

```bash
git add client/src/components/common/Navbar.jsx client/src/components/common/MobileBottomNav.jsx client/src/pages/HomePage.jsx
git commit -m "feat: Link students to study dashboard"
```

---

### Task 4: Full Slice Verification

**Files:**

- Verify all files changed in Tasks 1-3.

- [ ] **Step 1: Run focused backend test**

Run:

```bash
cd server && npm test -- --runInBand tests/student-dashboard.test.js
```

Expected: PASS with 3 dashboard tests.

- [ ] **Step 2: Run broader backend regression tests that cover nearby behavior**

Run:

```bash
cd server && npm test -- --runInBand tests/api.test.js tests/book-visibility.test.js
```

Expected: PASS. These tests cover health/auth basics, book access behavior, and route stability.

- [ ] **Step 3: Run frontend verification**

Run:

```bash
cd client && npm run lint && npm run build
```

Expected: PASS.

- [ ] **Step 4: Manual smoke test in development**

Start the backend:

```bash
cd server && npm run dev
```

Start the frontend in a second terminal:

```bash
cd client && npm run dev
```

Manual checks:

- Visit `/` while logged out. The primary CTA says `Browse Books` and goes to `/books`.
- Log in as a student.
- Visit `/dashboard`. The dashboard loads without errors.
- If the user has no progress, the empty state links to `/books`.
- Open a book, read a page, return to `/dashboard`, and confirm the latest book appears in Continue Reading.
- Use desktop nav and mobile bottom nav to reach `/dashboard`.

- [ ] **Step 5: Final commit if manual smoke fixes were needed**

If Task 4 required fixes, commit them:

```bash
git add client server
git commit -m "fix: Polish student dashboard launch slice"
```

If no fixes were needed, do not create an empty commit.

---

## Self-Review

Spec coverage:

- Exam Coach shell: covered by `StudentDashboardPage.jsx` and navigation/homepage entry points.
- Smart Reader inside reading experience: preserved by linking dashboard actions to existing `/read/:bookSlug`.
- Student dashboard: covered directly.
- Feedback and analytics loop: partially covered by reusing existing progress data; event analytics are deferred to the next launch slice.
- Error handling: dashboard loading, retry, and empty states are covered.
- Testing: backend endpoint tests, nearby regression tests, client lint/build, and manual smoke checks are covered.

Placeholder scan:

- This plan contains no placeholder markers or unspecified implementation steps.
- Every new file has complete code.
- Every modified file has exact snippets and insertion locations.

Type and route consistency:

- Backend endpoint is `GET /api/dashboard/student`.
- Client API calls `/dashboard/student`, matching the axios `/api` base URL.
- Frontend route is `/dashboard`.
- Dashboard read links use `/read/${book.slug || book._id}` to match the existing reader route.
