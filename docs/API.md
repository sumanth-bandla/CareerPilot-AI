# CareerPilot AI API

Base URL: `http://localhost:8000/api` in local development.

Interactive OpenAPI documentation is available at:

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

## Authentication

Send the Supabase access token (or a demo token when enabled) as:

```http
Authorization: Bearer <access_token>
```

The backend verifies Supabase JWTs with the configured HS256 secret or the project's JWKS endpoint. It always scopes user-owned queries by the authenticated `user_id`. Supabase RLS provides a second layer for direct client access.

Demo login is intentionally labelled:

```http
POST /api/auth/demo-session
Content-Type: application/json

{
  "email": "demo@careerpilot.app",
  "name": "Demo Candidate"
}
```

It returns a bearer token and `"demo": true`. The endpoint is disabled with `ALLOW_DEMO_AUTH=false`.

## Response and error conventions

Successful collection endpoints return `items` plus appropriate metadata such as `total`, `unread_count`, or `demo_data_present`.

Validation errors use HTTP `422`:

```json
{
  "detail": "Request validation failed.",
  "errors": [
    { "field": "body.email", "message": "value is not a valid email address" }
  ]
}
```

Other errors use a consistent `detail` string. Unhandled server errors return a `request_id` and a generic message; internal exception details are not exposed.

## Endpoints

### Meta

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Database status, demo opportunity count, integration flags. |
| `GET` | `/config/status` | No | Runtime feature flags, required setup hints, scoring weights. |
| `GET` | `/` | No | App name, version, docs links. |

### Authentication

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/auth/demo-session` | No | Labelled local demo login. |
| `GET` | `/auth/me` | Yes | Current user, onboarding state, completion percentage. |

### Profile and preferences

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/profile` | Yes | Full profile, projects, experience, certifications, completion score. |
| `PUT` | `/profile` | Yes | Partial update. Onboarding completion is rejected if core fields are missing. |
| `GET` | `/preferences` | Yes | Match weights, notification preference, reminder days, defaults. |
| `PUT` | `/preferences` | Yes | Updates weights; values are clamped and normalised to 100%. |

### Opportunity discovery

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/opportunities` | Yes | Paginated search with filters, sorting, demo inclusion, match annotations. |
| `GET` | `/opportunities/categories` | Yes | Category, role, state, and organization facets. |
| `GET` | `/opportunities/sources` | Yes | Official source catalogue and opportunity counts. |
| `GET` | `/opportunities/recommended` | Yes | Eligibility-ranked recommendations. |
| `GET` | `/opportunities/{opportunity_id}` | Yes | Full record, source, eligibility rules, and user's match. |

Common filters include `q`, `category`, `role`, `qualification`, `graduation_year`, `experience_max`, `location`, `state`, `work_mode`, `employment_type`, `salary_min`, `deadline_before`, `skills`, `eligibility`, `min_score`, `sort`, `include_expired`, `include_demo`, `page`, and `page_size`.

### Matching

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/matching/analyze` | Yes | Recomputes matches for supplied opportunity IDs, or a bounded default set. |
| `GET` | `/matching/results` | Yes | Stored matches for the current user, with optional score/eligibility filters. |

Eligibility values are `eligible`, `possibly_eligible`, `not_eligible`, and `insufficient_information`. Relevance is a separate 0–100 score with an explainable breakdown.

### Saved jobs and applications

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/saved-jobs` | Yes | Current user's saved opportunities. |
| `POST` | `/saved-jobs/{opportunity_id}` | Yes | Idempotent save. |
| `DELETE` | `/saved-jobs/{opportunity_id}` | Yes | Remove a saved opportunity. |
| `GET` | `/applications` | Yes | Current user's tracker rows. |
| `POST` | `/applications` | Yes | Create an application. |
| `GET` | `/applications/summary` | Yes | Counts by status, active applications, interviews, offers. |
| `GET` | `/applications/{id}` | Yes | Owned application only. |
| `PUT` | `/applications/{id}` | Yes | Owned application only. |
| `DELETE` | `/applications/{id}` | Yes | Owned application only. |

### Resume intelligence

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/resume/upload` | Yes | Multipart `file`; accepts text-based PDF or DOCX up to `MAX_UPLOAD_MB`. |
| `POST` | `/resume/analyze` | Yes | Body: `{ "resume_id": "...", "opportunity_id": "..." }` (opportunity optional). |
| `GET` | `/resume/history` | Yes | Uploaded resumes and latest analysis. |
| `DELETE` | `/resume/{resume_id}` | Yes | Deletes the owned record, analyses, and stored file. |

Resume files are stored in private Supabase Storage when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured; otherwise they use the local `STORAGE_DIR` fallback. Text is sent to Gemini only when a key is configured and analysis is requested.

### Assistant

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/assistant/chat` | Yes | Body: `{ "message": "...", "conversation_id": "..." }`. |
| `GET` | `/assistant/conversations` | Yes | Current user's conversations. |
| `GET` | `/assistant/conversations/{id}/messages` | Yes | Owned conversation messages. |
| `DELETE` | `/assistant/conversations/{id}` | Yes | Delete an owned conversation. |

`provider` is `gemini` or `rules_engine`; `degraded` indicates the labelled local fallback.

### Skills and roadmap

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/skills` | Yes | Catalogue, owned skills, role requirements, gaps, latest roadmap. |
| `POST` | `/skills` | Yes | Add or update a user skill. |
| `DELETE` | `/skills/{user_skill_id}` | Yes | Remove an owned skill. |
| `GET` | `/skills/roadmap` | Yes | Existing roadmap or a freshly generated one. |
| `POST` | `/skills/roadmap` | Yes | Body: `{ "target_role": "...", "daily_minutes": 30\|60\|90 }`. |
| `PUT` | `/skills/roadmap/progress` | Yes | Body: `{ "item_id": "...", "completed": true }`. |

### Notifications and dashboard

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/notifications` | Yes | `unread_only` and `limit` supported. |
| `PUT` | `/notifications/read-all` | Yes | Marks all owned notifications read. |
| `PUT` | `/notifications/{id}/read` | Yes | Owned notification only. |
| `DELETE` | `/notifications/{id}` | Yes | Owned notification only. |
| `GET` | `/dashboard` | Yes | Profile stats, recommendations, charts, suggestions, integration flags. |

## Rate limits

The backend applies an in-memory per-client limiter. Sensitive endpoints have stricter limits:

| Endpoint | Limit |
| --- | --- |
| `/api/auth/demo-session` | 20 requests / minute |
| `/api/assistant/chat` | 30 requests / minute |
| `/api/resume/upload` | 10 requests / minute |
| Other authenticated API routes | `RATE_LIMIT_PER_MINUTE` requests / minute |

For multi-instance production deployments, replace the in-memory limiter with a shared store or an API-gateway rate limit.
