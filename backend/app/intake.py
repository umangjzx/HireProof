"""Turn an upload into plain text. The original file is never saved."""
import io
from urllib.parse import parse_qs, urlparse

import cv2
import numpy as np
import pymupdf
import pytesseract
from PIL import Image, UnidentifiedImageError

from . import config

if config.TESSERACT_CMD:
    pytesseract.pytesseract.tesseract_cmd = config.TESSERACT_CMD
Image.MAX_IMAGE_PIXELS = 40_000_000
MAX_PAGES = 10


class IntakeError(ValueError):
    pass


def parse_upi(uri: str) -> dict | None:
    u = urlparse(uri.strip())
    if u.scheme.lower() != "upi":
        return None
    q = {k.lower(): v[0] for k, v in parse_qs(u.query).items()}
    if not q.get("pa"):
        return None
    return {"id": q["pa"].lower(), "claimed_name": q.get("pn"), "amount": q.get("am")}


def _read_image(img: Image.Image) -> tuple[str, list[str]]:
    img = img.convert("RGB")
    img.thumbnail((3000, 3000))
    bgr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    codes: list[str] = []
    try:
        ok, found, _, _ = cv2.QRCodeDetector().detectAndDecodeMulti(bgr)
        codes = [c for c in found if c] if ok else []
    except cv2.error:
        pass
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    if gray.shape[1] < 1200:
        k = 1200 / gray.shape[1]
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
    """Returns {text, codes, kind, meta}. File type is decided by content, not by name."""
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
            texts, codes = [], []
            for page in list(doc.pages(0, min(MAX_PAGES, doc.page_count))):
                t = page.get_text()
                if len(t.strip()) < 40 or page.get_images():
                    pix = page.get_pixmap(dpi=150)
                    ocr, c = _read_image(Image.open(io.BytesIO(pix.tobytes("png"))))
                    codes += c
                    if len(t.strip()) < 40:
                        t = ocr
                texts.append(t)
            meta = {"tool": doc.metadata.get("creator") or doc.metadata.get("producer") or None}
        return {"text": "\n".join(texts), "codes": codes, "kind": "pdf", "meta": meta}
    try:
        with Image.open(io.BytesIO(data)) as img:
            text, codes = _read_image(img)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as e:
        raise IntakeError("Upload a PDF or an image (PNG, JPG, WEBP).") from e
    return {"text": text, "codes": codes, "kind": "image", "meta": {}}
