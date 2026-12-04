# SpendWise: Personal Expense Tracker

**A full stack expense tracker with a Next.js (React + TypeScript) frontend and a Django REST Framework + PostgreSQL backend.** Record income and expenses, set monthly budgets per category, and see where your money goes with charts.

> **Live demo:** `https://spendwise-demo.vercel.app` *(replace with your URL)*
> **Demo login:** `demo@spendwise.dev` / `Demo@1234`
>
> The frontend loads instantly. The API is on a free tier and may take up to a minute to wake up after 15 minutes of inactivity; the app shows a "Waking up the server…" message while it does.

---

## Why I built this

To show that I can connect a modern frontend to a Python backend end to end: authentication across two apps, forms validated on both sides, and charts built from SQL aggregation queries.

| Job requirement | Where it shows up in this project |
|---|---|
| Python backend | Django REST Framework API |
| Connecting frontend and backend | Next.js calls the API; login state, loading and error handling |
| HTML, CSS, JavaScript | React components, Tailwind CSS, TypeScript |
| REST APIs | CRUD endpoints plus summary endpoints for charts |
| Database design | Per-user data, categories, budgets with a unique constraint, money stored as `Decimal` |
| PostgreSQL (advantage) | Aggregation with `SUM`, `GROUP BY` month and category |
| Docker (advantage) | `docker compose up` runs the database, API and frontend |
| Git/GitHub | Monorepo with separate CI jobs for backend and frontend |

---

## Features

### Accounts
- Sign up, log in, log out
- Every user sees **only their own data** (enforced in every API query)
- A starter set of categories is created when you sign up (Food, Transport, Rent, Bills, Shopping, Health, Salary…)

### Transactions
- Add, edit and delete income or expenses: amount, category, date, note
- Amounts in BDT (৳)
- Filter by month, category and type; search notes
- Paginated list grouped by day
- **Export to CSV** for any date range

### Categories
- Create your own categories with a colour and emoji icon
- Categories in use can't be deleted (you're asked to reassign the transactions first)

### Budgets
- Set a monthly limit per category, e.g. "Food: ৳12,000 in December"
- Progress bar per budget: green under 75%, amber 75–100%, red when over
- Copy last month's budgets with one click

### Dashboard
- Cards: this month's income, expenses, balance and savings rate
- **Doughnut chart:** spending by category this month
- **Bar chart:** income vs expenses for the last 6 months
- Budget progress list
- Five most recent transactions

### User experience
- Responsive design that works on phones
- Light and dark mode
- Loading skeletons, empty states and toast messages
- Forms validated in the browser (Zod) and again on the server (DRF serializers)

### Stretch goals
- [ ] Recurring transactions (rent, salary)
- [ ] Import transactions from a CSV file
- [ ] Bangla language option

---

## Tech stack

### Backend
| Purpose | Technology |
|---|---|
| Language and framework | Python 3.12, Django 5, Django REST Framework |
| Auth | djangorestframework-simplejwt (access token + refresh token in an httpOnly cookie) |
| Database | PostgreSQL 16 |
| Filtering | django-filter |
| API docs | drf-spectacular (Swagger) |
| Testing | pytest, pytest-django, factory_boy |

### Frontend
| Purpose | Technology |
|---|---|
| Framework | Next.js 15 (App Router), React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS, shadcn/ui components |
| Data fetching | TanStack Query |
| Forms | React Hook Form + Zod |
| Charts | Recharts |
| Testing | Vitest, React Testing Library |

### DevOps and hosting
| Purpose | Technology |
|---|---|
| Containers | Docker, Docker Compose |
| CI | GitHub Actions |
| Frontend hosting | Vercel (Hobby plan, free for personal projects) |
| API hosting | Render (free web service) |
| Database hosting | Neon (free PostgreSQL) |

---

## Architecture

