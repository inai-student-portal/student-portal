"""SP-006 regression: public settings must never expose arbitrary database keys."""
import unittest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from src.config.database import Base
from src.models.setting import Setting
from src.routers.settings import PUBLIC_SETTING_KEYS, get_public_settings


class PublicSettingsTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine, tables=[Setting.__table__])
        self.session = sessionmaker(bind=self.engine)()

    def tearDown(self):
        self.session.close()
        self.engine.dispose()

    def test_known_public_setting_is_returned(self):
        self.assertIn("contact_email", PUBLIC_SETTING_KEYS)
        self.session.add(Setting(
            key="contact_email",
            value="public@example.org",
            category="contacts",
        ))
        self.session.commit()
        result = get_public_settings(db=self.session)
        self.assertEqual(result["contacts"]["contact_email"], "public@example.org")

    def test_unknown_and_sensitive_settings_are_not_returned(self):
        self.session.add_all([
            Setting(key="contact_email", value="public@example.org", category="contacts"),
            Setting(key="smtp_password", value="do-not-expose", category="system"),
            Setting(key="jwt_secret", value="private", category="security"),
            Setting(key="future_sensitive_flag", value="private", category="general"),
        ])
        self.session.commit()
        result = get_public_settings(db=self.session)
        self.assertEqual(result, {"contacts": {"contact_email": "public@example.org"}})

    def test_public_response_preserves_approved_social_category(self):
        self.session.add(Setting(
            key="instagram_url",
            value="https://www.instagram.com/example",
            category="social",
        ))
        self.session.commit()
        self.assertEqual(
            get_public_settings(db=self.session),
            {"social": {"instagram_url": "https://www.instagram.com/example"}},
        )

    def test_new_setting_is_private_by_default(self):
        self.assertNotIn("new_arbitrary_key", PUBLIC_SETTING_KEYS)
        self.session.add(Setting(key="new_arbitrary_key", value="private", category="general"))
        self.session.commit()
        self.assertEqual(get_public_settings(db=self.session), {})


if __name__ == "__main__":
    unittest.main()
