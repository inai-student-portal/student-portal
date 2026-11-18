"""Regression checks for explicit-null partial updates in the CMS and user API."""
import unittest
from pydantic import ValidationError

from src.schemas.admin import UserUpdateAdmin
from src.schemas.news import NewsUpdate
from src.schemas.event import EventUpdate
from src.schemas.program import ProgramUpdate
from src.schemas.teacher import TeacherUpdate
from src.schemas.page import PageUpdate
from src.schemas.document import DocumentUpdate
from src.schemas.partner import PartnerUpdate


class MandatoryUpdateFieldsTests(unittest.TestCase):
    MODELS = {
        UserUpdateAdmin: ("email", "full_name", "role", "is_active"),
        NewsUpdate: ("title", "content", "status", "is_pinned"),
        EventUpdate: ("title", "content", "status", "is_featured"),
        ProgramUpdate: ("title", "description", "category", "order", "is_active", "is_published"),
        TeacherUpdate: ("full_name", "category", "order", "is_active"),
        PageUpdate: ("title", "template_type", "show_in_menu", "menu_location", "menu_order", "is_published"),
        DocumentUpdate: ("title", "file_path", "file_name", "category", "order", "is_active", "is_published"),
        PartnerUpdate: ("title", "order", "is_active"),
    }

    def test_explicit_null_is_rejected_without_touching_the_database(self):
        for model, fields in self.MODELS.items():
            for field in fields:
                with self.subTest(model=model.__name__, field=field):
                    with self.assertRaises(ValidationError):
                        model.model_validate({field: None})

    def test_omitted_fields_remain_optional(self):
        for model in self.MODELS:
            with self.subTest(model=model.__name__):
                self.assertEqual(model.model_validate({}).model_dump(exclude_unset=True), {})

    def test_intentional_nullable_fields_remain_clearable(self):
        self.assertIsNone(NewsUpdate(excerpt=None).excerpt)
        self.assertIsNone(EventUpdate(location=None).location)
        self.assertIsNone(UserUpdateAdmin(short_name=None).short_name)
        self.assertIsNone(PageUpdate(content=None).content)


if __name__ == "__main__":
    unittest.main()
