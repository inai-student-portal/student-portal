"""
Script to create a test user for authentication testing
"""
from sqlalchemy.orm import Session
from src.config.database import SessionLocal, engine, Base
from src.models.user import User
from src.utils.auth import get_password_hash

# Create tables
Base.metadata.create_all(bind=engine)

def create_test_user():
    db = SessionLocal()
    try:
        # Check if user already exists
        existing_user = db.query(User).filter(User.email == "test@inai.kg").first()
        if existing_user:
            print("Test user already exists!")
            print(f"Email: {existing_user.email}")
            print(f"Name: {existing_user.full_name}")
            return

        # Create test user
        test_user = User(
            email="test@inai.kg",
            hashed_password=get_password_hash("password123"),
            full_name="Иванов Иван Иванович",
            short_name="Иванов Иван",
            role="student",
            course="2 курс",
            group="АИН-1-24",
            direction="Программные технологии",
            is_active=True
        )

        db.add(test_user)
        db.commit()
        db.refresh(test_user)

        print("✅ Test user created successfully!")
        print(f"Email: {test_user.email}")
        print(f"Password: password123")
        print(f"Name: {test_user.full_name}")
        print(f"Role: {test_user.role}")

    except Exception as e:
        print(f"❌ Error creating test user: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    create_test_user()