```
Browser ──▶ Vercel (Next.js)
               │  /api/* is forwarded (rewrite) to the Django API
               ▼
            Render (Django REST Framework) ──▶ Neon (PostgreSQL)
```

The Next.js app forwards `/api/*` requests to Django, so to the browser everything is on one domain. That means no CORS setup is needed and the refresh-token cookie works normally.

### Login flow
1. Login returns a short-lived **access token**, which the app keeps in memory.
2. Django sets the **refresh token** as an `httpOnly` cookie that JavaScript can't read.
3. When the access token expires, the API client refreshes it automatically and retries the request.
4. `middleware.ts` redirects logged-out visitors to `/login`.

---

## Database design

```
User 1──< Category 1──< Transaction
  │           │
  │           └──< Budget
  └──< Transaction, Budget (owner)
```

| Table | Key fields | Constraints and indexes |
|---|---|---|
| `User` | email, name | email unique |
| `Category` | user → User, name, type (`income`/`expense`), color, icon | **unique (user, name)** |
| `Transaction` | user → User, category → Category (RESTRICT), type, amount `Decimal(12,2)`, date, note, created_at | index (user, date), index (user, category, date) |
| `Budget` | user → User, category → Category, month (first day of the month), amount `Decimal(12,2)` | **unique (user, category, month)** |

Design decisions:
- **Money is stored as `Decimal`, never `float`**, so ৳0.10 + ৳0.20 is exactly ৳0.30.
- `on_delete=RESTRICT` on `Transaction.category` stops a category from being deleted while it still has transactions (the API answers `409 category_in_use`). `PROTECT` would do that too, but it would also block deleting a user, even though their transactions are deleted in the same cascade. `RESTRICT` allows that case.
- A budget's month is stored as a date (`2026-12-01`), which makes filtering and sorting simple.
- Amounts must be positive (checked by the serializer and by a database `CHECK` constraint); the `type` field says whether it's income or expense, and must match the category's type.

### Example aggregation (dashboard chart)

```python
Transaction.objects.filter(user=request.user, date__gte=six_months_ago)
    .annotate(month=TruncMonth("date"))
    .values("month", "type")
    .annotate(total=Sum("amount"))
    .order_by("month")
```

This becomes a single SQL `GROUP BY` query instead of loading every transaction into Python.

---

## API endpoints

