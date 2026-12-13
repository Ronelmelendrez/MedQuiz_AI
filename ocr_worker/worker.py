import base64
from concurrent.futures import ThreadPoolExecutor
import hmac
import ipaddress
import io
import json
import logging
import math
import os
import shutil
from functools import partial
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any

import pypdfium2 as pdfium
import pytesseract


LOGGER = logging.getLogger("medquiz.ocr")
MAX_PDF_BYTES = 50 * 1024 * 1024
MAX_REQUESTED_PAGES = 1000
MAX_RENDER_PIXELS = 25_000_000
OCR_DPI = 200
OCR_TIMEOUT_SECONDS = 90
OCR_CONCURRENCY = 4
MAX_VISUAL_PAGES_PER_REQUEST = 3
MAX_VISUAL_IMAGE_BYTES = 5 * 1024 * 1024
VISUAL_RENDER_DPI = 120
VISUAL_RENDER_PIXELS = 4_000_000


class InvalidPdfError(ValueError):
    pass


def resolve_tesseract_command() -> str:
    configured = os.environ.get("TESSERACT_CMD", "").strip()
    if configured:
        command = shutil.which(configured)
        if command:
            return command
        if Path(configured).is_file():
            return str(Path(configured).resolve())
        raise RuntimeError(
            "TESSERACT_CMD does not point to an executable Tesseract binary."
        )

    command = shutil.which("tesseract")
    if command:
        return command

    candidates = []
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        candidates.append(
            Path(local_app_data) / "Programs" / "Tesseract-OCR" / "tesseract.exe"
        )

    program_files = os.environ.get("ProgramFiles")
    if program_files:
        candidates.append(Path(program_files) / "Tesseract-OCR" / "tesseract.exe")

    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)

    raise RuntimeError(
        "Tesseract was not found. Install it or set TESSERACT_CMD to its executable."
    )


def configure_tesseract() -> str:
    command = resolve_tesseract_command()
    pytesseract.pytesseract.tesseract_cmd = command
    version = str(pytesseract.get_tesseract_version())
    if "eng" not in pytesseract.get_languages(config=""):
        raise RuntimeError("Tesseract's English language data (eng) is not installed.")
    return version


def parse_requested_pages(value: str) -> list[int]:
    try:
        pages = json.loads(value)
    except json.JSONDecodeError as error:
        raise ValueError("X-OCR-Pages must be a JSON array.") from error

    if (
        not isinstance(pages, list)
        or not pages
        or len(pages) > MAX_REQUESTED_PAGES
        or any(type(page) is not int or page < 1 for page in pages)
    ):
        raise ValueError(
            f"X-OCR-Pages must contain 1 to {MAX_REQUESTED_PAGES} positive page numbers."
        )
    if len(set(pages)) != len(pages):
        raise ValueError("X-OCR-Pages cannot contain duplicate page numbers.")
    return pages


def parse_visual_pages(value: str) -> list[int]:
    pages = parse_requested_pages(value)
    if len(pages) > MAX_VISUAL_PAGES_PER_REQUEST:
        raise ValueError(
            f"At most {MAX_VISUAL_PAGES_PER_REQUEST} visual pages may be rendered per request."
        )
    return pages


def is_loopback_host(host: str) -> bool:
    if host.lower() == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def validate_bind_host(host: str, token: str | None) -> None:
    if not is_loopback_host(host) and not token:
        raise RuntimeError(
            "OCR_WORKER_TOKEN is required when OCR_WORKER_HOST is not loopback."
        )


def is_authorized(authorization: str | None, token: str | None) -> bool:
    if not token:
        return True
    if authorization is None:
        return False
    scheme, separator, supplied_token = authorization.partition(" ")
    return (
        bool(separator)
        and scheme.lower() == "bearer"
        and hmac.compare_digest(supplied_token, token)
    )


def _render_scale(
    page: Any,
    dpi: int = OCR_DPI,
    max_pixels: int = MAX_RENDER_PIXELS,
) -> float:
    width, height = page.get_size()
    if width <= 0 or height <= 0:
        raise ValueError("The PDF page has invalid dimensions.")
    return min(
        dpi / 72,
        math.sqrt(max_pixels / (width * height)),
    )


def is_visual_page(page: Any) -> bool:
    image_count = 0
    shading_count = 0
    path_count = 0
    for page_object in page.get_objects():
        object_type = page_object.type
        if object_type == pdfium.raw.FPDF_PAGEOBJ_IMAGE:
            image_count += 1
        elif object_type == pdfium.raw.FPDF_PAGEOBJ_SHADING:
            shading_count += 1
        elif object_type == pdfium.raw.FPDF_PAGEOBJ_PATH:
            path_count += 1
    return image_count > 0 or shading_count > 0 or path_count >= 4


