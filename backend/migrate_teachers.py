"""
Migration script to populate teachers table from hardcoded frontend data
Run this once to migrate existing organigram data to database
"""

import sys
sys.path.append('.')

from src.config.database import SessionLocal
from src.models.teacher import Teacher

def migrate_teachers():
    db = SessionLocal()

    try:
        # Leadership data
        leadership = [
            {
                "full_name": "Тологонова Аида Мырзакановна",
                "role": "Ректор",
                "email": "rector@inai.kg",
                "phone": "+996 999 999 999",
                "photo": "/uploads/teachers/rector.png",
                "academic_title": "Доцент",
                "degree": "Кандидат экономических наук",
                "education": [
                    {"year": "2002", "institution": "Кыргызский государственный университет строительства, транспорта и архитектуры", "degree": "Доцент"},
                    {"year": "1998", "institution": "Институт экономики Министерства Финансов КР", "degree": "Кандидат экономических наук"},
                    {"year": "1993", "institution": "Кыргызский архитектурно-строительный институт", "degree": "Диплом"}
                ],
                "qualifications": [
                    {"year": "с 2018 по настоящее время", "place": "Европейский фонд образования, г. Турин, Италия", "topic": "Разработка и совершенствование национальной системы квалификаций Кыргызской Республики"},
                    {"year": "2019", "place": "Казахстанская академия менеджмента качества, г. Бишкек", "topic": "Менеджмент университета на основе международных правил – ISO 9001"}
                ],
                "achievements": [
                    "Почетная грамота Министерства экономики за вклад в развитие экономики Кыргызской Республики, 2019",
                    "Почетная грамота Объединения Кыргызских оценщиков за большой вклад в создание системы подготовки и переподготовки кадров в области оценочной деятельности, 2019",
                    "Отличник Департамента кадастра и регистрации прав на недвижимое имущество, 2017"
                ],
                "category": "leadership",
                "order": 1
            }
        ]

        # Teachers data
        teachers = [
            {
                "full_name": "Сарымсакова Аэлита Женишевна",
                "role": "Преподаватель",
                "email": "rector@inai.kg",
                "phone": "+996 555 11 22 33",
                "photo": "/uploads/teachers/teacher-1.png",
                "academic_title": "—",
                "degree": "—",
                "education": [
                    {"year": "2010", "institution": "Название университета", "degree": "Специальность"}
                ],
                "qualifications": [
                    {"year": "2022", "place": "Место прохождения курсов", "topic": "Тема повышения квалификации"}
                ],
                "achievements": [],
                "category": "teacher",
                "order": 1
            }
        ]

        # Project Bureau data
        project_bureau = [
            {
                "full_name": "Иванов Иван Иванович",
                "role": "Руководитель",
                "email": "projects@inai.kg",
                "phone": "+996 555 123 456",
                "photo": "/uploads/teachers/teacher-1.png",
                "academic_title": "",
                "degree": "",
                "education": [
                    {"year": "2020", "institution": "КГТУ", "degree": ""}
                ],
                "qualifications": [],
                "achievements": [],
                "category": "project_bureau",
                "order": 1
            }
        ]

        # Staff data
        staff = [
            {
                "full_name": "Иванова Мария Петровна",
                "role": "Секретарь учебной части",
                "email": "m.ivanova@inai.kg",
                "phone": "+996 312 00 00 00",
                "photo": "/uploads/teachers/teacher-1.png",
                "academic_title": "—",
                "degree": "—",
                "education": [
                    {"year": "2015", "institution": "Кыргызский национальный университет имени Жусупа Баласагына", "degree": "Менеджмент"}
                ],
                "qualifications": [],
                "achievements": [
                    "Благодарственное письмо от администрации INAI.KG за вклад в организацию учебного процесса, 2023"
                ],
                "category": "staff",
                "order": 1
            }
        ]

        # Combine all data
        all_teachers = leadership + teachers + project_bureau + staff

        # Insert into database
        for teacher_data in all_teachers:
            teacher = Teacher(**teacher_data)
            db.add(teacher)

        db.commit()
        print(f"✅ Successfully migrated {len(all_teachers)} teachers to database")

        # Print summary
        print("\nSummary:")
        print(f"  - Leadership: {len(leadership)}")
        print(f"  - Teachers: {len(teachers)}")
        print(f"  - Project Bureau: {len(project_bureau)}")
        print(f"  - Staff: {len(staff)}")

    except Exception as e:
        print(f"❌ Error during migration: {e}")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    print("Starting teachers migration...")
    migrate_teachers()
    print("Migration completed!")
