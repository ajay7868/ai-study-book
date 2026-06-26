## Phase 1 Implementation: Complete API Reference

### Quick API Endpoints Summary

#### FREEMIUM & TRIAL ENDPOINTS

```
POST   /api/subscriptions/trial/start     → Start 7-day free premium trial
GET    /api/subscriptions/trial/status    → Get user's trial status
GET    /api/subscriptions/plans           → List all subscription plans (public)
POST   /api/subscriptions/subscribe       → Subscribe to a plan
POST   /api/subscriptions/verify          → Verify subscription payment
GET    /api/subscriptions/me              → Get current user's subscription
POST   /api/subscriptions/cancel          → Cancel active subscription
```

#### DISCUSSION FORUM ENDPOINTS

```
POST   /api/forum/threads                 → Create discussion thread (auth required)
POST   /api/forum/threads/:threadId/reply → Reply to thread (auth required)
GET    /api/forum/chapters/:bookId/:chapter → List chapter threads (public)
GET    /api/forum/threads/:threadId/replies → Get thread replies (public)
POST   /api/forum/posts/:postId/upvote    → Upvote thread/reply (auth required)
POST   /api/forum/threads/:threadId/accept-answer/:replyId → Mark as accepted (thread author only)
```

#### SHARED NOTES ENDPOINTS

```
POST   /api/notes/:bookId                 → Create note (auth required)
GET    /api/notes/:bookId                 → Get user's notes for a book (auth required)
GET    /api/notes/library/shared          → Browse shared notes library (public)
GET    /api/notes/:bookId/public          → Get public notes for a book (public)
PUT    /api/notes/:id                     → Update note (auth required)
PUT    /api/notes/:id/visibility          → Update note sharing settings (auth required)
POST   /api/notes/:id/upvote              → Upvote a shared note (auth required)
PUT    /api/notes/:id/share               → Toggle note public/private (auth required)
DELETE /api/notes/:id                     → Delete note (auth required)
```

#### SHARED FLASHCARDS ENDPOINTS

```
POST   /api/flashcards/:bookId            → Create flashcard (auth required)
GET    /api/flashcards/book/:bookId       → Get user's flashcards (auth required)
GET    /api/flashcards/library/shared     → Browse shared flashcard library (public)
GET    /api/flashcards/:id                → Get single flashcard (public)
PUT    /api/flashcards/:id                → Update flashcard (auth required)
PUT    /api/flashcards/:id/visibility     → Update flashcard sharing settings (auth required)
POST   /api/flashcards/:id/upvote         → Upvote flashcard (auth required)
DELETE /api/flashcards/:id                → Delete flashcard (auth required)
```

#### COMMUNITY LEADERBOARD ENDPOINTS

```
GET    /api/leaderboard                   → Get reading leaderboard (public)
GET    /api/leaderboard/community         → Get community contributor leaderboard (public)
```

---

## Request/Response Examples

### 1. Start Free Trial
```bash
POST /api/subscriptions/trial/start
Authorization: Bearer {token}

Response:
{
  "success": true,
  "data": {
    "trial": {
      "trialActive": true,
      "startDate": "2026-05-28T12:00:00Z",
      "endDate": "2026-06-04T12:00:00Z",
      "daysRemaining": 7
    }
  },
  "message": "Free trial started! Enjoy 7 days of premium access."
}
```

### 2. Create Discussion Thread
```bash
POST /api/forum/threads
Authorization: Bearer {token}
Content-Type: application/json

{
  "bookId": "book_id_or_slug",
  "chapter": 1,
  "title": "Can someone explain photosynthesis?",
  "content": "I don't understand the light-dependent reactions...",
  "tags": ["photosynthesis", "biology"]
}

Response:
{
  "success": true,
  "data": {
    "thread": {
      "_id": "thread_id",
      "book": { "_id": "book_id", "title": "Biology 101", "slug": "biology-101" },
      "chapter": 1,
      "title": "Can someone explain photosynthesis?",
      "content": "I don't understand...",
      "author": { "name": "Student Name", "phone": "+919876543210" },
      "upvotes": { "count": 0, "users": [] },
      "isAnswered": false,
      "createdAt": "2026-05-28T12:00:00Z"
    }
  },
  "message": "Discussion thread created"
}
```

### 3. Share Note with Visibility
```bash
PUT /api/notes/note_id/visibility
Authorization: Bearer {token}
Content-Type: application/json

{
  "visibleTo": "public",
  "sharedWith": []
}

Response:
{
  "success": true,
  "data": {
    "note": {
      "_id": "note_id",
      "content": "Important concept...",
      "isShared": true,
      "visibleTo": "public",
      "upvotes": { "count": 0, "users": [] },
      "views": 0
    }
  },
  "message": "Note visibility updated"
}
```

