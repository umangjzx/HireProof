"""Build HireProof.pptx.  Run:  python deck/build_deck.py

Optional pictures: drop these into deck/assets/ and run again.
  hero.jpg     (title slide, right side, portrait)
  student.jpg  (problem slide, left side, portrait)
  closing.jpg  (last slide, full background, 16:9)
"""
import io
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt
from lxml import etree

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "deck" / "assets"
OUT = ROOT / "HireProof.pptx"

NAVY, CARD, CARD2, LINE = "070B1A", "111A33", "18233F", "2A3A63"
WHITE, MUTED = "F5F7FF", "A9B4D0"
CYAN, RED, AMBER, GREEN, VIOLET = "35D0FF", "FF4D5E", "FFB22E", "2EE59D", "9B7BFF"
HEAD, BODY = "Segoe UI Semibold", "Segoe UI"


def rgb(h):
    return RGBColor.from_string(h)


# ---------- generated art ----------
def png(img):
    b = io.BytesIO()
    img.save(b, "PNG")
    b.seek(0)
    return b


def background(glows):
    w, h = 1600, 900
    base = Image.new("RGB", (w, h), "#" + NAVY)
    for (x, y, r, col, a) in glows:
        layer = Image.new("RGB", (w, h), "#" + col)
        mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask).ellipse([x - r, y - r, x + r, y + r], fill=a)
        base.paste(layer, (0, 0), mask.filter(ImageFilter.GaussianBlur(r * 0.55)))
    grid = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(grid)
    for x in range(0, w, 80):
        d.line([(x, 0), (x, h)], fill=10)
    for y in range(0, h, 80):
        d.line([(0, y), (w, y)], fill=10)
    base.paste(Image.new("RGB", (w, h), "#8FB4FF"), (0, 0), grid)
    return png(base)


ICON_FONT = "C:/Windows/Fonts/segmdl2.ttf"
ICONS = {
    "mail": 0xE715, "search": 0xE721, "shield": 0xEA18, "doc": 0xE8A5, "bot": 0xE99A,
    "chart": 0xE9D2, "people": 0xE716, "warn": 0xE7BA, "check": 0xE73E, "cross": 0xE711,
    "globe": 0xE774, "person": 0xE77B, "money": 0xE8C7, "link": 0xE71B, "clip": 0xE8FD,
    "lock": 0xE72E, "phone": 0xE717, "camera": 0xE722, "mic": 0xE720, "qr": 0xED14,
    "flag": 0xE7C1, "school": 0xE7BE, "send": 0xE724, "eye": 0xE7B3,
}


def icon_png(name, color):
    img = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.text((128, 128), chr(ICONS[name]), font=ImageFont.truetype(ICON_FONT, 190),
           fill="#" + color, anchor="mm")
    return png(img)


def shield_art():
    """Layered glowing shield used when no hero picture is supplied."""
    s = 1000
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    def shield(scale):
        cx, cy = s / 2, s / 2
        pts = [(0, -360), (290, -255), (270, 60), (175, 240), (0, 370),
               (-175, 240), (-270, 60), (-290, -255)]
        return [(cx + x * scale, cy + y * scale) for x, y in pts]

    glow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    ImageDraw.Draw(glow).polygon(shield(1.08), fill=(53, 208, 255, 120))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(55)))
    d = ImageDraw.Draw(img)
    for r, a in ((460, 40), (410, 70)):
        d.ellipse([500 - r, 500 - r, 500 + r, 500 + r], outline=(155, 123, 255, a), width=3)
    d.polygon(shield(1.0), fill=(17, 26, 51, 255))
    d.line(shield(1.0) + [shield(1.0)[0]], fill=(53, 208, 255, 255), width=12, joint="curve")
    d.line(shield(0.84) + [shield(0.84)[0]], fill=(155, 123, 255, 200), width=5, joint="curve")
    d.line([(350, 505), (460, 615), (665, 385)], fill=(46, 229, 157, 255), width=58, joint="curve")
    return png(img)


BG_HERO = background([(1250, 420, 480, "1B3A8A", 210), (150, 850, 420, "4B2A8C", 150)])
BG_PAGE = background([(1500, 60, 380, "17306E", 170), (80, 900, 330, "2C1C5E", 140)])
BG_RED = background([(1350, 450, 460, "6B1530", 190), (100, 80, 330, "17306E", 120)])

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
TITLE_LAYOUT = prs.slide_layouts[5]