Base URL: `/api/`. All endpoints except register, login and refresh require authentication.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register/` | Sign up (also creates default categories) |
| POST | `/auth/login/` | Access token + refresh cookie |
| POST | `/auth/refresh/` | New access token |
| POST | `/auth/logout/` | Clear the cookie |
| GET, PATCH | `/auth/me/` | Current user (PATCH changes the name) |
| POST | `/auth/change-password/` | Change password (signs out other devices) |
| GET, POST | `/categories/` | List or create categories |
| PATCH, DELETE | `/categories/{id}/` | Edit or delete (blocked if in use) |
| GET, POST | `/transactions/?month=2026-12&category=3&type=expense&search=` | List (paginated) or create |
| GET, PATCH, DELETE | `/transactions/{id}/` | Single transaction |
| GET | `/transactions/export/?from=&to=` | Download CSV (UTF-8 with BOM, so Excel shows ৳ and Bangla correctly) |
| GET, POST | `/budgets/?month=2026-12` | Budgets with amount spent so far |
| PATCH, DELETE | `/budgets/{id}/` | Edit or delete |
| POST | `/budgets/copy-previous/` | Copy last month's budgets |
| GET | `/summary/?month=2026-12` | Totals, spending by category, budget progress |
| GET | `/summary/trend/?months=6&end=2026-12` | Monthly income vs expenses (1–24 months; empty months are zeros) |
| GET | `/health/` | Used by the frontend to detect a sleeping server |

Example `/api/summary/?month=2026-12` response:

```json
{
  "month": "2026-12",
  "income": "85000.00",
  "expenses": "52340.50",
  "balance": "32659.50",
  "savings_rate": 38.4,
  "transaction_count": 61,
  "by_category": [
    {"category_id": 3, "category": "Rent", "color": "#6366f1", "icon": "🏠", "total": "22000.00", "count": 1},
    {"category_id": 1, "category": "Food", "color": "#f97316", "icon": "🍔", "total": "11250.00", "count": 38}
  ],
  "budgets": [
    {"id": 12, "category_id": 1, "category": "Food", "color": "#f97316", "icon": "🍔",
     "limit": "12000.00", "spent": "11250.00", "percent": 93.8}
  ]
}
```

`savings_rate` is `null` when there's no income that month. Errors always look like `{"error": "validation_error", "detail": {"amount": ["Amount must be greater than zero."]}}`.

---

## Frontend pages

| Route | Page |
|---|---|
| `/` | Landing page with a "Try the demo" button |
| `/login`, `/register` | Auth forms |
| `/dashboard` | Cards, charts, budget progress, recent transactions |
| `/transactions` | Filterable list, add/edit in a dialog, CSV export |
| `/budgets` | Budgets for a selected month |
| `/categories` | Manage categories |
| `/settings` | Profile, password, theme |

---

## Project structure

```
spendwise/
├── backend/
│   ├── config/                 # settings (base/dev/prod), urls
│   ├── apps/
│   │   ├── accounts/           # user, auth, default categories on sign-up
│   │   ├── finance/            # Category, Transaction, Budget, summary endpoints
│   │   └── core/               # seed_demo command, health check, pagination
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/                # (public) and (app) route groups
│   │   ├── components/         # ui/, charts/, transactions/, budgets/
│   │   ├── hooks/              # useAuth, useTransactions, useSummary
│   │   ├── lib/                # api client, formatters (৳), Zod schemas
│   │   └── middleware.ts
│   ├── next.config.ts          # /api/* rewrite
│   └── package.json
├── docker-compose.yml
└── .github/workflows/          # backend-ci.yml, frontend-ci.yml
```

---

## Pre-filled demo data

```bash
cd backend
python manage.py seed_demo           # does nothing if the demo data already exists
python manage.py seed_demo --reset   # wipe and recreate
```

Creates a demo user with 6 months of realistic data (about 400 transactions): monthly salary and a freelance payment, rent on the 1st, utility bills, daily food and rickshaw/CNG/Pathao rides, occasional shopping and medical costs, plus budgets where some categories go over the limit. Dates are calculated from today, so the dashboard always shows the current month.

---

## Running locally

You only need **Docker Desktop**. PostgreSQL, the API and the frontend all run in containers.

```bash
git clone https://github.com/<you>/spendwise.git
cd spendwise
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
docker compose up --build
docker compose exec backend python manage.py migrate     # also runs automatically on start
docker compose exec backend python manage.py seed_demo
```

- Frontend: `http://localhost:3000` (log in with `demo@spendwise.dev` / `Demo@1234`, or click **Try the demo**)
- API docs: `http://localhost:8000/api/docs/`

The backend container runs Django's dev server with your `backend/` folder mounted, so code changes reload automatically. The frontend container runs a production build; rebuild it with `docker compose up --build frontend` after changing frontend code.

**Working on the backend without Docker for Django:** start only the database with `docker compose up -d db`, then use a virtualenv as usual (`pip install -r requirements-dev.txt`, `python manage.py runserver`). `backend/.env.example` already points at `localhost:5432`.

### Environment variables

**Backend**

| Variable | Example |
|---|---|
| `SECRET_KEY` | random 50-character string |
| `DEBUG` | `False` in production |
| `DATABASE_URL` | `postgresql://...neon.tech/spendwise?sslmode=require` (local: `postgresql://spendwise:spendwise@localhost:5432/spendwise`) |
| `ALLOWED_HOSTS` | `spendwise-api.onrender.com` |
| `CSRF_TRUSTED_ORIGINS` | `https://spendwise-demo.vercel.app` |
| `DJANGO_SETTINGS_MODULE` | `config.settings.prod` in production (`config.settings.dev` locally) |
| `ACCESS_TOKEN_MINUTES` / `REFRESH_TOKEN_DAYS` | `15` / `7` |

