# Chegga — Product Requirements & Status

_Written Nov 23, 2026 by Michael (owner) via Rin. This file is the working brief for whoever builds next (Antigravity, while Claude usage is paused)._

## Context

- Chegga is a chess training site, live at https://chegga-web.vercel.app (auto-deploys from `main`).
- It is **not officially shared yet** — no public audience. The current push is to get it share-ready.
- Today it is a static site with **no backend and no accounts**. Games and data live in the browser where they were played (local storage). Per-game review exists; nothing syncs.

## Requirements (owner's list, Nov 23, 2026)

### 1. Accounts across devices and browsers — NOT STARTED
- [ ] Users can create an account and sign in on any device/browser (Safari, Chrome, etc.).
- [ ] This is the foundation: sync, the player model, and data tracking all depend on it.

### 2. Game sync, in and out of the browser — NOT STARTED
- [ ] Games can be synced and reviewed while the app is running in the browser.
- [ ] Games can also be synced/reviewed outside the browser session (i.e. games played elsewhere or earlier are available after sign-in, on any device).
- [ ] The sync process itself should be optimized — fast, reliable, no duplicate or lost games.

### 3. Player model — train against yourself — PARTIAL (in this browser only)
- [ ] Build a model of how the individual user plays from their synced games.
- [x] Identify their common blunders and recurring mistakes. *(Nov 27, 2026: the Studio Lab's Tactical motifs and Blunder DNA tools, from the games analyzed in this browser. Cross-device needs Requirement 1.)*
- [ ] Provide a way to program/drill improvement in those specific weak areas (targeted training generated from the user's own patterns). *(Started: each motif trains on matching themed puzzles; Blunder DNA drills your own mistakes in the phase that stands out. Not yet a program.)*

### 4. Move visualization + heat map — IN PROGRESS
- [ ] Better polish on move visualization generally.
- [ ] Finish the heat map graphic showing which decisions are best in a given position. (Current heat map is not finished — owner flagged this directly.)

### 5. Game data tracking — PARTIAL
- [ ] Implement and track data from games (results, mistakes, trends over time).
- [ ] Currently local-only; should move server-side once accounts exist (Requirement 1).

### 6. Ad space and sponsors — SPACE BUILT (branch `ad-slot-2026-12-05`), NO AD YET
- [x] Designated place(s) on the site for ads and sponsor placements: `web/src/adSlot.ts`, `web/src/ads.css`.
  Wide screens: the left menu, in the room under Get connected (hidden when shorter than 120 px, e.g. while
  the connect form is open on a 768 px laptop). 1040 px and narrower: the end of the review in the Analysis tab.
  Both fold; a folded slot holds nothing. With no sponsor, no slot renders at all (2026-12-13); fill in
  `SPONSOR` to show a self-hosted sponsor. No third-party ad script yet.
- [x] Keep placements tasteful and out of the training flow (never beside the board or its controls).
- [ ] Owner: sponsor/affiliate first, or Google AdSense (needs a privacy policy, a consent prompt, `ads.txt`,
  and probably Vercel Pro, since the free plan is non-commercial).

### 7. Color design and palette — BUILT, WAITING ON THE OWNER'S LOOK
- [ ] A polished color design/palette. A light-theme / anti-slop pass was done in Nov 2026, but the owner did not feel it looked good. On 2026-11-27 the owner chose "black and Plex", and a full pass was built: neutral black chrome, one ink accent, IBM Plex self-hosted, a 7-step type scale, no emoji or glows, a flatter review panel and a list-style Studio Lab (`web/DESIGN.md`, `npm run lint:design`). Done when the owner says it looks right.

### 8. Merch — NOT STARTED
- [ ] A place on the site for merch (link-out to a store is acceptable as a first step).

### 9. Other connectors — NOT STARTED / UNSCOPED
- [ ] Potential additional connectors/integrations (e.g. importing games from external chess platforms would fit the sync goal — to be scoped with the owner).

## Suggested build order

1. **Accounts + sync backend** (Requirements 1, 2, 5) — everything else depends on this.
2. **Player model + targeted drills** (Requirement 3) — the core differentiator, needs synced game data.
3. **Heat map finish + palette polish** (Requirements 4, 7) — visible wins, can overlap with 1–2.
4. **Ads/sponsors + merch** (Requirements 6, 8) — last; they need an audience, and the site is not shared yet.

## Working rules

- `main` auto-deploys to the live site — verify changes before merging.
- Run the existing test suite before and after changes; do not regress passing tests.
- Update the Status column notes in this file as items move, so the next builder (human or AI) can see where things stand.
- Scope questions and anything touching accounts/payments go back to the owner before building.
