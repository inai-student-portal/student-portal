"""Explicit, interactive one-time administrator bootstrap.

Never run this automatically during application startup.

Usage:
    python create_admin_user.py --email admin@example.org --name "Site Administrator"

The password is read without echo and is never printed or written to source files.
"""
import argparse
from getpass import getpass
from pydantic import EmailStr, TypeAdapter, ValidationError

from src.config.database import SessionLocal, engine, Base
from src.models.user import User
from src.utils.auth import get_password_hash


def main() -> int:
    parser = argparse.ArgumentParser(description="Create the initial administrator")
    parser.add_argument("--email", required=True, help="Email of new administrator")
    parser.add_argument("--name", required=True, help="Full name of administrator")
    args = parser.parse_args()

    name = args.name.strip()
    if not name:
        parser.error("Provide a non-empty name")
    try:
        # Match the API's EmailStr validation, including reserved domains
        # such as .test, so a bootstrapped admin can actually log in.
        email = TypeAdapter(EmailStr).validate_python(args.email.strip().lower())
    except ValidationError:
        parser.error("Email is not accepted by the login API. Use a valid email address (e.g. admin-demo@example.com)")

    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        if db.query(User).filter(User.email == email).first() is not None:
            parser.error("This account already exists; no changes made")

        first = getpass("New administrator password: ")
        second = getpass("Confirm administrator password: ")
        if first != second:
            parser.error("Passwords do not match")
        if len(first) < 12:
            parser.error("Use an administrator password of at least 12 characters")

        admin_user = User(
            email=email,
            hashed_password=get_password_hash(first),
            full_name=name,
            role="admin",
            is_active=True,
        )
        db.add(admin_user)
        db.commit()

    print("Administrator created. Password was not displayed or stored in logs.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