**Frontend**

| Variable | Example |
|---|---|
| `API_ORIGIN` | `https://spendwise-api.onrender.com` (server-side only, used by the rewrite; read at **build** time) |
| `NEXT_PUBLIC_API_HEALTH_URL` | `https://spendwise-api.onrender.com/api/health/` |

---

## Deployment (free)

| Part | Host | Free tier notes |
|---|---|---|
| PostgreSQL | [Neon](https://neon.tech) | 0.5 GB storage, doesn't expire |
| Django API | [Render](https://render.com) | Sleeps after 15 minutes idle, ~1 minute to wake |
| Next.js | [Vercel](https://vercel.com) | Always on |

1. **Neon:** create a project (pick a region near your Render region, e.g. Singapore) and copy the connection string. It ends in `?sslmode=require`.
2. **Render:** the API deploys from [`backend/Dockerfile`](backend/Dockerfile), the same image used locally. Either use *Blueprints > New Blueprint Instance* with [`render.yaml`](render.yaml), or create a *Web Service* with language **Docker** and root directory `backend`. Set these variables (the Blueprint asks for the first two and generates `SECRET_KEY`):
   - `DATABASE_URL`: the Neon connection string.
   - `CSRF_TRUSTED_ORIGINS`: your Vercel URL. If you don't know it yet, enter `https://spendwise.vercel.app` and fix it after step 3.
   - `DJANGO_SETTINGS_MODULE=config.settings.prod` and `SECRET_KEY` (any random 50+ character string).

   Each start runs migrations and creates the demo account if it doesn't exist. `SECRET_KEY` is generated by Render, and the service's own hostname is added to `ALLOWED_HOSTS` automatically. Check `https://<service>.onrender.com/api/health/` returns `{"status": "ok"}`.
3. **Vercel:** *Add New > Project*, import this repo, set **Root Directory** to `frontend`, and add the environment variable `API_ORIGIN=https://<service>.onrender.com`. Deploy.
   The browser only ever talks to Vercel: `/api/*` is forwarded to Render, so there's no CORS and the refresh cookie stays first-party. Rewrites are fixed at build time, so **redeploy** after changing `API_ORIGIN`.
4. If the Vercel URL differs from what you gave Render, update `CSRF_TRUSTED_ORIGINS` on Render (it redeploys by itself).

---

## Tests

```bash
cd backend && pytest --cov=apps          # needs PostgreSQL: docker compose up -d db
cd frontend && npm run lint && npm run typecheck && npm test
```

No Node.js on your machine? Run the frontend checks in a container:

```bash
docker run --rm -v "$PWD/frontend:/app" -v spendwise_node_modules:/app/node_modules -w /app node:22-alpine \
  sh -c "npm ci && npm run lint && npm run typecheck && npm test"
```

Backend tests (pytest, run against real PostgreSQL) cover data isolation between users, decimal totals, budget uniqueness, blocked category deletion, the cookie-based login/refresh/logout flow, CSV export and summary calculations. Frontend tests (Vitest + React Testing Library) cover form validation, currency formatting, grouping by day and the token-refresh logic, including several requests sharing one refresh.

CI runs the backend job (ruff, black, missing-migrations check, pytest with a 90% coverage minimum) and the frontend job (lint, typecheck, tests, production build) separately, each only when its folder changes.

---

## What I learned

- Connecting a separately hosted frontend and backend securely
- Why money should never be stored as a float
- Turning SQL aggregation results into chart-ready JSON
- Managing server state in React with TanStack Query (caching, refetching, loading states)
- Validating on both the client and server, and keeping the rules consistent
