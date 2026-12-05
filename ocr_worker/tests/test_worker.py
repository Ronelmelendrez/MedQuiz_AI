import unittest
import base64
from unittest.mock import patch

from PIL import Image

from ocr_worker import worker


class FakeBitmap:
    def __init__(self, image=None):
        self.image = image

    def to_pil(self):
        return self.image or object()


class FakeObject:
    def __init__(self, object_type):
        self.type = object_type


class FakePage:
    def __init__(self, objects=None, bitmap=None):
        self.render_arguments = None
        self.objects = objects or []
        self.bitmap = bitmap

    def get_size(self):
        return 612.0, 792.0

    def get_objects(self):
        return self.objects

    def render(self, **kwargs):
        self.render_arguments = kwargs
        return FakeBitmap(self.bitmap)


class FakeDocument:
    def __init__(self, pages):
        self.pages = pages

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return None

    def __len__(self):
        return len(self.pages)

    def __getitem__(self, index):
        return self.pages[index]


class WorkerTests(unittest.TestCase):
    def test_parse_requested_pages_requires_unique_positive_integers(self):
        self.assertEqual(worker.parse_requested_pages("[1, 3]"), [1, 3])
        for value in ("[]", "[0]", "[1, 1]", '[true]', '{"page":1}'):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    worker.parse_requested_pages(value)

    def test_visual_candidate_detection_ignores_text_and_selects_graphics(self):
        text = FakeObject(worker.pdfium.raw.FPDF_PAGEOBJ_TEXT)
        path = FakeObject(worker.pdfium.raw.FPDF_PAGEOBJ_PATH)
        image = FakeObject(worker.pdfium.raw.FPDF_PAGEOBJ_IMAGE)

        self.assertFalse(worker.is_visual_page(FakePage([text, path, path])))
        self.assertTrue(worker.is_visual_page(FakePage([image])))
        self.assertTrue(worker.is_visual_page(FakePage([path, path, path, path])))

    def test_non_loopback_bind_requires_a_token(self):
        worker.validate_bind_host("127.0.0.1", None)
        worker.validate_bind_host("localhost", None)
        with self.assertRaisesRegex(RuntimeError, "OCR_WORKER_TOKEN"):
            worker.validate_bind_host("0.0.0.0", None)
        worker.validate_bind_host("0.0.0.0", "local-test-token")

    def test_bearer_token_is_required_when_configured(self):
        self.assertTrue(worker.is_authorized(None, None))
        self.assertFalse(worker.is_authorized(None, "secret"))
        self.assertFalse(worker.is_authorized("Basic secret", "secret"))
        self.assertFalse(worker.is_authorized("Bearer wrong", "secret"))
        self.assertTrue(worker.is_authorized("Bearer secret", "secret"))

    def test_ocr_renders_only_requested_pages_and_normalizes_confidence(self):
        pages = [FakePage(), FakePage(), FakePage()]
        document = FakeDocument(pages)
        tsv = {
            "text": ["Cardiac", "Cycle", "", "Systole"],
            "conf": ["90", "80", "-1", "70"],
            "block_num": ["1", "1", "1", "1"],
            "par_num": ["1", "1", "1", "1"],
            "line_num": ["1", "1", "1", "2"],
        }

        with (
            patch.object(worker.pdfium, "PdfDocument", return_value=document),
            patch.object(
                worker.pytesseract,
                "image_to_data",
                return_value=tsv,
            ) as recognize,
        ):
            result = worker.ocr_pdf_pages(b"%PDF-test", [2])

        self.assertEqual(
            result,
            [{"page": 2, "text": "Cardiac Cycle\nSystole", "confidence": 0.8}],
        )
        self.assertIsNone(pages[0].render_arguments)
        self.assertIsNotNone(pages[1].render_arguments)
        self.assertIsNone(pages[2].render_arguments)
        self.assertEqual(recognize.call_count, 1)

    def test_pdf_processing_returns_visual_page_numbers_without_ocr_pages(self):
        pages = [
            FakePage(),
            FakePage([FakeObject(worker.pdfium.raw.FPDF_PAGEOBJ_IMAGE)]),
        ]
        document = FakeDocument(pages)
        with patch.object(worker.pdfium, "PdfDocument", return_value=document):
            result = worker.process_pdf_pages(b"%PDF-test", [])

        self.assertEqual(result, {"pages": [], "visual_pages": [2]})
        self.assertTrue(all(page.render_arguments is None for page in pages))

    def test_visual_render_returns_a_bounded_jpeg_for_requested_pages(self):
        page = FakePage(bitmap=Image.new("RGB", (40, 40), "white"))
        document = FakeDocument([page])
        with patch.object(worker.pdfium, "PdfDocument", return_value=document):
            rendered = worker.render_pdf_pages(b"%PDF-test", [1])

        image_bytes = base64.b64decode(rendered[0]["image"])
        self.assertEqual(rendered[0]["page"], 1)
        self.assertTrue(image_bytes.startswith(b"\xff\xd8"))
        self.assertLessEqual(len(image_bytes), worker.MAX_VISUAL_IMAGE_BYTES)
        self.assertLessEqual(
            page.render_arguments["scale"],
            worker.VISUAL_RENDER_DPI / 72,
        )

    def test_ocr_rejects_pages_outside_document(self):
        document = FakeDocument([FakePage()])
        with (
            patch.object(worker.pdfium, "PdfDocument", return_value=document),
            patch.object(worker.pytesseract, "image_to_data") as recognize,
        ):
            with self.assertRaisesRegex(ValueError, "outside the PDF page range"):
                worker.ocr_pdf_pages(b"%PDF-test", [2])
        recognize.assert_not_called()


if __name__ == "__main__":
    unittest.main()