def _extract_ocr_text(data: dict[str, list[Any]]) -> tuple[str, float]:
    lines: dict[tuple[int, int, int], list[str]] = {}
    confidences: list[float] = []

    for index, value in enumerate(data["text"]):
        word = str(value).strip()
        if not word:
            continue

        key = (
            int(data["block_num"][index]),
            int(data["par_num"][index]),
            int(data["line_num"][index]),
        )
        lines.setdefault(key, []).append(word)

        try:
            confidence = float(data["conf"][index])
        except (TypeError, ValueError):
            continue
        if math.isfinite(confidence) and confidence >= 0:
            confidences.append(min(confidence, 100.0))

    text = "\n".join(" ".join(words) for words in lines.values())
    confidence = (
        sum(confidences) / len(confidences) / 100 if confidences else 0.0
    )
    return text, confidence


def _recognize_rendered_page(
    rendered_page: tuple[int, Any],
) -> dict[str, Any]:
    page_number, image = rendered_page
    data = pytesseract.image_to_data(
        image,
        lang="eng",
        config="--oem 1 --psm 6",
        output_type=pytesseract.Output.DICT,
        timeout=OCR_TIMEOUT_SECONDS,
    )
    text, confidence = _extract_ocr_text(data)
    return {
        "page": page_number,
        "text": text,
        "confidence": confidence,
    }


def process_pdf_pages(
    pdf_bytes: bytes,
    page_numbers: list[int],
) -> dict[str, list[dict[str, Any]] | list[int]]:
    if not pdf_bytes or len(pdf_bytes) > MAX_PDF_BYTES:
        raise ValueError("The PDF must be between 1 byte and 50 MB.")
    if (
        len(page_numbers) > MAX_REQUESTED_PAGES
        or any(type(page) is not int or page < 1 for page in page_numbers)
        or len(set(page_numbers)) != len(page_numbers)
    ):
        raise ValueError("Requested OCR page numbers are invalid.")

    try:
        document = pdfium.PdfDocument(pdf_bytes)
    except Exception as error:
        raise InvalidPdfError("The uploaded file could not be opened as a PDF.") from error

    results: list[dict[str, Any]] = []
    with document:
        page_count = len(document)
        if any(page_number > page_count for page_number in page_numbers):
            raise ValueError("A requested OCR page is outside the PDF page range.")

        visual_pages = [
            page_number
            for page_number in range(1, page_count + 1)
            if is_visual_page(document[page_number - 1])
        ]
        with ThreadPoolExecutor(max_workers=OCR_CONCURRENCY) as executor:
            for offset in range(0, len(page_numbers), OCR_CONCURRENCY):
                page_batch = page_numbers[offset : offset + OCR_CONCURRENCY]
                rendered_pages = [
                    (
                        page_number,
                        document[page_number - 1]
                        .render(
                            scale=_render_scale(document[page_number - 1]),
                            grayscale=True,
                        )
                        .to_pil(),
                    )
                    for page_number in page_batch
                ]
                results.extend(executor.map(_recognize_rendered_page, rendered_pages))
    return {"pages": results, "visual_pages": visual_pages}


def ocr_pdf_pages(pdf_bytes: bytes, page_numbers: list[int]) -> list[dict[str, Any]]:
    return process_pdf_pages(pdf_bytes, page_numbers)["pages"]


def render_pdf_pages(
    pdf_bytes: bytes,
    page_numbers: list[int],
) -> list[dict[str, Any]]:
    if not pdf_bytes or len(pdf_bytes) > MAX_PDF_BYTES:
        raise ValueError("The PDF must be between 1 byte and 50 MB.")
    if (
        not page_numbers
        or len(page_numbers) > MAX_VISUAL_PAGES_PER_REQUEST
        or any(type(page) is not int or page < 1 for page in page_numbers)
        or len(set(page_numbers)) != len(page_numbers)
    ):
        raise ValueError("Requested visual page numbers are invalid.")

    try:
        document = pdfium.PdfDocument(pdf_bytes)
    except Exception as error:
        raise InvalidPdfError("The uploaded file could not be opened as a PDF.") from error

    rendered: list[dict[str, Any]] = []
    with document:
        page_count = len(document)
        if any(page_number > page_count for page_number in page_numbers):
            raise ValueError("A requested visual page is outside the PDF page range.")

        for page_number in page_numbers:
            page = document[page_number - 1]
            image = page.render(
                scale=_render_scale(
                    page,
                    dpi=VISUAL_RENDER_DPI,
                    max_pixels=VISUAL_RENDER_PIXELS,
                )
            ).to_pil()
            buffer = io.BytesIO()
            image.save(buffer, format="JPEG", quality=78, optimize=True)
            image_bytes = buffer.getvalue()
            if len(image_bytes) > MAX_VISUAL_IMAGE_BYTES:
                ratio = math.sqrt(MAX_VISUAL_IMAGE_BYTES / len(image_bytes))
                resized = image.resize(
                    (
                        max(1, int(image.width * ratio * 0.9)),
                        max(1, int(image.height * ratio * 0.9)),
                    )
                )
                buffer = io.BytesIO()
                resized.save(buffer, format="JPEG", quality=65, optimize=True)
                image_bytes = buffer.getvalue()
            if len(image_bytes) > MAX_VISUAL_IMAGE_BYTES:
                raise ValueError("A rendered PDF page exceeds the image size limit.")
            rendered.append(
                {
                    "page": page_number,
                    "image": base64.b64encode(image_bytes).decode("ascii"),
                }
            )
    return rendered


