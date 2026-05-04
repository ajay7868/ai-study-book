# Book Platform - Project Brain

Your AI development team's command center and knowledge base.

## 🎯 Project Overview

**Book Reader Platform** - A full-stack web application for reading, sharing, and discovering books with AI-powered features.

**Tech Stack:**
- Frontend: React + Vite + Tailwind CSS
- Backend: Node.js + Express + MongoDB
- Payment: Stripe
- Deployment: AWS EC2
- State Management: Context API

**Key Features:**
- Book browsing and reading
- User authentication & profiles
- Bookmarks, notes, highlights
- Social features (follows, reviews)
- Gamification (badges, challenges)
- AI integration (recommendations, Q&A)
- Payment processing
- Admin dashboard
- Teacher/Vendor roles

## 🏗️ Architecture

Repository root (`ai-study-book`):

```
.
├── client/              # React frontend (Vite)
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── pages/       # Page routes
│   │   ├── hooks/       # Custom hooks
│   │   ├── context/     # Context providers
│   │   ├── api/         # API service modules
│   │   ├── utils/       # Helper functions
│   │   └── styles/      # Global styles
│   └── package.json
│
├── server/              # Node.js backend
│   ├── src/
│   │   ├── controllers/ # Request handlers
│   │   ├── services/    # Business logic
│   │   ├── models/      # Mongoose schemas
│   │   ├── routes/      # API routes
│   │   ├── middleware/  # Auth, validation, errors
│   │   ├── utils/       # Helper functions
│   │   └── config/      # Configuration
│   ├── tests/           # Jest tests
│   └── package.json
│
└── .claude/             # Claude configuration
    ├── agents/          # AI team members
    ├── commands/        # Custom commands
    ├── hooks/           # Pre-commit/save hooks
    ├── rules/           # File-specific rules
    ├── skills/          # Pattern libraries
    └── settings.json    # Permissions & config
```

## 🔧 Commands

### Development
```bash
# Frontend
cd client && npm install
npm run dev        # Start dev server (http://localhost:5173)
npm run build      # Production build
npm run lint       # Check ESLint
npm run lint:fix   # Auto-fix linting

# Backend
cd server && npm install
npm run dev        # Start server (port 5000)
npm test           # Run tests
npm run lint       # Check linting
```

### Database
```bash
npm run db:migrate   # Run migrations
npm run db:seed      # Seed test data
npm run db:reset     # Reset database
```

### Deployment
```bash
npm run deploy:staging    # Deploy to staging
npm run deploy:prod       # Deploy to production
npm run rollback          # Rollback last deployment
```

## 📋 Conventions

### Frontend

**Component Files:**
- Functional components only (hooks, not class components)
- One component per file in PascalCase: `BookCard.jsx`
- Export default at the end
- Props at top, render logic below

**Component Organization:**
```javascript
// Imports
import { useState } from 'react';

// Main component
export default function BookCard({ book, onSelect }) {
  const [isHovered, setIsHovered] = useState(false);
  
  return (
    <div onMouseEnter={() => setIsHovered(true)}>
      {/* JSX */}
    </div>
  );
}
```

**Style & CSS:**
- Tailwind CSS for all styling
- No inline styles
- Class names: kebab-case with component prefix
- Dark mode first approach

**Hooks:**
- Custom hooks in `hooks/` directory
- File name: `useHookName.js`
- Exported as named export
- Max ~100 lines of logic

**API Calls:**
- Service modules in `api/` directory
- Use axios from `axiosInstance.js`
- Centralized error handling
- AbortController for cleanup

### Backend

**File Organization:**
- Controllers: Request handlers only
- Services: Business logic layer
- Models: Schema definitions
- Routes: Endpoint definitions
- Middleware: Auth, validation, errors

**Error Handling:**
- Try/catch in controllers
- Custom error classes (AppError, ValidationError, etc.)
- Centralized error middleware
- User-friendly error messages

**Response Format:**
```json
{
  "success": true,
  "data": { /* ... */ },
  "message": "Success message"
}
```

**API Naming:**
- Routes: `/api/resource/:id`
- Methods: GET (list/get), POST (create), PATCH (update), DELETE (delete)
- Query params: `?page=1&limit=20&sort=-createdAt`

**Database:**
- Mongoose schemas with validation
- Soft deletes with `deletedAt` field
- Indexes on frequently queried fields
- Timestamps on all collections

### Git

