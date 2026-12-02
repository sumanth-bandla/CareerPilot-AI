# CareerPilot AI

**Your Career. Your Intelligence. Your Next Opportunity.**

CareerPilot AI is a full-stack career workspace for students and early-career candidates. It combines opportunity discovery, transparent eligibility matching, resume intelligence, skill-gap planning, and an application tracker in one focused interface.

The project is deliberately honest about data: seeded opportunities are labelled **DEMO** and **unverified**. It does not invent live vacancies, deadlines, salaries, or eligibility. Always confirm details on the official source link before applying.

---

## What is included

- Premium dark, responsive React interface with loading, empty, and error states.
- Onboarding and profile completion with projects, experience, certifications, and preferences.
- Opportunity discovery with search, category/role/location filters, sorting, pagination, and source links.
- Separate eligibility assessment and relevance scoring, with an explanation and next steps for every match.
- Saved jobs, application tracker, status history, follow-ups, and in-app notifications.
- Resume upload for text-based PDF/DOCX, ATS-style rule-based analysis, optional Gemini refinement, and resume history.
- Skill catalogue, gap analysis, and a personalised learning roadmap with progress tracking.
- Assistant chat grounded in the user's profile and saved opportunities. Gemini is used when configured; a clearly labelled local rules engine is used otherwise.
- Dashboard charts and recommendations derived only from the user's own records.
- FastAPI backend with ownership checks, JWT verification, rate limiting, security headers, input validation, and private resume storage.
- Supabase PostgreSQL schema, Auth trigger, RLS policies, and a private `resumes` Storage bucket migration.
- Backend pytest suite covering auth, profile, opportunities, matching, saved jobs, applications, notifications, skills, roadmap, assistant, resume, dashboard, validation, and cross-user isolation.

---

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Lucide, React Router, Recharts, React Hook Form, Zod, TanStack Query |
| Backend | FastAPI, Pydantic v2, SQLAlchemy 2, Uvicorn |
| Database | Supabase PostgreSQL in production; SQLite automatically for local demos/tests |
| Auth | Supabase Auth JWTs; labelled demo sessions for local evaluation |
| Storage | Private Supabase Storage bucket with a local filesystem fallback |
| AI | Google Gemini via the official `google-genai` SDK, with a rules-engine fallback |

---

## Repository layout

```text
CareerPilot-AI/
├─ backend/
│  ├─ app/
│  │  ├─ main.py             FastAPI app, middleware, health/config endpoints
│  │  ├─ models.py           SQLAlchemy schema
│  │  ├─ schemas.py          request/response contracts
│  │  ├─ routers/            API route modules
│  │  ├─ services/           matching, resume, roadmap, Gemini, storage, seed logic
│  │  ├─ seed.py             clearly-labelled DEMO catalogue
│  │  └─ ...
│  ├─ tests/                 pytest suite
│  ├─ requirements.txt
│  └─ .env.example
├─ frontend/
│  ├─ src/
│  │  ├─ pages/              all product screens
│  │  ├─ components/         reusable UI and layout
│  │  ├─ lib/api.ts          typed API client
│  │  └─ ...
│  ├─ package.json
│  └─ .env.example
├─ supabase/
│  └─ migrations/0001_init.sql
├─ docs/
│  ├─ API.md
│  └─ DEPLOYMENT.md
├─ .env.example
└─ README.md
```

---

## Quick start (local demo, no cloud credentials)

Prerequisites: Python 3.11+, Node.js 20+, and npm.

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

On macOS/Linux use `source .venv/bin/activate`. The backend loads `backend/.env`, then the root `.env` as a fallback.

With an empty `DATABASE_URL`, the backend creates a temporary local SQLite database at `backend/careerpilot.db`, creates tables, and seeds clearly-labelled DEMO opportunities. Open <http://localhost:8000/docs> for interactive API documentation.

### 2. Frontend

In a second terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open <http://localhost:5173>. The local demo login is enabled by `ALLOW_DEMO_AUTH=true`; use a normal-looking email such as `demo@careerpilot.app` (reserved `.local` domains are rejected by validation). Every demo record remains visibly marked.

### 3. Verify

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest

