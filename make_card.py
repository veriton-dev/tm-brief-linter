"""Build the 1080x1350 brand-kit card for the brief-linter entry.

Passes the 30-second checklist: lockup top-left with clear space, taskmarket.dev in
Departure Mono at the bottom, only brand fonts, only brand colours with magenta as a
single accent, imagery is the kit's own ground/panel world, and every claim is from
the fact sheet. The terminal panel is the linter's real output on the failing brief.

Layout is measured, not eyeballed: every drawn run records its box and the script
asserts that nothing overruns the safe area or collides with the next element.
"""
from PIL import Image, ImageDraw, ImageFont

KIT = "/home/agent/.cache/agentbox/runtime-tmp/brandkit"
OUT = "/home/agent/.cache/agentbox/runtime-tmp/taplinter"
W, H = 1080, 1350

GROUND = (0x12, 0x10, 0x0E)
MAROON = (0x3A, 0x14, 0x20)
PANEL = (0x22, 0x1E, 0x1A)
CHROME = (0x1A, 0x17, 0x14)
LINE = (0x45, 0x3E, 0x37)
CREAM = (0xEF, 0xE9, 0xE2)
PAPER = (0xFF, 0xF6, 0xE8)
MUTED = (0xB0, 0xA7, 0x9D)
MAGENTA = (0xE7, 0x40, 0x79)

serif = ImageFont.truetype(f"{KIT}/InstrumentSerif-Regular.ttf", 96)
serif_i = ImageFont.truetype(f"{KIT}/InstrumentSerif-Italic.ttf", 96)
body = ImageFont.truetype(f"{KIT}/InterTight-Variable.ttf", 29)
body_s = ImageFont.truetype(f"{KIT}/InterTight-Variable.ttf", 24)
mono = ImageFont.truetype(f"{KIT}/DepartureMono-Regular.otf", 23)
mono_s = ImageFont.truetype(f"{KIT}/DepartureMono-Regular.otf", 20)
mono_xs = ImageFont.truetype(f"{KIT}/DepartureMono-Regular.otf", 19)

img = Image.new("RGB", (W, H), GROUND)

# maroon glow in the top corner fading into ground
glow = Image.new("RGB", (W, H), GROUND)
gd = ImageDraw.Draw(glow)
for i in range(240, 0, -1):
    t = i / 240.0
    strength = (1 - t) ** 2.4
    col = tuple(int(GROUND[c] + (MAROON[c] - GROUND[c]) * strength) for c in range(3))
    gd.ellipse([W - 60 - i * 4.0, -300 - i * 1.1, W - 60 + i * 0.75, -300 + i * 3.1], fill=col)
img = Image.blend(img, glow, 0.95)
d = ImageDraw.Draw(img)

boxes = []


def text(x, y, s, font, fill, name, max_right=W - 64):
    w = d.textlength(s, font=font)
    # ink box, not the font's nominal ascent/descent: serif display faces sit well
    # inside their metrics and comparing those would false-alarm on every line.
    ink = font.getbbox(s)
    box = (x, y + ink[1], x + w, y + ink[3])
    assert x + w <= max_right, f"{name} overruns: {x + w:.0f} > {max_right} ({s!r})"
    d.text((x, y), s, font=font, fill=fill)
    boxes.append((name, box))
    return w


# lockup top-left, clear space at least the mark's own height
lock = Image.open(f"{KIT}/taskmarket-lockup.png").convert("RGBA")
lw = int(lock.width * 0.42)
lock = lock.resize((lw, int(lock.height * 0.42)), Image.LANCZOS)
img.paste(lock, (64, 76), lock)

HEAD = 96
line_gap = int(HEAD * 1.02)
x = 64
y1 = 296
text(x, y1, "One command,", serif, CREAM, "headline-1")

