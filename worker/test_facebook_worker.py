import hashlib
import os
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

from facebook_worker import download_media_stream, extract_facts, parse_post_reference, valid_media




class StreamingDownloadTests(unittest.TestCase):
    payload = b"\\x89PNG\\r\\n\\x1a\\n" + b"postloom-test-image" * 8

    @classmethod
    def setUpClass(cls):
        class Handler(BaseHTTPRequestHandler):
            calls = 0
            def do_GET(self):
                if self.path == "/retry":
                    Handler.calls += 1
                    if Handler.calls == 1:
                        self.send_response(503)
                        self.end_headers()
                        return
                self.send_response(200)
                self.send_header("Content-Type", "image/png")
                self.send_header("Content-Length", str(len(StreamingDownloadTests.payload)))
                self.end_headers()
                self.wfile.write(StreamingDownloadTests.payload)
            def log_message(self, *_args):
                pass
        cls.handler = Handler
        cls.server = HTTPServer(("127.0.0.1", 0), Handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base_url = "http://127.0.0.1:" + str(cls.server.server_port)

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def test_streams_file_and_calculates_sha256(self):
        path, mime, size, digest = download_media_stream(self.base_url + "/ok", [], "Postloom test")
        try:
            with open(path, "rb") as source:
                content = source.read()
            self.assertEqual(content, self.payload)
            self.assertEqual(mime, "image/png")
            self.assertEqual(size, len(self.payload))
            self.assertEqual(digest, hashlib.sha256(self.payload).hexdigest())
        finally:
            os.unlink(path)

    def test_retries_transient_server_failure(self):
        self.handler.calls = 0
        path, mime, size, digest = download_media_stream(self.base_url + "/retry", [], "Postloom test")
        try:
            self.assertEqual(self.handler.calls, 2)
            self.assertEqual(mime, "image/png")
            self.assertEqual(size, len(self.payload))
            self.assertEqual(digest, hashlib.sha256(self.payload).hexdigest())
        finally:
            os.unlink(path)


class FacebookUrlReferenceTests(unittest.TestCase):
    def test_pfbid_share_post(self):
        self.assertEqual(parse_post_reference("https://www.facebook.com/share/p/pfbid0123456789/"), ("pfbid", "pfbid0123456789"))

    def test_numeric_post_path(self):
        self.assertEqual(parse_post_reference("https://www.facebook.com/somepage/posts/123456789"), ("post", "123456789"))

    def test_photo_query_parameter(self):
        self.assertEqual(parse_post_reference("https://www.facebook.com/photo/?fbid=987654321"), ("media", "987654321"))

    def test_reel_media_path(self):
        self.assertEqual(parse_post_reference("https://www.facebook.com/reel/1104956379211700/"), ("media", "1104956379211700"))

    def test_watch_query_parameter(self):
        self.assertEqual(parse_post_reference("https://www.facebook.com/watch/?v=123456789"), ("media", "123456789"))

    def test_unresolved_short_link_uses_browser_fallback(self):
        self.assertEqual(parse_post_reference("https://fb.watch/abc123/"), (None, None))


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