**Commit Messages:**
```
feat: Add bookmark feature
fix: Resolve book search pagination bug
refactor: Extract BookCard to separate component
test: Add tests for payment processing
docs: Update README installation steps
```

Format: `<type>: <description> [scope]`

Types:
- **feat**: New feature
- **fix**: Bug fix
- **refactor**: Code restructure (no behavior change)
- **test**: Tests or test fixes
- **docs**: Documentation
- **ci**: CI/CD changes
- **chore**: Dependencies, tooling

**Branches:**
```
feature/book-search      # New feature
bugfix/pagination-issue  # Bug fix
hotfix/auth-bypass       # Production fix
release/v1.2.0           # Release branch
develop                  # Main development branch
main                     # Production
```

### Code Quality

**TypeScript/JavaScript:**
- No `any` types - use specific types
- ESLint + Prettier configuration
- Strict mode enabled
- Max function length: 50 lines

**Testing:**
- Jest for all tests
- >=80% coverage on critical paths
- Test behavior, not implementation
- Mock external dependencies

**Performance:**
- Images: Use proper sizing and lazy loading
- Pagination: Never fetch all records
- Indexes: On frequently searched fields
- Caching: Redis for repeated queries

### Security

**Code:**
- Input validation on all endpoints
- Password hashing: bcrypt 10+ rounds
- JWT for authentication
- CORS properly configured
- Environment variables for secrets

**Data:**
- No sensitive data in logs
- Stripe for payment data (PCI-DSS)
- Encrypted backups
- HTTPS only in production

## 📚 API Documentation

**Key Endpoints:**

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| GET | `/api/books` | Optional | List all books |
| GET | `/api/books/:id` | Optional | Get book details |
| POST | `/api/books` | Required | Create book |
| PATCH | `/api/books/:id` | Required | Update book |
| DELETE | `/api/books/:id` | Required | Delete book |
| POST | `/api/auth/login` | No | User login |
| POST | `/api/auth/register` | No | User registration |
| GET | `/api/users/:id` | Optional | Get user profile |
| POST | `/api/bookmarks` | Required | Create bookmark |
| GET | `/api/notes` | Required | Get user notes |
| POST | `/api/reviews` | Required | Create review |

## 🚨 Important Context

**Database:**
- MongoDB Atlas (production)
- Connection string in `.env`
- Collections: users, books, bookmarks, notes, reviews, orders, etc.

**Environment Variables (don't commit):**
```env
# Database
MONGODB_URI=mongodb+srv://...

# Auth
JWT_SECRET=your_jwt_secret
JWT_EXPIRE=7d

# APIs
STRIPE_SECRET_KEY=sk_...
STRIPE_PUBLIC_KEY=pk_...

# External Services
OPENAI_API_KEY=sk_...
REDIS_URL=redis://...

# Frontend
VITE_API_URL=http://localhost:5000
```

**Deployment:**
- AWS EC2 instances
- PM2 for process management
- GitHub Actions for CI/CD
- Environment-specific configs

## 🎓 Quick Tips

**When fixing bugs:**
1. Create failing test first
2. Debug locally with console logs or debugger
3. Fix the bug (minimal change)
4. Verify test passes
5. Check for similar bugs in codebase

**When adding features:**
1. Update CLAUDE.md if architecture changes
2. Add tests alongside code
3. Update documentation
4. Follow existing patterns
5. Ask for code-reviewer agent review

**When encountering errors:**
1. Check stack trace for file/line
2. Look at recent related changes
3. Verify environment variables
4. Check database connection
5. Use debugger agent if stuck

## 📞 Useful Commands for Claude

```
/fix-issue [number]              # Fix GitHub issue
/deploy [staging|production]     # Deploy application
/pr-review [number]              # Review pull request
@code-reviewer                   # Review code for bugs
@test-writer                     # Write tests
@debugger                        # Debug issues
@refactorer                      # Improve code
```

## 🔗 Links & References

- **GitHub**: [ai-study-book](https://github.com/ajay7868/ai-study-book)
- **API Docs**: [Swagger/OpenAPI](http://localhost:5000/api-docs)
- **Deployment**: [AWS EC2 Console](https://console.aws.amazon.com)
- **Database**: [MongoDB Atlas](https://cloud.mongodb.com)
- **CI/CD**: [GitHub Actions](https://github.com)

---

**Last Updated:** 2024
**Maintained By:** Development Team
**Questions?** Check .claude/*.md files for detailed guidance
