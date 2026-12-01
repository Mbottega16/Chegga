# Chegga — design system

The look in one line: **an analysis instrument.** Quiet black chrome, one ink accent, and color
only where it carries meaning. The board is the hero; everything else recedes.

Set 2026-11-27 by the owner ("black and Plex"). The tokens live in `src/style.css` `:root`
(dark), `[data-theme="light"]` and `[data-theme="oled"]`; the accent is painted by
`src/theme.ts`. `npm run lint:design` (`scripts/design-lint.mjs`) keeps the counts below from
creeping back up.

## Color

| Token | Dark | Light | Job |
|---|---|---|---|
| `--bg` | `#0b0b0c` | `#f6f6f6` | page |
| `--panel` | `#141415` | `#ffffff` | panels, menus |
| `--panel-hover` | `#1b1b1d` | `#f0f0f0` | hover, selected rows |
| `--border` | `#262628` | `#e4e4e4` | dividers |
| `--border-strong` | `#343437` | `#d2d2d2` | inputs, buttons |
| `--text` | `#ededed` | `#161616` | body text |
| `--muted` | `#a3a3a8` | `#555555` | secondary text |
| `--muted-dim` | `#8c8c91` | `#5f5f5f` | tertiary text (still AA) |
| `--accent` | `#ededed` | `#161616` | primary buttons, selection, focus |
| `--accent-ink` | `#0b0b0c` | `#ffffff` | text on an accent fill |
| `--brand` | `#e3a857` | `#9a5f0c` | the wordmark only |

- **One accent: ink.** Primary actions are white on black (dark) or black on white (light).
  Settings offer two other accents: Gold (the old default) and Harbor blue. Accents that
  collide with a move class (green, red) or read as machine-made (purple, cyan) are not offered.
- **Color means something.** Move classes (`classificationColors.ts`, never decoration),
  win / loss / draw, the eval curve. Nothing else is colored.
- No navy or slate tints in the chrome. Grays are neutral.

## Type

- **IBM Plex Sans** for everything; **IBM Plex Mono** for chess notation, evals, counts and
  keys. Both self-hosted with Fontsource (OFL), latin subset. No font loads from another host.
- Scale (7 steps, rem at a 16 px root): `--fs-xs` 12 · `--fs-sm` 13 · `--fs-base` 14 ·
  `--fs-md` 16 · `--fs-lg` 18 · `--fs-xl` 22 · `--fs-2xl` 28. Pixel sizes stay only where they
  size a glyph to a square (board pieces, badges) or stop iOS zoom (inputs, 16 px).
- Uppercase only for the small section label (`--fs-xs`, letter-spacing 0.06em).
- Large numbers use the sans with tabular figures, not the mono.

## Shape and depth

- Radius: two values. `--radius` 8 px for panels and buttons; `--radius-sm` 4 px for badges.
- Spacing sits on a 4 px grid (1–2 px optical nudges excepted).
- Surfaces are flat: no gradients, no glows, no backdrop blur. One popover elevation
  (`--shadow-2`); the other shadows are state rings (selected, focused, current).
- No cards inside cards. Inside a panel, group with spacing and a divider.

## Motion

- **Nothing moves on move entry, board taps or review stepping.** These are the most frequent
  actions. Sound, color and words answer them at once.
- Everything else lands **under 300 ms**: `--dur-fast` 120 ms, `--dur` 180 ms, `--dur-slow`
  260 ms, eased with `--ease` (in and out) or `--ease-out`. No bounce or overshoot, no
  `transition: all`.
- Dialogs and popovers grow from the control that opened them. A screen's lists arrive one after
  another, once, when it opens (30 ms apart), never on re-render.
- Motion is interruptible: a tap or key clears confetti; a second click settles a panel slide.
- A flow ends on a win: the finish line after a review, a short confetti pop for Today's set, a
  redemption, beating the bot, all drill mistakes fixed, or an achievement.
- Nothing loops except a real progress indicator, marked `design-lint: allow-loop`.
- `prefers-reduced-motion` turns movement off.

## Icons

- Line icons from `src/icons.ts` (24 px grid, 1.75 stroke, `currentColor`). No emoji as icons.
- Move-class glyphs (`!!`, `!`, `?!`, `?`, `??`) are text, set in Plex Mono.

## Copy

- Say what happened in plain words: "lost 0.16 pawns", not "16cp lost".
- One label per thing, said once per panel. No period on menu labels.