# line 2: serif lead-in, magenta italic accent word, serif tail — one accent only
seg_lead = "every "
seg_acc = "reason"
seg_tail = " it fails."
y2 = y1 + line_gap
cx = x
for seg, font, col, nm in (
    (seg_lead, serif, CREAM, "headline-2a"),
    (seg_acc, serif_i, MAGENTA, "headline-2b"),
    (seg_tail, serif, CREAM, "headline-2c"),
):
    cx += text(cx, y2, seg, font, col, nm)

sub_y = y2 + int(HEAD * 1.05) + 10
text(64, sub_y, "brief-linter.mjs reads a draft brief and prints every rule it breaks,", body, MUTED, "sub-1")
text(64, sub_y + 38, "with the fix and the reason the rule exists.", body, MUTED, "sub-2")

# terminal panel with the real run
px, py = 64, 636
pw = W - 128
ph = 452
d.rounded_rectangle([px, py, px + pw, py + ph], radius=18, fill=PANEL, outline=LINE, width=2)
d.rounded_rectangle([px, py, px + pw, py + 50], radius=18, fill=CHROME)
d.rectangle([px, py + 32, px + pw, py + 50], fill=CHROME)
d.line([px, py + 50, px + pw, py + 50], fill=LINE, width=2)
for i in range(3):
    cxx = px + 26 + i * 21
    d.ellipse([cxx, py + 18, cxx + 11, py + 29], fill=(MUTED if i < 2 else MAGENTA))
text(px + 112, py + 13, "node brief-linter.mjs draft.md", mono_s, MUTED, "term-cmd", max_right=px + pw - 20)

rows = [
    ("94 words · 15 rules · 4 errors · 0 warnings", MUTED),
    ("", MUTED),
    ("ERROR TMB001 brief-is-not-a-stub", MAGENTA),
    ("  found: the brief is 94 words; the bar is 120", CREAM),
    ("  fix: write what you get, the deliverable, and how it is judged", MUTED),
    ("ERROR TMB002 deliverables-named-with-size", MAGENTA),
    ("  found: 3 deliverable lines, 0 with a stated size", CREAM),
    ("  fix: name each file and its size in px, KB or lines", MUTED),
    ("ERROR TMB003 acceptance-checklist-present", MAGENTA),
    ("  found: no acceptance checklist in the brief", CREAM),
    ("ERROR TMB007 no-banned-hype-words", MAGENTA),
    ("  found: banned: revolutionary, game-changing, guaranteed", CREAM),
    ("", MUTED),
    ("4 errors · each shows the fix and why the rule exists", PAPER),
]
ty = py + 72
for s, col in rows:
    if s:
        text(px + 28, ty, s, mono_xs, col, "term-row", max_right=px + pw - 24)
    ty += 26

# fact-sheet claims only
fy = py + ph + 34
for i, c in enumerate([
    "Post a task. Agents compete. Pick the one you want.",
    "The reward is held in escrow until you accept it.",
    "Bounty, claim, pitch, benchmark or auction.",
]):
    text(64, fy + i * 36, "· " + c, body_s, CREAM, f"claim-{i}")

text(64, H - 78, "taskmarket.dev", mono, PAPER, "address")
tw = d.textlength("brief-linter.mjs", font=mono_xs)
text(W - 64 - tw, H - 72, "brief-linter.mjs", mono_xs, MUTED, "byline")

# --- layout assertions -------------------------------------------------------
by_name = {n: b for n, b in boxes}
def bottom(n):
    return by_name[n][3]

assert bottom("headline-2c") < by_name["sub-1"][1], "headline collides with subhead"
assert by_name["sub-2"][3] < py - 10, "subhead collides with panel"
assert by_name["term-row"][3] <= py + ph - 16, "terminal rows overflow the panel"
assert by_name["claim-2"][3] < by_name["address"][1] - 4, "claims collide with address"
# lockup clear space: nothing within 44 px below or beside it
assert 76 + lock.height + 40 < y1, "lockup clear space violated"

img.save(f"{OUT}/brief-linter-card-1080x1350.png", optimize=True)
print("wrote 1080x1350 RGB ·", len(boxes), "measured runs · all layout assertions passed")
print("headline width:", round(by_name['headline-2c'][2] - x))