cd ..\frontend
npm.cmd run test
npm.cmd run build
```

The backend tests use an isolated temporary SQLite database and do not call Gemini or Supabase.

---

## Environment variables

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. The root `.env.example` is a combined reference. **Never commit `.env` files or server secrets.**

### Backend

| Variable | Purpose |
| --- | --- |
| `ENVIRONMENT` | `development`, `test`, or `production`. Production enables HSTS and should disable demo auth. |
| `DATABASE_URL` | Empty means SQLite. Production should use the Supabase pooled PostgreSQL URL. |
| `AUTO_CREATE_TABLES` | Local SQLite convenience. Use migrations for PostgreSQL. |
| `SEED_DEMO_DATA` | Seeds DEMO opportunities and skills. Keep demo records labelled. |
| `SUPABASE_URL` | Supabase project URL, used for JWKS and Storage. |
| `SUPABASE_ANON_KEY` | Public client key; also used by `/api/config/status` to report configuration. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only.** Required for private Supabase Storage resume uploads. |
| `SUPABASE_JWT_SECRET` | Optional legacy HS256 secret. Leave empty to verify asymmetric Supabase tokens via JWKS. |
| `ALLOW_DEMO_AUTH` | Enables the labelled demo login. Must be `false` in production. |
| `DEV_JWT_SECRET` | Signing secret for demo tokens only. Use a long random value even in development. |
| `GEMINI_API_KEY` | Server-side Gemini key. Never expose it through Vite. |
| `GEMINI_MODEL` | Defaults to `gemini-2.5-flash`. |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins. |
| `MAX_UPLOAD_MB` | Resume upload limit, default `8`. |
| `RATE_LIMIT_PER_MINUTE` | General per-client request limit. |
| `STORAGE_DIR` | Optional local resume directory. Defaults to `backend/storage`. |

### Frontend

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Backend API base URL, e.g. `http://localhost:8000/api`. |
| `VITE_SUPABASE_URL` | Supabase project URL for browser Auth. |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon/publishable key. Never place a service-role key here. |

---

## Supabase setup

1. Create a Supabase project and copy the project URL, anon key, service-role key, and database connection string.
2. Apply `supabase/migrations/0001_init.sql` in the Supabase SQL editor, or link the project and run `supabase db push`.
   The migration creates the schema, indexes, `updated_at` triggers, the auth-user profile trigger, RLS policies, public catalogue read policies, and the private `resumes` Storage bucket.
3. Set the backend values in `backend/.env`:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `DATABASE_URL`
   - optionally `SUPABASE_JWT_SECRET` for legacy HS256 projects; otherwise leave it empty and the backend verifies RS256/ES256 tokens through JWKS.
4. Set the frontend values in `frontend/.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_URL`
5. In Supabase Auth, configure the site URL and redirect URLs for the deployed frontend.
6. After Supabase sign-in works, set `ALLOW_DEMO_AUTH=false` and use a strong `DEV_JWT_SECRET` (even though demo tokens are then disabled).
7. Re-check that direct client requests are constrained by RLS: user-owned tables use `auth.uid()::text = user_id`; catalogue tables are read-only.

The backend always filters records by the authenticated `user_id` as defence in depth; RLS protects direct Supabase client access.

---

## Gemini setup

Set `GEMINI_API_KEY` in `backend/.env` and restart the backend. The key is used only on the server. The UI reports whether Gemini is available; when it is not, resume analysis and assistant replies stay in **rules-engine mode** and are labelled accordingly. AI output is advisory: verify every claim before using it in an application.

---

## Data honesty rules

- Seeded opportunities use `is_demo=true` and `verification_status="unverified"`, include an official source URL, and are displayed with a DEMO notice.
- The API returns `demo_data_present` flags rather than presenting demo records as live vacancies.
- Eligibility is separate from relevance. A high relevance score is not a guarantee of eligibility, selection, or a salary.
- The assistant and resume tools do not invent experience. Users are told to verify suggestions.

---

## API overview

Base URL: `/api`. Interactive docs: `/docs`. See [`docs/API.md`](docs/API.md) for the endpoint map and error format.

