"""
Script to create an admin user for testing
"""
from sqlalchemy.orm import Session
from src.config.database import SessionLocal, engine, Base
from src.models.user import User
from src.utils.auth import get_password_hash

# Create tables
Base.metadata.create_all(bind=engine)

def create_admin_user():
    db = SessionLocal()
    try:
        # Check if admin already exists
        existing_admin = db.query(User).filter(User.email == "admin@inai.kg").first()
        if existing_admin:
            print("Admin user already exists!")
            print(f"Email: {existing_admin.email}")
            print(f"Name: {existing_admin.full_name}")
            print(f"Role: {existing_admin.role}")
            return

        # Create admin user
        admin_user = User(
            email="admin@inai.kg",
            hashed_password=get_password_hash("admin123"),
            full_name="Администратор Системы",
            short_name="Администратор",
            role="admin",
            is_active=True
        )

        db.add(admin_user)
        db.commit()
        db.refresh(admin_user)

        print("✅ Admin user created successfully!")
        print(f"Email: {admin_user.email}")
        print(f"Password: admin123")
        print(f"Name: {admin_user.full_name}")
        print(f"Role: {admin_user.role}")

    except Exception as e:
        print(f"❌ Error creating admin user: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    create_admin_user()