# ---------- helpers ----------
def text(s, x, y, w, h, content, size=16, color=WHITE, bold=False, align="l",
         anchor="t", font=BODY, spacing=None):
    """content: str (\\n = new paragraph) or list of lines, each a list of (text, color) runs."""
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = {"t": MSO_ANCHOR.TOP, "m": MSO_ANCHOR.MIDDLE, "b": MSO_ANCHOR.BOTTOM}[anchor]
    lines = content.split("\n") if isinstance(content, str) else content
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = {"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER, "r": PP_ALIGN.RIGHT}[align]
        if spacing:
            p.space_after = Pt(spacing)
        for t, c in ([(line, color)] if isinstance(line, str) else line):
            r = p.add_run()
            r.text = t
            f = r.font
            f.size, f.bold, f.name = Pt(size), bold, font
            f.color.rgb = rgb(c)
    return tb


def box(s, x, y, w, h, fill=CARD, line=LINE, shape=MSO_SHAPE.ROUNDED_RECTANGLE,
        radius=0.12, lw=1.0):
    b = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill:
        b.fill.solid()
        b.fill.fore_color.rgb = rgb(fill)
    else:
        b.fill.background()
    if line:
        b.line.color.rgb = rgb(line)
        b.line.width = Pt(lw)
    else:
        b.line.fill.background()
    b.shadow.inherit = False
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        b.adjustments[0] = min(0.5, radius / min(w, h))
    return b


def icon(s, name, x, y, size, color=CYAN, ring=True):
    if ring:
        box(s, x, y, size, size, fill=CARD2, line=color, shape=MSO_SHAPE.OVAL, lw=1.5)
        pad = size * 0.22
    else:
        pad = 0
    s.shapes.add_picture(icon_png(name, color), Inches(x + pad), Inches(y + pad),
                         Inches(size - 2 * pad), Inches(size - 2 * pad))


def arrow(s, x1, y1, x2, y2, color=CYAN, width=2.0, both=False):
    c = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    c.line.color.rgb = rgb(color)
    c.line.width = Pt(width)
    ln = c.line._get_or_add_ln()
    if both:
        etree.SubElement(ln, qn("a:headEnd"), type="triangle", w="med", len="med")
    etree.SubElement(ln, qn("a:tailEnd"), type="triangle", w="med", len="med")
    return c


def transition(s):
    ns = "http://schemas.openxmlformats.org/presentationml/2006/main"
    t = etree.SubElement(s._element, f"{{{ns}}}transition", spd="med")
    etree.SubElement(t, f"{{{ns}}}fade")
    # transition must precede timing/extLst
    ext = s._element.find(f"{{{ns}}}extLst")
    if ext is not None:
        ext.addprevious(t)


def new_slide(title, notes, bg=BG_PAGE, kicker=None, kcolor=CYAN, footer=True):
    s = prs.slides.add_slide(TITLE_LAYOUT)
    bg.seek(0)
    pic = s.shapes.add_picture(bg, 0, 0, prs.slide_width, prs.slide_height)
    tree = s.shapes._spTree
    tree.remove(pic._element)
    tree.insert(2, pic._element)
    t = s.shapes.title
    t.left, t.top, t.width, t.height = Inches(0.6), Inches(0.62), Inches(12.1), Inches(0.75)
    tf = t.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.text = title
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    f = p.runs[0].font
    f.size, f.name, f.bold = Pt(34), HEAD, False
    f.color.rgb = rgb(WHITE)
    if kicker:
        text(s, 0.6, 0.3, 9, 0.3, kicker.upper(), 13, kcolor, True)
    if footer:
        n = len(prs.slides)
        text(s, 0.6, 7.08, 4, 0.25, "Team Vision - X", 11, MUTED)
        text(s, 11.7, 7.08, 1.03, 0.25, str(n), 11, MUTED, align="r")
    s.notes_slide.notes_text_frame.text = notes
    transition(s)
    return s


def picture_cover(s, path, x, y, w, h):
    """Place a picture filling the frame, cropping the overflow."""
    iw, ih = Image.open(path).size
    pic = s.shapes.add_picture(str(path), Inches(x), Inches(y), Inches(w), Inches(h))
    want, have = w / h, iw / ih
    if have > want:
        pic.crop_left = pic.crop_right = (1 - want / have) / 2
    else:
        pic.crop_top = pic.crop_bottom = (1 - have / want) / 2
    return pic


def table(s, x, y, widths, rows, row_h, head_fill=CARD2, size=14, first_color=CYAN, hi_col=None):
    g = s.shapes.add_table(len(rows), len(widths), Inches(x), Inches(y),
                           Inches(sum(widths)), Inches(row_h * len(rows)))
    tbl = g.table
    tblPr = tbl._tbl.tblPr
    tblPr.set("bandRow", "0")
    for i, w in enumerate(widths):
        tbl.columns[i].width = Inches(w)
    for r, row in enumerate(rows):
        tbl.rows[r].height = Inches(row_h)
        for c, val in enumerate(row):
            cell = tbl.cell(r, c)
            cell.fill.solid()
            cell.fill.fore_color.rgb = rgb(head_fill if r == 0 else (CARD if r % 2 else "0D1530"))
            if hi_col == c and r:
                cell.fill.fore_color.rgb = rgb("123256")
            cell.margin_left = cell.margin_right = Inches(0.14)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            run = p.add_run()
            run.text = val
            f = run.font
            f.size, f.name, f.bold = Pt(size), BODY, r == 0 or (c == 0 and first_color is not None)
            f.color.rgb = rgb(first_color if (c == 0 and r and first_color) else WHITE)


# ---------- 1. title ----------
s = prs.slides.add_slide(TITLE_LAYOUT)
s.shapes.add_picture(BG_HERO, 0, 0, prs.slide_width, prs.slide_height)
bgp = s.shapes[-1]._element
s.shapes._spTree.remove(bgp)
s.shapes._spTree.insert(2, bgp)
t = s.shapes.title
t.left, t.top, t.width, t.height = Inches(0.75), Inches(1.15), Inches(8), Inches(1.9)
tf = t.text_frame
tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
tf.word_wrap = True
p = tf.paragraphs[0]
p.alignment = PP_ALIGN.LEFT
for part, col in (("Hire", WHITE), ("Proof", CYAN)):
    r = p.add_run()
    r.text = part
    f = r.font
    f.size, f.name, f.bold = Pt(80), "Segoe UI", True
    f.color.rgb = rgb(col)
text(s, 0.75, 3.35, 7.4, 0.8,
     "An agentic AI that investigates a job or internship offer before a student pays a fee or shares documents",
     18, MUTED)
box(s, 0.75, 4.35, 7.0, 0.62, fill=CARD2, line=CYAN)
text(s, 0.95, 4.35, 6.7, 0.62, "Don't judge the message. Investigate the claim.", 19, WHITE,
     anchor="m", font=HEAD)
text(s, 0.75, 5.45, 7.6, 0.35, "Team Vision - X", 20, CYAN, font=HEAD)
text(s, 0.75, 5.85, 7.6, 0.3, "Coimbatore Institute of Technology, Coimbatore", 15, WHITE)
text(s, 0.75, 6.32, 7.6, 0.3, [[("Team Lead: ", MUTED), ("Umang Jaiswal N", WHITE)]], 14)
text(s, 0.75, 6.64, 7.6, 0.3, [[("Members: ", MUTED), ("Akshara K, Adithya RK, Shifana S", WHITE)]], 14)
if (ASSETS / "hero.jpg").exists():
    im = Image.open(ASSETS / "hero.jpg").convert("RGBA")
    im.thumbnail((1000, 1500))
    fade = int(im.width * 0.28)
    alpha = Image.new("L", im.size, 255)
    d = ImageDraw.Draw(alpha)
    for x in range(fade):
        d.line([(x, 0), (x, im.height)], fill=int(255 * x / fade))
    im.putalpha(alpha)
    s.shapes.add_picture(png(im), Inches(8.333), 0, Inches(5.0), Inches(7.5))
else:
    s.shapes.add_picture(shield_art(), Inches(7.9), Inches(1.15), Inches(5.2), Inches(5.2))
s.notes_slide.notes_text_frame.text = (
    "We are Team Vision - X. HireProof checks a job offer before a student loses money or "
    "documents. It does not just read the message, it investigates what the message claims.")
transition(s)

# ---------- 2. problem ----------
s = new_slide("The offer looks real. The fee is the trap", (
    "Picture a first-year job seeker who gets this on WhatsApp. Logo, offer letter, deadline. "
    "Excitement and pressure make them pay first and check later. The company name here is invented."),
    bg=BG_RED, kicker="The problem", kcolor=RED)
if (ASSETS / "student.jpg").exists():
    picture_cover(s, ASSETS / "student.jpg", 0.6, 1.65, 4.6, 5.2)
    for i, msg in enumerate(["Pay ₹2,499 registration fee", "Send Aadhaar, PAN and the OTP",
                             "Offer expires in 30 minutes!"]):
        y = 5.2 + i * 0.53
        box(s, 0.8, y, 4.2, 0.44, fill="3A1424", line=RED, radius=0.12)
        text(s, 0.8, y, 4.2, 0.44, msg, 14, align="c", anchor="m", font=HEAD)
else:
    box(s, 0.6, 1.65, 4.6, 5.2, fill="0B1224", line=LINE, radius=0.35, lw=2)
    icon(s, "person", 0.85, 1.9, 0.55, CYAN)
    text(s, 1.55, 1.9, 3.4, 0.55, "HR - Nimbus Softech", 15, anchor="m", font=HEAD)
    bubbles = [
        (2.7, 0.8, "Congratulations! You are selected as Software Intern. ₹25,000 / month", CARD2, LINE),
        (3.65, 0.8, "Pay ₹2,499 registration fee to confirm your seat", "3A1424", RED),
        (4.6, 0.8, "Send Aadhaar, PAN and the OTP for verification", "3A1424", RED),
        (5.55, 0.8, "Offer expires in 30 minutes!", "3A1424", RED),
    ]
    for y, h, msg, fill, ln in bubbles:
        box(s, 0.85, y, 4.1, h, fill=fill, line=ln, radius=0.18)
        text(s, 1.05, y, 3.75, h, msg, 14, anchor="m")
for i, (ic, head, sub) in enumerate([
    ("mail", "Arrives everywhere", "WhatsApp, LinkedIn, Telegram, email"),
    ("doc", "Looks authentic", "Copied logos and polished offer letters"),
    ("money", "Asks too much, too early", "Fees, UPI to a person, Aadhaar, PAN, bank details, OTP, biometrics"),
    ("warn", "Rushes the student", "Pay now or lose the seat. Check later"),
]):
    y = 1.7 + i * 1.3
    box(s, 5.75, y, 6.98, 1.1)
    icon(s, ic, 6.0, y + 0.22, 0.66, RED)
    text(s, 6.95, y + 0.16, 5.6, 0.35, head, 19, font=HEAD)
    text(s, 6.95, y + 0.58, 5.6, 0.4, sub, 14, MUTED)

# ---------- 3. gap ----------
s = new_slide("Checking the words is not enough", (
    "Scam checkers already exist. They mostly judge how a message looks, and a well written scam looks "
    "fine. We check whether the claims inside it are true."), kicker="The gap")
table(s, 0.6, 1.8, [2.7, 4.3, 5.13], [
    ["", "Typical checkers", "HireProof"],
    ["Looks at", "Wording of the message", "Whether each claim is true"],
    ["Gives", "A score or a label", "Evidence with sources and time"],
    ["Works", "In one pass", "Plans, checks, asks, rechecks"],
    ["Protects", "One user at a time", "Other students too, through a shared scam graph"],
], 0.72, size=17, hi_col=2)
box(s, 0.6, 5.75, 12.13, 0.95, fill=CARD2, line=CYAN)
text(s, 0.9, 5.75, 11.6, 0.95,
     [[("A real company hires you. ", WHITE), ("It never charges you to be hired.", CYAN)]],
     24, align="c", anchor="m", font=HEAD)

# ---------- 4. solution ----------
s = new_slide("Forward the offer, get a verdict with proof", (
    "The student does one thing: forward the offer in whatever form it came. Agents investigate. The "
    "answer is one of three verdicts, with evidence and a safe next step."), kicker="Our solution")
for i, (ic, col, head, body) in enumerate([
    ("send", CYAN, "1  Forward", "Text, PDF, screenshot, email, voice note or UPI QR"),
    ("bot", VIOLET, "2  Investigate", "Agents verify company, recruiter, money trail, offer and known scams"),
    ("shield", GREEN, "3  Decide", "Verdict, red flags, evidence, safe reply and next step"),
]):
    x = 0.6 + i * 4.2
    box(s, x, 1.75, 3.73, 3.0, radius=0.2)
    icon(s, ic, x + 1.36, 2.0, 1.0, col)
    text(s, x, 3.2, 3.73, 0.45, head, 22, align="c", font=HEAD)
    text(s, x + 0.3, 3.75, 3.13, 0.85, body, 15, MUTED, align="c")
    if i < 2:
        arrow(s, x + 3.78, 3.25, x + 4.15, 3.25, CYAN, 2.5)
for i, (col, fill, head, body) in enumerate([
    (GREEN, "0E3329", "SAFE", "No major red flags found. Not a guarantee"),
    (AMBER, "3A2C0E", "VERIFY", "Evidence missing or something is inconsistent"),
    (RED, "3A1424", "DO NOT PAY", "Strong fraud evidence or a dangerous request"),
]):
    x = 0.6 + i * 4.2
    box(s, x, 5.15, 3.73, 1.55, fill=fill, line=col, lw=2)
    text(s, x, 5.3, 3.73, 0.45, head, 24, col, True, align="c")
    text(s, x + 0.25, 5.88, 3.23, 0.65, body, 14, align="c")

# ---------- 5. modules ----------
s = new_slide("Seven modules, one shield", (
    "These are the planned modules. The scanner is the door, the agent engine is the heart, and the "
    "placement portal and dashboard turn one student's report into campus protection."), kicker="What we are building")
mods = [
    ("camera", CYAN, "Offer Scanner", "Paste, upload PDF or screenshot, extract every detail"),
    ("bot", VIOLET, "Multi-Agent Engine", "A Supervisor directs five specialist agents"),
    ("search", CYAN, "Evidence & Risk", "Domain, MCA, GSTIN, careers page, payment checks"),
    ("shield", GREEN, "Decision Report", "Safe, Verify or Do Not Pay, with confidence"),
    ("lock", AMBER, "AI Safety Assistant", "Safe replies, questions to ask, recovery steps"),
    ("school", CYAN, "Placement Cell Portal", "Submit, review and track suspicious offers"),
    ("chart", RED, "Threat Dashboard", "Trends, scam techniques, reported domains"),
]
for i, (ic, col, head, body) in enumerate(mods):
    row, c = (0, i) if i < 4 else (1, i - 4)
    x = 0.6 + c * 3.08 if row == 0 else 2.14 + c * 3.08
    y = 1.75 + row * 2.6
    box(s, x, y, 2.89, 2.4, radius=0.18)
    icon(s, ic, x + 0.25, y + 0.25, 0.72, col)
    text(s, x + 0.25, y + 1.12, 2.45, 0.4, head, 17, font=HEAD)
    text(s, x + 0.25, y + 1.57, 2.45, 0.75, body, 14, MUTED)

# ---------- 6. architecture ----------
s = new_slide("System architecture", (
    "Six layers. Inputs are redacted and read, the Supervisor orchestrates the agents, a rule engine "
    "has the final say on dangerous requests, and everything is stored as evidence. MCA and GSTIN "
    "access still has to be confirmed."), kicker="Planned design")


def layer(y, h, name, col):
    box(s, 0.6, y, 12.13, h, fill="0B1226", line=LINE, radius=0.1)
    text(s, 0.78, y, 1.5, h, name, 12, col, True, anchor="m")


def chips(y, h, items, col, x0=2.35, x1=12.55, size=12):
    gap = 0.14
    w = (x1 - x0 - gap * (len(items) - 1)) / len(items)
    for i, it in enumerate(items):
        x = x0 + i * (w + gap)
        box(s, x, y, w, h, fill=CARD2, line=col, radius=0.08)
        text(s, x + 0.05, y, w - 0.1, h, it, size, align="c", anchor="m")


layer(1.55, 0.62, "USERS", CYAN)
chips(1.64, 0.44, ["Student web app (PWA)", "Placement cell portal", "Threat dashboard"], CYAN)
layer(2.34, 0.62, "API", CYAN)
chips(2.43, 0.44, ["FastAPI: login and upload", "PII redaction", "Case tracking"], CYAN)
layer(3.13, 0.62, "INPUT", CYAN)
chips(3.22, 0.44, ["OCR", "QR decoder", "Speech-to-text", "Claim extractor"], CYAN)
layer(3.92, 1.32, "AGENTS\n(LangGraph)", VIOLET)
box(s, 4.6, 4.0, 5.7, 0.44, fill=VIOLET, line=None, radius=0.08)
text(s, 4.6, 4.0, 5.7, 0.44, "SUPERVISOR AGENT", 14, NAVY, True, align="c", anchor="m")
chips(4.7, 0.46, ["Company", "Recruiter", "Financial scam", "Offer authenticity", "Threat intel", "Skeptic check"], VIOLET)
for i in range(6):
    w = (12.55 - 2.35 - 0.14 * 5) / 6
    arrow(s, 7.45, 4.45, 2.35 + i * (w + 0.14) + w / 2, 4.69, VIOLET, 1.25)
layer(5.41, 0.55, "SAFETY", RED)
chips(5.48, 0.41, ["Deterministic rule engine: can override the AI"], RED, size=13)
layer(6.13, 0.85, "DATA &\nSOURCES", GREEN)
chips(6.22, 0.67, ["PostgreSQL\n+ pgvector", "Redis queue", "Web search", "RDAP domain\n+ DNS email checks",
                   "Official careers\npages", "MCA / GSTIN\n(access to confirm)"], GREEN, size=11)
for y in (2.17, 2.96, 3.75, 5.24, 5.96):
    arrow(s, 7.45, y, 7.45, y + 0.17, CYAN, 2)

# ---------- architecture flow (Mermaid, source in deck/architecture.mmd) ----------
MERMAID = ASSETS / "architecture_mermaid.png"
if MERMAID.exists():
    s = new_slide("Architecture and data flow", (
        "Follow the numbers. The offer is redacted and read, the Supervisor works with the five agents "
        "until it has enough proof, asking the student when it does not, then the safety rules run and "
        "the evidence report goes to the student and the placement cell."), kicker="End-to-end flow (planned)")
    im = Image.open(MERMAID).convert("RGBA")
    im = im.crop(im.getbbox())
    k = min(12.13 / im.width, 5.2 / im.height)
    w, h = im.width * k, im.height * k
    s.shapes.add_picture(png(im), Inches(0.6 + (12.13 - w) / 2), Inches(1.65 + (5.2 - h) / 2),
                         Inches(w), Inches(h))

# ---------- 7. agentic loop ----------
s = new_slide("It decides what to check next", (
    "This loop is what makes it agentic. The Supervisor does not run a fixed pipeline. It picks the next "
    "check from what it has found, asks the student when proof is missing, and stops only when the case "
    "is settled."), kicker="Agentic workflow", kcolor=VIOLET)


def node(x, y, w, label, col, fill=CARD):
    box(s, x, y, w, 0.95, fill=fill, line=col, lw=1.75)
    text(s, x + 0.1, y, w - 0.2, 0.95, label, 15, align="c", anchor="m", font=HEAD)


node(0.6, 2.0, 2.2, "Read the offer", CYAN)
node(3.25, 2.0, 2.2, "List the claims", CYAN)
node(5.9, 2.0, 2.7, "Supervisor picks the next check", VIOLET, "241B4A")
node(9.05, 2.0, 1.7, "Agent runs a tool", CYAN)
node(11.15, 2.0, 1.6, "Record evidence", CYAN)
for a, b in ((2.8, 3.25), (5.45, 5.9), (8.6, 9.05), (10.75, 11.15)):
    arrow(s, a, 2.47, b, 2.47)
box(s, 10.6, 3.55, 2.15, 1.35, fill="3A2C0E", line=AMBER, shape=MSO_SHAPE.DIAMOND, lw=1.75)
text(s, 10.9, 3.55, 1.55, 1.35, "Enough proof?", 14, align="c", anchor="m", font=HEAD)
arrow(s, 11.77, 2.95, 11.68, 3.55)
node(6.15, 3.75, 2.2, "Ask the student or dig further", AMBER)
arrow(s, 10.6, 4.22, 8.35, 4.22, AMBER)
text(s, 9.0, 3.88, 1.2, 0.3, "No", 14, AMBER, True, align="c")
arrow(s, 7.25, 3.75, 7.25, 2.95, AMBER)
node(10.55, 5.55, 2.2, "Skeptic review", VIOLET)
arrow(s, 11.68, 4.9, 11.66, 5.55, GREEN)
text(s, 11.85, 5.08, 0.7, 0.3, "Yes", 14, GREEN, True)
node(7.6, 5.55, 2.4, "Safety rules in code", RED, "3A1424")
node(4.4, 5.55, 2.65, "Verdict with evidence", GREEN, "0E3329")
arrow(s, 10.55, 6.02, 10.0, 6.02)
arrow(s, 7.6, 6.02, 7.05, 6.02)
text(s, 0.6, 3.75, 4.6, 0.9, "A pipeline runs the same steps every time. An agent chooses its next step.", 18, CYAN, font=HEAD)

# ---------- 8. agents ----------
s = new_slide("Five specialists, one Supervisor", (
    "Each agent answers one question and must return evidence, including saying when it could not check. "
    "We do not scrape LinkedIn; we use screenshots the student shares and official pages."), kicker="The agents", kcolor=VIOLET)
table(s, 0.6, 1.75, [2.75, 3.7, 5.68], [
    ["Agent", "Question it answers", "Tools and signals"],
    ["Company", "Is the company real, and is this its domain?", "Web search, RDAP domain age, careers page, MCA, GSTIN where available"],
    ["Recruiter", "Does this person belong to the company?", "Email domain, SPF / DKIM / DMARC, official contacts, student screenshots"],
    ["Financial Scam", "Is money or sensitive data being taken?", "Fee detection, QR decode, payee name in the student's UPI app, OTP and ID requests"],
    ["Offer Authenticity", "Is the offer itself consistent?", "Salary and role sanity, contradictions, PDF metadata, template match"],
    ["Threat Intelligence", "Has this been seen before?", "Scam graph, search over advisories and known patterns"],
], 0.74, size=15)
box(s, 0.6, 6.35, 12.13, 0.55, fill=CARD2, line=VIOLET)
text(s, 0.6, 6.35, 12.13, 0.55, "Supervisor plans the investigation, resolves conflicts and makes the final call within the safety rules",
     15, align="c", anchor="m")

# ---------- 9. example ----------
s = new_slide("Watch it investigate an offer", (
    "An invented example. The sender domain is new and only looks like the company's. The role is not on "
    "the real careers page and the money goes to a person. The verification email is sent only if the "
    "student approves."), kicker="Worked example (invented company)")
steps = [
    ("mail", CYAN, "Offer arrives", "From\nnimbus-softech\n-careers.example\nasks ₹2,499"),
    ("globe", AMBER, "Domain age", "Registered only 9 days ago"),
    ("link", AMBER, "Real domain", "Official site is\nnimbussoftech\n.example"),
    ("search", AMBER, "Careers page", "Role is not listed"),
    ("money", RED, "Payee", "UPI app shows a personal name"),
    ("shield", RED, "Verdict", "DO NOT PAY"),
]
box(s, 1.3, 3.02, 10.7, 0.07, fill=LINE, line=None, shape=MSO_SHAPE.RECTANGLE)
for i, (ic, col, head, body) in enumerate(steps):
    x = 0.6 + i * 2.05
    icon(s, ic, x + 0.5, 2.6, 0.9, col)
    text(s, x, 1.95, 1.9, 0.4, f"Step {i + 1}", 14, MUTED, align="c")
    box(s, x, 3.8, 1.9, 1.75, fill=("3A1424" if i == 5 else CARD), line=col)
    text(s, x + 0.1, 3.95, 1.7, 0.4, head, 15, col, align="c", font=HEAD)
    text(s, x + 0.12, 4.42, 1.66, 1.05, body, 20 if i == 5 else 13, align="c", bold=i == 5)
box(s, 0.6, 5.95, 12.13, 0.85, fill=CARD2, line=CYAN)
icon(s, "send", 0.85, 6.09, 0.56, CYAN)
text(s, 1.65, 5.95, 10.9, 0.85,
     "Next: drafts a verification email to the company's official HR. Sent only after the student approves.",
     17, anchor="m")

# ---------- 10. report ----------
s = new_slide("A report a student can act on", (
    "Not just a score. The student sees why, where each fact came from, what could not be checked, and "
    "what to send back. Hard rules live in code, so text hidden in an offer cannot talk the system out of "
    "them."), kicker="Decision and evidence report (mock-up)", kcolor=GREEN)
box(s, 0.6, 1.65, 7.5, 5.25, fill="0B1226", line=RED, lw=2, radius=0.2)
box(s, 0.85, 1.9, 7.0, 0.85, fill=RED, line=None)
text(s, 1.1, 1.9, 4.5, 0.85, "DO NOT PAY", 28, NAVY, True, anchor="m")
text(s, 4.9, 1.9, 2.7, 0.85, "Confidence: High", 15, NAVY, True, align="r", anchor="m")
for i, (ic, col, a, b) in enumerate([
    ("flag", RED, "Fee asked before joining", "Source: offer message, line 2"),
    ("flag", RED, "Sender domain is not the company's", "Source: official site and RDAP, checked today"),
    ("flag", RED, "Payee is a person, not the company", "Source: student's UPI screenshot"),
    ("eye", AMBER, "Could not check: recruiter identity", "Shown openly, never guessed"),
]):
    y = 2.98 + i * 0.68
    icon(s, ic, 0.9, y, 0.48, col)
    text(s, 1.55, y - 0.02, 6.2, 0.3, a, 15, font=HEAD)
    text(s, 1.55, y + 0.29, 6.2, 0.25, b, 11, MUTED)
box(s, 0.85, 5.8, 7.0, 0.9, fill=CARD2, line=LINE)
text(s, 1.05, 5.8, 6.65, 0.9,
     [[("Safe reply: ", CYAN), ("\"Please share the official careers link and write to me from your company-domain email.\"", WHITE)]],
     14, anchor="m")
for i, (col, fill, head, body) in enumerate([
    (GREEN, "0E3329", "SAFE", "No major red flags found. Verification is not a guarantee"),
    (AMBER, "3A2C0E", "VERIFY", "Insufficient evidence or suspicious inconsistencies"),
    (RED, "3A1424", "DO NOT PAY", "Strong evidence of fraud or a dangerous request"),
]):
    y = 1.65 + i * 1.12
    box(s, 8.4, y, 4.33, 0.98, fill=fill, line=col)
    text(s, 8.65, y + 0.1, 3.9, 0.3, head, 16, col, True)
    text(s, 8.65, y + 0.43, 3.9, 0.5, body, 12)
box(s, 8.4, 5.08, 4.33, 1.82, fill=CARD2, line=RED, lw=1.75)
icon(s, "lock", 8.62, 5.28, 0.52, RED)
text(s, 9.3, 5.28, 3.3, 0.52, "Hard rule in code", 17, anchor="m", font=HEAD)
text(s, 8.62, 5.92, 3.95, 0.95,
     "Fee to get hired, OTP or UPI PIN request, or \"pay to receive money\" always means Do Not Pay", 14)

# ---------- 11. tech ----------
s = new_slide("Built on a practical, open stack", (
    "A web app anyone can use on a phone, a Python backend, LangGraph for the agent loop, and PostgreSQL "
    "for cases and the scam graph."), kicker="Proposed tech stack")
table(s, 0.6, 1.7, [2.0, 5.0, 5.13], [
    ["Layer", "Technology", "Purpose"],
    ["Frontend", "Next.js (PWA), Tailwind CSS", "Student app, portal, dashboard"],
    ["Backend", "Python, FastAPI", "APIs and case handling"],
    ["Agents", "LangGraph", "Supervisor and agent workflow"],
    ["AI", "Vision-capable LLM API, RAG", "Extraction, reasoning, explanation"],
    ["Input", "Tesseract OCR, OpenCV, speech-to-text", "Screenshots, PDFs, QR, voice"],
    ["Data", "PostgreSQL, pgvector", "Cases, evidence, scam graph, search"],
    ["Queue", "Redis", "Long-running checks"],
    ["Deploy", "Docker, cloud hosting", "Packaging and hosting"],
], 0.56, size=15)

# ---------- 12. trust ----------
s = new_slide("Safe to trust, honest to measure", (
    "Students hand us sensitive material, so privacy is part of the design. We make no accuracy claim yet; "
    "these are the numbers we will measure, and the most important is scams wrongly marked Safe."),
    kicker="Trust, privacy and impact", kcolor=GREEN)
for i, (ic, a, b) in enumerate([
    ("lock", "Redact first", "Aadhaar, PAN and bank numbers hidden before AI calls; uploads deleted by default"),
    ("shield", "Attack-resistant", "Offer text is untrusted data; links open in an isolated sandbox"),
    ("people", "Fair reporting", "Reports are reviewed, can be appealed; UPI IDs visible to placement staff only"),
    ("person", "Human decides", "Designed for India's DPDP Act; the student makes the final call"),
    ("phone", "Already paid?", "Call 1930, file at cybercrime.gov.in, contact the bank"),
]):
    y = 1.65 + i * 1.05
    box(s, 0.6, y, 7.6, 0.92)
    icon(s, ic, 0.8, y + 0.17, 0.58, GREEN)
    text(s, 1.6, y + 0.1, 6.4, 0.3, a, 16, font=HEAD)
    text(s, 1.6, y + 0.48, 6.45, 0.35, b, 12.5, MUTED)
box(s, 8.5, 1.65, 4.23, 5.12, fill=CARD2, line=CYAN)
text(s, 8.8, 1.9, 3.7, 0.4, "What we will measure", 19, CYAN, font=HEAD)
for i, (ic, m) in enumerate([("check", "Scams caught"), ("warn", "Scams wrongly marked Safe"),
                             ("cross", "Genuine offers wrongly blocked"), ("search", "Time to verdict"),
                             ("bot", "Gain over a single LLM prompt")]):
    y = 2.6 + i * 0.8
    icon(s, ic, 8.8, y, 0.55, CYAN)
    text(s, 9.55, y, 3.0, 0.55, m, 15, anchor="m")

# ---------- 13. close ----------
closing = ASSETS / "closing.jpg"
s = new_slide("From one student to a whole campus", (
    "We start with the demo scope, then grow. One report protects the next student. A real company hires "
    "you, it never charges you to be hired. Thank you."), bg=BG_HERO, kicker="Roadmap")
if closing.exists():
    pic = picture_cover(s, closing, 0, 0, 13.333, 7.5)
    s.shapes._spTree.remove(pic._element)
    s.shapes._spTree.insert(3, pic._element)
for i, (col, head, items) in enumerate([
    (GREEN, "DEMO", "Offer scanner\nSupervisor + Company, Financial and Authenticity agents\nSafety rules and evidence report\nPlacement cell submission"),
    (CYAN, "NEXT", "Recruiter and Threat Intelligence agents\nShared scam graph\nThreat dashboard\nIndian languages"),
    (VIOLET, "LATER", "WhatsApp bot\nBrowser extension\nVoice\nMulti-college network"),
]):
    x = 0.6 + i * 4.2
    box(s, x, 1.7, 3.73, 3.05, line=col, lw=1.75)
    text(s, x + 0.3, 1.9, 3.2, 0.4, head, 20, col, True)
    text(s, x + 0.3, 2.45, 3.2, 2.25, items, 14, spacing=8)
    if i < 2:
        arrow(s, x + 3.78, 3.2, x + 4.15, 3.2, col, 2.5)
box(s, 0.6, 5.1, 12.13, 1.7, fill=CARD2, line=CYAN, lw=2, radius=0.22)
text(s, 0.8, 5.3, 11.7, 0.75,
     [[("A real company hires you. ", WHITE), ("It never charges you to be hired.", CYAN)]],
     30, align="c", anchor="m", font=HEAD)
text(s, 0.8, 6.15, 11.7, 0.4, "Thank you  |  Team Vision - X  |  Coimbatore Institute of Technology",
     15, MUTED, align="c")

prs.save(OUT)
print("saved", OUT, len(prs.slides), "slides")
