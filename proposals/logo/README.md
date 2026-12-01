# Chegga logo proposal

A proposal only. The live logo, favicon and app icons are unchanged.
See [sheet.png](sheet.png) (source: `sheet.html`, which needs `web/node_modules` for the font).

Made by following the Logo Design skill, which pauses after concepts. So this is three concepts
and a mini brand kit; the full production kit waits until a direction is picked.

## Brief (assumptions)

- **Name:** Chegga. A chess review and training web app that runs in the browser.
- **Promise:** see where your games turned, then practice that.
- **Tone:** an analysis instrument: quiet, exact, plain. Not a game, not a trading dashboard.
- **Must work at:** 16 px browser tab, phone app icon, share card, social image.
- **Avoid:** knight-head silhouettes and rising bar charts (the chess-app and analytics clichés).

## The problem today

Chegga has two unrelated marks. `web/public/logo.png` (knight, bars, sparkle) is on the start-up
screen, browser tab and app icons. The menu draws a checker tile. The knight is also a raster in
colors the app no longer uses, and its detail is lost at 16 px.

## Concepts

| | Idea | Strength | Honest risk |
|---|---|---|---|
| **A. Lifted square** (recommended) | Four board squares; the one where the game turned is lifted out of place | Fewest shapes, clearest at 16 px, ties to the promise | Could read as a generic tile or grid logo; the story needs one sentence of help |
| **B. Board C** | A C made from board squares | Keeps what the menu mark already built, and carries the initial | Gaps blur at 16 px; in one color it is a plain blocky C |
| **C. Brilliancy** | The `!!` chess uses for a brilliant move | Straight from chess notation | Can read as a warning; praises brilliance when the app is mostly about mistakes; thin at 16 px |

**Recommendation: A.** One mark would replace both of today's, and it is the one that stays
readable in the browser tab.

## Mini brand kit (for A; the colors and type apply to any of the three)

**Color**

| Use | Squares | Lifted square | Contrast against the ground |
|---|---|---|---|
| On graphite `#0b0b0c` | `#ededed` | gold `#e3a857` | 16.8 and 9.4 |
| On light `#f6f6f6` | `#161616` | deep gold `#9a5f0c` | 16.7 and 4.8 |
| One color | black or white | same | |

Bright gold `#e3a857` is not used on light grounds (1.9). Gold stays the brand color only; the
interface accent remains ink.

**Type:** IBM Plex Sans 700, letter spacing -0.02em, "Chegga" in sentence case. Already
self-hosted by the app (SIL Open Font License).

**Layout**

- Horizontal lockup: symbol, then a gap of about a quarter of the symbol's width, then the name.
- Clear space: half of one square on every side.
- Smallest size: 16 px for the symbol, 96 px wide for the lockup.

**Don't:** add gradients, glows or shadows; rotate it; move the lifted square elsewhere; set the
name in another face; recolor the lifted square to a move-grade color.

## Files

For each concept: `<name>.svg` (on light), `<name>-reversed.svg`, `<name>-one-colour.svg`.
`current-sidebar-mark.svg` is a copy of the menu mark, for comparison.

## Checked, and not checked

- Checked: rendered on light, graphite and one color; 64, 32 and 16 px; a 16 px pixel view.
  The skill's `svg_audit.py` scored each color-on-light symbol 99/100 (its one note, a missing
  title, is now fixed).
- Not done: trademark or reverse-image search (needed before any launch use); comparison against
  competitor marks; the lockups use live text, so a final version needs the name converted to paths;
  no app-icon, favicon or presentation set yet.

## Next, if a direction is picked

Favicon and app icons, outlined lockups, social image and share card update, then swap the live
logo as its own reviewed change.