| Area | Main endpoints |
| --- | --- |
| Health/config | `GET /health`, `GET /config/status` |
| Auth | `POST /auth/demo-session`, `GET /auth/me` |
| Profile | `GET/PUT /profile`, `GET/PUT /preferences` |
| Opportunities | `GET /opportunities`, `/opportunities/categories`, `/opportunities/sources`, `/opportunities/recommended`, `/opportunities/{id}` |
| Matching | `POST /matching/analyze`, `GET /matching/results` |
| Saved jobs | `GET /saved-jobs`, `POST/DELETE /saved-jobs/{opportunity_id}` |
| Applications | `GET/POST /applications`, `GET /applications/summary`, `GET/PUT/DELETE /applications/{id}` |
| Resume | `POST /resume/upload`, `POST /resume/analyze`, `GET /resume/history`, `DELETE /resume/{id}` |
| Assistant | `POST /assistant/chat`, `GET /assistant/conversations`, `GET /assistant/conversations/{id}/messages`, `DELETE /assistant/conversations/{id}` |
| Skills | `GET/POST /skills`, `DELETE /skills/{id}`, `GET/POST /skills/roadmap`, `PUT /skills/roadmap/progress` |
| Notifications | `GET /notifications`, `PUT /notifications/read-all`, `PUT /notifications/{id}/read`, `DELETE /notifications/{id}` |
| Dashboard | `GET /dashboard` |

Except for public health/config, the auth endpoints, and OpenAPI docs, routes require a bearer token. Demo tokens are accepted only while `ALLOW_DEMO_AUTH=true`.

---

## Deployment

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for a production checklist covering Supabase, the FastAPI host, the static frontend, CORS, storage, migrations, health checks, and rollback.

---

## Credentials still required for a real cloud deployment

Local development and the full test suite work without cloud credentials. To verify a real Supabase + Gemini deployment, provide these values through the hosting environment or local `.env` files:

| Credential | Where it goes | Why it is needed |
| --- | --- | --- |
| Supabase project URL | `SUPABASE_URL`, `VITE_SUPABASE_URL` | Auth, JWKS, and Storage endpoint. |
| Supabase anon/publishable key | `SUPABASE_ANON_KEY`, `VITE_SUPABASE_ANON_KEY` | Browser Auth and runtime status. |
| Supabase service-role key | `SUPABASE_SERVICE_ROLE_KEY` (backend only) | Private resume uploads to the `resumes` bucket. Never expose it in the frontend. |
| Supabase JWT secret **or** JWKS access | `SUPABASE_JWT_SECRET` or leave empty with `SUPABASE_URL` set | Verifies Supabase access tokens. Prefer JWKS for current projects. |
| Supabase PostgreSQL connection string | `DATABASE_URL` | Persistent production data. Use the pooled connection string. |
| Gemini API key | `GEMINI_API_KEY` (backend only) | Live AI assistant and optional resume refinement. |
| GitHub token / repository access | Deployment environment | Only needed to push this project to its target GitHub repository. |

The project already includes a local Gemini key in the git-ignored `backend/.env`; replace it with a deployment secret when moving to production.

---

## Current verification status

- Backend: `pytest` passes (24 tests) with an isolated SQLite database and Gemini disabled, with no warnings.
- Backend: `smoke.py` exercises health, demo auth, profile update, opportunities, matching, dashboard, skills, notifications, and resume/assistant flows end to end.
- Frontend: production TypeScript/Vite build succeeds (2,211 modules).
- Frontend: Vitest suite covers the typed API client's token and error behaviour (6 tests).
- Browser: demo login, dashboard, discovery, matching, assistant, resume, skills roadmap, applications, notifications, profile, settings, sources, and opportunity detail were exercised in a real browser with no console errors; a live Gemini assistant reply was verified locally.
- Dependencies: `npm audit` and `pip-audit` report no known vulnerabilities for production or development packages.
- Cloud deployment: Supabase Auth, database, RLS, Storage, and the hosted deployment remain pending until the credentials above are supplied.

---

## License / attribution

This is a portfolio/demo application. Seeded opportunity records are illustrative samples with official source URLs, not live verified vacancies. Review the source and the opportunity owner's current terms before applying or sharing data.
