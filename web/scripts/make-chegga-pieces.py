"""Chegga's own piece set (owner, 2026-12-07): drawn for this project, no outside source.

    python3 web/scripts/make-chegga-pieces.py      # from the repo root

Writes web/public/piece/chegga/{w,b}{P,N,B,R,Q,K}.svg. Every shape is below, on the usual
45-unit piece grid. White pieces are ivory with a graphite line; black pieces are graphite
with Chegga's gold line, so the set carries the site's black-and-gold look.
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public/piece/chegga"
COLOURS = {
    "w": {"fill": "#ede8de", "hi": "#ffffff", "shadow": "#c7bfb0", "line": "#18181a"},
    "b": {"fill": "#27272b", "hi": "#4b4b54", "shadow": "#131316", "line": "#e3a857"},
}

BASE = '<rect x="10.5" y="34" width="24" height="5" rx="2"/>'

SHAPES = {
    # pawn: ball head, slim neck, flared body
    "P": """
      <circle cx="22.5" cy="12.5" r="5"/>
      <path d="M19 17.5h7l-1 3.5h-5z"/>
      <path d="M20 21h5c1.5 4 5 7 5.5 13h-16c.5-6 4-9 5.5-13z"/>
    """,
    # knight: a plain horse head looking left, with a mane line and an eye
    "N": """
      <path d="M14 34c0-4 2-7 5.5-9-2 .5-4.5 1-7 .5-2-.5-3-2.5-2-4L17 13.5c1-2 3-3.5 5-4L23.5 6l2.5 3c4.5 1.5 7.5 6.5 7.5 12 0 5-1.5 9-2 13z"/>
      <path d="M26 10c3 3 4.5 8 4.5 13" fill="none"/>
      <circle cx="20" cy="15.5" r="1.1" data-dot="1"/>
    """,
    # bishop: mitre with its slit, ball on top, collar and flared body
    "B": """
      <circle cx="22.5" cy="6.5" r="2"/>
      <path d="M22.5 8.5c5.5 4 7.5 8.5 6 13-1 2.5-11 2.5-12 0-1.5-4.5.5-9 6-13z"/>
      <path d="M24.5 12.5l-3.5 5" fill="none"/>
      <rect x="16" y="23" width="13" height="3" rx="1.5"/>
      <path d="M17.5 26h10c1 3 3 5.5 4 8h-18c1-2.5 3-5 4-8z"/>
    """,
    # rook: three merlons, collar, straight tower, flared foot
    "R": """
      <path d="M12 9h4.5v3h3V9h6v3h3V9H33v7.5H12z"/>
      <rect x="13" y="16.5" width="19" height="3" rx="1"/>
      <path d="M15 19.5h15v12H15z"/>
      <path d="M14 31.5h17l2 2.5H12z"/>
    """,
    # queen: five-point crown with balls, band, flared body
    "Q": """
      <path d="M11 15l4.5 11L17 13l5.5 12L28 13l1.5 13L34 15l-2.5 14h-18z"/>
      <circle cx="11" cy="13.5" r="2"/>
      <circle cx="17" cy="11.5" r="2"/>
      <circle cx="22.5" cy="10.5" r="2"/>
      <circle cx="28" cy="11.5" r="2"/>
      <circle cx="34" cy="13.5" r="2"/>
      <rect x="13" y="29" width="19" height="3" rx="1.5"/>
      <path d="M14.5 32h16l1.5 2h-19z"/>
    """,
    # king: cross, rounded crown, band, flared body
    "K": """
      <path d="M21.5 3.5h2v2.5H26v2h-2.5V11h-2V8H19V6h2.5z"/>
      <path d="M15 22c-2-5 0-9.5 7.5-9.5S32 17 30 22z"/>
      <rect x="14" y="22" width="17" height="3" rx="1.5"/>
      <path d="M15.5 25h14c1 3.5 2.5 6.5 3.5 9H12c1-2.5 2.5-5.5 3.5-9z"/>
    """,
}


def silhouette_only(shape_html: str) -> str:
    """Keep only filled silhouette primitives for clipping/masking (drop detail lines and eyes)."""
    lines = []
    for line in shape_html.strip().splitlines():
        if 'fill="none"' in line or 'data-dot="1"' in line:
            continue
        lines.append(line.strip())
    return "".join(lines) + BASE


def piece(colour: str, kind: str) -> str:
    c = COLOURS[colour]
    pid = f"{colour}{kind}"
    sil = silhouette_only(SHAPES[kind])
    stroke_body = SHAPES[kind].strip().replace('data-dot="1"', f'fill="{c["line"]}" stroke="none"')
    # Consistent top-left lighting across the entire set:
    # 1) base tone across the exact silhouette
    # 2) soft ambient shadow on the right/lower half + crisp bottom-right form shadow
    # 3) top-left highlight crescent
    # 4) original crisp outline & detail strokes on top
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45">'
        f'<defs>'
        f'<clipPath id="cp-{pid}">{sil}</clipPath>'
        f'<mask id="sh-{pid}"><rect width="45" height="45" fill="#fff"/>'
        f'<g transform="translate(-2.4,-1.6)" fill="#000">{sil}</g></mask>'
        f'<mask id="sh2-{pid}"><rect width="45" height="45" fill="#fff"/>'
        f'<g transform="translate(-5.2,-2.6)" fill="#000">{sil}</g></mask>'
        f'<mask id="hi-{pid}"><rect width="45" height="45" fill="#fff"/>'
        f'<g transform="translate(2.0,1.5)" fill="#000">{sil}</g></mask>'
        f'</defs>'
        f'<g fill="{c["fill"]}" stroke="none">{sil}</g>'
        f'<g clip-path="url(#cp-{pid})">'
        f'<rect width="45" height="45" fill="{c["shadow"]}" opacity="0.45" mask="url(#sh2-{pid})"/>'
        f'<rect width="45" height="45" fill="{c["shadow"]}" mask="url(#sh-{pid})"/>'
        f'<rect width="45" height="45" fill="{c["hi"]}" mask="url(#hi-{pid})"/>'
        f'</g>'
        f'<g fill="none" stroke="{c["line"]}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">'
        f'{stroke_body}{BASE}</g></svg>\n'
    )


OUT.mkdir(parents=True, exist_ok=True)
for colour in COLOURS:
    for kind in SHAPES:
        (OUT / f"{colour}{kind}.svg").write_text(piece(colour, kind))
print(f"wrote 12 pieces to {OUT}")
