# Chegga — design system

The look in one line: **an analysis instrument.** Warm charcoal or paper chrome, one ink accent, and color
only where it carries meaning. The board is the hero; everything else recedes.

Set 2026-11-27 by the owner ("black and Plex"); the grays turned warm on 2026-12-29. The tokens live in `src/style.css` `:root`
(dark), `[data-theme="light"]` and `[data-theme="oled"]`; the accent is painted by
`src/theme.ts`. `npm run lint:design` (`scripts/design-lint.mjs`) keeps the counts below from
creeping back up.

## Color

| Token | Dark | Light | Job |
|---|---|---|---|
| `--bg` | `#141311` | `#f6f3ed` | page |
| `--panel` | `#1c1b18` | `#ffffff` | panels, menus |
| `--panel-hover` | `#25231f` | `#ede9e0` | hover, selected rows |
| `--border` | `#2e2c27` | `#e3ddd2` | dividers |
| `--border-strong` | `#3f3c35` | `#cfc8ba` | inputs, buttons |
| `--text` | `#f0ede6` | `#1c1a16` | body text |
| `--muted` | `#aba69b` | `#5a554c` | secondary text |
| `--muted-dim` | `#928d82` | `#666156` | tertiary text (still AA) |
| `--accent` | `#f0ede6` | `#1c1a16` | primary buttons, selection, focus |
| `--accent-ink` | `#141311` | `#faf8f4` | text on an accent fill |
| `--brand` | `#e3a857` | `#9a5f0c` | the wordmark only |

- **One accent: ink.** Primary actions are white on black (dark) or black on white (light).
  Settings offer two other accents: Gold (the old default) and Harbor blue. Accents that
  collide with a move class (green, red) or read as machine-made (purple, cyan) are not offered.
- **Color means something.** Move classes (`classificationColors.ts`, never decoration),
  win / loss / draw, the eval curve. Nothing else is colored.
- No navy or slate tints in the chrome. Grays lean slightly warm.

## Type

- **IBM Plex Sans** for everything; **IBM Plex Mono** for chess notation, evals, counts and
  keys. Both self-hosted with Fontsource (OFL), latin subset. No font loads from another host.
- Scale (7 steps, rem at a 16 px root): `--fs-xs` 12 · `--fs-sm` 13 · `--fs-base` 14 ·
  `--fs-md` 16 · `--fs-lg` 18 · `--fs-xl` 22 · `--fs-2xl` 28. Pixel sizes stay only where they
  size a glyph to a square (board pieces, badges) or stop iOS zoom (inputs, 16 px).
- No uppercase labels and no widened letter-spacing. A heading is larger or bolder instead. No small
  label above a heading.
- Large numbers use the sans with tabular figures, not the mono.

## Shape and depth

- Radius: two values. `--radius` 8 px for panels and buttons; `--radius-sm` 4 px for badges.
- Spacing sits on a 4 px grid (1–2 px optical nudges excepted).
- Surfaces are flat: no gradients, no glows, no backdrop blur. One popover elevation
  (`--shadow-2`); the other shadows are state rings (selected, focused, current).
- Report tools (Coach dossier, Tactical motifs, Trends and the rest) use the full width with no board.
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
- Write for a player or a parent. Skill codes, "control group", "prerequisite", "conversion" and
  "sample trust" stay in the code.
- A paper copy of the dossier holds only the report, in black on white (`dossier.spec.ts`).