class OcrRequestHandler(BaseHTTPRequestHandler):
    def __init__(self, *args: Any, token: str | None, **kwargs: Any) -> None:
        self._token = token
        super().__init__(*args, **kwargs)

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path != "/health":
            self._send_json(404, {"error": "Not found."})
            return
        self._send_json(200, {"status": "ok", "engine": "tesseract"})

    def do_POST(self) -> None:
        if self.path not in ("/process", "/render"):
            self._send_json(404, {"error": "Not found."})
            return
        if not is_authorized(self.headers.get("Authorization"), self._token):
            self._send_json(401, {"error": "Unauthorized."})
            return

        try:
            content_length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            self._send_json(411, {"error": "A valid Content-Length is required."})
            return
        if content_length <= 0:
            self._send_json(400, {"error": "The PDF request body is empty."})
            return
        if content_length > MAX_PDF_BYTES:
            self._send_json(413, {"error": "PDF files must be 50 MB or smaller."})
            return
        if self.headers.get("Content-Type", "").split(";", 1)[0].strip().lower() != "application/pdf":
            self._send_json(415, {"error": "Content-Type must be application/pdf."})
            return

        pdf_bytes = self.rfile.read(content_length)
        if len(pdf_bytes) != content_length:
            self._send_json(400, {"error": "The PDF request body was incomplete."})
            return

        if self.path == "/process":
            try:
                page_numbers = json.loads(self.headers.get("X-OCR-Pages", ""))
                if (
                    not isinstance(page_numbers, list)
                    or len(page_numbers) > MAX_REQUESTED_PAGES
                    or any(type(page) is not int or page < 1 for page in page_numbers)
                    or len(set(page_numbers)) != len(page_numbers)
                ):
                    raise ValueError("X-OCR-Pages must be a valid array of page numbers.")
            except (json.JSONDecodeError, ValueError) as error:
                self._send_json(400, {"error": str(error)})
                return

            try:
                result = process_pdf_pages(pdf_bytes, page_numbers)
            except InvalidPdfError as error:
                self._send_json(422, {"error": str(error)})
                return
            except ValueError as error:
                self._send_json(400, {"error": str(error)})
                return
            except Exception:
                LOGGER.exception("PDF processing failed.")
                self._send_json(500, {"error": "PDF processing failed."})
                return

            self._send_json(200, result)
            return

        try:
            page_numbers = parse_visual_pages(
                self.headers.get("X-Visual-Pages", "")
            )
        except ValueError as error:
            self._send_json(400, {"error": str(error)})
            return

        try:
            pages = render_pdf_pages(pdf_bytes, page_numbers)
        except InvalidPdfError as error:
            self._send_json(422, {"error": str(error)})
            return
        except ValueError as error:
            self._send_json(400, {"error": str(error)})
            return
        except Exception:
            LOGGER.exception("Visual page rendering failed.")
            self._send_json(500, {"error": "Visual page rendering failed."})
            return

        self._send_json(200, {"pages": pages})

    def log_message(self, format_string: str, *args: Any) -> None:
        LOGGER.info("%s - %s", self.address_string(), format_string % args)


def make_server(host: str, port: int, token: str | None) -> HTTPServer:
    validate_bind_host(host, token)
    handler = partial(OcrRequestHandler, token=token)
    return HTTPServer((host, port), handler)


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )

    # Render provides a PORT environment variable; bind to 0.0.0.0 externally
    # Fall back to OCR_WORKER_PORT for local development
    port = int(os.environ.get("PORT", os.environ.get("OCR_WORKER_PORT", "10000")))

    # If Render's PORT is set, bind to 0.0.0.0; otherwise use OCR_WORKER_HOST (default: 127.0.0.1)
    if os.environ.get("PORT"):
        host = "0.0.0.0"  # Accept external connections on Render
    else:
        host = os.environ.get("OCR_WORKER_HOST", "127.0.0.1").strip()

    token = os.environ.get("OCR_WORKER_TOKEN", "").strip() or None

    version = configure_tesseract()
    server = make_server(host, port, token)
    LOGGER.info("Listening on %s:%s with Tesseract %s.", host, port, version)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        LOGGER.info("Stopping OCR worker.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
