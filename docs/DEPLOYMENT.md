# Deployment guide

This guide describes a production deployment of CareerPilot AI using:

- **Supabase** for PostgreSQL, Auth, and private resume Storage.
- **A Python host** such as Render, Railway, Fly.io, or a container platform for FastAPI.
- **A static host** such as Vercel, Netlify, Cloudflare Pages, or an equivalent for the Vite frontend.
- **Google Gemini** for the optional AI assistant and resume refinement.

The application is designed to start in local demo mode without any cloud credentials. Production must use real Supabase Auth and must disable the demo login.

---

## 1. Production configuration

### Backend environment

Set these on the backend host. Do not commit them to the repository.

```dotenv
ENVIRONMENT=production
API_PREFIX=/api

DATABASE_URL=postgresql+psycopg://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
AUTO_CREATE_TABLES=false
SEED_DEMO_DATA=true

SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=<anon-or-publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
# Prefer JWKS: leave SUPABASE_JWT_SECRET empty for current Supabase projects.
SUPABASE_JWT_SECRET=

ALLOW_DEMO_AUTH=false
DEV_JWT_SECRET=<long-random-value>
DEV_TOKEN_MINUTES=10080

GEMINI_API_KEY=<server-side-gemini-key>
GEMINI_MODEL=gemini-2.5-flash

SECRET_KEY=<long-random-value>
CORS_ORIGINS=https://<your-frontend-domain>
MAX_UPLOAD_MB=8
RATE_LIMIT_PER_MINUTE=120
```

Notes:

- Use the **pooled** Supabase connection string for serverless or constrained hosts. Use the direct connection string only when the host supports persistent direct PostgreSQL connections.
- `AUTO_CREATE_TABLES=false` in production. Apply the SQL migration instead.
- `SEED_DEMO_DATA=true` is acceptable only while the catalogue is intentionally demo data. Keep the DEMO/unverified labels visible.
- `SUPABASE_SERVICE_ROLE_KEY` is required for private Supabase Storage uploads. Never put it in the frontend or expose it to a browser.
- If the Supabase project uses legacy HS256 JWT signing, set `SUPABASE_JWT_SECRET`. If it uses asymmetric keys, leave it empty and keep `SUPABASE_URL` set so the backend can fetch JWKS.
- `DEV_JWT_SECRET` is irrelevant once demo auth is disabled, but use a strong random value anyway.

### Frontend environment

Set these at build time on the static host:

```dotenv
VITE_API_URL=https://<your-backend-domain>/api
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-or-publishable-key>
```

Only `VITE_*` values reach the browser. Never add `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `SECRET_KEY` to the frontend environment.

---

## 2. Supabase setup

1. Create or select a Supabase project.
2. Open **SQL Editor** and run [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql), or link the project and run:

   ```bash
   supabase link --project-ref <project-ref>
   supabase db push
   ```

3. Confirm the migration created:
   - `profiles` and the auth-user trigger that creates a profile and preferences row.
   - User-owned tables with RLS enabled.
   - Public read-only policies for the opportunity and skill catalogue.
   - The private `resumes` Storage bucket and owner-only object policies.
4. In **Authentication > URL Configuration**, set:
   - Site URL: the deployed frontend URL.
   - Redirect URLs: the deployed frontend URL and any local callback URL used during development.
5. Configure the email provider and templates. If email confirmation is enabled, the frontend directs the user to confirm before signing in.
6. Copy the project URL, anon key, service-role key, and pooled database connection string into the backend host's environment.
7. Verify that the backend `/api/health` reports `"database": "ok"` and the expected integration flags.

The backend filters user-owned rows by authenticated `user_id` and the RLS policies independently enforce `auth.uid()::text = user_id` for direct Supabase access.

---

## 3. Deploy the backend

The FastAPI entrypoint is `app.main:app`, with the backend directory as the project root.

Example start command:

```bash
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Recommended host settings:

- Runtime: Python 3.11.
- Build command: `pip install -r requirements.txt`.
- Health check path: `/api/health`.
- Do not use an ephemeral filesystem for resume storage in production; configure Supabase Storage with the service-role key.
- If Gemini is temporarily unavailable or unconfigured, the app remains functional in labelled rules-engine mode.
- Set the frontend origin in `CORS_ORIGINS`; do not use `*` with credentialed requests.
- Add the backend host's log drain and uptime monitoring.

