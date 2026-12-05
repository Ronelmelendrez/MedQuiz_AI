# Local PDF OCR worker

The worker inspects PDF page objects with PDFium, renders selected pages, and
recognizes sparse-text pages with the locally installed Tesseract engine. It
has no database credentials and does not persist data; the Next.js application
remains responsible for authorization, job leases, page metadata, and chunk
persistence.

## Setup on Windows

Use Python 3.13 and install Tesseract OCR with the English language data. Then,
from the repository root, create the environment and install the pinned Python
dependencies:

```powershell
py -3.13 -m venv ocr_worker\.venv
ocr_worker\.venv\Scripts\python.exe -m pip install -r ocr_worker\requirements.txt
```

Tesseract is detected from `PATH` or the per-user Windows installation path
`%LOCALAPPDATA%\Programs\Tesseract-OCR\tesseract.exe`. Set `TESSERACT_CMD` if
it is installed elsewhere.

Start the worker in a separate terminal:

```powershell
ocr_worker\.venv\Scripts\python.exe -m ocr_worker
```

By default it listens only on `127.0.0.1:8765`. Set `OCR_WORKER_HOST`,
`OCR_WORKER_PORT`, and `OCR_WORKER_TOKEN` in the worker's environment to
override those values. A token is mandatory when binding to a non-loopback
address.

Configure the Next.js server in `.env.local`:

```dotenv
OCR_WORKER_URL=http://127.0.0.1:8765
# Optional for loopback. Set the same value as OCR_WORKER_TOKEN when using one.
OCR_WORKER_TOKEN=
```

Remote worker URLs must use HTTPS and a bearer token. Do not expose this
development worker directly to the public internet.

## Behavior

The app posts the PDF to `/process` with an `X-OCR-Pages` JSON list. The worker
returns OCR text and normalized confidence for those pages, plus page numbers
containing image objects, shading, or at least four vector paths. The app
requests images only for those candidate pages from `/render`. The worker
supports batches of up to three pages, while the app analyzes up to three
single-page Groq requests concurrently and automatically retries rate-limited
requests. Rendered JPEG images are bounded to 5 MB each and sent by the Next.js
server to Groq Vision; the worker never contacts Groq.

The app requests OCR for PDF pages with fewer than 80 Unicode letters or
digits in selectable text. The worker renders and OCRs up to four pages in
parallel. OCR text replaces selectable text only when OCR returns non-empty
text; an empty OCR result preserves existing text. A blank page with a
completed OCR attempt is recorded with empty source text and confidence `0`.
Visual analysis is tracked independently, reviewed by the user, and does not
automatically approve any page.

Run the worker unit tests from the repository root:

```powershell
ocr_worker\.venv\Scripts\python.exe -m unittest discover -s ocr_worker\tests
```
