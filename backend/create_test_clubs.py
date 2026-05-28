"""
Script to create test clubs in the database
"""
from sqlalchemy.orm import Session
from src.config.database import SessionLocal, engine, Base
from src.models.club import Club

# Create tables
Base.metadata.create_all(bind=engine)

def create_test_clubs():
    db = SessionLocal()
    try:
        # Check if clubs already exist
        existing_clubs = db.query(Club).count()
        if existing_clubs > 0:
            print(f"Clubs already exist! Total: {existing_clubs}")
            clubs = db.query(Club).all()
            for club in clubs:
                print(f"  - {club.name} ({club.category})")
            return

        # Create test clubs based on frontend data
        clubs_data = [
            {
                "name": "Enactus",
                "description": "Социальное предпринимательство и бизнес-проекты",
                "category": "social"
            },
            {
                "name": "Студенческий сенат",
                "description": "Студенческое самоуправление",
                "category": "governance"
            },
            {
                "name": "DAAD",
                "description": "Программа академических обменов с Германией",
                "category": "academic"
            },
            {
                "name": "Клуб программирования",
                "description": "Изучение и практика программирования",
                "category": "academic"
            },
            {
                "name": "Спортивный клуб",
                "description": "Спортивные мероприятия и соревнования",
                "category": "sports"
            },
            {
                "name": "Дебатный клуб",
                "description": "Развитие навыков публичных выступлений",
                "category": "academic"
            },
            {
                "name": "Волонтерский центр",
                "description": "Благотворительность и волонтерство",
                "category": "social"
            },
            {
                "name": "Клуб робототехники",
                "description": "Разработка и программирование роботов",
                "category": "academic"
            }
        ]

        for club_data in clubs_data:
            club = Club(**club_data)
            db.add(club)

        db.commit()

        print("✅ Test clubs created successfully!")
        print(f"Total clubs: {len(clubs_data)}")
        for club_data in clubs_data:
            print(f"  - {club_data['name']} ({club_data['category']})")

    except Exception as e:
        print(f"❌ Error creating test clubs: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    create_test_clubs()