### Container notes

If deploying a container, use Python 3.11, install `requirements.txt`, copy the `app` package, and run Uvicorn as a non-root user. Inject secrets at runtime. Do not bake `.env` into the image.

---

## 4. Deploy the frontend

Build the static site:

```bash
cd frontend
npm ci
npm run build
```

The output is `frontend/dist`.

Host configuration:

- Build command: `npm ci && npm run build`.
- Publish/output directory: `dist`.
- Configure a SPA fallback so every client route serves `index.html`.
- Add the production API URL and Supabase public values as build-time environment variables.
- Enable HTTPS. The backend also sends HSTS when `ENVIRONMENT=production`.

Example Vercel-style rewrite (already included as `frontend/vercel.json`):

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

Vercel setup:

1. Import the GitHub repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. Keep the detected framework as **Vite**; build command `npm run build`, output `dist`.
4. Add `VITE_API_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` for Production, Preview, and Development.
5. Deploy. The included `frontend/vercel.json` handles React Router deep links.

For Netlify, create a `_redirects` file containing:

```text
/* /index.html 200
```

After the frontend is live, update Supabase Auth's Site URL and redirect URLs and the backend `CORS_ORIGINS` to the exact production origin.

---

## 5. Production verification checklist

### Security

- [ ] `ALLOW_DEMO_AUTH=false`.
- [ ] Service-role and Gemini keys exist only in backend secrets.
- [ ] `.env` files are ignored and not present in the built frontend.
- [ ] `CORS_ORIGINS` lists only trusted frontend origins.
- [ ] Supabase RLS is enabled on every user-owned table.
- [ ] The `resumes` bucket is private and uses owner-only policies.
- [ ] HTTPS is enforced on both frontend and backend.
- [ ] Rate limits are appropriate; consider a shared limiter or gateway for multiple backend instances.

### Functional

- [ ] `/api/health` returns `status: "ok"` and `database: "ok"`.
- [ ] Supabase sign-up, email confirmation, sign-in, refresh, and sign-out work.
- [ ] The profile trigger creates a profile and preferences row for a new user.
- [ ] A second user cannot read or modify the first user's saved jobs, applications, matches, resume, notifications, or assistant conversations.
- [ ] A PDF/DOCX upload succeeds and the object appears in the private `resumes` bucket.
- [ ] Deleting a resume removes both the database record and the stored object.
- [ ] Demo/unverified labels are visible on seeded opportunities.
- [ ] Gemini responses work, or the UI clearly reports rules-engine fallback.
- [ ] The frontend has loading, empty, and error states in a fresh browser profile.

### Data and operations

- [ ] Apply the migration before enabling production traffic.
- [ ] Confirm database backups and point-in-time recovery settings.
- [ ] Monitor backend error logs by `request_id`.
- [ ] Confirm Supabase Storage quotas and file-size limits.
- [ ] Decide whether demo seed data should remain enabled and labelled, or be replaced by an ingestion process.

---

## 6. Rollback

1. Roll back the frontend deployment to the previous static build.
2. Roll back the backend host to the previous release.
3. Do not reverse the SQL migration blindly; it is additive but includes triggers and policies. Restore from a Supabase backup or write a reviewed down-migration if the schema must be reverted.
4. Rotate exposed Supabase service-role, JWT, Gemini, or GitHub credentials immediately if a secret is leaked.

---

## 7. Credentials worksheet

| Value | Source | Destination |
| --- | --- | --- |
| Project URL | Supabase project settings | Backend `SUPABASE_URL`; frontend `VITE_SUPABASE_URL` |
| Anon/publishable key | Supabase API settings | Backend `SUPABASE_ANON_KEY`; frontend `VITE_SUPABASE_ANON_KEY` |
| Service-role key | Supabase API settings | Backend `SUPABASE_SERVICE_ROLE_KEY` only |
| JWT secret or JWKS | Supabase Auth settings | Backend `SUPABASE_JWT_SECRET` or leave empty with `SUPABASE_URL` |
| Pooled PostgreSQL URL | Supabase database settings | Backend `DATABASE_URL` |
| Gemini API key | Google AI Studio | Backend `GEMINI_API_KEY` only |
| GitHub token | GitHub account or organization | Local/deployment tooling only, not application runtime |
