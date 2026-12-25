"""Turn an upload into plain text. The original file is never saved."""
import io
import re
import time
import unicodedata
from urllib.parse import parse_qs, urlparse

import cv2
import numpy as np
import pymupdf
import pytesseract
from PIL import Image

from . import config

if config.TESSERACT_CMD:
    pytesseract.pytesseract.tesseract_cmd = config.TESSERACT_CMD
Image.MAX_IMAGE_PIXELS = 40_000_000
MAX_PAGES = 10
MAX_SIDE = 3000  # pixels
OCR_SECONDS = 90  # for one whole PDF


class IntakeError(ValueError):
    pass


# Cyrillic letters that look the same as English ones.
LOOKALIKE = str.maketrans("асеорхуіјѕАВСЕНКМОРТХІ", "aceopxyijsABCEHKMOPTXI")


def clean(text: str) -> str:
    """Undo tricks that hide words from the rules: fancy letters, invisible characters and control codes."""
    text = unicodedata.normalize("NFKC", text.replace("\r\n", "\n"))
    text = "".join(ch for ch in text if ch in "\n\t" or unicodedata.category(ch) not in ("Cc", "Cf", "Cs"))
    if re.search(r"[\u0400-\u052f]", text):  # only words that mix both alphabets, so real Russian is left alone
        text = re.sub(r"\w+", lambda m: m[0].translate(LOOKALIKE) if re.search(r"[A-Za-z]", m[0]) else m[0], text)
    # PDFs and emails break long lines. Join them, or "we never charge any / registration fee" reads as a demand.
    return re.sub(r"(?m)^(.{40,}[\w,])[ \t]*\n[ \t]*(?=[a-z])", r"\1 ", text)


def unread_script(text: str) -> bool:
    """True when some of the offer is in letters that the safety rules cannot read."""
    other = [ch for ch in text if ch.isalpha() and ord(ch) > 0x24F]
    # One Cyrillic or Greek letter inside an English word is a disguise.
    return len(other) >= 4 or bool(re.search(r"[A-Za-z][\u0370-\u052f]|[\u0370-\u052f][A-Za-z]", text))


def parse_upi(uri: str) -> dict | None:
    try:
        u = urlparse(uri.strip())
    except ValueError:
        return None
    if u.scheme.lower() != "upi":
        return None
    q = {k.lower(): v[0] for k, v in parse_qs(u.query).items()}
    if not q.get("pa"):
        return None
    return {"id": q["pa"].lower(), "claimed_name": q.get("pn"), "amount": q.get("am")}


def _read_image(img: Image.Image) -> tuple[str, list[str]]:
    if img.mode.startswith("I;16"):  # 16-bit scans turn white if converted directly
        img = Image.fromarray((np.array(img) >> 8).astype(np.uint8))
    img = img.convert("RGB")
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    bgr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    codes: list[str] = []
    try:
        ok, found, _, _ = cv2.QRCodeDetector().detectAndDecodeMulti(bgr)
        codes = [c for c in found if c] if ok else []
    except cv2.error:
        pass
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    if gray.shape[1] < 1200:
        k = min(1200 / gray.shape[1], max(1, MAX_SIDE / gray.shape[0]))  # a tall thin image must not become huge
        gray = cv2.resize(gray, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    if gray.mean() < 110:  # dark-mode screenshots read better inverted
        gray = 255 - gray
    try:
        text = pytesseract.image_to_string(gray, timeout=40)
    except pytesseract.TesseractNotFoundError as e:
        raise IntakeError("Screenshot reading needs Tesseract OCR, which is not installed.") from e
    except RuntimeError as e:
        raise IntakeError("Reading this image took too long. Try a smaller screenshot.") from e
    return text, codes


def read_upload(data: bytes) -> dict:
    """Returns {text, codes, kind, meta, not_read}. File type is decided by content, not by name."""
    if len(data) > config.MAX_UPLOAD:
        raise IntakeError("File is larger than 10 MB.")
    if data[:5] == b"%PDF-":
        try:
            doc = pymupdf.open(stream=data, filetype="pdf")
        except Exception as e:
            raise IntakeError("This PDF could not be opened.") from e
        with doc:
            if doc.needs_pass:
                raise IntakeError("This PDF has a password. Upload an unlocked copy.")
            texts, codes, end = [], [], time.monotonic() + OCR_SECONDS
            try:
                for page in doc.pages(0, min(MAX_PAGES, doc.page_count)):
                    t = page.get_text()
                    if len(t.strip()) < 40 or page.get_images():
                        if time.monotonic() > end:
                            break
                        zoom = min(150 / 72, MAX_SIDE / max(page.rect.width, page.rect.height, 1))
                        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom))
                        ocr, c = _read_image(Image.open(io.BytesIO(pix.tobytes("png"))))
                        codes += c
                        if len(t.strip()) < 40:
                            t = ocr
                    texts.append(t)
            except IntakeError:
                raise
            except Exception as e:
                raise IntakeError("This PDF is damaged and could not be read.") from e
            left = doc.page_count - len(texts)
            meta = {"tool": doc.metadata.get("creator") or doc.metadata.get("producer") or None}
        return {"text": "\n".join(texts), "codes": codes, "kind": "pdf", "meta": meta,
                "not_read": f"The last {left} pages of the PDF were not read." if left else None}
    try:
        with Image.open(io.BytesIO(data)) as img:
            text, codes = _read_image(img)
    except IntakeError:
        raise
    except Image.DecompressionBombError as e:
        raise IntakeError("This image is too large. Upload a smaller screenshot.") from e
    except Exception as e:  # image files can be broken in many ways
        raise IntakeError("Upload a PDF or an image (PNG, JPG, WEBP).") from e
    return {"text": text, "codes": codes, "kind": "image", "meta": {}, "not_read": None}
