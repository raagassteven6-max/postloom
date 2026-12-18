import unittest

from facebook_worker import extract_facts, valid_media


class MediaValidationTests(unittest.TestCase):
    def test_accepts_jpeg_signature_and_mime(self):
        mime, extension = valid_media("image/jpeg; charset=binary", b"\xff\xd8\xff" + b"0" * 64)
        self.assertEqual(mime, "image/jpeg")
        self.assertEqual(extension, ".jpg")

    def test_accepts_png_signature(self):
        mime, extension = valid_media("image/png", b"\x89PNG\r\n\x1a\n" + b"0" * 64)
        self.assertEqual((mime, extension), ("image/png", ".png"))

    def test_rejects_html_disguised_as_image(self):
        with self.assertRaisesRegex(ValueError, "file_signature_mismatch"):
            valid_media("image/jpeg", b"<html>login required</html>")

    def test_rejects_unapproved_mime(self):
        with self.assertRaisesRegex(ValueError, "unsupported_mime"):
            valid_media("text/html", b"not media")

    def test_rejects_empty_body(self):
        with self.assertRaisesRegex(ValueError, "invalid_file_size"):
            valid_media("image/jpeg", b"")


class PropertyExtractionTests(unittest.TestCase):
    def test_extracts_property_facts(self):
        facts = extract_facts("PHP 8,500,000 | 3 bedrooms | 2 bathrooms\nFloor area: 120 sqm\nLot area: 90 sqm\nLocation: Cebu City")
        self.assertEqual(facts["price"], "8500000")
        self.assertEqual(facts["currency"], "PHP")
        self.assertEqual(facts["bedrooms"], 3.0)
        self.assertEqual(facts["bathrooms"], 2.0)
        self.assertEqual(facts["floorAreaSqm"], 120.0)
        self.assertEqual(facts["lotAreaSqm"], 90.0)
        self.assertEqual(facts["location"], "Cebu City")

    def test_missing_facts_remain_null(self):
        facts = extract_facts("Beautiful property near the coast.")
        self.assertIsNone(facts["price"])
        self.assertIsNone(facts["bedrooms"])
        self.assertIsNone(facts["location"])


if __name__ == "__main__":
    unittest.main()
