# Chegga design rules

- **Idea:** an analysis instrument. The board is the hero; everything else recedes.
- **Colour:** keep the current palette (owner, 2026-11-29). Tokens are on `:root` in
  `src/style.css`. Move classification colours and glyphs never change alone.
- **Fonts:** IBM Plex Sans (`--font-sans`) and IBM Plex Mono (`--font-mono`), bundled
  through Fontsource, weights 400–700. No font services, no generic `monospace`.
- **Type scale:** 12 · 13 · 14 · 16 · 18 · 22 · 28 px, written in rem. Board glyphs and
  hero numbers over 32 px are sized to their box.
- **Icons:** SVG from `src/icons.ts`, no emoji. Chess piece characters and classification
  glyphs are notation, not icons.
- **Effects:** a shadow must show which layer is on top. No glows.
- **Check:** `node scripts/design-lint.mjs`.
