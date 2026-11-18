import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from scripts import demo_public_content as demo
from src.config.database import Base
from src.models import Club, Document, Event, News, Page, Partner, Program, Setting, Teacher, User


class DemoPublicContentTests(unittest.TestCase):
    def test_refuses_non_demo_environment(self):
        with patch.dict('os.environ', {'PORTAL_DEMO': '0'}):
            with self.assertRaises(SystemExit):
                demo.require_demo()

    def test_import_is_idempotent_and_preserves_existing_demo_accounts(self):
        engine = create_engine('sqlite://')
        Base.metadata.create_all(engine)
        try:
            with TemporaryDirectory() as folder, Session(engine) as db:
                media = Path(folder) / 'uploads'
                with patch.object(demo, 'require_demo'), patch.object(demo, 'UPLOAD_DIR', media):
                    db.add(User(email='test-student@example.org', hashed_password='fixture-only', full_name='Demo Student', role='student'))
                    db.add(Program(slug='demo-campus-projects-lab', title='Old demo', category='bachelor', description='Old fixture', is_published=True))
                    db.add(Document(title='Demo draft', file_name='demo.pdf', file_path='/uploads/documents/demo.pdf', category='forms', is_published=False))
                    db.commit()

                    self.assertEqual(demo.seed_public_content(db), 45)
                    db.commit()
                    self.assertEqual(db.query(Program).filter_by(is_active=True, category='bachelor').count(), 4)
                    self.assertEqual(db.query(Program).filter_by(is_active=True, category='master').count(), 4)
                    self.assertEqual(db.query(Page).filter_by(slug='demo-student-portal-guide').count(), 1)
                    demo_page = db.query(Page).filter_by(slug='demo-student-portal-guide').one()
                    self.assertTrue(demo_page.is_published)
                    self.assertFalse(demo_page.show_in_menu)
                    self.assertEqual(db.query(News).count(), 5)
                    self.assertEqual(db.query(Event).count(), 6)
                    self.assertEqual(db.query(Document).filter_by(is_published=True).count(), 6)
                    self.assertEqual(db.query(Club).count(), 4)
                    self.assertEqual(db.query(Teacher).count(), 7)
                    self.assertEqual(db.query(Partner).count(), 3)
                    self.assertEqual(db.query(Setting).count(), 5)
                    self.assertTrue(all(doc.file_path.startswith('https://inai.kg/') for doc in db.query(Document).filter_by(is_published=True)))
                    self.assertFalse(db.query(Document).filter_by(title='Demo draft').one().is_published)
                    self.assertFalse(db.query(Program).filter_by(slug='demo-campus-projects-lab').one().is_active)
                    self.assertEqual(db.query(User).one().email, 'test-student@example.org')
                    self.assertTrue((media / 'news' / 'inai-public-forum.webp').is_file())

                    record = db.query(Program).filter_by(slug='software-engineering').one()
                    record.title = 'Editor change'
                    record.is_published = False
                    db.commit()
                    self.assertEqual(demo.seed_public_content(db), 0)
                    db.commit()
                    self.assertEqual(db.query(Page).filter_by(slug='demo-student-portal-guide').count(), 1)
                    self.assertEqual(record.title, 'Editor change')
                    self.assertFalse(record.is_published)
        finally:
            engine.dispose()
