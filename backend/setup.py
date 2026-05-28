#!/usr/bin/env python3
"""
Setup script for Student Portal Backend
Creates necessary directories and initializes the database
"""

import os
from pathlib import Path

def create_directories():
    """Create necessary upload directories"""
    upload_dirs = [
        "uploads/news",
        "uploads/events",
        "uploads/clubs",
        "uploads/teachers",
        "uploads/programs",
        "uploads/documents",
        "uploads/partners",
        "uploads/pages"
    ]

    print("Creating upload directories...")
    for dir_path in upload_dirs:
        Path(dir_path).mkdir(parents=True, exist_ok=True)
        print(f"  ✓ {dir_path}")

    print("\n✓ All directories created successfully!")


def check_env_file():
    """Check if .env file exists"""
    if not Path(".env").exists():
        print("\n⚠ Warning: .env file not found!")
        print("  Create a .env file with the following variables:")
        print("  - SECRET_KEY=your-secret-key-here")
        print("  - DATABASE_URL=sqlite:///./student_portal.db")
        return False
    else:
        print("\n✓ .env file found")
        return True


def main():
    print("=" * 50)
    print("Student Portal Backend Setup")
    print("=" * 50)
    print()

    # Create directories
    create_directories()

    # Check .env
    check_env_file()

    print("\n" + "=" * 50)
    print("Setup complete!")
    print("=" * 50)
    print("\nNext steps:")
    print("1. Activate virtual environment: source myenv/bin/activate")
    print("2. Install dependencies: pip install -r requirements.txt")
    print("3. Run the server: uvicorn src.main:app --reload")
    print()


if __name__ == "__main__":
    main()
