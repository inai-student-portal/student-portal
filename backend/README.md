# INAI Student Portal — FastAPI backend

Working source: repository branch `develop`.

Stack: FastAPI, SQLAlchemy, Pydantic, Alembic and PostgreSQL 17 for staging/production. SQLite is supported for local development and isolated tests only.

## Local development without Docker

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
cp .env.example .env
python3 -c 'import secrets; print(secrets.token_urlsafe(48))'
```

Fill the generated random secret into `.env` as `SECRET_KEY=...`; do not use placeholder credentials and do not commit `.env`.

```bash
python setup.py
python -m uvicorn src.main:app --reload --host 127.0.0.1 --port 8000
```

Open `http://localhost:8000/docs`. Start the frontend separately. The development SQLite compatibility path must not be used as a production database migration strategy.

## Tests

```bash
python -m pytest -q tests
```

CI also checks PostgreSQL 17 with `alembic upgrade head`, `alembic check`, integration tests and isolated backup/restore. Migration and production deployment instructions are in [../docs/database.md](../docs/database.md) and [../docs/production-deployment.md](../docs/production-deployment.md).

## Authentication and data access

- Users are created by authorized staff; public self-registration is intentionally unavailable.
- Browser login sets an HttpOnly cookie. JWT sessions are revocable.
- Password change/administrator-assisted recovery revoke sessions. Administrator-issued credentials require rotation at first login.
- Role/permission checks are implemented on protected API endpoints, not just in the UI.
- Staff MFA can be enrolled; a helpdesk password reset does not disable it.
- Student academic records are university-managed; students can only change their permitted personal profile fields.
- Resumes, documents and membership applications require explicit authorization and moderation.

**Do not seed demo passwords on real servers.** Production initialization and university identity policy require operator approval. See [account recovery](../docs/account-recovery.md), [security/MFA](../docs/security-mfa.md), [roles and audit](../docs/roles-and-audit.md).

For container-based local development see the [root README](../README.md).
