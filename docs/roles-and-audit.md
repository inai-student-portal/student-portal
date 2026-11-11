# SP-013 — Roles, audit, dashboard (first implementation)

## Server-side permissions

| Role | Permissions |
| --- | --- |
| student | Own student profile, application and resume |
| teacher (legacy) | Own profile only; no staff access |
| news_editor | News CRUD and scoped image uploads (uploads remain admin-only pending per-type enforcement) |
| events_editor | Events CRUD and scoped image uploads (uploads remain admin-only pending per-type enforcement) |
| resume_moderator | Review private student resumes |
| admin | Existing operational content, users (excluding privileged grants), applications, reports and audit |
| superadmin | Everything admin can do, plus ability to grant privileged roles |

Role changes are validated with an explicit allowlist. A regular admin cannot grant or edit privileged staff accounts or deactivate them, even by updating their other fields. Changing a role or deactivating an account invalidates old JWTs. A user cannot change their own role or deactivate themselves.

The project does not automatically upgrade any existing `admin` user into `superadmin`; that would be an unreviewed privilege escalation. The initial superadmin must be provisioned by the institution's authorized database operator under a separately approved change. The owner must record who was authorized; do not embed a bootstrap password or privileged default account in source code.

## Database-backed audit trail

`audit_logs` is the next Alembic revision. Each row records the actor's numeric user ID/name, action, entity type, entity ID and event time. It deliberately excludes passwords, tokens, private student contacts and resume content. For covered actions, an audit row is added **inside the same transaction** as the database modification; failed authorization/validation creates no audit row.

Coverage currently includes user and club management, news and events CRUD, club-application and resume-moderation decisions. Existing non-audited management modules must be instrumented and tested before claiming complete audit coverage; the issue remains open. Logs are append-only through the HTTP API, but retention/deletion policy and database-level tamper protections still require institution sign-off.

## Dashboard accuracy

`/api/admin/dashboard/stats` returns actual SQL row counts and cumulative tracked views. Seven-day changes in pages/news/events/users are **new active records within seven days**, not inferred net growth or view deltas. No view time series exists, so the UI says "Всего" rather than inventing a percentage change. The messaging feature is out of scope: message count is zero and message previews are empty.

`/api/admin/dashboard/activity` now lists real audit rows ordered by timestamp and ID. Staff outside the privileged admin roles cannot read this log. Future releases should provide a full paginated audit-log viewer and filtering.

## Unfinished acceptance items

- Per-page editor/moderator admin interface navigation; existing admin dashboard remains full-admin-only.
- Assign the first superadmin via approved, documented operator procedure.
- Complete auditing of pages, documents, teachers, settings, partners and file mutations.
- Add tamper evidence, monitoring, log retention/personal-data policy and staging UAT.
- Confirm role names and permissions with the INAI stakeholder; TZ v1.0 remains a draft.