### 4. Browse Shared Notes Library
```bash
GET /api/notes/library/shared?book=book_id&sort=trending&page=1&limit=10

Response:
{
  "success": true,
  "data": {
    "notes": [
      {
        "_id": "note_id",
        "content": "Key points about...",
        "user": { "name": "Student Name", "phone": "+919876543210" },
        "book": { "title": "Biology 101", "slug": "biology-101" },
        "upvotes": { "count": 23, "users": [...] },
        "views": 156,
        "visibleTo": "public",
        "tags": ["biology", "important"],
        "createdAt": "2026-05-28T12:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 245,
      "pages": 25
    }
  }
}
```

### 5. Get Community Leaderboard
```bash
GET /api/leaderboard/community?period=month

Response:
{
  "success": true,
  "data": {
    "period": "month",
    "contributors": [
      {
        "_id": "user_id",
        "name": "Study Master",
        "phone": "+919876543210",
        "earnedBadges": [...],
        "contributionScore": 487,
        "forumContributions": {
          "posts": 12,
          "upvotes": 34,
          "acceptedAnswers": 5
        },
        "noteContributions": {
          "shared": 8,
          "upvotes": 45
        }
      },
      ...
    ],
    "total": 47
  },
  "message": "Community leaderboard retrieved"
}
```

---

## AI Quota System (Freemium)

### Tier Limits (per day)

| Tier | Daily Limit | Features | Cost |
|------|-------------|----------|------|
| **FREE** | 3 calls | ask, summarize, explain | Free (forever) |
| **SUBSCRIBED** | 50 calls | ask, summarize, explain, define, quiz, flashcards, translate | ₹99/mo |
| **PREMIUM_AI** | 200 calls | All features + priority queue | Higher tier subscription |

### How Quotas Work

1. **Daily Reset:** Quotas reset at midnight UTC
2. **Trial Boost:** New users get 7-day trial with SUBSCRIBED tier limits
3. **Graceful Degradation:** When quota exhausted, user sees error: "Daily AI limit reached (3 requests for free users). Resets at midnight UTC."
4. **Feature Gating:** Free users cannot access quiz/flashcards/translate endpoints (return 403 Forbidden)

---

## Database Models Created/Updated

### New Models
- **[ChapterForum.js](../server/src/models/ChapterForum.js)** — Discussion threads, replies, upvotes, accepted answers
- **[Flashcard.js](../server/src/models/Flashcard.js)** — User-created flashcards with sharing, upvotes, difficulty levels

### Updated Models
- **[User.js](../server/src/models/User.js)** — Added trial fields (hasUsedTrial, startDate, endDate)
- **[Note.js](../server/src/models/Note.js)** — Added isShared, visibleTo, sharedWith, upvotes, views, tags
- **[UserSubscription.js](../server/src/models/UserSubscription.js)** — Already had tier support

---

## Next Steps (Phase 2): AI Personalized Learning Paths

Ready to implement:
1. CurriculumPath model (structured learning paths)
2. StudentLearningPath model (student enrollment + progress)
3. Mastery calculation engine (quiz scores + session time + completion %)
4. Adaptive recommendation system (suggest next chapter, detect weak areas)
5. Dashboard widgets showing progress + weak areas
6. Email recommendations (daily/weekly study suggestions)

---

## Files Modified

```
✅ server/src/utils/constants.js                   — Freemium quotas
✅ server/src/models/User.js                       — Trial fields
✅ server/src/models/Note.js                       — Sharing features
✅ server/src/models/Flashcard.js                  — NEW MODEL
✅ server/src/models/ChapterForum.js               — NEW MODEL
✅ server/src/middleware/aiQuota.js                — Trial support
✅ server/src/services/trialService.js             — NEW SERVICE
✅ server/src/controllers/subscriptionController.js — Trial endpoints
✅ server/src/controllers/forumController.js        — NEW CONTROLLER
✅ server/src/controllers/noteController.js         — Sharing endpoints
✅ server/src/controllers/flashcardController.js    — NEW CONTROLLER
✅ server/src/controllers/leaderboardController.js  — Community leaderboard
✅ server/src/routes/subscriptionRoutes.js         — Trial routes
✅ server/src/routes/forumRoutes.js                — NEW ROUTES
✅ server/src/routes/noteRoutes.js                 — Sharing routes
✅ server/src/routes/flashcardRoutes.js            — NEW ROUTES
✅ server/src/routes/leaderboardRoutes.js          — Community route
✅ server/src/app.js                               — Route registration
```
